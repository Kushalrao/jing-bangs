import SwiftUI

/// Figma "iPhone 14 Plus - 657" (900:3956, file `sub7vIn6sMBlHb4SIWHyek`, which took the place of 839:7301):
/// "Switch fund plan", the page that "Switch your fund" opens, on a fund's page (`FundSwitchAdvice`) and on the
/// portfolio's (`PortfolioSwitchCard`). A back button and the page's name stay at the top. Under them why, in
/// H3; the fund to sell on a card, "Sell" on a pale red tag, with what is held of it and "Sell Fund"; then, on
/// a sheet with the review's light, "Switch to" over the fund to buy on a card like it, with what to invest
/// and "Buy Fund", and well under it three rows that open: "Advisor comments" twice, as the frame writes it,
/// and "Exit load & tax implications". The page scrolls: it is taller than a screen.
///
/// The two cards are the advice's own two rows, carried over: each starts as its row, where the row is on the
/// page it came from, and goes to its place here while it grows from the row's 63 to the card's 192, what is
/// under the row coming in as it has room. The rest of the page comes in round them. Back is the same the other
/// way, from wherever the page is scrolled to. `move` is how far the two have travelled and `grow` how far they
/// have grown, on the pop-ups' springs (`MutualFundDetailView`), so the size goes just past and settles.
///
/// All of it is the frame's, as written, the same for every fund. The frame has no advisor: her field is at the
/// foot, as on the portfolio's page (`AdvisorField`), which the owner asked for, and each card and row is a
/// widget, held to lift it out with questions and swiped right to send it to her (`askable`). The back button,
/// the field and the widgets respond; the buttons on the cards and the three rows do not open anything yet,
/// there being no frame of what they open.
struct FundSwitchPlan: View {
    typealias Fund = FundSwitchPlanPage.Fund

    /// A card's height
    static let cardHeight = FundSwitchPlanPage.cardHeight

    /// Where the two rows are on the screen
    let sell: CGRect
    let buy: CGRect
    /// 0, the rows in their places on the page they are from, to 1, the page
    let move: CGFloat
    let grow: CGFloat
    /// The rows have an edge where they come from (the portfolio page's card), which the cards have not
    var edged = false
    let onBack: () -> Void

    var body: some View {
        FundSwitchPlanPage(sell: sell, buy: buy, move: move, grow: grow, edged: edged, onBack: onBack)
    }
}

/// The page itself, drawn at each step of its opening
struct FundSwitchPlanPage: View, Animatable {
    /// A fund of the two
    enum Fund {
        case sell, buy

        var word: String { self == .sell ? "Sell" : "Buy" }
        var ink: Color { self == .sell ? FundSwitchAdvice.sellInk : FundSwitchAdvice.buyInk }
        var logo: String { self == .sell ? "MFHomeKotak" : "MFHomeAdityaBirla" }
        var name: String { self == .sell ? "Kotak Pru Large Cap" : "Nippon Pru Large Cap" }
        /// What its pill says (900:4002, 900:3975)
        var action: String { self == .sell ? "Sell Fund" : "Buy Fund" }
        /// What its amount is: what is held of the fund to sell, what goes into the fund to buy (900:3999, 900:3972)
        var held: String { self == .sell ? "Current value" : "Invest" }
    }

    /// Where the two rows are on the screen
    let sell: CGRect
    let buy: CGRect
    /// 0, the rows in their places on the page they are from, to 1, the page
    var move: CGFloat
    var grow: CGFloat
    /// The rows have an edge where they come from (the portfolio page's card), which the cards have not
    var edged = false
    let onBack: () -> Void

    var animatableData: AnimatablePair<CGFloat, CGFloat> {
        get { AnimatablePair(move, grow) }
        set {
            move = newValue.first
            grow = newValue.second
        }
    }

    /// A card's height, and how far in from the screen's sides it and the rows are
    static let cardHeight: CGFloat = 192
    static let cardInset: CGFloat = 17

    private static let titleInk = Color.black // Gap: #000000, the bar's title, is unbound
    private static let edge = Color.black.opacity(0.18) // Gap: black 18%, the sheet's top edge, is unbound

