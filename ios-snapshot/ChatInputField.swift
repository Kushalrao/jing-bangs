import SwiftUI
import UIKit

/// The chat's input field (Figma `JhfhiW0p34yxOi0tseCiNE` node 144:1027, "Input field"), 348 across: one pill
/// with a plus at its leading end, the words in the middle, and one round thing at its trailing end, which is
/// what the field can do next. Its states are the component's:
///
/// - Default (144:947), Typing (144:953), Typing expanded (144:959): "Start typing" and the voice mark; with
///   words in it, the send arrow; over one line, the corners square off to 26 and the plus and arrow stay at the
///   foot.
/// - Agent responding (144:965), Agent thinking (168:2320), Agent thinking typing (168:2331): while the agent
///   is at work a stop takes the voice mark's place, and the arrow comes back as soon as something is typed.
/// - Voice hint (144:971), Voice recording (144:983), Voice ready (144:989): a tap on the voice mark says "Hold
///   to record"; held, it records, with the time, a moving waveform and "Slide to cancel"; let go, the recording
///   is ready, with a bin, a play, its waveform, its length and the arrow.
/// - With context (144:995): a card over the row with what the message is about.
/// - With attachments (144:1002), Attachments max (144:1016), max images (170:9097), max documents (170:9129):
///   pictures and files over the row, three at most, at which the plus dims.
/// - Agent entrypoint (176:10856): the advisor's picture and "Ask your advisor", as the pill that opens the chat.
///
/// `ChatInputLayout` draws any of them; `ChatInputField` is the live one in the chat window; `ChatInputStates`
/// shows all fifteen, as the frame has them (`-chatField`). The frame sets typed words in Outfit; here they are
/// in the app's own face, GT Walsheim, at the frame's sizes.
enum ChatInputParts {
    static let ground = Color(hex: 0xF9F9F9) // Gap: #F9F9F9, the field's ground, is unbound
    static let edge = Color.black.opacity(0.22) // Gap: black 22%, the field's edge, is unbound
    static let glow = Color.white.opacity(0.63) // Gap: white 63%, the field's highlight, is unbound
    static let shade = Color.black.opacity(0.11) // Gap: 0 2 42.5 at 11%, the field's shadow, is not a Shadow style
    static let typed = Color.black.opacity(0.87) // Gap: black 87%, typed words, is unbound
    static let asked = Color.black.opacity(0.67) // Gap: black 67%, the field's prompt, is unbound
    static let quiet = Color(hex: 0x89898D) // Gap: #89898D, the field's small words, is unbound
    static let length = Color.black.opacity(0.6) // Gap: black 60%, a recording's length, is unbound
    static let dark = Color(hex: 0x212121) // Gap: #212121, the tooltip and a file's tile, is unbound
    static let live = Color(hex: 0xE5402A) // Gap: #E5402A, the recording dot, is unbound

    /// 144:823: the waveform's twelve bars while recording, as the frame draws them
    static let recordingBars: [CGFloat] = [6, 10, 16, 22, 14, 8, 18, 24, 20, 12, 7, 15]
    /// 144:848: the thirty bars of a recording that is ready
    static let readyBars: [CGFloat] = [
        6, 10, 16, 22, 14, 8, 18, 24, 20, 12, 7, 15, 22, 26, 18, 10, 14, 20, 12, 6, 9, 16, 11, 7, 5, 4, 8, 12, 6, 4,
    ]

    /// A length in seconds as the field writes it: "0:07"
    static func clock(_ seconds: Int) -> String { "\(max(0, seconds) / 60):" + String(format: "%02d", max(0, seconds) % 60) }

    /// The round thing at the field's trailing end
    enum End: Equatable { case voice, send, stop, recording }

    /// Which it is: the recording mark while recording; the arrow with a recording ready or words typed; the
    /// stop while the agent is at work and nothing is typed; else the voice mark
    static func end(typed: Bool, busy: Bool, recording: Bool, ready: Bool) -> End {
        if recording { return .recording }
        if ready || typed { return .send }
        return busy ? .stop : .voice
    }

    /// The prompt, or what a gallery state has typed
    static func words(_ string: String, typed: Bool) -> some View {
        // Gap: GT Walsheim Rg 17/23 (the frame's typed words are Outfit 17/23), which has no text style
        GapText(string, family: .walsheim, medium: false, size: 17, lineHeight: 23, color: typed ? Self.typed : asked)
    }
}

/// What a message being written is about (144:995's card): a logo, a name, and a line about it
struct ChatFieldContext: Equatable {
    let logo: String
    let house: String
    let title: String
    let about: String
}

/// A picture or a file attached to a message being written
struct ChatAttachment: Identifiable, Equatable {
    enum Kind: Equatable {
        /// A picture, which the frames draw as a wash from one colour to another
        case image(from: UInt32, to: UInt32)
        case file(name: String, about: String)
    }

    let id = UUID()
    let kind: Kind

    /// 144:1016, "max of 3"
    static let most = 3

    static let coral = Kind.image(from: 0xFE8D68, to: 0xFFD6AA)
    static let teal = Kind.image(from: 0x00AD93, to: 0x0084AD)
    static let violet = Kind.image(from: 0x8F7CF8, to: 0xC9B6FF)
    static let statement = Kind.file(name: "Statement.pdf", about: "PDF · 1.2 MB")
    static let holdings = Kind.file(name: "Holdings.xlsx", about: "XLSX · 86 KB")
    static let taxReport = Kind.file(name: "Tax report.pdf", about: "PDF · 640 KB")

