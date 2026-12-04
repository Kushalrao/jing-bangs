import SwiftUI

/// A part of the app that is pushed in over its tabs (`AppRoot`)
enum AppArea {
    /// The mutual funds' homepage, on what is held ("Portfolio") or on everything ("All")
    case mutualFunds(held: Bool)
    /// The fixed deposits' page, on "Your deposits" or on everything
    case fixedDeposits(held: Bool)
    /// The mutual funds' portfolio page (`FundPortfolioPage`)
    case fundPortfolio
    /// A kind of mutual fund's page (`MutualFundCategoryView`), whose back comes back to the tabs
    case fundCategory(FundCategory)
    /// A bank's fixed deposits page, whose back comes back to the tabs
    case depositBank(FixedDepositsView.Deposit)
    /// The fixed deposits' page, narrowed to what someone is after
    case depositIntent(FixedDepositsHomeView.Intent)
}

/// The app's Portfolio tab (Figma `rN4tByoQwh7z7cbpkByZjC` node 42:3664): "Portfolio" (H1, in the unbound #33302D)
/// on a pale ground, and a card for each kind of thing held, 17 apart: "Mutual Funds", 287 tall, with the
/// portfolio's chart, and "Fixed Deposits", 210 tall. A tap on a card pushes that kind's own page in over the
/// tabs: the mutual funds' portfolio page (`FundPortfolioPage`, whose ₹8,30,280 the card has) and the fixed
/// deposits' page on "Your deposits". Each card can be held and swiped to the advisor.
///
/// The frame writes the same figure and the same line on both cards, and they are built so. The black rule across
/// the top is `PageTopRule` (55:5222). Not taken from the frame: the empty white card far under the cards.
struct AppPortfolioPage: View {
    /// The screen's safe area: the page is laid out over the whole screen
    let insets: EdgeInsets

    @Environment(\.openArea) private var openArea
    @Environment(\.footScrolled) private var footScrolled
    @Environment(\.askAbout) private var ask

    private static let headInk = Color(hex: 0x33302D) // Gap: #33302D, "Portfolio", is unbound
    private static let ground = Color(hex: 0xFCFCFC) // Gap: #FCFCFC, the page's ground, is unbound

    var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 0) {
                // 42:3977: H1's type in the unbound #33302D
                GapText("Portfolio", family: .reckless, medium: false, size: 45, lineHeight: 49, color: Self.headInk)
                    .fixedSize()
                    .padding(.leading, SpacingScale.spaceXl)
                    .accessibilityAddTraits(.isHeader)
                VStack(spacing: 17) { // Gap: 17 between the two cards, no spacing token
                    // 42:3753, with Shadow/1
                    HoldingCard(kind: .funds)
                        .onTapGesture { open(.fundPortfolio) }
                        .askable(.advisory(.holding(.funds)))
                    // 53:5187, with Shadow/2
                    HoldingCard(kind: .deposits)
                        .onTapGesture { open(.fixedDeposits(held: true)) }
                        .askable(.advisory(.holding(.deposits)))
                }
                .padding(.horizontal, SpacingScale.spaceLg)
                .padding(.top, 29) // Gap: 29 under "Portfolio", no spacing token
            }
            // 42:3977 is 87 down the frame, 43 under its status bar
            .padding(.top, insets.top + 43) // Gap: 43 under the status bar, no spacing token
            // Room under the last card for the advisor's field and the bar of tabs
            .padding(.bottom, AppTabsView.fieldRise + 40) // Gap: clear of the foot, no spacing token
            .frame(maxWidth: .infinity, alignment: .topLeading)
            .overlay(alignment: .top) { PageTopRule(insets: insets) }
            .background(alignment: .top) { TabGround(shift: insets.top - AppHomePage.frameTop) }
        }
        .onScrollGeometryChange(for: FootScroll.self) {
            FootScroll(down: $0.contentOffset.y + $0.contentInsets.top, most: $0.contentSize.height - $0.containerSize.height)
        } action: { _, spot in
            footScrolled(spot)
        }
        .background(Self.ground)
    }

    /// A finger lifted after a hold is not a tap: the card is then held, lifted out of the page (`askable`)
    private func open(_ area: AppArea) {
        guard ask.held == nil else { return }
        Haptics.tap()
        openArea(area)
    }
}

/// 42:3753, 53:5187: a card of the Portfolio tab, white, with no edge. Its head is 49 tall over a rule: a lime
/// square, 25 across, which stands for the kind's mark (the frame draws no mark yet), its name (H5's type in the
/// unbound #212121) and a chevron. Under the rule, what is held comes to (27/35) and a line about it (P4, tertiary)
/// 7 under that. The mutual funds' card has the portfolio's chart (53:5170) at its trailing side, the figure level
/// with the chart's foot.
struct HoldingCard: View {
    enum Kind: Equatable {
        case funds, deposits

        var name: String { self == .funds ? "Mutual Funds" : "Fixed Deposits" }
        /// The frame writes the mutual funds' figure on both
        var worth: String { "₹8,30,280" }
        var tall: CGFloat { self == .funds ? 287 : 210 }
        /// How far under the rule the figure starts
        var worthDown: CGFloat { self == .funds ? 112 : 23 }
        var shadow: ShadowToken { self == .funds ? .shadow1 : .shadow2 }
    }

