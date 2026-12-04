import SwiftUI

/// The top of the mutual funds explore page (Figma `sub7vIn6sMBlHb4SIWHyek` node 445:8118, 390 × 526 from the top
/// of the screen), under its search field: the fund page's dial (`FundDial.Still`, nine tenths of its size) on a
/// soft ground, "SEBI Registered Wealth Advisors", "Mutual Fund Ranks & Ratings are vetted by wealth advisors" over
/// three lines, and a black pill, "Learn more".
///
/// The dial is a picture here: the frame's rank 1 and score 3.7, with nothing to tap or turn. "Learn more" does
/// nothing yet: no frame draws what it opens.
///
/// The ground (`FundsHomeHeroGround`) is drawn behind the page, not in it, so that it goes up under the status
/// bar as the frame has it.
struct FundsHomeHero: View {
    /// How large the dial is drawn: 179.63 of its 200
    private static let dialScale: CGFloat = 179.635 / 200

    var body: some View {
        VStack(spacing: 0) {
            // 437:7139: the dial, 179.63 across, with a deeper shadow than it casts on a fund's page (0 1.79 17.15
            // at 28% here, which is 0 2 19.2 at the dial's own size)
            FundDial.Still(rank: "1", score: 3.7, cast: (0.28, 9.6))
                .scaleEffect(Self.dialScale)
                .frame(width: 200 * Self.dialScale, height: 200 * Self.dialScale)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("A fund's dial: rank 1, score 3.7 of 5")
            // 437:7519. P5, on the 19 pt line the frame gives it; the frame's is in Outfit, which the app does not
            // have
            DsText("SEBI Registered Wealth Advisors", variant: .p5, color: .contentPrimary)
                .fixedSize()
                .frame(height: 19)
                .padding(.top, 11.8) // Gap: 11.8 under the dial, no spacing token
            // 437:7136. Gap: Merriweather Medium 23/29 in the frame, which the app does not have; Reckless Medium
            // 23/29 here, which has no text style. Reckless is the narrower, so the lines are broken where the
            // frame's break
            GapText("Mutual Fund Ranks &\nRatings are vetted by\nwealth advisors", family: .reckless, medium: true, size: 23, lineHeight: 29, color: ColorScale.contentPrimary)
                .multilineTextAlignment(.center)
                .fixedSize()
                .frame(height: 87)
                .padding(.top, 5) // Gap: 5 under the line over it, no spacing token
                .accessibilityAddTraits(.isHeader)
            // 437:7526: "Learn more", 106 × 43
            Button {
                Haptics.tap()
            } label: {
                Surface(surface: .surfaceInverse, radius: .radius27, shadow: .token(.shadow1)) {
                    // P4 on the 21 pt line the frame gives it
                    DsText("Learn more", variant: .p4, color: .contentOnColor)
                        .fixedSize()
                        .frame(height: 21)
                        .padding(.horizontal, 15) // Gap: 15 inside the pill, no spacing token
                        .padding(.vertical, 11) // Gap: 11 over and under its words, no spacing token
                }
            }
            .buttonStyle(.plain)
            .padding(.top, 17.4) // Gap: 17.4 under the lines, no spacing token
        }
        .frame(maxWidth: .infinity)
    }
}

/// How far the explore page has been scrolled, kept apart from the page so that only its ground is drawn again as
/// it goes
@Observable final class FundsHomeScroll {
    var offset: CGFloat = 0
}

/// The ground of the explore page's top (437:7134, 437:7135): #FFEEE5 down to 526 under the top of the frame, and
/// on it a rounded block of #E6E6E6, 361 × 412, blurred until only a grey light is left of it. It is drawn from
/// the foot of the status bar, behind the page, and goes up and down with the page's scroll; over the status bar,
/// and over that when the page is pulled down, it is the same ground.
struct FundsHomeHeroGround: View {
    let scroll: FundsHomeScroll

    /// The frame's 526 less its 44 of status bar
    static let height: CGFloat = 482

    private static let ground = Color(hex: 0xFFEEE5) // Gap: #FFEEE5, the top's ground, is unbound
    private static let light = Color(hex: 0xE6E6E6) // Gap: #E6E6E6, the grey light on it, is unbound

    var body: some View {
        ZStack(alignment: .top) {
            Self.ground
                .frame(height: Self.height + 600)
                .offset(y: -600)
            // 437:7135: 15 from the sides, from 14 over the foot of the status bar, blurred by 34.5 (32 here comes
            // nearest the frame's picture)
            RoundedRectangle(cornerRadius: 34.552, style: .continuous) // Gap: radius 34.55 has no radius token
                .fill(Self.light)
                .padding(.horizontal, 15) // Gap: 15 from the screen's sides, no spacing token
                .frame(height: 412)
                .offset(y: -14)
                .blur(radius: 32)
        }
        .frame(height: Self.height, alignment: .top)
        // The frame cuts the ground, and the light's blur with it, at its foot
        .mask(alignment: .top) {
            Rectangle()
                .frame(height: Self.height + 600)
                .offset(y: -600)
        }
        .offset(y: -scroll.offset)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

#Preview {
    FundsHomeHero()
}