    var body: some View {
        let shown = min(max(grow, 0), 1)
        // What the page has besides the two funds comes in once they are on their way
        let rest = min(max((shown - 0.3) / 0.5, 0), 1)
        return ZStack(alignment: .top) {
            // The page it is over is covered, and is not tapped through it
            ColorScale.surfaceBase
                .opacity(min(shown / 0.35, 1))
                .ignoresSafeArea()
                .contentShape(Rectangle())
                .onTapGesture {}
                .accessibilityHidden(true)
            ScrollView(showsIndicators: false) {
                VStack(spacing: 0) {
                    // 900:3987: H3 on the 35 pt line the frame gives it (the token's line is 39). Gap: Outfit SemiBold
                    // in the frame; GT Walsheim Medium here, its heaviest, and wider: the lines break where the
                    // frame's do, and are as wide as they come, where the frame sets them 310 across
                    GapText("Switch to a better\nperforming large cap", family: .walsheim, medium: true, size: 27, lineHeight: 35, color: ColorScale.contentPrimary)
                        .multilineTextAlignment(.center)
                        .fixedSize()
                        .accessibilityLabel("Switch to a better performing large cap")
                        .padding(.top, 90) // Gap: 90 under the status bar, no spacing token
                        .opacity(rest)
                    // 900:3988
                    card(.sell, from: sell, rest: rest, shown: shown)
                        .padding(.top, 30.5) // Gap: 30.5 under why, no spacing token
                    // 900:3957: the sheet, 20.5 under the card, and what is on it
                    VStack(spacing: 0) {
                        // 900:3976. Gap: Outfit Medium 23/29 in the frame (H4 on a 29 pt line); GT Walsheim Medium here
                        GapText("Switch to", family: .walsheim, medium: true, size: 23, lineHeight: 29, color: ColorScale.contentPrimary)
                            .fixedSize()
                            .padding(.top, 18) // Gap: 18 under the sheet's top, no spacing token
                            .accessibilityAddTraits(.isHeader)
                            .opacity(rest)
                        // 900:3962
                        card(.buy, from: buy, rest: rest, shown: shown)
                            .padding(.top, 27) // Gap: 27 under "Switch to", no spacing token
                        // 900:3977, 900:4072, 900:4075: the three rows that open, well under the card. The frame
                        // writes "Advisor comments" on two of them
                        VStack(spacing: 0) {
                            FundSwitchPlanRow(title: "Advisor comments")
                                .askable(.advisory(.sellComments))
                            FundSwitchPlanRow(title: "Advisor comments", quiet: true)
                                .askable(.advisory(.buyComments))
                                .padding(.top, 17) // Gap: 17 between the first two rows, no spacing token
                            FundSwitchPlanRow(title: "Exit load & tax implications", quiet: true)
                                .askable(.advisory(.exitLoad))
                                .padding(.top, SpacingScale.spaceMdLg)
                        }
                        .padding(.horizontal, Self.cardInset)
                        .padding(.top, 81) // Gap: 81 under the card, no spacing token
                        .opacity(rest)
                    }
                    .frame(maxWidth: .infinity)
                    // Room to scroll the last row clear of the advisor's field
                    .padding(.bottom, SpacingScale.space10xl)
                    .padding(.bottom, SpacingScale.spaceXl)
                    .background(alignment: .top) {
                        // As far down as the page is ever seen, however far it is pulled
                        sheet
                            .frame(height: 1600)
                            .offset(y: (1 - rest) * 40)
                            .opacity(rest)
                    }
                    .padding(.top, 20.5) // Gap: 20.5 under the card, no spacing token
                }
                .frame(maxWidth: .infinity)
            }
            // The two cards come in from where their rows are, which is outside the scroll's own room
            .scrollClipDisabled()
            // No frame draws the page scrolled: it goes up under its ground, behind the bar
            VStack(spacing: 0) {
                ColorScale.surfaceBase
                    .frame(height: 67)
                    .background(ColorScale.surfaceBase.ignoresSafeArea(edges: .top))
                LinearGradient(colors: [ColorScale.surfaceBase, ColorScale.surfaceBase.opacity(0)], startPoint: .top, endPoint: .bottom)
                    .frame(height: 20)
            }
            .opacity(rest)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
            bar
                .opacity(rest)
            // Behind the field, what scrolls under it is blurred, more the lower it is (`AdvisorFootBlur`): from 47
            // over the field down to the foot of the screen
            AdvisorFootBlur()
                .frame(height: 150)
                .frame(maxHeight: .infinity, alignment: .bottom)
                .ignoresSafeArea(edges: .bottom)
                .opacity(rest)
            // 900:4011: the advisor's field, without her picture here, its foot 55.6 over the screen's: 21.6 over the
            // home indicator's room
            AdvisorField(photo: false)
                .padding(.bottom, 21.6) // Gap: 21.6 over the home indicator's room, no spacing token
                .frame(maxHeight: .infinity, alignment: .bottom)
                .opacity(rest)
        }
        .accessibilityAddTraits(.isModal)
        .accessibilityAction(.escape, onBack)
    }