    let kind: Kind

    private static let mark = Color(hex: 0x799800) // Gap: accent-lime/500 has no semantic token

    var body: some View {
        Surface(surface: .surfaceWidget, radius: .radius23, shadow: .token(kind.shadow)) {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .center, spacing: 0) {
                    RoundedRectangle(cornerRadius: 7, style: .continuous) // Gap: radius 7 has no radius token
                        .fill(Self.mark)
                        .frame(width: 25, height: 25)
                        .accessibilityHidden(true)
                    // Gap: H5's type in the unbound #212121
                    GapText(kind.name, family: .walsheim, medium: true, size: 19, lineHeight: 27, color: FundSwitchAdvice.titleInk)
                        .fixedSize()
                        .padding(.leading, SpacingScale.spaceMd)
                    Spacer(minLength: 0)
                    Image("MFInvestmentChevron")
                        .renderingMode(.template)
                        .foregroundStyle(FundSwitchAdvice.titleInk)
                        .frame(width: 9.073, height: 15.679)
                        .accessibilityHidden(true)
                }
                .padding(.leading, 17) // Gap: 17 before the square, no spacing token
                .padding(.trailing, 18.076) // Gap: the chevron is 18 from the card's edge, no spacing token
                .frame(height: 49)
                .overlay(alignment: .bottom) { Hairline() }
                ZStack(alignment: .topLeading) {
                    if kind == .funds {
                        // 53:5170: the portfolio's chart as the frame has it, 175 × 138, 9 under the rule and 7
                        // from the card's trailing edge
                        Image("PortfolioTabChart")
                            .frame(width: 175, height: 138)
                            .clipped()
                            .frame(maxWidth: .infinity, alignment: .trailing)
                            .padding(.trailing, 7) // Gap: 7 from the card's edge, no spacing token
                            .padding(.top, SpacingScale.spaceMd)
                            .accessibilityHidden(true)
                    }
                    VStack(alignment: .leading, spacing: 7) { // Gap: 7 under the figure, no spacing token
                        // Gap: Outfit SemiBold 27/35 in the frame; GT Walsheim Md 27/35 here, which has no text style
                        GapText(kind.worth, family: .walsheim, medium: true, size: 27, lineHeight: 35, color: ColorScale.contentPrimary)
                            .fixedSize()
                        // Gap: Outfit Regular 15/21 in the frame (P4 on a 21 pt line); GT Walsheim here
                        GapText(HomeInvestmentCard.line, family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentTertiary)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .padding(.leading, 17) // Gap: 17 before the figure, no spacing token
                    .padding(.trailing, SpacingScale.spaceLg)
                    .padding(.top, kind.worthDown)
                }
            }
            .frame(maxWidth: .infinity, alignment: .topLeading)
            .frame(height: kind.tall, alignment: .top)
        }
        .contentShape(RoundedRectangle(cornerRadius: RadiusToken.radius23.value, style: .continuous))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(kind.name), \(kind.worth)")
        .accessibilityAddTraits(.isButton)
    }
}

/// The ground of the Portfolio tab, and of the Explore tab after it, which scrolls with the page: faint blurs of colour under white (42:3742 …
/// 42:3746), which cannot be drawn here as the frame builds them. These are the colours the frame's picture has
/// down its side, at the frame's heights. `shift` is how much lower the page starts than the frame's does.
struct TabGround: View {
    let shift: CGFloat

    private static let tall: CGFloat = 1100
    private static let stops: [(down: CGFloat, hue: UInt32)] = [
        (0, 0xFDFDFC), (150, 0xFBFBF9), (300, 0xF6F6F4), (455, 0xF5F6F3), (560, 0xEDEEEC), (700, 0xEFEFEE),
        (800, 0xF3F3F3), (900, 0xF8F8F8), (1100, 0xFCFCFC),
    ]

    var body: some View {
        let whole = Self.tall + shift
        LinearGradient(
            stops: Self.stops.map { stop in
                Gradient.Stop(color: Color(hex: stop.hue), location: (stop.down + shift) / whole) // Gap: the ground's colours are unbound
            },
            startPoint: .top, endPoint: .bottom
        )
        .frame(height: whole)
        .frame(maxWidth: .infinity)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

private struct OpenAreaKey: EnvironmentKey {
    static let defaultValue: (AppArea) -> Void = { _ in }
}

private struct HomeAskedKey: EnvironmentKey {
    static let defaultValue = 0
}

extension EnvironmentValues {
    /// Pushes a part of the app in over its tabs (`AppRoot`)
    var openArea: (AppArea) -> Void {
        get { self[OpenAreaKey.self] }
        set { self[OpenAreaKey.self] = newValue }
    }

    /// Counts the times a page over the tabs has asked for the homepage (its home button): the tabs go to their
    /// first when it changes
    var homeAsked: Int {
        get { self[HomeAskedKey.self] }
        set { self[HomeAskedKey.self] = newValue }
    }
}