    /// What the plus attaches, one at a time, there being no picker drawn: the frames' picture, file and picture
    static let samples: [Kind] = [coral, statement, teal]

    var isImage: Bool { if case .image = kind { true } else { false } }
    /// How wide it is in the field: a picture 64, a file 168
    var width: CGFloat { isImage ? 64 : 168 }

    /// As the field lays them out: the pictures first, then the files (144:1016)
    static func inOrder(_ all: [ChatAttachment]) -> [ChatAttachment] { all.filter(\.isImage) + all.filter { !$0.isImage } }
}

// MARK: - The field, in any of its states

/// The field drawn: its surface, what is over the row (a context, attachments), the row, and the hint over its
/// trailing end. The words and the trailing end are the caller's, so the live field can put its own in.
struct ChatInputLayout<Words: View, End: View>: View {
    enum Leading { case plus, plusSpent, discard, none }

    var leading = Leading.plus
    /// Over one line, or with something over the row: corners of 26 where the pill's are round
    var squared = false
    /// Over one line: the plus and the trailing end stay at the foot
    var atFoot = false
    /// "Hold to record", over the trailing end
    var hint = false
    /// 176:10865: the advisor's picture before the words
    var advisor = false
    var context: ChatFieldContext? = nil
    var attachments: [ChatAttachment] = []
    var onLeading: () -> Void = {}
    var onRemoveContext: () -> Void = {}
    var onRemoveAttachment: (ChatAttachment) -> Void = { _ in }
    @ViewBuilder var words: () -> Words
    @ViewBuilder var end: () -> End

    var body: some View {
        // The pill's "100" is half its 54.4; squared, the frame's 26
        let shape = RoundedRectangle(cornerRadius: squared ? 26 : 27.2, style: .circular) // Gap: the field's radius has no radius token
        VStack(alignment: .leading, spacing: 0) {
            if let context {
                contextCard(context)
                    .padding(.top, 12) // Gap: 12 over the card, no spacing token
                    .padding(.horizontal, 12) // Gap: 12 beside the card, no spacing token
                    .transition(.opacity.combined(with: .scale(scale: 0.96, anchor: .bottom)))
            }
            if !attachments.isEmpty {
                attachmentsRow
                    .transition(.opacity)
            }
            row
        }
        .padding(BorderTokens.hairline)
        .frame(width: 348, alignment: .leading)
        .background {
            ZStack {
                ChatInputParts.ground
                // 144:952: a band of light along the top and the foot, just inside the edge
                ChatInputHighlight(radius: squared ? 24 : 37)
                    .fill(ChatInputParts.glow, style: FillStyle(eoFill: true))
            }
        }
        .clipShape(shape)
        .overlay(shape.strokeBorder(ChatInputParts.edge, lineWidth: BorderTokens.hairline))
        .shadow(color: ChatInputParts.shade, radius: 21.25, x: 0, y: 2) // Gap: 0 2 42.5 at 11%. ds-lint-ignore: no_raw_shadow
        .overlay(alignment: .topTrailing) {
            if hint {
                tooltip
                    .offset(x: -5.3, y: -37.7)
                    .transition(.opacity.combined(with: .scale(scale: 0.85, anchor: .bottomTrailing)))
            }
        }
    }