    /// A fund's card in its place on the page, 192 tall, and on its way there: the row's size and place at 0, the
    /// card's at 1. Its place is where the page has it now, scrolled or not
    private func card(_ fund: Fund, from: CGRect, rest: CGFloat, shown: CGFloat) -> some View {
        let shape = RoundedRectangle(cornerRadius: RadiusToken.radius23.value, style: .continuous)
        return GeometryReader { place in
            let to = place.frame(in: .global)
            FundSwitchPlanCard(fund: fund, rest: rest, named: shown)
                .frame(width: max(from.width + (to.width - from.width) * grow, 1),
                       height: max(from.height + (to.height - from.height) * grow, 1), alignment: .top)
                .clipShape(shape)
                .background {
                    // 839:7439: Shadow/2 under the card, which the row has none of
                    shape.fill(ColorScale.surfaceWidget).dsShadow(.shadow2).opacity(shown)
                    shape.fill(ColorScale.surfaceWidget)
                    if edged {
                        shape.strokeBorder(ColorScale.borderSubtle, lineWidth: 1) // Gap: a 1 pt edge, not the hairline
                            .opacity(1 - shown)
                    }
                }
                // A widget once it is in its place: held, or swiped to the advisor
                .askable(.advisory(fund == .sell ? .sellFund : .buyFund), enabled: shown >= 1)
                .offset(x: (from.minX - to.minX) * (1 - move), y: (from.minY - to.minY) * (1 - move))
        }
        .frame(height: Self.cardHeight)
        .padding(.horizontal, Self.cardInset)
        // Over the rows and the sheet, which it passes on its way
        .zIndex(1)
    }

