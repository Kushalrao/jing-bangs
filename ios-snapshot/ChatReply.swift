import SwiftUI

/// What a message replies to, carried with it as context: the words of the message replied to (or, for a
/// widget, what it shows), and whose it was. No frame draws replies; these follow how the chat draws the
/// rest of itself.
struct ChatQuote: Equatable {
    /// The message replied to, which a tap on the quote goes back to
    let id: UUID
    let text: String
    let fromAgent: Bool
    /// The widget replied to, when it is one: in the field it is the message's context (`ChatWidget.context`)
    let widget: ChatWidget?

    /// The advisor's name, as the composer writes it
    static let advisor = "Akshima"

    init(_ message: ChatMessage) {
        id = message.id
        text = message.widget?.quoted ?? message.text
        widget = message.widget
        fromAgent = message.fromAgent
    }

    /// Whose it was, as the quote names them
    var who: String { fromAgent ? Self.advisor : "You" }
}

/// A swipe to the right on a message, mine or the advisor's, replies to it. The message follows the finger, a
/// reply arrow comes up behind its leading edge, and past the mark there is a tick; let go past the mark and the
/// message is quoted over the field. A drag up or down is the chat's scroll's.
struct ReplySwipe: ViewModifier {
    let onReply: () -> Void

    @State private var dragX: CGFloat = 0
    @State private var past = false

    /// How far the message goes before letting go replies
    private static let mark: CGFloat = 60

    func body(content: Content) -> some View {
        let shown = min(1, dragX / Self.mark)
        content
            .offset(x: dragX)
            .overlay(alignment: .leading) {
                // The arrow, behind where the message's leading edge was
                Image(systemName: "arrowshape.turn.up.left.fill")
                    .font(.system(size: 15, weight: .semibold)) // ds-lint-ignore: no_hand_set_type (an SF Symbol's size)
                    .foregroundStyle(Color.black.opacity(0.55))
                    .frame(width: 32, height: 32)
                    .background(Circle().fill(Color.black.opacity(0.06)))
                    .scaleEffect(0.6 + 0.4 * shown)
                    .opacity(shown)
                    .padding(.leading, 18)
                    .allowsHitTesting(false)
            }
            .background(
                RightSwipeAttach(
                    onChanged: { dx in
                        if dragX == 0 { Haptics.prepare() }
                        let x = max(0, dx)
                        // With the finger up to the mark, then only a little further
                        dragX = x <= Self.mark ? x : Self.mark + (x - Self.mark) * 0.25
                        let nowPast = x > Self.mark
                        if nowPast != past {
                            past = nowPast
                            if nowPast { Haptics.tabInner() }
                        }
                    },
                    onEnded: { _ in
                        let reply = past
                        past = false
                        withAnimation(.spring(response: 0.38, dampingFraction: 0.82)) { dragX = 0 }
                        if reply { onReply() }
                    }
                )
            )
    }
}

/// The quote at the top of a message that replies to another: a bar at its leading edge, whose it was, and the
/// first two lines of it. On my own dark bubble it is drawn in white; on the advisor's pale one, in black. A tap on
/// it goes back to the message it quotes.
struct QuoteInBubble: View {
    let quote: ChatQuote
    /// On my own bubble, which is dark
    let onDark: Bool
    @Environment(\.goToQuoted) private var goToQuoted

    private var ink: Color { onDark ? .white : .black }

    var body: some View {
        Button {
            Haptics.tap()
            goToQuoted(quote)
        } label: {
            label
        }
        .buttonStyle(.plain)
        .accessibilityHint("Goes to the message it replies to")
    }

    private var label: some View {
        HStack(alignment: .top, spacing: 9) {
            Capsule()
                .fill(ink.opacity(0.45))
                .frame(width: 3)
            VStack(alignment: .leading, spacing: 2) {
                Text(quote.who)
                    .font(FigmaFont.walsheimMedium(13))
                    .foregroundStyle(ink.opacity(0.75))
                Text(quote.text)
                    .font(FigmaFont.walsheim(15))
                    .foregroundStyle(ink.opacity(0.62))
                    .lineLimit(2)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.vertical, 8)
        .padding(.horizontal, 10)
        .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(ink.opacity(onDark ? 0.1 : 0.05)))
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Replying to \(quote.who): \(quote.text)")
    }
}

/// Over the field while a reply is being written: "Replying to" whom, the message in one line, and a cross that
/// lets it go
struct ReplyingBar: View {
    let quote: ChatQuote
    let onCancel: () -> Void

    var body: some View {
        HStack(alignment: .center, spacing: 10) {
            Capsule()
                .fill(Color.black.opacity(0.35))
                .frame(width: 3, height: 34)
            VStack(alignment: .leading, spacing: 1) {
                Text(quote.fromAgent ? "Replying to \(ChatQuote.advisor)" : "Replying to yourself")
                    .font(FigmaFont.walsheimMedium(13))
                    .foregroundStyle(Color.black.opacity(0.7))
                Text(quote.text)
                    .font(FigmaFont.walsheim(15))
                    .foregroundStyle(Color.black.opacity(0.55))
                    .lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Button {
                Haptics.tap()
                onCancel()
            } label: {
                Image(systemName: "xmark")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundStyle(Color.black.opacity(0.55))
                    .frame(width: 28, height: 28)
                    .background(Circle().fill(Color.black.opacity(0.06)))
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Cancel reply")
        }
        .padding(.leading, 14)
        .padding(.vertical, 2)
        .background(
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .fill(Color(hex: 0xF9F9F9))
                .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).stroke(Color.black.opacity(0.1), lineWidth: 0.7))
        )
    }
}

private struct GoToQuotedKey: EnvironmentKey {
    static let defaultValue: (ChatQuote) -> Void = { _ in }
}

extension EnvironmentValues {
    /// A tap on a quote: the chat scrolls back to the message quoted, and that message pops
    var goToQuoted: (ChatQuote) -> Void {
        get { self[GoToQuotedKey.self] }
        set { self[GoToQuotedKey.self] = newValue }
    }
}

extension View {
    /// Swipe right to reply to this message
    func replySwipe(onReply: @escaping () -> Void) -> some View { modifier(ReplySwipe(onReply: onReply)) }
}
