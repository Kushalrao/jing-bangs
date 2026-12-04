import SwiftUI

/// Figma "iPhone 14 Plus - 579" (232:18617, file `sub7vIn6sMBlHb4SIWHyek`): what is held of one fund, the page a
/// tap on a fund of the portfolio's opens (`MutualFundPortfolioView`). A back button and "Investment details /
/// All Folios" stay at the top. Under them a card: the fund (its house's logo, its name with "Direct Growth", what
/// kind it is, its rating), then what is held of it, what was put in and the gain, and "View all details". Then
/// "Orders" over a card, empty in the frame. At the foot, the advisor's "Ask" and what she says to do with the
/// fund: "Hold fund".
///
/// The page is pushed in over the mutual funds page, its foot with it. The frame draws one fund (Kotak Nifty
/// Midcap 150 Momentum 50 Index Fund) with the portfolio's own three figures; here each fund has its own: what
/// its row says it is worth and how that has moved, and from those what was put in and the gain
/// (`Holding.invested`, a sample). The fund's kind is its row's too.
///
/// The frame draws one state: "All Folios", "View all details", "Ask", "Hold fund" and the more button do not
/// respond yet.
struct MutualFundInvestmentView: View {
    let holding: MutualFundPortfolioView.Holding
    let onBack: () -> Void

    private static let barShadow = Color.black.opacity(0.08) // Gap: black 8%, the top bar's shadow, is Shadow/1 at a stronger tint
    private static let captionInk = Color.black.opacity(0.5) // Gap: black 50%, "Investment details", is unbound
    private static let gainInk = Color(hex: 0x3FD519) // Gap: utility-green/400 has no semantic token
    private static let lossInk = Color(hex: 0xF0453A) // Gap: utility-red/500 has no semantic token
    private static let detailsFill = Color(hex: 0xF5F5F5) // Gap: #F5F5F5, the "View all details" pill, is unbound
    private static let footTop = Color(hex: 0xF8F8F5, opacity: 0.4) // Gap: #F8F8F5 40%, the top of the foot's wash, is unbound
    private static let footWash = Color(hex: 0xF3F6F3) // Gap: #F3F6F3, the wash under the foot's pills, is unbound
    private static let pillFill = Color(hex: 0xF9F9F9) // Gap: #F9F9F9, the foot's pills, is unbound
    private static let pillLight = Color.white.opacity(0.63) // Gap: white 63%, the light along a pill's top and foot, is unbound
    private static let holdFill = Color(hex: 0x008EDA) // Gap: #008EDA, the round behind the hold mark, is unbound