    /// 144:948: the plus, the words, the trailing end; 12 between them, 14 before, 12 after, 12 over and under
    private var row: some View {
        HStack(alignment: atFoot ? .bottom : .center, spacing: 12) { // Gap: 12 between the row's parts, no spacing token
            switch leading {
            case .plus, .plusSpent:
                Button(action: onLeading) {
                    Image("PlusIcon")
                        .resizable()
                        .frame(width: 13.0239, height: 13.0156)
                        .opacity(leading == .plusSpent ? 0.3 : 1)
                        .frame(width: 13.024, height: 29)
                        // The tap target is 44 across and the row's height, around the plus
                        .padding(.horizontal, 15.488) // Gap: the tap target's room beside the plus, no spacing token
                        .padding(.vertical, SpacingScale.spaceMd)
                        .contentShape(Rectangle())
                        .padding(.horizontal, -15.488) // Gap: the tap target's room beside the plus, no spacing token
                        .padding(.vertical, -SpacingScale.spaceMd)
                }
                .buttonStyle(.plain)
                .disabled(leading == .plusSpent)
                .accessibilityLabel(leading == .plusSpent ? "Attach, three at most" : "Attach")
            case .discard:
                Button(action: onLeading) {
                    Image("ChatFieldDiscard")
                        .frame(width: 20, height: 29)
                        .padding(SpacingScale.spaceMd)
                        .contentShape(Rectangle())
                        .padding(-SpacingScale.spaceMd)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Discard the recording")
            case .none:
                EmptyView()
            }
            if advisor {
                // 176:10865
                AgentFace(picture: "ChatFieldAdvisor", round: true)
                    .frame(width: 29, height: 29)
                    .accessibilityHidden(true)
            }
            words()
                .frame(maxWidth: .infinity, minHeight: 29, alignment: .leading)
            end()
        }
        .padding(.leading, 14) // Gap: 14 before the plus, no spacing token
        .padding(.trailing, 12) // Gap: 12 after the trailing end, no spacing token
        .padding(.vertical, 12) // Gap: 12 over and under the row, no spacing token
    }

    // MARK: With context (176:10180)

    /// A white card: the logo on its tile, 43 across, the name over a line about it, and a cross that lets it go
    private func contextCard(_ context: ChatFieldContext) -> some View {
        HStack(alignment: .center, spacing: SpacingScale.spaceMd) {
            FundHouseLogo(name: context.logo, side: 43, bordered: false, house: context.house)
                .overlay(RoundedRectangle(cornerRadius: 9.275, style: .continuous).strokeBorder(ColorScale.borderDefault, lineWidth: 0.59)) // Gap: the tile's 9.275 radius and 0.59 edge have no tokens
            VStack(alignment: .leading, spacing: 1) { // Gap: 1 under the name, no spacing token
                // Gap: GT Walsheim Rg 15/19, which has no text style
                GapText(context.title, family: .walsheim, medium: false, size: 15, lineHeight: 19, color: ColorScale.contentPrimary)
                    .lineLimit(1)
                // Gap: GT Walsheim Rg 14/17, which has no text style
                GapText(context.about, family: .walsheim, medium: false, size: 14, lineHeight: 17, color: ColorScale.contentTertiary)
                    .lineLimit(1)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            ChatInputRemove(label: "Remove \(context.title)", action: onRemoveContext)
        }
        .padding(13) // Gap: 13 inside the card, no spacing token
        .background(ColorScale.surfaceWidget)
        .clipShape(RoundedRectangle(cornerRadius: 15, style: .continuous)) // Gap: radius 15 has no radius token
        .overlay(RoundedRectangle(cornerRadius: 15, style: .continuous).strokeBorder(Color.black.opacity(0.05), lineWidth: 1)) // Gap: the card's edge, black 5% and 1 thick, has no tokens
        .shadow(color: Color.black.opacity(0.03), radius: 38, x: 0, y: 3) // Gap: 0 3 76 at 3%. ds-lint-ignore: no_raw_shadow
        .accessibilityElement(children: .contain)
    }

    // MARK: With attachments (144:1003)

    /// The pictures, then the files, 8 apart, 12 from the top and the sides. More than fit go off the trailing
    /// edge, under a fade, and are scrolled to (170:9177)
    private var attachmentsRow: some View {
        let all = ChatAttachment.inOrder(attachments)
        let across = all.reduce(0) { $0 + $1.width } + CGFloat(max(0, all.count - 1)) * 8 + 24
        return ScrollView(.horizontal, showsIndicators: false) {
            HStack(alignment: .top, spacing: 8) { // Gap: 8 between two attachments, no spacing token
                ForEach(all) { each in
                    attachment(each)
                        .transition(.scale(scale: 0.6).combined(with: .opacity))
                }
            }
            .padding(.top, 12) // Gap: 12 over the attachments, no spacing token
            .padding(.horizontal, 12) // Gap: 12 beside the attachments, no spacing token
        }
        .scrollBounceBehavior(.basedOnSize, axes: .horizontal)
        .overlay(alignment: .trailing) {
            if across > 346.6 {
                LinearGradient(colors: [ChatInputParts.ground.opacity(0), ChatInputParts.ground], startPoint: .leading, endPoint: .trailing)
                    .frame(width: 40)
                    .allowsHitTesting(false)
            }
        }
    }

    @ViewBuilder
    private func attachment(_ each: ChatAttachment) -> some View {
        switch each.kind {
        case .image(let from, let to):
            // 144:892: 64 square, the wash going down and across, ended at 71% of the way
            RoundedRectangle(cornerRadius: 14, style: .continuous) // Gap: radius 14 has no radius token
                .fill(LinearGradient(
                    stops: [.init(color: Color(hex: from), location: 0), .init(color: Color(hex: to), location: 0.714)], // Gap: a picture's wash is unbound
                    startPoint: .topLeading, endPoint: .bottomTrailing
                ))
                .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(Color.black.opacity(0.06), lineWidth: 1)) // Gap: a picture's edge, black 6% and 1 thick, has no tokens
                .frame(width: 64, height: 64)
                .overlay(alignment: .topLeading) {
                    ChatInputRemove(label: "Remove the picture") { onRemoveAttachment(each) }
                        .offset(x: 49, y: -7)
                }
                .accessibilityLabel("Picture")
        case .file(let name, let about):
            // 144:896: 168 × 64, a dark tile with the file mark, the name over its kind and size
            HStack(alignment: .center, spacing: 10) { // Gap: 10 from the tile to the name, no spacing token
                Image("ChatFieldFile")
                    .frame(width: 36, height: 36)
                    .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(ChatInputParts.dark)) // Gap: radius 10 has no radius token
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 1) { // Gap: 1 under the name, no spacing token
                    // Gap: GT Walsheim Md 14/18 (the frame's is Outfit Md), which has no text style
                    GapText(name, family: .walsheim, medium: true, size: 14, lineHeight: 18, color: ChatInputParts.typed)
                        .lineLimit(1)
                    // Gap: GT Walsheim Rg 12/16 (the frame's is Outfit), which has no text style
                    GapText(about, family: .walsheim, medium: false, size: 12, lineHeight: 16, color: ChatInputParts.quiet)
                        .lineLimit(1)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.leading, 10) // Gap: 10 before the tile, no spacing token
            .padding(.trailing, 12) // Gap: 12 after the name, no spacing token
            .frame(width: 168, height: 64)
            .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(ColorScale.surfaceWidget)) // Gap: radius 14 has no radius token
            .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(Color.black.opacity(0.1), lineWidth: 1)) // Gap: a file's edge, black 10% and 1 thick, has no tokens
            .overlay(alignment: .topLeading) {
                ChatInputRemove(label: "Remove \(name)") { onRemoveAttachment(each) }
                    .offset(x: 153, y: -7)
            }
            .accessibilityElement(children: .contain)
        }
    }

    // MARK: Voice hint (144:976)

    /// "Hold to record" on a dark pill, with a caret under it, 14 in from the pill's trailing end
    private var tooltip: some View {
        VStack(alignment: .trailing, spacing: 0) {
            // Gap: GT Walsheim Md 13/17 (the frame's is Outfit Md), which has no text style
            GapText("Hold to record", family: .walsheim, medium: true, size: 13, lineHeight: 17, color: ColorScale.contentOnColor)
                .fixedSize()
                .padding(.horizontal, 10) // Gap: 10 beside the words, no spacing token
                .padding(.vertical, 6) // Gap: 6 over and under the words, no spacing token
                .background(RoundedRectangle(cornerRadius: 10, style: .continuous).fill(ChatInputParts.dark)) // Gap: radius 10 has no radius token
            Path { path in
                path.move(to: .zero)
                path.addLine(to: CGPoint(x: 12, y: 0))
                path.addLine(to: CGPoint(x: 6, y: 6))
                path.closeSubpath()
            }
            .fill(ChatInputParts.dark)
            .frame(width: 12, height: 6)
            .padding(.trailing, 14) // Gap: the caret is 14 in from the pill's end, no spacing token
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// 144:952: the field's highlight, a band 5 deep along the top and along the foot, 2 inside the field's edge, and
/// nothing down the sides: the room between a rounded shape and the same one 5 shorter at each end
struct ChatInputHighlight: Shape {
    let radius: CGFloat

    func path(in rect: CGRect) -> Path {
        let outer = CGRect(x: rect.minX, y: rect.minY + 2, width: rect.width - 1, height: rect.height - 4)
        let round = min(radius, outer.height / 2)
        var path = Path(roundedRect: outer, cornerSize: CGSize(width: round, height: round), style: .circular)
        path.addRoundedRect(in: outer.insetBy(dx: 0, dy: 5), cornerSize: CGSize(width: round, height: max(0, round - 5)), style: .circular)
        return path
    }
}

/// 144:893, 176:10187: the cross that removes a context or an attachment, a white round 20 across with a faint
/// edge and a faint shadow
private struct ChatInputRemove: View {
    let label: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Circle()
                .fill(ColorScale.surfaceWidget)
                .overlay(Circle().strokeBorder(Color.black.opacity(0.12), lineWidth: 1.5).padding(-0.75)) // Gap: the cross's edge, black 12% and 1.5 thick about the round's rim, has no tokens
                .frame(width: 18.5, height: 18.5)
                .shadow(color: Color.black.opacity(0.06), radius: 4, x: 0, y: 2) // Gap: 0 2 8 at 6%. ds-lint-ignore: no_raw_shadow
                .overlay {
                    Path { path in
                        path.move(to: CGPoint(x: 7.2, y: 7.2))
                        path.addLine(to: CGPoint(x: 12.8, y: 12.8))
                        path.move(to: CGPoint(x: 12.8, y: 7.2))
                        path.addLine(to: CGPoint(x: 7.2, y: 12.8))
                    }
                    .stroke(Color.black, style: StrokeStyle(lineWidth: 1.5, lineCap: .round)) // Gap: the cross is black and 1.5 thick, which have no tokens
                    .frame(width: 20, height: 20)
                }
                .frame(width: 20, height: 20)
                // The tap target is 36 across, around the cross
                .padding(SpacingScale.spaceSm + 1) // Gap: the tap target's room around the cross, no spacing token
                .contentShape(Rectangle())
                .padding(-(SpacingScale.spaceSm + 1)) // Gap: the tap target's room around the cross, no spacing token
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
    }
}

/// The round thing at the field's trailing end, 29 across: the voice mark, the send arrow, the stop, or the
/// recording mark on its halo, which is 47 across and overhangs the 29
struct ChatInputEnd: View {
    let kind: ChatInputParts.End

    var body: some View {
        // All four are here, and the one it is shows: one that came and went by its identity took what is laid
        // over it (the press) with it
        ZStack {
            mark("ChatFieldVoice", .voice)
            mark("ChatFieldSend", .send)
            mark("ChatFieldStop", .stop)
            mark("ChatFieldRecording", .recording)
        }
        .frame(width: 29, height: 29)
    }

    private func mark(_ name: String, _ its: ChatInputParts.End) -> some View {
        Image(name)
            .scaleEffect(kind == its ? 1 : 0.6)
            .opacity(kind == its ? 1 : 0)
    }
}

/// A waveform: bars 3 across and 2 apart, as tall as they are given
struct ChatInputWaveform: View {
    let bars: [CGFloat]

    var body: some View {
        HStack(alignment: .center, spacing: SpacingScale.space2xs) {
            ForEach(Array(bars.enumerated()), id: \.offset) { _, tall in
                RoundedRectangle(cornerRadius: 1.5, style: .circular) // Gap: radius 1.5 has no radius token
                    .fill(ChatInputParts.typed)
                    .frame(width: 3, height: tall)
            }
        }
        .accessibilityHidden(true)
    }
}

/// 144:985: what the field says while it records: the dot, the time so far, the waveform, and "Slide to cancel"
struct ChatInputRecording: View {
    let seconds: Int
    let bars: [CGFloat]

    var body: some View {
        HStack(alignment: .center, spacing: 10) { // Gap: 10 between the recording's parts, no spacing token
            Circle()
                .fill(ChatInputParts.live)
                .frame(width: 8, height: 8)
            // Gap: GT Walsheim Md 17/23 (the frame's is Outfit Md), which has no text style
            GapText(ChatInputParts.clock(seconds), family: .walsheim, medium: true, size: 17, lineHeight: 23, color: ChatInputParts.typed)
                .fixedSize()
                .contentTransition(.numericText())
            ChatInputWaveform(bars: bars)
                .frame(height: 23)
            Spacer(minLength: 0)
            HStack(alignment: .center, spacing: 3) { // Gap: 3 from the chevron to the words, no spacing token
                Path { path in
                    path.move(to: CGPoint(x: 6.5, y: 2))
                    path.addLine(to: CGPoint(x: 3.5, y: 5))
                    path.addLine(to: CGPoint(x: 6.5, y: 8))
                }
                .stroke(ChatInputParts.quiet, style: StrokeStyle(lineWidth: 1.4, lineCap: .round, lineJoin: .round)) // Gap: the chevron is 1.4 thick, not the hairline
                .frame(width: 10, height: 10)
                // Gap: GT Walsheim Rg 13/17 (the frame's is Outfit), which has no text style
                GapText("Slide to cancel", family: .walsheim, medium: false, size: 13, lineHeight: 17, color: ChatInputParts.quiet)
                    .fixedSize()
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Recording, \(seconds) seconds. Slide to cancel")
    }
}

/// 144:992: a recording that is ready: a play, its waveform, and its length
struct ChatInputRecorded: View {
    let seconds: Int
    var onPlay: () -> Void = {}

    var body: some View {
        HStack(alignment: .center, spacing: 10) { // Gap: 10 between the recording's parts, no spacing token
            Button(action: onPlay) {
                Image("ChatFieldPlay")
                    .frame(width: 29, height: 29)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Play the recording")
            ChatInputWaveform(bars: ChatInputParts.readyBars)
                .frame(height: 29)
            Spacer(minLength: 0)
            // Gap: GT Walsheim Rg 13/19 (the frame's is Outfit), which has no text style
            GapText(ChatInputParts.clock(seconds), family: .walsheim, medium: false, size: 13, lineHeight: 19, color: ChatInputParts.length)
                .fixedSize()
                .accessibilityLabel("\(seconds) seconds")
        }
    }
}

// MARK: - The live field

/// The field in the chat window. Typing in it, sending from it, stopping the agent, recording by holding the
/// voice mark, attaching with the plus (there being no picker drawn, the frames' own picture, file and picture,
/// one at a time) and letting a context go are all here; what is sent goes to `onSend`.
struct ChatInputField: View {
    /// What the field hands over when the arrow is tapped, or return pressed
    struct Sent: Equatable {
        var text = ""
        /// A recording's length, when it is one
        var voiceSeconds: Int? = nil
        var attachments: [ChatAttachment] = []
    }

    @Binding var text: String
    @Binding var focused: Bool
    /// The agent is thinking or answering
    var busy = false
    var context: ChatFieldContext? = nil
    var onRemoveContext: () -> Void = {}
    let onSend: (Sent) -> Void
    var onStop: () -> Void = {}

    private enum Voice: Equatable { case idle, recording(since: Date), ready(seconds: Int) }

    @State private var voice = Voice.idle
    @State private var hint = false
    @State private var attachments: [ChatAttachment] = []
    /// The words are over one line
    @State private var tall = false
    /// What the trailing end was when a finger came down on it, while the finger is down
    @State private var pressed: ChatInputParts.End?
    @State private var hold: DispatchWorkItem?
    @State private var hintGone: DispatchWorkItem?

    private static let change = Animation.spring(response: 0.34, dampingFraction: 0.86)
    /// How long the voice mark is held before it records, and how far to the leading side a slide cancels
    private static let holdFor: Double = 0.28
    private static let cancelAt: CGFloat = -90

    private var typed: Bool { !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty }
    private var recording: Bool { if case .recording = voice { true } else { false } }
    private var readySeconds: Int? { if case .ready(let seconds) = voice { seconds } else { nil } }
    private var endKind: ChatInputParts.End {
        ChatInputParts.end(typed: typed, busy: busy, recording: recording, ready: readySeconds != nil)
    }

    var body: some View {
        ChatInputLayout(
            leading: readySeconds != nil ? .discard : recording ? .none : attachments.count >= ChatAttachment.most ? .plusSpent : .plus,
            squared: tall || context != nil || !attachments.isEmpty,
            atFoot: tall,
            hint: hint,
            context: context,
            attachments: attachments,
            onLeading: leadingTapped,
            onRemoveContext: onRemoveContext,
            onRemoveAttachment: { gone in withAnimation(Self.change) { attachments.removeAll { $0.id == gone.id } } }
        ) {
            words
        } end: {
            ChatInputEnd(kind: endKind)
                // The tap target is 45 across, around the 29
                .padding(SpacingScale.spaceSm + 1) // Gap: the tap target's room around the trailing end, no spacing token
                .overlay { PressCatcher(onDown: pressDown, onMove: pressMoved, onUp: pressUp) }
                .padding(-(SpacingScale.spaceSm + 1)) // Gap: the tap target's room around the trailing end, no spacing token
                .accessibilityElement()
                .accessibilityAddTraits(.isButton)
                .accessibilityLabel(endLabel)
                .accessibilityAction { endActed() }
        }
        .animation(Self.change, value: endKind)
        .animation(Self.change, value: tall)
        .animation(Self.change, value: hint)
        .animation(Self.change, value: context)
    }

    private var endLabel: String {
        switch endKind {
        case .voice: "Hold to record"
        case .send: "Send"
        case .stop: "Stop"
        case .recording: "Recording"
        }
    }

    /// The words: what is typed, over the prompt while nothing is; or the recording, going or ready. The editor
    /// stays where it is under a recording, so the keyboard does
    @ViewBuilder
    private var words: some View {
        ZStack(alignment: .leading) {
            ChatFieldEditor(text: $text, focused: $focused, onSend: send)
                .onGeometryChange(for: Bool.self) { $0.size.height > 30 } action: { tall = $0 }
                .overlay(alignment: .leading) {
                    if text.isEmpty {
                        ChatInputParts.words("Start typing", typed: false)
                            .fixedSize()
                            .allowsHitTesting(false)
                    }
                }
                .padding(.vertical, 3) // Gap: 3 over and under the words, no spacing token
                .opacity(voice == .idle ? 1 : 0)
                .allowsHitTesting(voice == .idle)
                .accessibilityHidden(voice != .idle)
            if case .recording(let since) = voice {
                TimelineView(.periodic(from: since, by: 0.1)) { moment in
                    let gone = moment.date.timeIntervalSince(since)
                    ChatInputRecording(seconds: Int(gone), bars: Self.movingBars(at: gone))
                        .animation(.linear(duration: 0.1), value: Int(gone * 10))
                }
                .transition(.opacity)
            }
            if let readySeconds {
                ChatInputRecorded(seconds: readySeconds) { Haptics.tap() }
                    .transition(.opacity)
            }
        }
    }

    /// The waveform while recording: the frame's twelve bars, each rising and falling about its own height
    static func movingBars(at seconds: Double) -> [CGFloat] {
        ChatInputParts.recordingBars.enumerated().map { place, tall in
            let sway = sin(seconds * 7.3 + Double(place) * 1.9) * 0.32 + sin(seconds * 12.1 + Double(place) * 0.7) * 0.18
            return min(24, max(4, tall * (1 + sway)))
        }
    }

    // MARK: The plus

    private func leadingTapped() {
        if readySeconds != nil {
            // The bin: the recording is let go
            Haptics.tap()
            withAnimation(Self.change) { voice = .idle }
            return
        }
        guard attachments.count < ChatAttachment.most else { return }
        Haptics.tap()
        let next = ChatAttachment.samples[attachments.count % ChatAttachment.samples.count]
        withAnimation(Self.change) { attachments.append(ChatAttachment(kind: next)) }
    }

    // MARK: The trailing end

    /// A finger comes down on the trailing end. On the voice mark: let go at once, and the field says "Hold to
    /// record"; held, it records until let go, or until the finger slides far enough to the leading side, which
    /// cancels. On the arrow or the stop it is a tap. (The finger is followed by `PressCatcher`: a SwiftUI
    /// gesture is dropped, with no word of its end, when the field redraws to record.)
    private func pressDown() {
        pressed = endKind
        guard endKind == .voice else { return }
        let work = DispatchWorkItem { startRecording() }
        hold = work
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.holdFor, execute: work)
    }

    private func pressMoved(_ across: CGFloat) {
        if recording, across < Self.cancelAt { cancelRecording() }
    }

    private func pressUp() {
        hold?.cancel()
        hold = nil
        let was = pressed
        pressed = nil
        if recording {
            finishRecording()
        } else if was == .voice {
            showHint()
        } else if was == .send {
            send()
        } else if was == .stop {
            Haptics.tap()
            onStop()
        }
    }

    /// The trailing end, acted on without a finger (VoiceOver): the arrow sends, the stop stops
    private func endActed() {
        switch endKind {
        case .send: send()
        case .stop: onStop()
        case .voice: showHint()
        case .recording: break
        }
    }

    private func showHint() {
        Haptics.tap()
        hintGone?.cancel()
        hint = true
        let work = DispatchWorkItem { hint = false }
        hintGone = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.8, execute: work)
    }

    private func startRecording() {
        guard pressed == .voice, voice == .idle else { return }
        hintGone?.cancel()
        hint = false
        Haptics.lift()
        withAnimation(Self.change) { voice = .recording(since: Date()) }
    }

    /// Slid away: nothing is kept
    private func cancelRecording() {
        // The finger is still down, and its coming up is no longer anything
        pressed = .recording
        Haptics.settle()
        withAnimation(Self.change) { voice = .idle }
    }

    /// Let go: the recording is ready, unless it was let go at once
    private func finishRecording() {
        guard case .recording(let since) = voice else { return }
        let gone = Date().timeIntervalSince(since)
        guard gone >= 0.6 else {
            withAnimation(Self.change) { voice = .idle }
            return showHint()
        }
        Haptics.tabInner()
        withAnimation(Self.change) { voice = .ready(seconds: max(1, Int(gone.rounded()))) }
    }

    private func send() {
        if let readySeconds {
            onSend(Sent(voiceSeconds: readySeconds))
            withAnimation(Self.change) { voice = .idle }
            return
        }
        guard typed else { return }
        onSend(Sent(text: text.trimmingCharacters(in: .whitespacesAndNewlines), attachments: attachments))
        text = ""
        withAnimation(Self.change) { attachments = [] }
    }
}

private struct ChatFieldLiveKey: EnvironmentKey {
    static let defaultValue = true
}

extension EnvironmentValues {
    /// The chat's field can be touched: put out while something is drawn over it (the widgets, opened)
    var chatFieldLive: Bool {
        get { self[ChatFieldLiveKey.self] }
        set { self[ChatFieldLiveKey.self] = newValue }
    }
}

/// A finger down, moving and up on what it is laid over: where it came down, how far across it has gone since,
/// and its coming up (or being taken away by the system, which is the same here).
///
/// The recogniser is on the window, and the view laid over the trailing end takes no touches itself; it only
/// says where a touch must land. When the field redraws to record, SwiftUI takes that view out of its place and
/// puts it back: a recogniser on it lost the finger without a word, so the recording never ended, and a touch
/// that had landed on it was cancelled. `live` is put out while something is over the field (`\.chatFieldLive`),
/// since the window's recogniser can't tell.
private struct PressCatcher: UIViewRepresentable {
    let onDown: () -> Void
    let onMove: (CGFloat) -> Void
    let onUp: () -> Void

    func makeUIView(context: Context) -> Anchor {
        let view = Anchor()
        view.backgroundColor = .clear
        view.isUserInteractionEnabled = false
        view.coordinator = context.coordinator
        return view
    }

    func updateUIView(_ view: Anchor, context: Context) {
        context.coordinator.parent = self
        context.coordinator.live = context.environment.chatFieldLive
    }

    static func dismantleUIView(_ view: Anchor, coordinator: Coordinator) { coordinator.detach() }

    func makeCoordinator() -> Coordinator { Coordinator(parent: self) }

    /// The view over the trailing end: it only says where a touch must land, and which window it is in
    final class Anchor: UIView {
        weak var coordinator: Coordinator?

        override func didMoveToWindow() {
            super.didMoveToWindow()
            if let window { coordinator?.attach(to: window, anchor: self) }
        }
    }

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        var parent: PressCatcher
        var live = true
        private weak var anchor: UIView?
        private var press: UILongPressGestureRecognizer?
        private var from: CGFloat = 0

        init(parent: PressCatcher) { self.parent = parent }

        func attach(to window: UIWindow, anchor: UIView) {
            self.anchor = anchor
            guard press?.view !== window else { return }
            detach()
            let press = UILongPressGestureRecognizer(target: self, action: #selector(pressed(_:)))
            press.minimumPressDuration = 0
            press.allowableMovement = .greatestFiniteMagnitude
            press.cancelsTouchesInView = false
            press.delegate = self
            window.addGestureRecognizer(press)
            self.press = press
        }

        func detach() {
            if let press { press.view?.removeGestureRecognizer(press) }
            press = nil
        }

        func gestureRecognizer(_ recognizer: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
            guard live, let anchor, anchor.window != nil else { return false }
            return anchor.bounds.contains(touch.location(in: anchor))
        }

        func gestureRecognizer(_ recognizer: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool { true }

        @objc func pressed(_ press: UILongPressGestureRecognizer) {
            let across = press.location(in: nil).x
            switch press.state {
            case .began:
                from = across
                parent.onDown()
            case .changed:
                parent.onMove(across - from)
            case .ended, .cancelled, .failed:
                parent.onUp()
            default:
                break
            }
        }
    }
}

/// The field's words: a UIKit text view, because SwiftUI's field lets go of the keyboard on return and the
/// keyboard is to stay up after a message is sent, and because the words go over lines (144:959). Return sends
/// and nothing else. It is as tall as its lines, 23 each, up to six; past that it scrolls. The keyboard goes
/// when `focused` is put out (the widget has come, the chat is left) or the chat is dragged down over it.
struct ChatFieldEditor: UIViewRepresentable {
    @Binding var text: String
    @Binding var focused: Bool
    let onSend: () -> Void

    private static let line: CGFloat = 23
    private static let lines: CGFloat = 6
    private static let font = UIFont(name: "GTWalsheimTrial-Rg", size: 17) ?? .systemFont(ofSize: 17)

    /// The words' look: on a 23 pt line, the face's own line and the rest between lines
    private static var look: [NSAttributedString.Key: Any] {
        let lines = NSMutableParagraphStyle()
        lines.lineSpacing = line - font.lineHeight
        return [.font: font, .foregroundColor: UIColor.black.withAlphaComponent(0.87), .paragraphStyle: lines]
    }

    func makeUIView(context: Context) -> UITextView {
        let view = UITextView()
        view.backgroundColor = .clear
        view.isScrollEnabled = false
        view.textContainer.lineFragmentPadding = 0
        // Half of what a 23 pt line has over the face's own, over the first line and under the last
        let room = max(0, (Self.line - Self.font.lineHeight) / 2)
        view.textContainerInset = UIEdgeInsets(top: room, left: 0, bottom: room, right: 0)
        view.font = Self.font
        view.typingAttributes = Self.look
        view.returnKeyType = .send
        view.accessibilityLabel = "Message"
        view.delegate = context.coordinator
        view.setContentHuggingPriority(.defaultLow, for: .horizontal)
        view.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        return view
    }

    func updateUIView(_ view: UITextView, context: Context) {
        let coordinator = context.coordinator
        coordinator.parent = self
        if view.text != text {
            view.attributedText = NSAttributedString(string: text, attributes: Self.look)
            view.typingAttributes = Self.look
        }
        guard focused != view.isFirstResponder else { return }
        // After this pass, since taking or leaving the keyboard reports back into `focused`
        DispatchQueue.main.async {
            let wanted = coordinator.parent.focused
            guard wanted != view.isFirstResponder else { return }
            if wanted { view.becomeFirstResponder() } else { view.resignFirstResponder() }
        }
    }

    func sizeThatFits(_ proposal: ProposedViewSize, uiView view: UITextView, context: Context) -> CGSize? {
        guard let width = proposal.width, width.isFinite, width > 0 else { return nil }
        let wanted = view.sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude)).height
        let most = Self.line * Self.lines
        let scrolls = wanted > most + 0.5
        if view.isScrollEnabled != scrolls { view.isScrollEnabled = scrolls }
        return CGSize(width: width, height: min(max(wanted, Self.line), most))
    }

    func makeCoordinator() -> Coordinator { Coordinator(parent: self) }

    final class Coordinator: NSObject, UITextViewDelegate {
        var parent: ChatFieldEditor
        init(parent: ChatFieldEditor) { self.parent = parent }

        func textViewDidChange(_ view: UITextView) {
            view.typingAttributes = ChatFieldEditor.look
            parent.text = view.text ?? ""
        }

        func textViewDidBeginEditing(_ view: UITextView) { if !parent.focused { parent.focused = true } }
        func textViewDidEndEditing(_ view: UITextView) { if parent.focused { parent.focused = false } }

        /// Return sends; the field keeps the keyboard
        func textView(_ view: UITextView, shouldChangeTextIn range: NSRange, replacementText text: String) -> Bool {
            guard text == "\n" else { return true }
            parent.onSend()
            return false
        }
    }
}

// MARK: - All its states

/// The component's fifteen states, as the frame has them and with the frame's own words (`-chatField`). Nothing
/// in them does anything: the live field is `ChatInputField`.
struct ChatInputStates: View {
    private static let context = ChatFieldContext(logo: "ChatFieldContextLogo", house: "HSBC Mutual Fund", title: "HSBC fund meta data", about: "Total worth, XIRR, Expense ratio")
    private static let long = "I started a SIP in Parag Parikh Flexi Cap last month but the units have not shown up in my portfolio yet. Can you check what happened and tell me when they will reflect?"

    private static func attached(_ kinds: [ChatAttachment.Kind]) -> [ChatAttachment] { kinds.map { ChatAttachment(kind: $0) } }

    var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: SpacingScale.spaceXl) {
                state("Default") { plain("Start typing", typed: false, end: .voice) }
                state("Typing") { plain("How is my SIP doing?", typed: true, end: .send) }
                state("Typing expanded") {
                    ChatInputLayout(squared: true, atFoot: true) {
                        ChatInputParts.words(Self.long, typed: true)
                            .fixedSize(horizontal: false, vertical: true)
                            .padding(.vertical, 3) // Gap: 3 over and under the words, no spacing token
                    } end: { ChatInputEnd(kind: .send) }
                }
                state("Agent responding") { plain("Start typing", typed: false, end: .stop) }
                state("Agent thinking") { plain("Start typing", typed: false, end: .stop) }
                state("Agent thinking typing") { plain("Also compare it with Nifty 50", typed: true, end: .send) }
                state("Voice hint") {
                    ChatInputLayout(hint: true) { Self.line("Start typing", typed: false) } end: { ChatInputEnd(kind: .voice) }
                        .padding(.top, SpacingScale.spaceXl)
                }
                state("Voice recording") {
                    ChatInputLayout(leading: .none) {
                        ChatInputRecording(seconds: 7, bars: ChatInputParts.recordingBars)
                    } end: { ChatInputEnd(kind: .recording) }
                }
                state("Voice ready") {
                    ChatInputLayout(leading: .discard) { ChatInputRecorded(seconds: 12) } end: { ChatInputEnd(kind: .send) }
                }
                state("With context") {
                    ChatInputLayout(squared: true, context: Self.context) { Self.line("Start typing", typed: false) } end: { ChatInputEnd(kind: .voice) }
                }
                state("With attachments") { attachments([ChatAttachment.coral, ChatAttachment.statement], spent: false) }
                state("Attachments max") { attachments([ChatAttachment.coral, ChatAttachment.teal, ChatAttachment.statement], spent: true) }
                state("Attachments max images") { attachments([ChatAttachment.coral, ChatAttachment.teal, ChatAttachment.violet], spent: true) }
                state("Attachments max documents") { attachments([ChatAttachment.statement, ChatAttachment.holdings, ChatAttachment.taxReport], spent: true) }
                state("Agent entrypoint") {
                    ChatInputLayout(advisor: true) { Self.line("Ask your advisor", typed: false) } end: { ChatInputEnd(kind: .voice) }
                }
            }
            .padding(.vertical, SpacingScale.spaceXl)
            .frame(maxWidth: .infinity)
        }
        .background(ColorScale.surfaceWidget.ignoresSafeArea())
    }

    private static func line(_ string: String, typed: Bool) -> some View {
        ChatInputParts.words(string, typed: typed)
            .fixedSize()
            .padding(.vertical, 3) // Gap: 3 over and under the words, no spacing token
    }

    private func plain(_ string: String, typed: Bool, end: ChatInputParts.End) -> some View {
        ChatInputLayout { Self.line(string, typed: typed) } end: { ChatInputEnd(kind: end) }
    }

    private func attachments(_ kinds: [ChatAttachment.Kind], spent: Bool) -> some View {
        ChatInputLayout(leading: spent ? .plusSpent : .plus, squared: true, attachments: Self.attached(kinds)) {
            Self.line("Can you check this?", typed: true)
        } end: { ChatInputEnd(kind: .send) }
    }

    private func state(_ name: String, @ViewBuilder _ field: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: SpacingScale.spaceSm) {
            DsText(name, variant: .p5, color: .contentTertiary)
            field()
        }
        .frame(width: 348, alignment: .leading)
    }
}

#Preview {
    ChatInputStates()
}
