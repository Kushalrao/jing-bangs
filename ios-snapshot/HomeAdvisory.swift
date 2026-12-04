import SwiftUI

/// One thing the advisor suggests doing, as a card on the homepage
struct AdvisoryAction: Identifiable, Equatable {
    let id: String
    /// The card's picture, and how wide it is drawn: each drawing has a different amount of air around its object
    let art: String
    let artWidth: CGFloat
    let title: String
    let line: String
    /// What the card's button says; a card that only reports has none
    var button: String? = nil
    /// How far something the advisor is doing has got, 0 to 1: the card has a bar for it where the button would be
    var progress: Double? = nil

    /// No frame draws these yet: the three are samples, in the app's own areas. The first reports on the
    /// portfolio's analysis, which is under way, and has a bar in place of a button
    static let all: [AdvisoryAction] = [
        AdvisoryAction(id: "analysis", art: "HomePlant", artWidth: 196, title: "Portfolio analysis in progress",
                       line: "Your advisor is going through the funds you hold. You’ll hear as soon as it’s done.", progress: 0.64),
        AdvisoryAction(id: "cover", art: "HomeUmbrella", artWidth: 116, title: "Check your life cover",
                       line: "See whether your cover is enough for the people who depend on you.", button: "Check cover"),
        AdvisoryAction(id: "deposits", art: "HomeBank", artWidth: 310, title: "Compare fixed deposit rates",
                       line: "Some banks pay more than yours for the same term. See what your deposits could earn.", button: "Compare"),
    ]
}

/// The homepage's advisory actions, in the place its pinned widgets had: a column of cards, each with a picture, a
/// title, a line on why, a button and a cross at its top trailing corner. The cross puts the card away and the
/// ones under it close up. The buttons do nothing yet: no frame says what each opens. A card that reports on
/// something under way (the portfolio's analysis) has a bar in the button's place, which fills to where the work
/// has got as the page comes up, and stays there.
struct AdvisoryActions: View {
    @Binding var actions: [AdvisoryAction]

    /// A card going, and what is under it closing up
    static let settle = Animation.spring(response: 0.42, dampingFraction: 0.86)

    var body: some View {
        Stack(gap: .spaceLg) {
            ForEach(actions) { each in
                AdvisoryActionCard(action: each) {
                    Haptics.tap()
                    withAnimation(Self.settle) { actions.removeAll { $0 == each } }
                }
                .transition(.opacity.combined(with: .scale(scale: 0.96)))
            }
        }
    }
}

private struct AdvisoryActionCard: View {
    let action: AdvisoryAction
    let onClose: () -> Void

    var body: some View {
        Surface(surface: .surfaceWidget, radius: .radius27, border: .borderSubtle) {
            Stack(direction: .horizontal, gap: .spaceLg, padding: .spaceXl, alignment: .center) {
                Image(action.art)
                    .resizable()
                    .scaledToFit()
                    .frame(width: action.artWidth)
                    .frame(width: 72, height: 72)
                    .allowsHitTesting(false)
                    .accessibilityHidden(true)
                Stack(gap: .space2xs, alignment: .leading) {
                    DsText(action.title, variant: .h6)
                        .fixedSize(horizontal: false, vertical: true)
                        // Clear of the cross
                        .padding(.trailing, SpacingScale.spaceXl)
                    DsText(action.line, variant: .p4, color: .contentSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                    if let progress = action.progress {
                        AdvisoryProgress(progress: progress)
                            .padding(.top, SpacingScale.spaceMdLg)
                            .padding(.bottom, SpacingScale.spaceXs)
                    }
                    if let button = action.button {
                        Button {
                            Haptics.tap()
                        } label: {
                            Surface(surface: .surfaceInverse, shape: .capsule, shadow: .none) {
                                Stack(paddingHorizontal: .spaceLg, paddingVertical: .spaceSm) {
                                    DsText(button, variant: .p4, color: .contentOnColor)
                                        .fixedSize()
                                }
                            }
                        }
                        .buttonStyle(.plain)
                        .padding(.top, SpacingScale.spaceMd)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .overlay(alignment: .topTrailing) {
                // The cross on its pale round, 27 across, 13 in from the top and the trailing edge; its tap target is 44
                Button(action: onClose) {
                    Image("MFRegularClose")
                        .frame(width: 44, height: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .padding(.top, 4.5) // Gap: the 44 pt tap target puts the 27 pt round 13 from the top, no spacing token
                .padding(.trailing, 4.5) // Gap: and 13 from the trailing edge, no spacing token
                .accessibilityLabel("Dismiss")
            }
        }
        .accessibilityElement(children: .contain)
    }
}

/// How far the advisor has got, as a bar and a figure: the bar fills from nothing to its place as the card comes up
private struct AdvisoryProgress: View {
    /// 0 to 1
    let progress: Double

    /// How much of the bar is filled so far
    @State private var filled: Double = 0

    private var percent: Int { Int((progress * 100).rounded()) }

    var body: some View {
        Stack(direction: .horizontal, gap: .spaceMdLg, alignment: .center) {
            GeometryReader { bar in
                Capsule()
                    .fill(ColorScale.surfaceSunken2)
                    .overlay(alignment: .leading) {
                        Capsule()
                            .fill(ColorScale.surfaceInverse)
                            .frame(width: max(bar.size.height, bar.size.width * filled))
                    }
            }
            .frame(height: 7)
            DsText("\(percent)%", variant: .p4)
                .fixedSize()
        }
        .onAppear {
            withAnimation(.easeOut(duration: 1.1).delay(0.3)) { filled = progress }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Progress")
        .accessibilityValue("\(percent) percent")
    }
}