    var body: some View {
        VStack(spacing: 0) {
            // Keeps the page from running up under the status bar as it scrolls
            Color.clear.frame(height: 1)
            ScrollView(showsIndicators: false) {
                VStack(alignment: .leading, spacing: 0) {
                    card
                        .padding(.horizontal, SpacingScale.spaceMdLg)
                        .padding(.top, 88) // Gap: the card starts 89 under the status bar, 19 under the top bar; no spacing token
                    // 235:18757. Gap: H4 on the 29 pt line this file gives it (the token's line is 35)
                    GapText("Orders", family: .walsheim, medium: true, size: 23, lineHeight: 29, color: ColorScale.contentTertiary)
                        .fixedSize()
                        .accessibilityAddTraits(.isHeader)
                        .padding(.leading, SpacingScale.spaceXl)
                        .padding(.top, 27) // Gap: 27 under the card, no spacing token
                    // 235:18756: empty in the frame
                    Surface(surface: .surfaceWidget, radius: .radius23) {
                        Color.clear.frame(height: 101)
                    }
                    .accessibilityHidden(true)
                    .padding(.horizontal, SpacingScale.spaceMdLg)
                    .padding(.top, 17) // Gap: 17 under "Orders", no spacing token
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                // Room to scroll the last card clear of the foot
                .padding(.bottom, SpacingScale.space10xl)
            }
        }
        .background(ColorScale.surfaceBase.ignoresSafeArea())
        .overlay(alignment: .top) {
            // No frame draws the page scrolled: it fades out into its ground as it goes up under the bar
            VStack(spacing: 0) {
                ColorScale.surfaceBase.frame(height: 40)
                LinearGradient(colors: [ColorScale.surfaceBase, ColorScale.surfaceBase.opacity(0)], startPoint: .top, endPoint: .bottom)
                    .frame(height: 30)
            }
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
        .overlay(alignment: .top) { bar }
        .overlay {
            VStack(spacing: 0) {
                Spacer(minLength: 0)
                foot
            }
            .ignoresSafeArea(edges: .bottom)
        }
        .preferredColorScheme(.light)
    }

    // MARK: The top bar

    /// 232:18619: the bar that stays at the top, 7 under the status bar: a round back button, 45 across, and a
    /// pill 57 tall that says whose details these are
    private var bar: some View {
        HStack(spacing: 12) { // Gap: 12 from the button to the pill, no spacing token
            // 232:18620: the category pages' back button at 45. The drawing carries its own soft shadow, 262 × 261
            // around its 54 × 53; its tap target is the pill's height.
            Button(action: {
                Haptics.tap()
                onBack()
            }) {
                Image("MFCatBack")
                    .resizable()
                    .frame(width: 262 * 45 / 54, height: 261 * 45 / 53)
                    .offset(y: 4 * 45 / 53)
                    .frame(width: 45, height: 57)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Back")
            // 232:18747
            Surface(surface: .surfaceWidget, shape: .capsule, border: .borderSubtle, shadow: .none) {
                VStack(alignment: .leading, spacing: 0) {
                    // Gap: Lb1 on the 17 pt line this file gives it (the token's line is 21), in an unbound ink
                    GapText("Investment details", family: .walsheim, medium: false, size: 13, lineHeight: 17, color: Self.captionInk)
                        .fixedSize()
                    // Gap: P3 on the 23 pt line the frame gives it (the token's line is 25)
                    GapText("All Folios", family: .walsheim, medium: false, size: 17, lineHeight: 23, color: ColorScale.contentPrimary)
                        .fixedSize()
                }
                .padding(.leading, 23) // Gap: 23 inside the pill, no spacing token
                .frame(maxWidth: .infinity, minHeight: 57, maxHeight: 57, alignment: .leading)
            }
            .shadow(color: Self.barShadow, radius: 25, x: 0, y: 4) // Gap: 0 4 50 at 8%, Shadow/1's shape at a stronger tint. ds-lint-ignore: no_raw_shadow
            .accessibilityElement(children: .combine)
        }
        .padding(.horizontal, SpacingScale.spaceMdLg)
        .padding(.top, 11) // Gap: the pill is 10 under the status bar, 3 inside the bar's 63; no spacing token
    }

    // MARK: The fund's card

    /// 232:18622: the fund and what is held of it, 426 tall with a name of three lines
    private var card: some View {
        let tone = MutualFundsHomeV2View.Tone(score: holding.score)
        let gained = holding.returns >= 0
        return Surface(surface: .surfaceWidget, radius: .radius23) {
            VStack(spacing: 0) {
                // 232:18623
                HStack(alignment: .top, spacing: SpacingScale.spaceLg) {
                    FundHouseLogo(name: MutualFundCatalogue.logos[holding.house] ?? "", side: 51, house: holding.house)
                    VStack(alignment: .leading, spacing: 0) {
                        // Gap: P3 on the 23 pt line the frame gives it (the token's line is 25)
                        GapText("\(holding.name) Direct Growth", family: .walsheim, medium: false, size: 17, lineHeight: 23, color: ColorScale.contentPrimary)
                            .fixedSize(horizontal: false, vertical: true)
                            .frame(width: 207, alignment: .leading)
                        // Gap: P5 on the 19 pt line this file gives it (the token's line is 21)
                        GapText(holding.kind, family: .walsheim, medium: false, size: 13, lineHeight: 19, color: ColorScale.contentTertiary)
                            .fixedSize()
                            .padding(.top, 1) // Gap: 1 under the name, no spacing token
                    }
                    .padding(.top, 4) // Gap: the name sits 4 down, no spacing token
                    Spacer(minLength: 0)
                    // 232:18629: its rating, the figure and one dot
                    Stack(direction: .horizontal, gap: .spaceXs, alignment: .center) {
                        // Gap: Md 17/21 at 4% tracking has no text style
                        GapText(String(format: "%.1f", holding.score), family: .walsheim, medium: true, size: 17, lineHeight: 21, trackingPercent: 4, color: tone.ink)
                            .fixedSize()
                        Circle()
                            .fill(tone.dot)
                            .frame(width: 15, height: 15)
                    }
                    .frame(height: 21)
                    .padding(.top, 6) // Gap: the rating sits 6 down, no spacing token
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("\(holding.name) Direct Growth, \(holding.kind), rated \(String(format: "%.1f", holding.score)) of 5")
                .accessibilityAddTraits(.isHeader)
                // 237:3751
                VStack(spacing: 23) { // Gap: 23 between a figure and a line, no spacing token
                    PortfolioFigure(name: "Current value", moved: (holding.moved, holding.up)) {
                        DsText(holding.worth, variant: .h5)
                    }
                    PortfolioFigureLine()
                    PortfolioFigure(name: "Invested") {
                        DsText(MutualFundPortfolioView.rupees(holding.invested), variant: .h5)
                    }
                    PortfolioFigureLine()
                    PortfolioFigure(name: "Total returns") {
                        // Gap: H5 in a utility colour with no content token
                        GapText(MutualFundPortfolioView.rupees(holding.returns), family: .walsheim, medium: true, size: 19, lineHeight: 27, color: gained ? Self.gainInk : Self.lossInk)
                    }
                }
                .padding(.top, SpacingScale.space6xl)
                // 237:3825
                HStack(spacing: SpacingScale.spaceMd) {
                    // Gap: Rg 13/21 is Lb1's size and line in the primary ink, as the frame sets it
                    GapText("View all details", family: .walsheim, medium: false, size: 13, lineHeight: 21, color: ColorScale.contentPrimary)
                        .fixedSize()
                    Image("MFInvestChevron")
                        .accessibilityHidden(true)
                }
                .padding(.horizontal, SpacingScale.spaceMdLg)
                .padding(.vertical, SpacingScale.spaceSm)
                .background(Capsule().fill(Self.detailsFill))
                .overlay { Surface(shape: .capsule, border: .borderStrong, shadow: .none) { Color.clear } }
                .padding(.top, 30) // Gap: 30 under the figures, no spacing token
            }
            .padding(.horizontal, 17) // Gap: 17 inside the card, no spacing token
            .padding(.top, 17) // Gap: 17 over the fund, no spacing token
            .padding(.bottom, 24) // Gap: 24 under the pill, no spacing token
        }
    }

    // MARK: The foot

    /// A pill of the foot (232:18640): its fill, its own soft shadow, and the light along its top and its foot
    private var pill: some View {
        Capsule()
            .fill(Self.pillFill)
            .shadow(color: Color.black.opacity(0.03), radius: 7.5, x: 0, y: 3) // Gap: the pill's own soft shadow, 0 3 15 at 3%, not a Shadow style. ds-lint-ignore: no_raw_shadow
            .overlay {
                Capsule()
                    .inset(by: 2)
                    .strokeBorder(Self.pillLight, lineWidth: 4) // Gap: the light is 4 pt, not the hairline
                    .mask(LinearGradient(stops: [.init(color: .black, location: 0), .init(color: .clear, location: 0.4), .init(color: .clear, location: 0.6), .init(color: .black, location: 1)], startPoint: .top, endPoint: .bottom)) // ds-lint-ignore: no_colour_literal (a mask's black and clear, not colours of the page)
            }
    }

    /// 232:18637: the foot, 125 tall with the home indicator's room: the page fades into a pale wash, and on it
    /// the advisor's "Ask", 117 across, and after it what she says to do with the fund, 230 across in the frame
    /// and as far as 13 short of the trailing edge here, with the more button at its end
    private var foot: some View {
        HStack(alignment: .center, spacing: SpacingScale.spaceMdLg) {
            // 232:18640
            ZStack(alignment: .leading) {
                pill
                // Her face is drawn 42.84 across around its 39
                AgentFace(picture: "MFDetailAvatar", face: 39 / 42.8361)
                    .frame(width: 42.8361, height: 42.8361)
                    .frame(width: 39, height: 39)
                    .padding(.leading, SpacingScale.spaceSm)
                    .accessibilityHidden(true)
                DsText("Ask", variant: .h6)
                    .fixedSize()
                    .padding(.leading, 56) // Gap: 56 inside the pill, no spacing token
            }
            .frame(width: 117, height: 53)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Ask your advisor")
            // 232:18704
            ZStack(alignment: .leading) {
                pill
                // 232:18708
                Circle()
                    .fill(Self.holdFill)
                    .frame(width: 33, height: 33)
                    .overlay {
                        Image(systemName: "stop.circle")
                            .font(.system(size: 20, weight: .medium)) // ds-lint-ignore: no_hand_set_type (an SF Symbol's size and weight)
                            .foregroundStyle(ColorScale.contentOnColor)
                    }
                    .padding(.leading, 11) // Gap: 11 inside the pill, no spacing token
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 0) {
                    DsText("Hold fund", variant: .h6)
                        .fixedSize()
                    // Gap: P5 on the 19 pt line this file gives it (the token's line is 21)
                    GapText("From advisor", family: .walsheim, medium: false, size: 13, lineHeight: 19, color: ColorScale.contentTertiary)
                        .fixedSize()
                }
                .padding(.leading, 59) // Gap: 59 inside the pill, no spacing token
                // 232:18711: the more button, 43 across; its drawing carries its shadow, 129 around its 53
                Image("MFDetailMore")
                    .resizable()
                    .frame(width: 129 * 43 / 53, height: 129 * 43 / 53)
                    .frame(width: 43, height: 43)
                    .frame(maxWidth: .infinity, alignment: .trailing)
                    .padding(.trailing, SpacingScale.spaceMd)
                    .accessibilityLabel("More")
                    .accessibilityAddTraits(.isButton)
            }
            .frame(height: 59)
            .frame(maxWidth: .infinity)
            .accessibilityElement(children: .combine)
        }
        .padding(.leading, 17) // Gap: 17 from the screen's edge, no spacing token
        .padding(.trailing, SpacingScale.spaceMdLg)
        // The pills' middle is 77.5 up from the foot of the screen
        .frame(height: 59)
        .padding(.bottom, 48) // Gap: the taller pill ends 48 up from the foot of the screen, no spacing token
        .frame(maxWidth: .infinity)
        .frame(height: 125, alignment: .bottom)
        .background {
            LinearGradient(colors: [Self.footTop, Self.footWash], startPoint: .top, endPoint: .bottom)
                .background(.ultraThinMaterial.opacity(0.9))
                .mask(LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .black, location: 0.35)], startPoint: .top, endPoint: .bottom)) // ds-lint-ignore: no_colour_literal (a mask's black and clear, not colours of the page)
        }
    }
}

#Preview {
    MutualFundInvestmentView(holding: MutualFundPortfolioView.holdings[2]) {}
}