    /// 839:7433: the bar, 67 tall under the status bar: the back button, 50 across, and the page's name
    private var bar: some View {
        ZStack {
            // 839:7436. Gap: Rg 19/25 has no text style (H5 is Medium, on a 27 pt line)
            GapText("Switch fund plan", family: .walsheim, medium: false, size: 19, lineHeight: 25, color: Self.titleInk)
                .fixedSize()
                .accessibilityAddTraits(.isHeader)
            // 839:7434: the category pages' back button at 49.9. The drawing carries its own soft shadow, 262 × 261
            // around its 54 × 53
            Button(action: {
                Haptics.tap()
                onBack()
            }) {
                Image("MFCatBack")
                    .resizable()
                    .frame(width: 262 * 49.925 / 54, height: 261 * 49 / 53)
                    .offset(y: 4 * 49 / 53)
                    .frame(width: 49.925, height: 49)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Back")
            .padding(.leading, SpacingScale.spaceMdLg)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .frame(height: 67)
    }

    /// 839:7328: the sheet the fund to buy is on: the review's light (`FundGlow`) under a line along its top
    private var sheet: some View {
        let outline = UnevenRoundedRectangle(topLeadingRadius: RadiusToken.radius27.value, topTrailingRadius: RadiusToken.radius27.value, style: .continuous)
        return ColorScale.surfaceBase
            .overlay(alignment: .top) {
                // The light is drawn 146 further down in the fund's page than it is in the sheet
                FundGlow(tint: .review)
                    .frame(height: 1000)
                    .offset(y: -146)
            }
            .clipShape(outline)
            .overlay(alignment: .top) {
                outline
                    .strokeBorder(Self.edge, lineWidth: 1) // Gap: a 1 pt edge, not the hairline
                    .frame(height: 54)
                    .mask(LinearGradient(stops: [.init(color: .black, location: 0), .init(color: .clear, location: 0.5)], startPoint: .top, endPoint: .bottom)) // ds-lint-ignore: no_colour_literal (a mask's black and clear, not colours of the page)
            }
            .accessibilityHidden(true)
    }
}

/// 872:18202, 872:18210, 872:18207: a row that opens, 59 tall on a white card with a hairline edge: its name and
/// a chevron pointing down. Nothing opens yet: no frame draws it open.
struct FundSwitchPlanRow: View {
    let title: String
    /// The chevron is in the secondary ink (900:4074, 900:4077), where the first row's is in the primary
    var quiet = false

    var body: some View {
        Surface(surface: .surfaceWidget, radius: .radius23, border: .borderSubtle, shadow: .none) {
            HStack(spacing: 0) {
                // P4 on the 21 pt line the frame gives it (the token's line is 23). Gap: Outfit in the frame; GT
                // Walsheim here
                GapText(title, family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentPrimary)
                    .fixedSize()
                Spacer(minLength: SpacingScale.spaceXs)
                // 872:18206: 13 × 8
                Image("MFSwitchChevronDown")
                    .renderingMode(.template)
                    .foregroundStyle(quiet ? ColorScale.contentSecondary : ColorScale.contentPrimary)
                    .accessibilityHidden(true)
            }
            .padding(.leading, 19) // Gap: 19 inside the row, no spacing token
            .padding(.trailing, SpacingScale.spaceXl)
            .frame(height: 59)
        }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isButton)
    }
}

/// 839:7439, 839:7454: a fund's card, 192 tall. Its first 63 are the advice's row (`FundSwitchRow`): the house's
/// logo, whether the fund is to sell or to buy, and its name, here in Medium, with "Full" at the trailing end.
/// Under a line, what is held of it, and a pill: "Sell Fund", black, under the fund to sell, and "Buy Fund",
/// white with a black edge, under the fund to buy.
///
/// `rest` is how far what the row has not got is in, and `named` how far the name has gone from the row's
/// Regular to the card's Medium.
struct FundSwitchPlanCard: View {
    let fund: FundSwitchPlanPage.Fund
    let rest: CGFloat
    let named: CGFloat

    /// The card whole, on its own ground: a copy of it lifted over the page (`FundContext.widget`)
    static func whole(_ fund: FundSwitchPlanPage.Fund) -> some View {
        Surface(surface: .surfaceWidget, radius: .radius23, shadow: .token(.shadow2)) {
            FundSwitchPlanCard(fund: fund, rest: 1, named: 1)
        }
    }

    private static let pillInk = Color.black // Gap: #000000, the words on the white pill, is unbound
    private static let sellTag = Color(hex: 0xFFEAE5) // Gap: utility-red/50, behind "Sell", has no semantic token

