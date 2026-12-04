import SwiftUI

/// The chat window's header (Figma `JhfhiW0p34yxOi0tseCiNE` node 10:946, on the window 10:655), 63 tall under
/// the status bar: a round back button, and a pill with the advisor's picture, the chat's name ("Starting Liquid
/// funds"; "New chat" for one with nothing said in it yet) and two squares, one over the other, at its trailing
/// end.
///
/// The squares stand for the widgets the chat has so far, which no frame draws: there are none until the agent
/// sends a widget, the first comes with the first widget, and every widget after it brings one more, of one more
/// colour, onto the pile, turning a little as it lands. A tap on them opens the widgets out of them over the chat (`onWidgets`); while
/// those are open the squares are not drawn, since they have become them.
struct ChatHeader: View {
    let title: String
    /// How many widgets the chat has so far
    var widgets = 0
    /// The widgets are open over the chat
    var widgetsOpen = false
    /// A tap on the squares
    var onWidgets: () -> Void = {}
    /// Where the squares are on the screen, for what opens out of them
    var onSquaresPlaced: (CGRect) -> Void = { _ in }
    let onBack: () -> Void

    /// The squares' colours, in the order they come: the frame's two (10:1025), then four more that no frame
    /// draws, and round again
    static let squareHues: [UInt32] = [0x0084AD, 0x00AD93, 0xF2A93B, 0xE8604C, 0x7B61D9, 0x3FB950]
    static func hue(at place: Int) -> Color { Color(hex: squareHues[place % squareHues.count]) } // Gap: the squares' colours are unbound

    /// How a square lies on the pile: how far round, and how far across and down. The first two are the frame's;
    /// the later ones go round the same four ways, each showing a little of those under it
    static func lie(at place: Int) -> (turn: Double, x: CGFloat, y: CGFloat) {
        switch place {
        case 0: return (0, 0, 0)
        case 1: return (3, 3.998, 1.998)
        default:
            let ways: [(Double, CGFloat, CGFloat)] = [(-5, 1.4, 2.9), (7, 4.2, 0.5), (-2, 0.5, 1.2), (4, 3.4, 2.6)]
            let way = ways[(place - 2) % ways.count]
            return (way.0, way.1, way.2)
        }
    }

    // A moment after the widget itself has landed in the chat, and with some give, so the turn is seen settling
    private static let landing = Animation.spring(response: 0.55, dampingFraction: 0.58).delay(0.3)

    private static let barShadow = Color.black.opacity(0.08) // Gap: black 8%, the header's shadow, is unbound

    var body: some View {
        HStack(spacing: 12) { // Gap: 12 from the button to the pill, no spacing token
            // 10:947: the button, 45 across. Its drawing carries its own soft shadow, 237.3 around the 45, with
            // the round 3.7 above the drawing's middle; the tap target is the header's own height
            Button {
                Haptics.tap()
                onBack()
            } label: {
                Image("ChatBack")
                    .resizable()
                    .frame(width: 237.302, height: 237.302)
                    .offset(y: 3.698)
                    .allowsHitTesting(false)
                    .frame(width: 45, height: 57)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Back")
            pill
        }
        .padding(.horizontal, SpacingScale.spaceMdLg)
        .frame(height: 63)
        .shadow(color: Self.barShadow, radius: 25, x: 0, y: 4) // Gap: 0 4 50 at 8%, Shadow/1's shape at a stronger tint. ds-lint-ignore: no_raw_shadow
    }

    /// 10:949: the pill, 57 tall, as wide as the header leaves it (307 of the frame's 390)
    private var pill: some View {
        Surface(surface: .surfaceWidget, radius: .radius35, border: .borderSubtle, shadow: .none) {
            HStack(spacing: 14) { // Gap: 14 from the picture to the name, no spacing token
                // 10:954
                AgentFace(picture: "ChatTitleAvatar")
                    .frame(width: 43, height: 43)
                    .accessibilityHidden(true)
                // 10:951. Gap: P3 on the 23 pt line this file gives it (the token's line is 25)
                GapText(title, family: .walsheim, medium: false, size: 17, lineHeight: 23, color: ColorScale.contentPrimary)
                    .lineLimit(1)
                    .accessibilityAddTraits(.isHeader)
                    // A new chat is named once something is sent in it: the name comes in place of "New chat"
                    .id(title)
                    .transition(.blurReplace)
                Spacer(minLength: 0)
                squares
            }
            .padding(.leading, 8) // Gap: 8 before the picture, no spacing token
            .padding(.trailing, 16.31) // Gap: 16.31 after the squares, no spacing token
            .frame(height: 57)
        }
    }

    /// 10:1025: a square 27 across, and a second over it, 3 degrees round and a little down and across. There is
    /// one for every widget the chat has, each of the next colour (`squareHues`) and lying a little differently on
    /// those under it (`squareLies`): the first grows in; every later one comes down onto the pile from 19 degrees
    /// the other way round, and settles
    private var squares: some View {
        Button {
            onWidgets()
        } label: {
            ZStack(alignment: .topLeading) {
                ForEach(0..<max(0, widgets), id: \.self) { place in
                    let lie = Self.lie(at: place)
                    RoundedRectangle(cornerRadius: 5, style: .continuous) // Gap: radius 5 has no radius token
                        .fill(Self.hue(at: place))
                        .frame(width: 27, height: 27)
                        .rotationEffect(.degrees(lie.turn))
                        .offset(x: lie.x, y: lie.y)
                        .transition(.asymmetric(
                            insertion: .modifier(
                                active: SquareLanding(first: place == 0, landed: false),
                                identity: SquareLanding(first: place == 0, landed: true)
                            ),
                            removal: .opacity
                        ))
                }
            }
            .frame(width: 31.688, height: 29.688, alignment: .topLeading)
            .animation(Self.landing, value: widgets)
            .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { onSquaresPlaced($0) }
            // Gone at once when the widgets open out of them; back as the widgets close into them
            .opacity(widgetsOpen ? 0 : 1)
            .animation(widgetsOpen ? .easeOut(duration: 0.12) : .easeIn(duration: 0.18).delay(0.22), value: widgetsOpen)
            // The tap target is the pill's height and 44 across, around the squares
            .padding(.horizontal, 6.156) // Gap: the tap target's room beside the squares, no spacing token
            .frame(height: 57)
            .contentShape(Rectangle())
            .padding(.horizontal, -6.156) // Gap: the tap target's room beside the squares, no spacing token
        }
        .buttonStyle(.plain)
        .allowsHitTesting(widgets > 0)
        .accessibilityHidden(widgets <= 0)
        .accessibilityLabel(widgetsOpen ? "Close the widgets" : "Widgets in this chat, \(widgets)")
    }
}

/// A square coming onto the pile: the first grows from small; a later one comes down turned 19 degrees back, a
/// little small and a little above where it lands
private struct SquareLanding: ViewModifier {
    let first: Bool
    let landed: Bool

    func body(content: Content) -> some View {
        content
            .rotationEffect(.degrees(landed || first ? 0 : -19))
            .scaleEffect(landed ? 1 : (first ? 0.4 : 0.6))
            .offset(y: landed || first ? 0 : -7)
            .opacity(landed ? 1 : 0)
    }
}