    var body: some View {
        VStack(spacing: 0) {
            // 9 from the word to the name; "Sell" has a tag behind it on the card (900:3993), 5 wider each side,
            // and the name starts 9 after the tag
            HStack(alignment: .firstTextBaseline, spacing: fund == .sell ? 9 + 5 * named : 9) { // Gap: no spacing token
                // Gap: Md 17/23 in a colour of its own (H6's own face and line)
                GapText(fund.word, family: .walsheim, medium: true, size: 17, lineHeight: 23, color: fund.ink)
                    .fixedSize()
                    .background {
                        if fund == .sell {
                            // 900:3993: 37 × 25, which the row it came from has not
                            RoundedRectangle(cornerRadius: 7, style: .continuous) // Gap: radius 7 has no radius token
                                .fill(Self.sellTag)
                                .padding(.horizontal, -5) // Gap: the tag is 5 wider than the word each side, no spacing token
                                .padding(.vertical, -1) // Gap: and 1 taller over and under, no spacing token
                                .opacity(rest)
                        }
                    }
                ZStack(alignment: .leading) {
                    // The row's name, Rg 17/23, gives way to the card's
                    GapText(fund.name, family: .walsheim, medium: false, size: 17, lineHeight: 23, color: ColorScale.contentPrimary)
                        .fixedSize()
                        .opacity(1 - named)
                    // 839:7440, 839:7455. Gap: Outfit Medium 17/23 in the frame (H6 on a 23 pt line); GT Walsheim here
                    GapText(fund.name, family: .walsheim, medium: true, size: 17, lineHeight: 23, color: ColorScale.contentPrimary)
                        .fixedSize()
                        .opacity(named)
                }
            }
            .padding(.leading, 61) // Gap: the word starts 61 in, no spacing token
            .frame(maxWidth: .infinity, minHeight: 63, maxHeight: 63, alignment: .leading)
            .overlay(alignment: .leading) {
                FundHouseLogo(name: fund.logo, side: 37)
                    .padding(.leading, 13) // Gap: 13 inside the card, no spacing token
            }
            .overlay(alignment: .trailing) {
                // 839:7445. Gap: Outfit Regular 13/19 in the frame (P5 on a 19 pt line), in a box of its own: 7 round,
                // with a 1 pt edge in the words' colour
                GapText("Full", family: .walsheim, medium: false, size: 13, lineHeight: 19, color: ColorScale.contentTertiary)
                    .fixedSize()
                    .padding(.horizontal, SpacingScale.spaceXs)
                    .padding(.vertical, 1) // Gap: 1 over and under the word, no spacing token
                    .overlay(RoundedRectangle(cornerRadius: 7, style: .continuous).strokeBorder(ColorScale.contentTertiary, lineWidth: 1)) // Gap: radius 7 and a 1 pt edge have no tokens
                    .padding(.trailing, 17) // Gap: 17 inside the card, no spacing token
                    .opacity(rest)
            }
            .overlay(alignment: .bottom) {
                // 839:7447
                ColorScale.borderSubtle
                    .frame(height: 1) // Gap: a 1 pt rule, not the hairline
                    .opacity(rest)
            }
            .accessibilityElement(children: .combine)
            Group {
                // 839:7448
                HStack(spacing: 0) {
                    // Gap: Outfit Regular 15/21 in the frame (P4 on a 21 pt line); GT Walsheim here
                    GapText(fund.held, family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentSecondary)
                        .fixedSize()
                    Spacer(minLength: SpacingScale.spaceXs)
                    // 900:4000, 900:3973. Gap: Outfit Medium 17/23 in the frame (H6 on a 23 pt line); GT Walsheim here
                    GapText("Rs2,50,000", family: .walsheim, medium: true, size: 17, lineHeight: 23, color: ColorScale.contentPrimary)
                        .fixedSize()
                }
                .frame(height: 23)
                .padding(.top, SpacingScale.spaceMdLg)
                .accessibilityElement(children: .combine)
                // 839:7451, 839:7466: 49 tall. Gap: Md 15/23 has no text style
                GapText(fund.action, family: .walsheim, medium: true, size: 15, lineHeight: 23, color: fund == .sell ? ColorScale.contentOnColor : Self.pillInk)
                    .fixedSize()
                    .frame(maxWidth: .infinity)
                    .frame(height: 49)
                    .background {
                        if fund == .sell {
                            Capsule().fill(FundSwitchAdvice.pill)
                        } else {
                            Capsule().strokeBorder(FundSwitchAdvice.pill, lineWidth: 1) // Gap: a 1 pt edge, not the hairline
                        }
                    }
                    // 839:7451 is 21 over the card's foot, 839:7466 19
                    .padding(.top, fund == .sell ? 23 : SpacingScale.space2xl) // Gap: 23 under what is held, no spacing token
                    .accessibilityAddTraits(.isButton)
            }
            .padding(.horizontal, 17) // Gap: 17 inside the card, no spacing token
            .opacity(rest)
        }
        .frame(height: FundSwitchPlanPage.cardHeight, alignment: .top)
    }
}

#Preview {
    FundSwitchPlan(sell: CGRect(x: 28, y: 300, width: 334, height: 63), buy: CGRect(x: 28, y: 376, width: 334, height: 63), move: 1, grow: 1) {}
}
