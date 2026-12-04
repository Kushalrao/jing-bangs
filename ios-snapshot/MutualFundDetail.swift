import SwiftUI

/// A mutual fund's page, in the two ways the file `sub7vIn6sMBlHb4SIWHyek` draws it (`Layout`).
///
/// "iPhone 14 Plus - 551" (101:15915) is the newer, and what opens. The fund house's logo, the fund's name and
/// its Decade rating stand in the middle at the top, over a row of two small tabs ("Market · Research"). Then a card carries the fund's return, its NAV over three years, the periods and its facts in two
/// columns, and under it come Fund holdings, Sectors exposure, Fund charges and Fund managers.
///
/// "iPhone 14 Plus - 550" (101:15002) is kept behind `-mfFundV2`. The fund's NAV over a month is on the sunken
/// ground, then a white sheet opens with the fund's return as a tab, then its house, its name, its Decade rating
/// and the "Market · For you · View research" row, and carries Fund basics and the same four cards. Under them
/// the rating is written again, large, over a card the frame leaves empty.
///
/// Both have a round back button at the top, and "Ask advisor" and "Start SIP" side by side at the foot. They
/// take the place of the first version of the page (37:3821), which had the return in a pill over the chart, the
/// holdings again as a map, and a card for the split by company size.
///
/// The page is drawn for one fund, `MutualFund.kotak`, and shows any other the same way. It opens from a fund on
/// a mutual funds homepage or a category's page, or straight away with `-mfFund`; the back button, or a drag
/// from the leading edge, takes it back.
///
/// The chart (`FundGrowthChart`) can be read with a finger, by a drag across it, and its periods choose how far
/// back it goes. The return written with the arrow keeps to the fund's return a year over three years, as the
/// older frame has it beside a chart of one month.
///
/// The cards are widgets, as the app's other pages' are:
/// - A tap on the chart, on Fund holdings or on Sectors exposure opens the card out, from where it is, into a
///   pop-up over the page: the chart taller with the period's figures, every holding (101:17152), or the sectors
///   with the companies in them. A tap outside the pop-up, or a drag down on its title, closes it back into the
///   card. Only the holdings' pop-up is drawn in Figma; the other two are made in its manner.
/// - A hold on any card lifts it out of the page with questions about it, and a swipe to the right sends it to
///   the advisor's composer, which comes out of "Ask advisor" (`advisorComposer`, `askable`). A tap on "Ask
///   advisor" opens the composer too.
///
/// Once the fund's name has scrolled away, the bar at the top carries it (105:19390): the back button grows, and
/// a pill beside it has the house's logo and name over the fund's name. On the card's page the three tabs stay
/// under that bar from where they reach it (105:18624), and a tap chooses one.
///
/// A fund's Regular plan (188:13171, reached from search) is the same page with the plan in its name, "Regular"
/// painted red once the page is in, and a card out of that word on what the plan costs, with a pill that pushes
/// the Direct plan's page in over this one (`RegularFundTitle`, `FundPush`). Only the card's page draws it.
///
/// The frames draw one state only otherwise: the row of three, "Scheme document" and "Start SIP" do not respond
/// yet.
struct MutualFundDetailView: View {
    /// Which of the two drawn pages this is
    enum Layout {
        /// 101:15002: the chart on the page's ground, and the rest on a white sheet
        case sheet
        /// 101:15915: the fund's logo, name and rating at the top, and the chart in a card with the fund's facts
        case card

        /// The newer is what opens; `-mfFundV2` opens the one before it
        static let chosen: Layout = ProcessInfo.processInfo.arguments.contains("-mfFundV2") ? .sheet : .card
    }

    /// The fund the page was opened for
    private let opened: MutualFund
    var layout = Layout.chosen
    /// Draws the foot's pills itself. A homepage that pushes the page carries them across from its own bar
    /// (`FundPush`), and the page then draws only the wash behind them.
    var ownsFoot = true
    /// How far the page has been dragged back, as a share of its width, while it is being dragged
    var onPull: (CGFloat) -> Void = { _ in }
    /// "View Direct Fund" on a Regular plan's page (188:13572): opens the same fund's Direct plan
    var onDirect: (MutualFund) -> Void = { _ in }
    /// Takes the page away (the back button, or a drag in from the leading edge)
    var onBack: () -> Void = {}

    init(fund: MutualFund = .kotak, layout: Layout = .chosen, ownsFoot: Bool = true, onPull: @escaping (CGFloat) -> Void = { _ in },
         onDirect: @escaping (MutualFund) -> Void = { _ in }, onBack: @escaping () -> Void = {}) {
        opened = fund
        self.layout = layout
        self.ownsFoot = ownsFoot
        self.onPull = onPull
        self.onDirect = onDirect
        self.onBack = onBack
    }

    /// The fund the dial at the top has been turned to (`FundRankBadge`), which the page then shows in place of
    /// the one it was opened for: the dial stays as it is, and everything else is that fund's
    @State private var turned: MutualFund?
    /// The fund the page shows
    private var fund: MutualFund { turned ?? opened }
    /// The funds the dial turns through: the ones the opened fund is ranked among
    private var ranking: FundRanking { FundRanking.of(opened) }
    private static let turn = Animation.spring(response: 0.64, dampingFraction: 0.8)
    /// Which way the dial was last turned: -1 to a better fund, one higher in the ranks, and 1 to a worse one.
    /// The name goes the way the rank does on the wheel (`FundDial.RankRing`), as the owner asked: turned to a
    /// worse fund, clockwise, the rank at the wheel's top goes off to the trailing side and the next comes to it
    /// from the leading side, so that fund's name comes in from the leading side as the one it takes the place
    /// of goes out to the trailing side; and a better fund's the other way (`turnSlide`)
    @State private var turnWay = 1
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// How far a name travels as it comes in or goes out
    private static let turnTravel: CGFloat = 84

    /// A fund's house and name changing as the dial is turned: the one coming in moves into its place from the
    /// side its rank comes to the wheel's top from, growing to its size and clearing from a blur as it comes, and
    /// the one going out moves off to the other side, growing smaller and blurring away
    private var turnSlide: AnyTransition {
        if reduceMotion { return .opacity }
        let from = CGFloat(-turnWay) * Self.turnTravel
        return .asymmetric(
            insertion: .modifier(active: FundTurnSlide(side: from, leaving: false, away: 1), identity: FundTurnSlide(side: from, leaving: false, away: 0)),
            removal: .modifier(active: FundTurnSlide(side: -from, leaving: true, away: 1), identity: FundTurnSlide(side: -from, leaving: true, away: 0))
        )
    }

    private static let titleInk = Color(hex: 0x212121) // Gap: #212121, the titles' colour, is unbound
    private static let upInk = Color(hex: 0x00A800) // Gap: utility-green/500 has no semantic token
    private static let chargeInk = Color(hex: 0xB47E00) // Gap: accent-yellow/500 has no semantic token
    private static let footTop = Color(hex: 0xF8F8F5, opacity: 0.4) // Gap: #F8F8F5 40%, the top of the foot's wash, is unbound
    private static let footWash = Color(hex: 0xF3F6F3) // Gap: #F3F6F3, the foot's wash, is unbound
    private static let factRule = Color(hex: 0xD2CECC) // Gap: #D2CECC, the rules in Fund basics, is unbound
    private static let valueInk = Color.black.opacity(0.56) // Gap: black 56%, a fact's value, is unbound
    private static let houseInk = Color.black.opacity(0.5) // Gap: black 50%, the fund house's name, is unbound
    private static let backShadow = Color.black.opacity(0.08) // Gap: black 8%, the back button's shadow, is Shadow/1 at a stronger tint
    private static let holdingInk = Color(hex: 0x74527B) // Gap: accent-lavender/700 has no semantic token
    private static let tabShadow = Color.black.opacity(0.07) // Gap: black 7%, the chosen tab's shadow, is unbound

    /// How far the page has been dragged back
    @State private var pulled: CGFloat = 0
    @State private var width: CGFloat = 390
    /// The chart is being read
    @State private var reading = false
    /// The period the chart shows: the frame of the sheet draws the first, and the frame of the card the fourth
    @State private var period = Layout.chosen == .sheet ? MutualFund.Period.month : .three
    /// The card that is opened out into its pop-up, or on its way there or back
    @State private var popUp: FundContext.FundSection?
    /// How far the pop-up has travelled from the card's place, 0, to its own, 1, and how far it has changed size
    @State private var popMove: CGFloat = 0
    @State private var popGrow: CGFloat = 0
    /// Where the cards that open out are on the page, kept without redrawing the page as it scrolls
    @State private var places = Places()
    /// The fund's name has scrolled away, and the bar at the top carries it
    @State private var stuck = false
    /// The foot's pills are out of the way: a pop-up or the advisor's composer is up
    @State private var covered = false
    /// Which of the card page's two tabs is chosen: "Market" or "Research"
    @State private var picked = ProcessInfo.processInfo.arguments.contains("-mfResearch") ? 1 : 0
    /// The tabs have scrolled up to the bar, and stay under it
    @State private var tabsStuck = false
    @Namespace private var chosenTab
    /// Where the page is scrolled to, for "View research" at its end to take it back to its top
    @State private var pageScroll = ScrollPosition(edge: .top)
    /// "Fund rank & review" is up, opened out of the dial (`FundRankSheet`), or on its way there or back
    @State private var rankSheet = false
    /// How far it has travelled from the dial's place, 0, to its own, 1, and how far it has grown, as a pop-up's
    @State private var sheetMove: CGFloat = 0
    @State private var sheetGrow: CGFloat = 0
    /// "Switch fund plan" is up (`FundSwitchPlan`), or on its way there or back: where the advice's two rows, which
    /// it carries over, were on screen when it was opened
    @State private var switchPlan: SwitchRows?
    /// How far the two rows have travelled to their places on that page, and how far they have grown, as a pop-up's
    @State private var switchMove: CGFloat = 0
    @State private var switchGrow: CGFloat = 0
    /// Where the dial is on the page, for the sheet to open out of
    @State private var dialPlace = CGRect.zero

    /// How the dial at the top is shown, which goes by the tab: whole under "Market", and taken apart under
    /// "Research" (454:10400)
    private var showing: FundRankBadge.Showing { layout == .card ? .under(tab: picked) : .rank }
    /// The bar at the top carries the fund's name: once the name has scrolled away, and under "Research", whose
    /// frame has the name there and not on the page
    private var barred: Bool { stuck || showing != .rank }
    /// A tab chosen: the dial, the page's ground and what is round the dial go to that tab's together
    private static let tabChange = Animation.spring(response: 0.6, dampingFraction: 0.86)
    /// Words that one tab has and another has not: quickly gone, and in a little after the dial has started
    private static func wordsChange(in comesIn: Bool) -> Animation {
        comesIn ? .easeOut(duration: 0.32).delay(0.18) : .easeOut(duration: 0.14)
    }

    /// The advice's two rows, the fund to sell's and the fund to buy's, where they are on screen
    private struct SwitchRows: Equatable {
        let sell: CGRect
        let buy: CGRect
    }

    /// The cards' places on the page
    private final class Places {
        var frames: [FundContext.FundSection: CGRect] = [:]
    }

    /// The period each fund's page is showing, by the fund's name, for a copy of its chart drawn off the page (a
    /// held widget's) to show the same one
    private static var shownPeriods: [String: MutualFund.Period] = [:]

    private static let space = "fundPage"
    // The pop-up's springs are the foot's, which are the chat's: it travels a little ahead of its size, which goes
    // just past and settles; closing is tighter
    private static let openMove = Animation.spring(response: 0.5, dampingFraction: 0.78)
    private static let openGrow = Animation.spring(response: 0.58, dampingFraction: 0.7)
    private static let closeMove = Animation.spring(response: 0.42, dampingFraction: 0.84)
    private static let closeGrow = Animation.spring(response: 0.46, dampingFraction: 0.76)

    var body: some View {
        VStack(spacing: 0) {
            // Keeps the page from running up under the status bar as it scrolls
            Color.clear.frame(height: 1)
            ScrollView(showsIndicators: false) {
                Group {
                    switch layout {
                    case .sheet:
                        VStack(spacing: 0) {
                            opening(.growth, growthChart(.sheet, period: $period))
                                .padding(.top, 12) // Gap: the chart starts 13 under the status bar, no spacing token
                            sheet
                                .padding(.top, SpacingScale.spaceXs)
                        }
                    case .card:
                        page
                    }
                }
                // Room to scroll the page's end clear of the foot
                .padding(.bottom, SpacingScale.space10xl)
            }
            .scrollPosition($pageScroll)
            // The name is under the bar once the page has scrolled this far: 440 on the sheet, 150 on the card's page
            .onScrollGeometryChange(for: Bool.self) { $0.contentOffset.y > (layout == .sheet ? 440 : 150) } action: { _, past in
                withAnimation(.spring(response: 0.35, dampingFraction: 0.85)) { stuck = past }
            }
        }
        .background { ground.ignoresSafeArea() }
        .onAppear {
            // A page opened as the sheet where the card is what opens, or the other way, starts on its own period
            if layout != Layout.chosen, Self.shownPeriods[fund.id] == nil {
                period = layout == .sheet ? .month : .three
            }
            Self.shownPeriods[fund.id] = period
        }
        .onChange(of: period) { Self.shownPeriods[fund.id] = period }
        // The cards are not held or swiped through a pop-up
        .onChange(of: popUp) { WidgetGestures.suspended = popUp != nil || rankSheet }
        .onChange(of: rankSheet) { WidgetGestures.suspended = popUp != nil || rankSheet }
        .onDisappear {
            Self.shownPeriods[fund.id] = nil
            WidgetGestures.suspended = false
        }
        .overlay(alignment: .top) { header }
        .overlay(alignment: .top) {
            if layout == .card {
                // 105:18624: the tabs, 11 under the bar, once the page has scrolled them up to there
                tabs(stuck: true)
                    .padding(.horizontal, SpacingScale.spaceXs)
                    .padding(.vertical, SpacingScale.spaceXs)
                    // Gap: the frame has the tabs straight on the page; a ground of the system's thinnest
                    // material keeps their words clear of what scrolls under them
                    .background(Capsule().fill(.ultraThinMaterial))
                    .padding(.top, 69) // Gap: the tabs are 74 under the status bar, 5 of it their ground; no spacing token
                    .opacity(tabsStuck ? 1 : 0)
                    .allowsHitTesting(tabsStuck)
                    .accessibilityHidden(!tabsStuck)
            }
        }
        .overlay { foot }
        .overlay(alignment: .topLeading) { back }
        .overlay(alignment: .leading) { backEdge }
        .overlay {
            if let popUp { popUpLayer(popUp) }
        }
        .overlay {
            if rankSheet { rankSheetLayer }
        }
        .overlay {
            if let switchPlan {
                // 839:7301: "Switch fund plan", over the whole page, the advice's two rows carried into it
                FundSwitchPlan(sell: switchPlan.sell, buy: switchPlan.buy, move: switchMove, grow: switchGrow, onBack: closeSwitchPlan)
                    .onAppear {
                        withAnimation(Self.openMove) { switchMove = 1 }
                        withAnimation(Self.openGrow) { switchGrow = 1 }
                    }
            }
        }
        .coordinateSpace(.named(Self.space))
        // The foot's pills go while a pop-up is over the page; the composer adds itself to this (`advisorComposer`)
        .preference(key: FundFootCoveredKey.self, value: popUp != nil || rankSheet || switchPlan != nil)
        // The advisor's composer comes out of "Ask advisor", 104 above the foot of the screen, and a held card is
        // lifted over everything
        .advisorComposer(pillRise: 104)
        .onPreferenceChange(FundFootCoveredKey.self) { covered = $0 }
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
        .offset(x: pulled)
        .preferredColorScheme(.light)
    }

    /// 105:19390: the bar once the fund's name has scrolled away. Beside the back button, which is 45 across here,
    /// a white pill carries the house's logo, the house's name and, under it, the fund's name without the house
    /// at its start ("Asset allocation fund"). The bar has no ground of its own: the page scrolls under the button
    /// and the pill, which cast the bar's shadow.
    private var header: some View {
        Surface(surface: .surfaceWidget, radius: .radius27, border: .borderSubtle, shadow: .none) {
            HStack(spacing: 12) { // Gap: 12 from the logo to the words, no spacing token
                // 105:19745: the house's logo on its tile, 39 across
                FundHouseLogo(name: fund.logo ?? "", side: 39, house: fund.house)
                VStack(alignment: .leading, spacing: 0) {
                    // Gap: Rg 13/17, Lb1 on the line this file gives it, in the unbound black 50%
                    GapText(fund.house, family: .walsheim, medium: false, size: 13, lineHeight: 17, color: Self.houseInk)
                        .lineLimit(1)
                    // Gap: P3 on the 23 pt line this file gives it (the token's line is 25)
                    GapText(fund.shortName, family: .walsheim, medium: false, size: 17, lineHeight: 23, color: ColorScale.contentPrimary)
                        .lineLimit(1)
                }
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 12) // Gap: 12 inside the pill, no spacing token
            .frame(height: 57)
        }
        .shadow(color: Self.backShadow, radius: 25, x: 0, y: 4) // Gap: 0 4 50 at 8%, Shadow/1's shape at a stronger tint. ds-lint-ignore: no_raw_shadow
        .padding(.leading, 70) // Gap: the pill starts 70 in, 12 after the back button; no spacing token
        .padding(.trailing, SpacingScale.spaceMdLg)
        .padding(.top, 3) // Gap: the pill is 3 inside the bar's 63, no spacing token
        // It comes out from beside the back button
        .scaleEffect(barred ? 1 : 0.94, anchor: .leading)
        .opacity(barred ? 1 : 0)
        .allowsHitTesting(false)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(fund.name)
        .accessibilityHidden(!barred)
    }

    /// The page's ground. The sheet's is the sunken surface. The card's is the base surface for the first 300 pt
    /// of the screen and the sunken one from 375 down, where the frame has its first card; it stays where it is as
    /// the page scrolls. Gap: the frame's ground is read off its picture, not a fill the file gives.
    @ViewBuilder private var ground: some View {
        switch layout {
        case .sheet:
            ColorScale.surfaceSunken1
        case .card:
            ZStack {
                VStack(spacing: 0) {
                    LinearGradient(
                        stops: [.init(color: ColorScale.surfaceBase, location: 0), .init(color: ColorScale.surfaceBase, location: 0.8), .init(color: ColorScale.surfaceSunken1, location: 1)],
                        startPoint: .top, endPoint: .bottom
                    )
                    .frame(height: 375)
                    ColorScale.surfaceSunken1
                }
                // 454:10401 … 454:10404: under "Research" the ground is a near white with a green glow in it.
                // It comes over the ground above
                FundGlow()
                    .opacity(showing == .rank ? 0 : 1)
            }
        }
    }

    /// The round back button, which stays at the top as the page scrolls under it: 40 across, 15 in and 12 under
    /// the status bar, on the sheet (101:15509), and 37 across, 13 under the status bar, on the card (101:15943),
    /// where it is the category pages' button at seven tenths of its size. Once the fund's name has scrolled away
    /// it is 45 across, 13 in and 9 under the status bar, beside the bar's pill (105:19740). On the sheet it goes
    /// while the chart is being read, when the price's pill can stand where it is.
    private var back: some View {
        let side: CGFloat = barred ? 45 : layout == .sheet ? 40 : 37.7
        return Button {
            Haptics.tap()
            onBack()
        } label: {
            Group {
                switch layout {
                case .sheet:
                    Image("MFDetailBack")
                        .resizable()
                        .frame(width: side, height: side)
                        .shadow(color: Self.backShadow, radius: 25, x: 0, y: 4) // Gap: 0 4 50 at 8%, Shadow/1's shape at a stronger tint. ds-lint-ignore: no_raw_shadow
                case .card:
                    // The drawing carries its own soft shadow, 262 × 261 around its 54 × 53, and is drawn to the
                    // button's size
                    Image("MFCatBack")
                        .resizable()
                        .frame(width: 262 * side / 54, height: 261 * side / 54)
                        .offset(y: 4 * side / 54)
                        .frame(width: side, height: side)
                }
            }
            // Its tap target is 44 at least
            .frame(width: max(side, 44), height: max(side, 44))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .padding(.leading, barred || layout == .sheet ? SpacingScale.spaceMdLg : 12) // Gap: the card's button is 15.15 in, 12 to its tap target; no spacing token
        .padding(.top, barred || layout == .card ? SpacingScale.spaceMd : 10) // Gap: the sheet's 44 pt tap target starts 10 under the status bar, no spacing token
        .opacity(!reading || layout == .card ? 1 : 0)
        .accessibilityLabel("Back")
    }

    /// A drag in from the leading edge takes the page back, as a pushed page goes
    private var backEdge: some View {
        Color.clear
            .frame(width: 20)
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 8)
                    .onChanged {
                        pulled = max(0, $0.translation.width)
                        onPull(min(pulled / max(width, 1), 1))
                    }
                    .onEnded { value in
                        if value.translation.width > 110 || value.predictedEndTranslation.width > 260 {
                            Haptics.tap()
                            onBack()
                        } else {
                            withAnimation(.spring(response: 0.35, dampingFraction: 0.9)) {
                                pulled = 0
                                onPull(0)
                            }
                        }
                    }
            )
            .accessibilityHidden(true)
    }

    // MARK: Growth

    private func growthChart(_ style: FundGrowthChart.Style, period: Binding<MutualFund.Period>) -> some View {
        FundGrowthChart(fund: fund, style: style, period: period) { reading = $0 }
    }

    /// One of the page's cards on its own, as it rests on the page: for a copy of it lifted over the page
    /// (`FundContext.widget`). The chart is on the period the page is showing.
    @ViewBuilder func section(_ section: FundContext.FundSection) -> some View {
        let period = Binding.constant(Self.shownPeriods[fund.id] ?? (layout == .sheet ? MutualFund.Period.month : .three))
        switch section {
        case .growth:
            switch layout {
            case .card: Surface(surface: .surfaceWidget, radius: .radius23) { growthBody(period: period) }
            case .sheet: growthChart(.sheet, period: period).background(ColorScale.surfaceSunken1)
            }
        case .basics: basics
        case .holdings: if layout == .card { holdingsCard } else { holdings }
        case .sectors: if layout == .card { sectorsCard } else { sectors }
        case .charges: if layout == .card { chargesCard } else { charges }
        case .managers: managers
        }
    }

    /// A card of the page as a widget: a hold lifts it out with questions, and a swipe to the right sends it to
    /// the advisor
    private func asking<Card: View>(_ section: FundContext.FundSection, _ card: Card) -> some View {
        card.askable(.fundCard(fund.name, section))
    }

    /// A card that opens out into a pop-up when it is tapped, and is a widget besides. It is left empty while its
    /// pop-up is up, which has grown out of it.
    private func opening<Card: View>(_ section: FundContext.FundSection, _ card: Card) -> some View {
        asking(
            section,
            OpeningCard(open: { open(section) }) {
                card
                    .opacity(popUp == section ? 0 : 1)
                    .onGeometryChange(for: CGRect.self) { $0.frame(in: .named(Self.space)) } action: { places.frames[section] = $0 }
            }
            .accessibilityAddTraits(.isButton)
            .accessibilityHint("Opens \(section.title.lowercased())")
        )
    }

    // MARK: The card's page

    /// 101:15915: the fund's logo, name and rating, the row of three, the card with the chart and the facts, and
    /// the cards under it
    private var page: some View {
        VStack(spacing: 0) {
            ZStack(alignment: .top) {
                // 433:5154 (which took the place of the badge of discs, 379:19118): the fund's rank and score on
                // a watch's dial, drawn in code. It ripples in as the page comes in (`FundRankBadge`).
                // Its outer part is the rank and its ring the score: a drag round the outer part turns through
                // the funds this one is ranked among, and the page shows the one turned to.
                // Under "Research" it is tilted back and taken apart, 106 under the status bar (454:10528)
                FundRankBadge(rank: String(ranking.rank(of: fund)), score: ranking.score(of: fund), ranks: ranking.count, showing: showing, onTap: openRankSheet) { rank in
                    guard let next = ranking.fund(at: rank) else { return }
                    // The way is set first, on its own, so that the name going out has it too; the fund follows
                    // at once
                    turnWay = rank < ranking.rank(of: fund) ? -1 : 1
                    DispatchQueue.main.async {
                        withAnimation(Self.turn) { turned = next }
                    }
                }
                // The dial's own 200, 82 and 9 into its room, is what the sheet opens out of; while the sheet is up
                // the dial is in it, and not here
                .onGeometryChange(for: CGRect.self) { $0.frame(in: .named(Self.space)) } action: { room in
                    dialPlace = CGRect(x: room.minX + (FundRankBadge.across - FundRankBadge.side) / 2, y: room.minY + 9, width: FundRankBadge.side, height: FundRankBadge.side)
                }
                .opacity(rankSheet ? 0 : 1)
                .padding(.top, showing == .rank ? 192 : 105) // Gap: the dial is 22 under the name, and 106 under the status bar apart (1 of it the line over the page); no spacing token
                // The page given another fund to open: the dial is on that one again
                .onChange(of: opened.id) { turned = nil }
                // The house and the name are on the page under "Market" only: the bar has them otherwise
                named
                    .opacity(showing == .rank ? 1 : 0)
                    .blur(radius: showing == .rank ? 0 : 8)
                    // Gone before the dial is over where it was, and back once the dial is clear of it
                    .animation(Self.wordsChange(in: showing == .rank), value: showing)
                    .allowsHitTesting(showing == .rank)
                    .accessibilityHidden(showing != .rank)
                    // The Regular plan's card reaches over what is under the name
                    .zIndex(1)
            }
            // The dial held is a little larger, and over what is under it on the page
            .zIndex(1)
            said
            tabs(stuck: false)
                // The tabs stay under the bar from where they reach it, 74 under the status bar: this row goes,
                // and the one over the page takes its place
                .onGeometryChange(for: Bool.self) { $0.frame(in: .named(Self.space)).minY <= 74 } action: { tabsStuck = $0 }
                .opacity(tabsStuck ? 0 : 1)
                .accessibilityHidden(tabsStuck)
                .frame(maxWidth: .infinity)
                .padding(.top, showing == .rank ? 50 : 22) // Gap: 50 under "by advisory", and 22 under it apart; no spacing token
            if picked == 1 && layout == .card {
                // 541:11332: what is under "Research", 36 under the row and 368 across, 2 wider each side than
                // the page's cards. The same for every fund, for now
                FundResearch()
                    .padding(.horizontal, -2) // Gap: the article is 368 across, 2 wider each side than the cards; no spacing token
                    .padding(.top, 36) // Gap: 36 under the row, no spacing token
                    .transition(.opacity)
            } else {
                market
                    .transition(.opacity)
            }
        }
        .padding(.horizontal, SpacingScale.spaceMdLg)
    }

    /// 433:5148, 433:5136: the fund house over the fund's name, 53 under the status bar, with the name's two
    /// lines' room: 170 in all, and the dial 22 under it
    private var named: some View {
        VStack(spacing: 0) {
            // 433:5148: the fund house over the name: its logo on a tile of 24.65 in 27, and its name
            Stack(direction: .horizontal, gap: .spaceSm, alignment: .center) {
                if case .tile(let logo) = fund.mark {
                    FundHouseLogo(name: logo, side: 24.652, house: fund.house)
                        .frame(width: 27, height: 27)
                }
                // Gap: GT Walsheim Md 17/25 has no text style (H6 is on a 23 pt line)
                GapText(fund.house, family: .walsheim, medium: true, size: 17, lineHeight: 25, color: ColorScale.contentTertiary)
                    .lineLimit(1)
            }
            // Another fund's, when the dial is turned to it: the one goes as the other comes
            .id(fund.house)
            .transition(turnSlide)
            .padding(.top, 53) // Gap: the house is 97 under the top of the frame, 53 under the status bar; no spacing token
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(fund.house)
            Group {
                if fund.regular {
                    // 188:13175: a Regular plan's name says so, in red once the page is in, and the card that
                    // says what that costs comes out of the word (188:13572)
                    RegularFundTitle(name: fund.title) {
                        if let direct = fund.directPlan { onDirect(direct) }
                    }
                } else {
                    // 433:5136. Gap: Outfit SemiBold 35/39 in the frame, which the app does not have; GT Walsheim
                    // Md 35/39 here, which has no text style
                    // The name has the frame's two lines' room whatever its length, so that the dial under it
                    // stays where it is as it is turned from one fund to the next: a shorter name is in the
                    // middle of that room, and a longer one is set smaller to go in it
                    GapText(fund.title, family: .walsheim, medium: true, size: 35, lineHeight: 39, color: ColorScale.contentPrimary)
                        .multilineTextAlignment(.center)
                        .lineLimit(2)
                        .minimumScaleFactor(0.6)
                        .frame(maxWidth: .infinity)
                        .frame(height: 78)
                        .accessibilityLabel(fund.name)
                        .accessibilityAddTraits(.isHeader)
                        .id(fund.id)
                        .transition(turnSlide)
                }
            }
            .padding(.horizontal, 16) // Gap: the name is 29 from the edges, 16 inside the cards' 13; no spacing token
            .padding(.top, 12) // Gap: 12 under the house, no spacing token
        }
    }

    /// What is written under the dial. Under "Market", "by advisory" (433:5162) straight under it. Under
    /// "Research" (454:10437), the fund's SIP returns over two lines, 11 under the dial taken apart, and "by
    /// advisory" small under that. The frame draws one state, and what is said is its own, the same for every fund.
    private var said: some View {
        ZStack(alignment: .top) {
            // 433:5162. Gap: Merriweather Medium 19/23 in the frame, which the app does not have; Reckless Medium
            // 19/23 here, which has no text style
            GapText("by advisory", family: .reckless, medium: true, size: 19, lineHeight: 23, color: ColorScale.contentPrimary)
                .fixedSize()
                .opacity(showing == .rank ? 1 : 0)
                // The one goes before the other comes, so that the two are not read through each other
                .animation(Self.wordsChange(in: showing == .rank), value: showing)
                .accessibilityHidden(showing != .rank)
            VStack(spacing: 7) { // Gap: 7 from what is said to "by advisory", no spacing token
                // 454:10344, 494:8435. Gap: Merriweather Regular 25/33 in the frame, which the app does not have;
                // Reckless Regular 25/33 here, which has no text style. Reckless is the narrower, so the lines
                // are broken where the frame's break
                GapText("10 Year SIP until 2026 -\n+16.34% SIP returns a year", family: .reckless, medium: false, size: 25, lineHeight: 33, color: ColorScale.contentPrimary)
                    .multilineTextAlignment(.center)
                    .frame(width: 329, height: 66, alignment: .top)
                // 454:10314, 494:8434. Gap: Merriweather Medium 13/23 in the frame; Reckless Medium 13/23 here,
                // which has no text style
                GapText("by advisory", family: .reckless, medium: true, size: 13, lineHeight: 23, color: ColorScale.contentQuaternary)
                    .fixedSize()
                if showing == .parts {
                    // 593:20815, 593:20816: where the figures are from, 14 under "by advisory"
                    HStack(spacing: 34) { // Gap: 34 between the two, no spacing token
                        // Gap: Rg 17/25, P3's face and line
                        DsText("Verified data source", variant: .p3, color: .contentPrimary)
                            .fixedSize()
                        DsText("PPFAC Factsheet", variant: .p3, color: .contentPrimary)
                            .fixedSize()
                    }
                    .padding(.top, 7) // Gap: 14 under "by advisory", 7 of it the column's; no spacing token
                    .transition(.opacity)
                }
            }
            .padding(.top, 11) // Gap: 11 under the dial apart, no spacing token
            .opacity(showing == .rank ? 0 : 1)
            .blur(radius: showing == .rank ? 8 : 0)
            .animation(Self.wordsChange(in: showing != .rank), value: showing == .rank)
            .accessibilityHidden(showing == .rank)
            .accessibilityElement(children: .combine)
        }
        // Under "Research", 161 from the words' top to the tabs' (494:8396): the words, the source line, and
        // the tabs' 22
        .frame(height: showing == .rank ? 23 : 150, alignment: .top)
        // Its words keep together as the dial over them changes its size
        .geometryGroup()
    }

    /// What is under "Market", and under "Research" too, which no frame draws: the card with the chart and the
    /// facts, and the cards under it
    private var market: some View {
        // 541:10823: the cards, 23 apart, in the frame's order. It took away the calculator and the rating written
        // large, which no frame had given a place among them
        VStack(spacing: 23) { // Gap: 23 between the cards, no spacing token
            // The advisor's two cards are widgets too: held to lift them out with questions, swiped right to send
            // them to her. A tap on the first opens "Switch fund plan"; no frame draws what the second opens
            FundSwitchAdvice(carried: switchPlan != nil) { sell, buy in
                openSwitchPlan(SwitchRows(sell: sell, buy: buy))
            }
            .askable(.advisory(.switchAdvice))
            FundYourInvestment()
                .askable(.advisory(.yourInvestment))
            opening(.growth, growth)
            opening(.holdings, holdingsCard)
            capSplitCard
            opening(.sectors, sectorsCard)
            FundMinimums(sip: fund.fact("Min SIP"))
            asking(.charges, chargesCard)
            asking(.managers, managers)
            FundHouseCard(house: fund.house, logo: fund.logo ?? "")
            // 541:14860: what the page ends with, the screen's whole width. "View research" has no frame for what
            // it opens: here it goes to the page's "Research", at its top
            FundRankReview(rank: ranking.rank(of: fund), among: ranking.among, score: ranking.score(of: fund)) {
                Haptics.tap()
                withAnimation(Self.tabChange) {
                    picked = 1
                    pageScroll.scrollTo(edge: .top)
                }
            }
            .padding(.horizontal, -SpacingScale.spaceMdLg)
        }
        .padding(.top, 28) // Gap: 28 under the row, no spacing token
    }

    /// The few words under a picture card's title. The frame has the same for all three, as written
    private static let pictureWords = "What the fund holds hybrid fund here in simple paragraph"

    /// 541:11943: "Holdings", with the fund's holdings as a map at its trailing side. A tap opens them all out
    private var holdingsCard: some View {
        FundPictureCard(title: "Holdings", words: Self.pictureWords, trailing: 17) {
            FundHoldingsMap(holdings: fund.holdings)
        }
    }

    /// 541:12061: "Market cap split", a ring of the fund's split by company size. The frame writes "₹4.82L" over
    /// "Total value" in the ring's middle, as its ring does where nothing else is given it: kept as written
    private var capSplitCard: some View {
        FundPictureCard(title: "Market cap split", words: Self.pictureWords, trailing: 40) {
            FundPie(shares: fund.capSplit.map(\.share), centre: ("₹4.82L", "Total value"))
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Market cap split: " + fund.capSplit.map { "\($0.name) \(Int($0.share)) percent" }.joined(separator: ", "))
    }

    /// 541:12093: "Sector exposure", a ring of the fund's five largest sectors. A tap opens them all out
    private var sectorsCard: some View {
        FundPictureCard(title: "Sector exposure", words: Self.pictureWords, trailing: 35) {
            FundPie(shares: fund.sectors.prefix(5).map(\.share))
        }
    }

    /// 541:10996: Fund charges, numbered: each with its name in yellow, its figure where it has one, and what is
    /// said of it under that
    private var chargesCard: some View {
        Surface(surface: .surfaceWidget, radius: .radius23) {
            VStack(alignment: .leading, spacing: 21) { // Gap: 21 between the charges, no spacing token
                heading("Fund charges")
                ForEach(Array(fund.chargeLines.enumerated()), id: \.offset) { place, charge in
                    HStack(alignment: .top, spacing: 0) {
                        // Gap: Md 21/29 has no text style
                        GapText("\(place + 1)", family: .walsheim, medium: true, size: 21, lineHeight: 29, color: ColorScale.contentPrimary)
                            .fixedSize()
                            // The names start 45 after the numbers do
                            .frame(width: 45, alignment: .leading)
                        VStack(alignment: .leading, spacing: 0) {
                            copy(charge.label, color: Self.chargeInk)
                                .fixedSize()
                                .frame(height: 21)
                            if let value = charge.value {
                                // Gap: P2 on the 27 pt line this file gives it
                                GapText(value, family: .walsheim, medium: false, size: 19, lineHeight: 27, color: ColorScale.contentPrimary)
                                    .fixedSize()
                                    .padding(.top, 5) // Gap: 5 under the name, no spacing token
                            }
                            if let note = charge.note {
                                copy(note, color: ColorScale.contentTertiary)
                                    .fixedSize(horizontal: false, vertical: true)
                                    .padding(.top, charge.value == nil ? 5 : 7) // Gap: 5 under the name, or 7 under the figure; no spacing token
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .accessibilityElement(children: .combine)
                }
            }
            .padding(.leading, 21) // Gap: 21 inside the card, no spacing token
            .padding(.trailing, 19) // Gap: 19 from the trailing edge, no spacing token
            .padding(.vertical, 17) // Gap: 17 above and below, no spacing token
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    /// 274:7013, 281:8937 (which took the place of 101:16783 and 105:18624): the tabs, each a line drawing
    /// and a word in H5, 11 in from the ends of its own pill's room. The chosen one is in black on a white pill
    /// inside a black edge 1.7 thick (433:4882, which took the place of white on a black pill), and the others are
    /// in the tertiary ink at 80%; a tap chooses a tab, and the pill moves to it. The frames' middle tab, "For you",
    /// was taken off the page, so the row is of two. The row is drawn twice, in the page and over it once it has
    /// stuck under the bar, and each has its own pill.
    private func tabs(stuck: Bool) -> some View {
        // 281:8939, 281:8949: each icon is 18 tall, and this wide
        let names: [(String, String, CGFloat)] = [("Market", "MFDetailTabMarket", 21.1135), ("Research", "MFDetailTabResearch", 17.4499)]
        return HStack(spacing: 2) { // Gap: 2 between the two, no spacing token
            ForEach(Array(names.enumerated()), id: \.offset) { place, name in
                tabItem(name.0, icon: name.1, across: name.2, chosen: place == picked, pill: stuck ? "stuck" : "page")
                    .contentShape(Rectangle())
                    .onTapGesture {
                        guard place != picked else { return }
                        Haptics.tap()
                        withAnimation(Self.tabChange) { picked = place }
                    }
            }
        }
        // The row goes up or down the page as one thing when the dial over it changes its size, the pill on its
        // way from one tab to the next with it
        .geometryGroup()
    }

    private static let tabInk = Color.black // Gap: #000000, the chosen tab's ink and edge, is unbound

    private func tabItem(_ title: String, icon: String, across: CGFloat, chosen: Bool, pill: String) -> some View {
        Stack(direction: .horizontal, gap: .spaceMd, alignment: .center) {
            // The drawing takes its word's colour: black in the pill, the tertiary ink outside it
            Image(icon)
                .resizable()
                .frame(width: across, height: 18)
                .foregroundStyle(chosen ? Self.tabInk : ColorScale.contentTertiary)
                .accessibilityHidden(true)
            // H5's own face and line; the chosen one's black is the frame's, not the primary ink
            GapText(title, family: .walsheim, medium: true, size: 19, lineHeight: 27, color: chosen ? Self.tabInk : ColorScale.contentTertiary)
                .fixedSize()
        }
        .opacity(chosen ? 1 : 0.8)
        .padding(.horizontal, 11) // Gap: 11 inside a tab, no spacing token
        .padding(.vertical, 6) // Gap: 6 over and under a tab's word, no spacing token
        .background {
            if chosen {
                Capsule()
                    .fill(ColorScale.surfaceWidget)
                    .overlay(Capsule().strokeBorder(Self.tabInk, lineWidth: 1.7)) // Gap: the chosen tab's edge is 1.7 thick, not the hairline
                    .shadow(color: Self.tabShadow, radius: 13.6, x: 0, y: 2.243) // Gap: 0 2.24 27.2 at 7%, not a Shadow style. ds-lint-ignore: no_raw_shadow
                    .matchedGeometryEffect(id: pill, in: chosenTab)
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(chosen ? [.isSelected, .isButton] : .isButton)
    }

    /// 101:15916: the card with the return, the chart, the periods and, under them, the fund's facts in two
    /// columns: the first three on the leading side, the rest on the trailing one
    private var growth: some View {
        Surface(surface: .surfaceWidget, radius: .radius23) {
            growthBody(period: $period)
        }
    }

    /// What is in that card: the chart, then the facts
    private func growthBody(period: Binding<MutualFund.Period>) -> some View {
        VStack(spacing: 0) {
            growthChart(.card, period: period)
            columns(fund.facts, leading: 3)
                .padding(.top, 17) // Gap: the facts start 17 under the chart's 310, no spacing token
            // 541:11322: Lb2 in the tertiary ink
            DsText("Details as of 23 Nov 2025", variant: .lb2, color: .contentTertiary)
                .fixedSize()
                .frame(height: 17)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.leading, SpacingScale.spaceLg)
                .padding(.top, 19) // Gap: 19 under the facts, no spacing token
        }
        .padding(.bottom, 19) // Gap: 19 under the last line, no spacing token
        .frame(maxWidth: .infinity)
    }

    /// Facts in two columns, the first few on the leading side and the rest on the trailing one (101:16586 …)
    private func columns(_ all: [(label: String, value: String)], leading: Int) -> some View {
        HStack(alignment: .top, spacing: 22) { // Gap: 22 between the columns, no spacing token
            facts(Array(all.prefix(leading)))
                // The leading column is 161 of the card's 364 in the frame
                .frame(width: 161)
            facts(Array(all.dropFirst(leading)))
                .frame(maxWidth: .infinity)
        }
        .padding(.leading, SpacingScale.spaceLg)
        .padding(.trailing, 20) // Gap: 20 at the trailing edge, no spacing token
    }

    /// A column of facts (101:16586 …), 34 from one to the next
    private func facts(_ facts: [(label: String, value: String)]) -> some View {
        Stack(gap: .spaceMdLg) {
            ForEach(Array(facts.enumerated()), id: \.offset) { _, fact in
                HStack(spacing: 0) {
                    copy(fact.label)
                        .fixedSize()
                        .frame(height: 21)
                    Spacer(minLength: SpacingScale.spaceXs)
                    // Gap: Rg 15/21 in the unbound black 56%
                    GapText(fact.value, family: .walsheim, medium: false, size: 15, lineHeight: 21, color: Self.valueInk)
                        .lineLimit(1)
                }
                .accessibilityElement(children: .combine)
            }
        }
    }

    // MARK: The sheet

    /// 101:15020: the white sheet, rounded at the top, that carries the rest of the page
    private var sheet: some View {
        VStack(alignment: .leading, spacing: 0) {
            tab
            rowRule
            VStack(alignment: .leading, spacing: 0) {
                house
                    .padding(.top, 20) // Gap: 20 under the tab's rule, no spacing token
                name
                    .padding(.top, SpacingScale.spaceMd)
                rated
                    .padding(.top, 17) // Gap: 17 under the name, no spacing token
            }
            .padding(.leading, 17) // Gap: 17 inside the sheet, no spacing token
            .padding(.trailing, 41) // Gap: the name is 332 across in the frame's 390, 41 short of the edge; no spacing token
            views
                .padding(.top, 38) // Gap: 38 under the rating, no spacing token
            VStack(spacing: 23) { // Gap: 23 between the cards, no spacing token
                asking(.basics, basics)
                opening(.holdings, holdings)
                opening(.sectors, sectors)
                asking(.charges, charges)
                asking(.managers, managers)
            }
            .padding(.horizontal, SpacingScale.spaceMdLg)
            .padding(.top, 30) // Gap: 30 under the row, no spacing token
            verdict
                .padding(.top, 119) // Gap: 119 under the last card, no spacing token
            // 101:15220: the card under the rating, which the frame leaves empty
            Surface(surface: .surfaceBase, radius: .radius23, border: .borderSubtle, shadow: .token(.shadow1)) {
                Color.clear.frame(height: 321)
            }
            .padding(.horizontal, SpacingScale.spaceMdLg)
            .padding(.top, 27) // Gap: 27 under the rating's line, no spacing token
            .accessibilityHidden(true)
        }
        .padding(.bottom, 43) // Gap: 43 under the last card, no spacing token
        .frame(maxWidth: .infinity, alignment: .leading)
        .background {
            // Gap: the frame throws the sheet's shadow upward (0 −4 48.5 at 7%); Shadow/2 is near it, thrown down
            UnevenRoundedRectangle(topLeadingRadius: RadiusToken.radius27.value, topTrailingRadius: RadiusToken.radius27.value, style: .continuous)
                .fill(ColorScale.surfaceWidget)
                .dsShadow(.shadow2)
        }
    }

    /// 101:15353: the return, in the middle of the 50 pt at the top of the sheet
    private var tab: some View {
        FundGain(fund: fund)
            .frame(maxWidth: .infinity)
            .frame(height: 50)
    }

    /// 101:15333: the fund house's logo on its tile, and its name in capitals
    private var house: some View {
        Stack(direction: .horizontal, gap: .spaceSm, alignment: .center) {
            FundHouseLogo(name: fund.logo ?? "", side: 23, house: fund.house)
            // Gap: Md 17/23 at 5% tracking, in capitals, has no text style
            GapText(fund.house.uppercased(), family: .walsheim, medium: true, size: 17, lineHeight: 23, trackingPercent: 5, color: Self.houseInk)
                .lineLimit(1)
        }
    }

    /// 101:15021: the fund's name. Gap: GT Walsheim Md 35/43 has no text style
    private var name: some View {
        GapText(fund.title, family: .walsheim, medium: true, size: 35, lineHeight: 43, color: ColorScale.contentPrimary)
            .fixedSize(horizontal: false, vertical: true)
            .accessibilityLabel(fund.name)
            .accessibilityAddTraits(.isHeader)
    }

    /// How many of five dots a rating fills
    private var filled: Int {
        min(max(Int(fund.rating.rounded()), 0), 5)
    }

    private var tone: MutualFundsHomeV2View.Tone {
        MutualFundsHomeV2View.Tone(score: fund.rating)
    }

    /// 101:15359: "Decade Rating", then the rating as the lists write it
    private var rated: some View {
        Stack(direction: .horizontal, gap: .spaceMd, alignment: .center) {
            // Gap: Reckless Regular 17/21 has no text style
            GapText("Decade Rating", family: .reckless, medium: false, size: 17, lineHeight: 21, color: ColorScale.contentPrimary)
                .fixedSize()
            FundRatingMark(rating: String(format: "%.1f", fund.rating), filled: filled, tone: tone)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Decade rating \(String(format: "%.1f", fund.rating)) of 5")
    }

    /// 101:15463: "Market", chosen, then "For you" and "View research"; the row runs off the trailing edge
    private var views: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            Stack(direction: .horizontal, gap: .spaceMd, alignment: .center) {
                view("Market", orb: "MFDetailOrbMarket", chosen: true)
                view("For you", orb: "MFDetailOrbForYou", chosen: false)
                view("View research", orb: "MFDetailOrbResearch", chosen: false)
            }
            .padding(.horizontal, SpacingScale.spaceMdLg)
        }
        .scrollClipDisabled()
    }

    /// 101:15464, 101:15475: an orb and a word in a pill. The chosen one is black, inside a 2 pt edge on the sheet
    /// and with none in the holdings' pop-up (101:17212). Gap: the
    /// pills not chosen are #FEFEFE with a 1 pt edge in the frame; here they are the white widget surface with
    /// the hairline.
    private func view(_ title: String, orb: String, chosen: Bool, edged: Bool = true) -> some View {
        let edged = chosen && edged
        // Radius/27 on a pill 49 or 53 tall is a capsule, and is drawn as one: a continuous corner wider than half
        // the pill's height bulges at its ends
        return Surface(surface: chosen ? .surfaceInverse : .surfaceWidget, shape: .capsule, border: chosen ? nil : .borderSubtle, shadow: .token(edged ? .shadow2 : .shadow1)) {
            Stack(direction: .horizontal, gap: .spaceMd, alignment: .center) {
                // The orb is exported with its own soft shadow, 44.25 across around its 27
                Image(orb)
                    .resizable()
                    .frame(width: 44.25, height: 44.25)
                    .frame(width: 27, height: 27)
                    .accessibilityHidden(true)
                copy(title, color: chosen ? ColorScale.contentOnColor : ColorScale.contentPrimary)
                    .fixedSize()
                    .frame(height: 21)
            }
            .padding(.horizontal, edged ? 17 : SpacingScale.spaceLg) // Gap: 15 inside the chosen pill's 2 pt edge, no spacing token
            .padding(.vertical, edged ? 13 : 11) // Gap: 11 above and below, inside the chosen pill's edge; no spacing token
            // The orb's drawing is square, and its shadow's corner would show past the pill's round end
            .clipShape(Capsule())
        }
        .overlay {
            if edged {
                Capsule()
                    .strokeBorder(ColorScale.borderStrong, lineWidth: 2) // Gap: the chosen pill's 2 pt edge, not the hairline
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(chosen ? .isSelected : [])
    }

    // MARK: Cards

    /// A card's title (101:15382). Gap: H5 (Md 19/27) in the unbound #212121
    private func heading(_ string: String) -> some View {
        GapText(string, family: .walsheim, medium: true, size: 19, lineHeight: 27, color: Self.titleInk)
            .fixedSize()
            .accessibilityAddTraits(.isHeader)
    }

    /// Body copy. Gap: P4 on the 21 pt line this file gives it (the token's line is 23), so that a row's words sit
    /// on one baseline with its figures
    private func copy(_ string: String, color: Color = ColorScale.contentPrimary) -> some View {
        GapText(string, family: .walsheim, medium: false, size: 15, lineHeight: 21, color: color)
    }

    /// The small line under a name. Gap: P5 on the 19 pt line this file gives it (the token's line is 21)
    private func small(_ string: String) -> some View {
        GapText(string, family: .walsheim, medium: false, size: 13, lineHeight: 19, color: ColorScale.contentTertiary)
    }

    /// The 1 pt rule under the sheet's tab and under a row in a box (101:15358, 101:15114)
    private var rowRule: some View {
        ColorScale.borderSubtle.frame(height: 1) // Gap: these rules are 1 pt, not the hairline
    }

    /// A share of the fund as the frame writes it: "6.42%"
    private static func share(_ value: Double) -> String {
        String(format: "%.2f%%", value)
    }

    /// A card with its title, the arrows beside it, and under them a box of rows with a 1 pt edge (101:15085)
    private func boxed<Rows: View>(_ title: String, @ViewBuilder rows: @escaping () -> Rows) -> some View {
        Surface(surface: .surfaceWidget, radius: .radius23) {
            boxedBody(title, rows: rows)
        }
    }

    /// What is in such a card: the title, the arrows and the box of rows
    private func boxedBody<Rows: View>(_ title: String, @ViewBuilder rows: @escaping () -> Rows) -> some View {
        VStack(alignment: .leading, spacing: 17) { // Gap: 17 under the title, no spacing token
            HStack(alignment: .top, spacing: 0) {
                heading(title)
                Spacer(minLength: 0)
                // 101:15087: the arrows, turned as the frame turns them
                Image("MFDetailExpand")
                    .scaleEffect(x: -1, y: 1)
                    .padding(.top, 6) // Gap: the arrows sit 6 under the title's top, no spacing token
                    .accessibilityHidden(true)
            }
            .padding(.horizontal, 4) // Gap: the title is 4 further in than the box, no spacing token
            VStack(spacing: 0, content: rows)
                .clipShape(RoundedRectangle(cornerRadius: RadiusToken.radius15.value, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: RadiusToken.radius15.value, style: .continuous).strokeBorder(ColorScale.borderSubtle, lineWidth: 1)) // Gap: a 1 pt edge, not the hairline
        }
        .padding(.horizontal, SpacingScale.spaceLg)
        .padding(.vertical, 17) // Gap: 17 above and below, no spacing token
    }

    /// A 57 pt row in a box: a 27 pt badge, a name, and a share at the trailing edge (101:15089)
    private func row<Badge: View>(_ name: String, share value: Double, ink: Color, ruled: Bool, @ViewBuilder badge: () -> Badge) -> some View {
        HStack(spacing: 11) { // Gap: 11 from the badge to the name, no spacing token
            badge()
                .frame(width: 27, height: 27)
                .accessibilityHidden(true)
            copy(name)
                .lineLimit(1)
                .frame(height: 21)
            Spacer(minLength: SpacingScale.spaceXs)
            // Gap: Rg 15/21, P4 on this file's line; a holding's is in a utility colour with no content token
            GapText(Self.share(value), family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ink)
                .fixedSize()
        }
        .padding(.horizontal, SpacingScale.spaceLg)
        .frame(height: 57)
        .overlay(alignment: .bottom) {
            if ruled { rowRule }
        }
        .accessibilityElement(children: .combine)
    }

    /// 101:15371: Fund basics, a fact to a row with hairlines between, and "Scheme document" beside the title
    private var basics: some View {
        Surface(surface: .surfaceWidget, radius: .radius23) {
            VStack(alignment: .leading, spacing: 0) {
                HStack(alignment: .top, spacing: 0) {
                    heading("Fund basics")
                    Spacer(minLength: SpacingScale.spaceXs)
                    copy("Scheme document", color: ColorScale.contentQuaternary)
                        .fixedSize()
                        .frame(height: 21)
                }
                .padding(.horizontal, 19) // Gap: 19 inside the card, no spacing token
                .padding(.top, 17) // Gap: 17 over the title, no spacing token
                .padding(.bottom, 6) // Gap: 6 under the title, no spacing token
                ForEach(Array(fund.facts.enumerated()), id: \.offset) { index, fact in
                    HStack(spacing: 0) {
                        copy(fact.label)
                            .fixedSize()
                            .frame(height: 21)
                        Spacer(minLength: SpacingScale.spaceXs)
                        // Gap: Rg 15/21 in the unbound black 56%
                        GapText(fact.value, family: .walsheim, medium: false, size: 15, lineHeight: 21, color: Self.valueInk)
                            .fixedSize()
                    }
                    .padding(.horizontal, 19) // Gap: 19 inside the card, no spacing token
                    .padding(.vertical, SpacingScale.spaceLg)
                    .overlay(alignment: .bottom) {
                        if index < fund.facts.count - 1 {
                            Self.factRule
                                .frame(height: BorderTokens.hairline)
                                .padding(.horizontal, SpacingScale.spaceLg)
                        }
                    }
                    .accessibilityElement(children: .combine)
                }
            }
            .padding(.bottom, 4) // Gap: 4 under the last row, no spacing token
        }
    }

    /// 101:15085: the five largest holdings, a row each, with each one's share in green
    private var holdings: some View {
        boxed("Fund holdings") { largestHoldings }
    }

    @ViewBuilder private var largestHoldings: some View {
        let largest = Array(fund.holdings.prefix(5))
        ForEach(Array(largest.enumerated()), id: \.element.id) { place, holding in
            row(holding.name, share: holding.share, ink: Self.upInk, ruled: place < largest.count - 1) {
                // 101:15099: the company's logo on a round badge, on the page's ground
                Image(holding.logo)
                    .resizable()
                    .scaledToFit()
                    .frame(width: 21.706, height: 21.706)
                    .clipShape(Circle())
                    .frame(width: 27, height: 27)
                    .background(Circle().fill(ColorScale.surfaceBase))
                    .overlay(Circle().strokeBorder(ColorScale.borderSubtle, lineWidth: 0.371)) // Gap: the badge's 0.371 stroke is not the hairline
            }
        }
    }

    // MARK: Pop-ups

    private func open(_ section: FundContext.FundSection) {
        guard popUp == nil else { return }
        Haptics.tap()
        popMove = 0
        popGrow = 0
        // The pop-up starts in the card's place and sets off once it is there (`popUpLayer`)
        popUp = section
    }

    private func closePopUp() {
        guard popUp != nil, popGrow > 0 else { return }
        Haptics.tap()
        withAnimation(Self.closeMove) { popMove = 0 }
        withAnimation(Self.closeGrow, completionCriteria: .removed) {
            popGrow = 0
        } completion: {
            popUp = nil
        }
    }

    /// How tall a pop-up is, where it is not as tall as the screen lets it be: the sectors' is its title and
    /// five sectors, and the chart's its title, the chart and two rows of figures
    private func height(of section: FundContext.FundSection) -> CGFloat? {
        switch section {
        case .sectors: 504
        case .growth: 535
        default: nil
        }
    }

    /// 101:17152: a card opened out over the page. It is the card itself, grown from where it is on the page to
    /// 13 from either side: as tall as the screen lets it be, 17 under the status bar and 30 over the foot of the
    /// screen, or as tall as what it holds, in the middle of that. The card's own contents give way to the
    /// pop-up's as it grows, and the page behind is covered. The frame draws the holdings' open; how a pop-up
    /// gets there is not drawn.
    private func popUpLayer(_ section: FundContext.FundSection) -> some View {
        GeometryReader { geo in
            let from = places.frames[section] ?? .zero
            let full = CGRect(x: 13, y: 17, width: geo.size.width - 26, height: geo.size.height - 47)
            let tall = min(height(of: section) ?? full.height, full.height)
            let to = CGRect(x: full.minX, y: full.midY - tall / 2, width: full.width, height: tall)
            let grown = min(max(popGrow, 0), 1)
            let shape = RoundedRectangle(cornerRadius: RadiusToken.radius23.value + (RadiusToken.radius27.value - RadiusToken.radius23.value) * grown, style: .continuous)
            ZStack(alignment: .topLeading) {
                // The page is covered by its own ground. Gap: the frame has the plain ground behind the pop-up;
                // here a little of the page shows through the system's thinnest material
                ZStack {
                    Rectangle().fill(.ultraThinMaterial)
                    ColorScale.surfaceSunken1.opacity(0.8)
                }
                .opacity(grown)
                .ignoresSafeArea()
                .contentShape(Rectangle())
                .onTapGesture(perform: closePopUp)
                .accessibilityLabel("Close")
                .accessibilityAddTraits(.isButton)
                ZStack(alignment: .topLeading) {
                    compact(section)
                        .frame(width: from.width)
                        // The card's contents are gone by a third of the way, as the pop-up's start to come in
                        .opacity(1 - min(grown / 0.3, 1))
                        .allowsHitTesting(false)
                        .accessibilityHidden(true)
                    expanded(section)
                        .frame(width: to.width, height: to.height, alignment: .top)
                        .opacity(min(max((popGrow - 0.25) / 0.45, 0), 1))
                }
                .frame(width: from.width + (to.width - from.width) * popGrow,
                       height: max(from.height + (to.height - from.height) * popGrow, 1), alignment: .topLeading)
                .clipShape(shape)
                .background(shape.fill(ColorScale.surfaceWidget).dsShadow(.shadow2))
                .offset(x: from.minX + (to.minX - from.minX) * popMove, y: from.minY + (to.minY - from.minY) * popMove)
            }
        }
        .onAppear {
            withAnimation(Self.openMove) { popMove = 1 }
            withAnimation(Self.openGrow) { popGrow = 1 }
        }
        .accessibilityAddTraits(.isModal)
        .accessibilityAction(.escape, closePopUp)
    }

    /// What the card holds on the page, which the pop-up starts as
    @ViewBuilder private func compact(_ section: FundContext.FundSection) -> some View {
        switch section {
        case .holdings: if layout == .card { holdingsCard } else { boxedBody("Fund holdings") { largestHoldings } }
        case .sectors: if layout == .card { sectorsCard } else { boxedBody("Sectors exposure") { largestSectors } }
        case .growth:
            switch layout {
            case .card: growthBody(period: $period)
            case .sheet: growthChart(.sheet, period: $period)
            }
        default: EmptyView()
        }
    }

    /// What the pop-up holds once it is open
    @ViewBuilder private func expanded(_ section: FundContext.FundSection) -> some View {
        switch section {
        case .holdings: allHoldings
        case .sectors: allSectors
        case .growth: allGrowth
        default: EmptyView()
        }
    }

    /// A pop-up's title, with what stands under it, over what the pop-up holds. A drag down on the title closes
    /// the pop-up, and a tap inside it is not a tap on the page behind it.
    private func popUpBody<Under: View, Content: View>(_ title: String, @ViewBuilder under: () -> Under, @ViewBuilder content: () -> Content) -> some View {
        VStack(spacing: 0) {
            VStack(spacing: 23) { // Gap: 23 under the title, no spacing token
                // Gap: Md 23/31 has no text style (H4 is 23/35)
                GapText(title, family: .walsheim, medium: true, size: 23, lineHeight: 31, color: Self.titleInk)
                    .fixedSize()
                    .frame(maxWidth: .infinity)
                    .accessibilityAddTraits(.isHeader)
                under()
            }
            .padding(.horizontal, 17) // Gap: 17 inside the pop-up, no spacing token
            .padding(.top, 21) // Gap: 21 over the title, no spacing token
            .padding(.bottom, 10) // Gap: what is under is cut off 10 under the title's part, no spacing token
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 12)
                    .onEnded { value in
                        if value.translation.height > 50 { closePopUp() }
                    }
            )
            content()
        }
        .contentShape(Rectangle())
        .onTapGesture {}
    }

    /// 101:17152: "All", chosen, then "Sector" and "Fund", and every holding, the largest first, which scroll
    /// under them
    private var allHoldings: some View {
        popUpBody("Fund holdings") {
            // 101:17211
            Stack(direction: .horizontal, gap: .spaceMd, alignment: .center) {
                view("All", orb: "MFDetailOrbMarket", chosen: true, edged: false)
                view("Sector", orb: "MFDetailOrbForYou", chosen: false)
                view("Fund", orb: "MFDetailOrbResearch", chosen: false)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        } content: {
            ScrollView(showsIndicators: false) {
                LazyVStack(spacing: 0) {
                    ForEach(fund.holdings) { holding in
                        popUpRow(holding.name, under: "Equity • \(holding.sector)", share: holding.share) {
                            Image(holding.logo)
                                .resizable()
                                .scaledToFit()
                                .frame(width: 32.961, height: 32.961)
                                .clipShape(Circle())
                        }
                    }
                }
                .padding(.top, 17) // Gap: the first holding is 27 under the row, 17 inside the list; no spacing token
                .padding(.horizontal, 17) // Gap: 17 inside the pop-up, no spacing token
            }
        }
    }

    /// The sectors' pop-up, in the manner of the holdings': each sector with its drawing, the largest of the
    /// fund's holdings that are in it, and its share. No frame draws it.
    private var allSectors: some View {
        popUpBody("Sectors exposure") {
            EmptyView()
        } content: {
            VStack(spacing: 0) {
                ForEach(fund.sectors, id: \.name) { sector in
                    popUpRow(sector.name, under: fund.companies(in: sector.name), share: sector.share) {
                        if let art = MutualFund.sectorArt[sector.name] {
                            Image(art)
                                .resizable()
                                .scaledToFit()
                                .frame(width: 26, height: 26)
                        }
                    }
                }
            }
            .padding(.top, 17) // Gap: the first sector is 27 under the title, as the holdings are under their row; no spacing token
            .padding(.horizontal, 17) // Gap: 17 inside the pop-up, no spacing token
        }
    }

    /// The chart's pop-up, in the manner of the holdings': the chart, taller, and under it what the NAV has done
    /// over the period it shows. No frame draws it.
    private var allGrowth: some View {
        popUpBody("Fund performance") {
            EmptyView()
        } content: {
            VStack(spacing: 17) { // Gap: 17 under the chart, as in the card; no spacing token
                growthChart(.popUp, period: $period)
                columns(spread, leading: 2)
            }
            .frame(maxWidth: .infinity)
        }
    }

    /// What the NAV has done over the period the chart shows: where it is, its highest and lowest, and how far
    /// it has moved from the period's start, written as the fund's facts are
    private var spread: [(label: String, value: String)] {
        let series = fund.chart(for: period).series
        let last = series.last ?? 1
        let prices = series.map { fund.nav * $0 / last }
        func rupees(_ price: Double) -> String { "Rs" + String(format: "%.2f", price) }
        return [("Nav", rupees(fund.nav)),
                ("\(period.rawValue) high", rupees(prices.max() ?? fund.nav)),
                ("\(period.rawValue) low", rupees(prices.min() ?? fund.nav)),
                ("\(period.rawValue) change", String(format: "%+.1f%%", (last / (series.first ?? 1) - 1) * 100))]
    }

    /// 101:17155: a row of a pop-up, 85 from one to the next: a 41 pt badge, a name over a line about it, and a
    /// share of the fund in lavender, then a rule
    private func popUpRow<Badge: View>(_ name: String, under: String, share value: Double, @ViewBuilder badge: () -> Badge) -> some View {
        VStack(spacing: 20) { // Gap: 20 from a row to its rule, no spacing token
            HStack(alignment: .top, spacing: SpacingScale.spaceLg) {
                badge()
                    .frame(width: 41, height: 41)
                    .background(Circle().fill(ColorScale.surfaceBase))
                    .overlay(Circle().strokeBorder(ColorScale.borderSubtle, lineWidth: 0.563)) // Gap: the badge's 0.563 stroke is not the hairline
                    .padding(.top, 1) // Gap: the badge sits 1 under the name's top, no spacing token
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 1) { // Gap: 1 under the name, no spacing token
                    // Gap: P3 on the 23 pt line this file gives it (the token's line is 25). A long name is given in full
                    GapText(name, family: .walsheim, medium: false, size: 17, lineHeight: 23, color: ColorScale.contentPrimary)
                        .fixedSize(horizontal: false, vertical: true)
                    small(under)
                        .lineLimit(1)
                }
                Spacer(minLength: SpacingScale.spaceXs)
                // Gap: P3 on this file's line, in an accent colour with no content token
                GapText(Self.share(value), family: .walsheim, medium: false, size: 17, lineHeight: 23, color: Self.holdingInk)
                    .fixedSize()
            }
            rowRule
        }
        .padding(.bottom, 21) // Gap: 21 from a rule to the next row, no spacing token
        .accessibilityElement(children: .combine)
    }

    /// 101:15119: the five largest sectors, a row each, with each one's drawing
    private var sectors: some View {
        boxed("Sectors exposure") { largestSectors }
    }

    @ViewBuilder private var largestSectors: some View {
        let largest = Array(fund.sectors.prefix(5))
        ForEach(Array(largest.enumerated()), id: \.element.name) { place, sector in
            row(sector.name, share: sector.share, ink: ColorScale.contentPrimary, ruled: place < largest.count - 1) {
                if let art = MutualFund.sectorArt[sector.name] {
                    Image(art)
                }
            }
        }
    }

    /// 101:15195: Fund charges, numbered, each with its name in yellow over what it comes to
    private var charges: some View {
        Surface(surface: .surfaceWidget, radius: .radius23) {
            VStack(alignment: .leading, spacing: 21) { // Gap: 21 between the charges, no spacing token
                heading("Fund charges")
                ForEach(Array(fund.charges.enumerated()), id: \.offset) { place, charge in
                    HStack(alignment: .top, spacing: 0) {
                        // Gap: Md 21/29 has no text style
                        GapText("\(place + 1)", family: .walsheim, medium: true, size: 21, lineHeight: 29, color: ColorScale.contentPrimary)
                            .fixedSize()
                            // The names start 47 after the numbers do
                            .frame(width: 47, alignment: .leading)
                        Stack(gap: .spaceXs) {
                            copy(charge.label, color: Self.chargeInk)
                                .fixedSize()
                                .frame(height: 21)
                            // Gap: P2 on the 27 pt line this file gives it
                            GapText(charge.value, family: .walsheim, medium: false, size: 19, lineHeight: 27, color: ColorScale.contentPrimary)
                                .fixedSize()
                        }
                    }
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("\(charge.label == "Exist load" ? "Exit load" : charge.label), \(charge.value)")
                }
            }
            .padding(.horizontal, 19) // Gap: 19 inside the card, no spacing token
            .padding(.vertical, 17) // Gap: 17 above and below, no spacing token
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    /// 101:15209: the managers' portraits side by side, running off the card's trailing edge
    private var managers: some View {
        Surface(surface: .surfaceWidget, radius: .radius23) {
            VStack(alignment: .leading, spacing: SpacingScale.spaceMdLg) {
                heading("Fund managers")
                    .padding(.leading, 19) // Gap: 19 inside the card, no spacing token
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(alignment: .top, spacing: 19) { // Gap: 19 between the portraits, no spacing token
                        ForEach(Array(fund.managers.enumerated()), id: \.offset) { _, manager in
                            Stack(gap: .spaceMd) {
                                Image(manager.portrait)
                                    .resizable()
                                    .scaledToFill()
                                    .frame(width: 188, height: 203)
                                    .frame(width: 176, height: 186)
                                    // The frame has #33302F behind the portrait, which covers it; drawn here it
                                    // showed as a dark fringe round the corners, so it is left out
                                    .clipShape(RoundedRectangle(cornerRadius: RadiusToken.radius27.value, style: .continuous))
                                    .accessibilityHidden(true)
                                Stack {
                                    copy(manager.name)
                                        .fixedSize()
                                        .frame(height: 21)
                                    small(manager.since)
                                        .fixedSize()
                                        .frame(height: 19)
                                }
                            }
                            .accessibilityElement(children: .combine)
                        }
                    }
                    .padding(.horizontal, 19) // Gap: 19 inside the card, no spacing token
                }
                // The row scrolls sideways, so a swipe along it is not one that sends the card to the advisor
                .background(SwipeShield())
            }
            .padding(.top, 17) // Gap: 17 over the title, no spacing token
            .padding(.bottom, SpacingScale.space3xl)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    /// 101:15222, 101:15221: the rating again, large, over its dots, and "Decade fund rating" under them. The
    /// frame writes 4.9 here and 4.7 under the name; the page writes the fund's one rating in both places.
    private var verdict: some View {
        VStack(spacing: 11) { // Gap: 11 under the dots, no spacing token
            VStack(spacing: 16) { // Gap: 9 in the frame; the figure sits 7 lower on its 49 pt line here, so 16. No spacing token
                // Gap: Reckless SemiBold 53/49 has no text style, and the design system has no SemiBold face: Medium here
                GapText(String(format: "%.1f", fund.rating), family: .reckless, medium: true, size: 53, lineHeight: 49, color: tone.dot)
                    .fixedSize()
                FundRatingDots(filled: filled, tone: tone)
            }
            // Gap: Md 23/31 has no text style (H4 is 23/35)
            GapText("Decade fund rating", family: .walsheim, medium: true, size: 23, lineHeight: 31, color: Self.titleInk)
                .fixedSize()
        }
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Decade fund rating, \(String(format: "%.1f", fund.rating)) of 5")
        .accessibilityAddTraits(.isHeader)
    }

    // MARK: Fund rank & review

    /// A tap on the dial: "Fund rank & review" opens out of it
    private func openRankSheet() {
        guard !rankSheet, popUp == nil, showing == .rank else { return }
        Haptics.tap()
        sheetMove = 0
        sheetGrow = 0
        // The sheet starts in the dial's place and sets off once it is there (`rankSheetLayer`)
        rankSheet = true
    }

    private func closeRankSheet() {
        guard rankSheet, sheetGrow > 0 else { return }
        Haptics.tap()
        withAnimation(Self.closeMove) { sheetMove = 0 }
        withAnimation(Self.closeGrow, completionCriteria: .removed) {
            sheetGrow = 0
        } completion: {
            rankSheet = false
        }
    }

    /// 532:9525: "Fund rank & review", 11 from the screen's sides and 39 under the status bar, opened out of the
    /// dial as the page's cards open out into their pop-ups: it starts as the dial's own round, in the dial's
    /// place, and grows to the sheet as it travels there, what is in it coming in once it has room. The dial
    /// goes with it, from its place on the page to its place in the sheet, a little smaller: it is drawn here,
    /// over the sheet, turned as the page's is. A tap outside the sheet, or on its cross, takes it back into
    /// the dial.
    private var rankSheetLayer: some View {
        GeometryReader { geo in
            let from = dialPlace
            let to = CGRect(x: 11, y: 39, width: geo.size.width - 22, height: FundRankSheet.height)
            let grown = min(max(sheetGrow, 0), 1)
            let shape = RoundedRectangle(cornerRadius: from.width / 2 + (RadiusToken.radius27.value - from.width / 2) * grown, style: .continuous)
            // The dial's own 200: from where it is on the page to where the sheet has it
            let dialTo = FundRankSheet.dialPlace(in: to.width)
            let dialAt = CGPoint(x: from.minX + (to.minX + dialTo.x - from.minX) * sheetMove, y: from.minY + (to.minY + dialTo.y - from.minY) * sheetMove)
            let rank = ranking.rank(of: fund)
            ZStack(alignment: .topLeading) {
                // The page is covered by its own ground, as it is behind a pop-up
                ZStack {
                    Rectangle().fill(.ultraThinMaterial)
                    ColorScale.surfaceSunken1.opacity(0.8)
                }
                .opacity(grown)
                .ignoresSafeArea()
                .contentShape(Rectangle())
                .onTapGesture(perform: closeRankSheet)
                .accessibilityLabel("Close")
                .accessibilityAddTraits(.isButton)
                FundRankSheet(rank: rank, among: ranking.among, score: ranking.score(of: fund), onClose: closeRankSheet)
                    .frame(width: to.width, height: to.height, alignment: .top)
                    // What is in it comes in once the sheet has room for it
                    .opacity(min(max((sheetGrow - 0.45) / 0.4, 0), 1))
                    .frame(width: from.width + (to.width - from.width) * sheetGrow,
                           height: max(from.height + (to.height - from.height) * sheetGrow, 1), alignment: .topLeading)
                    .clipShape(shape)
                    .background(shape.fill(ColorScale.surfaceWidget).dsShadow(.shadow3).opacity(min(grown / 0.15, 1)))
                    .contentShape(shape)
                    .onTapGesture {}
                    .offset(x: from.minX + (to.minX - from.minX) * sheetMove, y: from.minY + (to.minY - from.minY) * sheetMove)
                // 541:10777: the dial, as the page has it, turned to the rank it is on
                FundDial.Still(rank: String(rank), score: ranking.score(of: fund), worded: true, spin: Double(rank - ranking.rank(of: opened)) * 30)
                    .scaleEffect(1 + (FundRankSheet.dialScale - 1) * sheetGrow, anchor: .topLeading)
                    .offset(x: dialAt.x, y: dialAt.y)
                    .allowsHitTesting(false)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("Fund rank \(rank) of \(ranking.count), score \(String(format: "%.1f", ranking.score(of: fund))) of 5")
            }
        }
        .onAppear {
            withAnimation(Self.openMove) { sheetMove = 1 }
            withAnimation(Self.openGrow) { sheetGrow = 1 }
        }
        .accessibilityAddTraits(.isModal)
        .accessibilityAction(.escape, closeRankSheet)
    }

    // MARK: Switch fund plan

    /// "View switch details": the page opens with the two rows in their places, and they set off once it is there
    private func openSwitchPlan(_ rows: SwitchRows) {
        guard switchPlan == nil, popUp == nil, !rankSheet else { return }
        switchMove = 0
        switchGrow = 0
        switchPlan = rows
    }

    /// Back: the two cards go back into their rows, and the page goes once they are there
    private func closeSwitchPlan() {
        guard switchPlan != nil, switchGrow > 0 else { return }
        withAnimation(Self.closeMove) { switchMove = 0 }
        withAnimation(Self.closeGrow, completionCriteria: .removed) {
            switchGrow = 0
        } completion: {
            switchPlan = nil
        }
    }

    // MARK: The foot

    /// 101:15391: the wash at the foot of the screen, 125 tall, with "Ask advisor" and "Start SIP" on it
    /// (`MutualFundFoot`). Gap: the frame blurs what is behind the wash by 12; here it is the system's thinnest
    /// material.
    private var foot: some View {
        VStack(spacing: 0) {
            Spacer(minLength: 0)
            ZStack {
                Rectangle().fill(.ultraThinMaterial)
                LinearGradient(colors: [Self.footTop, Self.footWash], startPoint: .top, endPoint: .bottom)
            }
            .frame(height: 125)
        }
        .ignoresSafeArea(edges: .bottom)
        .allowsHitTesting(false)
        .overlay {
            if ownsFoot {
                MutualFundFoot(move: 1, grow: 1)
                    .opacity(covered ? 0 : 1)
                    .allowsHitTesting(!covered)
                    .animation(.easeOut(duration: 0.2), value: covered)
            }
        }
        // "Ask advisor" is 17 in and 17 over the home indicator, whichever page draws it
        .overlay(alignment: .bottomLeading) {
            AdvisorPillTap()
                .padding(.leading, 17) // Gap: 17 from the leading edge, no spacing token
                .padding(.bottom, 17) // Gap: 17 over the home indicator, no spacing token
        }
    }
}

/// A card that a tap opens out. What is in the card keeps its own taps (the chart's periods). A finger lifted
/// after a hold is not a tap: the card is then held, lifted out of the page, and the tap is let go.
private struct OpeningCard<Card: View>: View {
    let open: () -> Void
    @ViewBuilder let card: () -> Card
    @Environment(\.askAbout) private var ask

    var body: some View {
        card()
            .contentShape(Rectangle())
            .onTapGesture {
                if ask.held == nil { open() }
            }
    }
}

/// The fund page's "Ask advisor" pill as something to tap: it opens the advisor's composer (`advisorComposer`).
/// The pill itself is drawn by `MutualFundFoot`, which a homepage may be carrying over the page.
private struct AdvisorPillTap: View {
    @Environment(\.askAbout) private var ask

    var body: some View {
        Color.clear
            .frame(width: 169, height: 53)
            .contentShape(Capsule())
            .onTapGesture { ask.open() }
            .accessibilityLabel("Ask advisor")
            .accessibilityAddTraits(.isButton)
    }
}

/// The bar at the foot of the mutual funds pages, as one thing that changes between them. On a homepage it is
/// the advisor's pill ("Ask your advisor", as `advisorBar()` draws it at rest) and the mic. On a fund's page
/// (101:15392) the advisor's pill has drawn in to "Ask advisor", and the mic has opened out, into the room she
/// left, as "Start SIP". The bar can be anywhere between the two: it is what `FundPush` moves as a fund's page
/// comes in, goes back, or is dragged.
///
/// Where its parts are and how big they are go separately, as the chat's page does when it grows out of its icon:
/// `move` is how far they have travelled and `grow` how far they have changed size, each from 0 on a homepage to
/// 1 on a fund's page. Each has its own spring, so a part arrives a little ahead of its size, which goes just
/// past and settles.
struct MutualFundFoot: View, Animatable {
    @Environment(\.advisorPictured) private var advisorPictured
    /// How far the parts have travelled: 0 on a homepage, 1 on a fund's page
    var move: CGFloat
    /// How far they have changed size, and changed over from one page's contents to the other's
    var grow: CGFloat
    /// Where a homepage has its pill: its top this far above the foot of the screen, and, over a bar of tabs, it
    /// and the mic this far in from the screen's sides (17 in, and the pill 294 across, without)
    var homeRise: CGFloat = 100
    var homeInset: CGFloat? = nil

    var animatableData: AnimatablePair<CGFloat, CGFloat> {
        get { AnimatablePair(move, grow) }
        set {
            move = newValue.first
            grow = newValue.second
        }
    }

    private static let pillFill = Color(hex: 0xF9F9F9) // Gap: #F9F9F9, the foot's pills, is unbound
    private static let pillEdge = Color.black.opacity(0.31) // Gap: black 31%, the pills' edge, is unbound
    private static let promptInk = Color.black.opacity(0.67) // Gap: black 67%, the advisor's prompt, is unbound

    /// A place between a homepage's and a fund page's
    private func place(_ from: CGFloat, _ to: CGFloat) -> CGFloat { from + (to - from) * move }

    /// A size between a homepage's and a fund page's
    private func size(_ from: CGFloat, _ to: CGFloat) -> CGFloat { from + (to - from) * grow }

    /// 0 until `grow` reaches `from`, 1 once it reaches `to`
    private func rise(_ from: CGFloat, _ to: CGFloat) -> CGFloat { min(max((grow - from) / (to - from), 0), 1) }

    /// A pill of the foot (101:15393): its fill, its edge, and its own soft shadow
    private var pill: some View {
        Capsule()
            .fill(Self.pillFill)
            .overlay(Capsule().stroke(Self.pillEdge, lineWidth: BorderTokens.hairline))
            .shadow(color: Color.black.opacity(0.03), radius: 15 - 7.5 * rise(0, 1), x: 0, y: 3) // Gap: the pill's own soft shadow, 0 3 15 at 3%, not a Shadow style. ds-lint-ignore: no_raw_shadow
    }

    var body: some View {
        GeometryReader { geo in
            let wide = geo.size.width
            let foot = geo.size.height
            // Both pills are 100 up from the foot on a homepage (more over its tabs) and 104 on a fund's page
            let top = place(foot - homeRise, foot - 104)
            // The advisor's pill: 294 across on a homepage (the row less the mic over its tabs), 169 on a fund's page
            let advisor = CGRect(x: place(homeInset ?? 17, 17), y: top, width: size(homeInset.map { wide - 2 * $0 - 62 } ?? 294, 169), height: 53)
            // The mic's 53 pt round, 9 clear of the homepage's pill, opens out into "Start SIP": from 9 clear of the
            // advisor's 169 to 17 short of the trailing edge, which is 178 across in the frame
            let start = CGRect(x: place(homeInset.map { wide - $0 - 53 } ?? 320, 195), y: top, width: size(53, wide - 212), height: 53)
            let face = size(32.9508, 42.8361)
            ZStack(alignment: .topLeading) {
                pill
                    .opacity(rise(0.15, 0.55))
                    .frame(width: start.width, height: start.height)
                    .at(start.minX, start.minY)
                startSIP
                    .opacity(rise(0.5, 1))
                    .frame(width: start.width, height: start.height)
                    .clipShape(Capsule())
                    .at(start.minX, start.minY)
                // The mic gives way in the middle of the pill it opens into; its drawing carries its shadow, 129
                // across around its 53
                Image("MicButton")
                    .resizable()
                    .frame(width: 129, height: 129)
                    .opacity(1 - rise(0.15, 0.55))
                    .at(start.midX - 26.5 - 38, start.minY - 35)
                pill
                    .frame(width: advisor.width, height: advisor.height)
                    .at(advisor.minX, advisor.minY)
                // A homepage's plus and prompt stay where they are and are lost as the pill draws in over them;
                // "Ask advisor" comes in beside her face once it has
                ZStack(alignment: .topLeading) {
                    Group {
                        Image("PlusIcon")
                            .resizable()
                            .frame(width: 13.0239, height: 13.0156)
                            .at(13.99, 20.82)
                        // Set as `advisorBar()` sets it, so that the one takes over from the other without a jump
                        Text("Ask your advisor") // ds-lint-ignore: no_raw_text
                            .font(FigmaFont.walsheim(17)) // ds-lint-ignore: no_hand_set_type
                            .foregroundStyle(Self.promptInk)
                            .fixedSize()
                            .frame(height: 23)
                            .at(78, 15)
                    }
                    .opacity(1 - rise(0, 0.35))
                    // 101:15574
                    DsText("Ask advisor", variant: .h6)
                        .fixedSize()
                        .frame(height: 23)
                        .at(56, 15)
                        .opacity(rise(0.5, 1))
                }
                .frame(width: advisor.width, height: advisor.height, alignment: .topLeading)
                .clipShape(Capsule())
                .at(advisor.minX, advisor.minY)
                // Her face moves from beside the plus to the leading end of her pill, and grows from 30 to 39
                Group {
                    if advisorPictured {
                        Image("PillAvatar")
                            .resizable()
                            .opacity(1 - rise(0.3, 0.8))
                        Image("MFDetailAvatar")
                            .resizable()
                            .opacity(rise(0.3, 0.8))
                    } else {
                        // The agent's face is one drawing at either size: her round is 30 in the pill's 32.95
                        AgentFace(picture: "PillAvatar", face: 30 / 32.9508)
                    }
                }
                .frame(width: face, height: face)
                .at(advisor.minX + place(39.525, 5.082), advisor.minY + place(10.525, 5.082))
            }
        }
        .ignoresSafeArea()
        .allowsHitTesting(false)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(grow > 0.5 ? "Ask advisor, Start SIP" : "Ask your advisor")
    }

    /// 101:15458: a plus and "Start SIP", in the middle of the pill; they come in once it has opened
    private var startSIP: some View {
        Stack(direction: .horizontal, gap: .spaceXs, alignment: .center) {
            Image(systemName: "plus")
                .font(.system(size: 22)) // ds-lint-ignore: no_hand_set_type (an SF Symbol's size)
                .foregroundStyle(ColorScale.contentPrimary)
                .frame(width: 19, height: 26)
            DsText("Start SIP", variant: .h6)
                .fixedSize()
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

/// A fund's page says so when it has covered the whole of itself, so that a foot bar carried over it gives way
struct FundFootCoveredKey: PreferenceKey {
    static let defaultValue = false
    static func reduce(value: inout Bool, nextValue: () -> Bool) { value = value || nextValue() }
}

/// Pushes a fund's page over a mutual funds homepage, with the foot's bar carried across as one thing
/// (`MutualFundFoot`): the homepage's advisor pill becomes the fund page's bar as the page comes in, and goes back
/// with it; while the page is dragged back from its leading edge, the bar follows the finger.
///
/// At rest on the homepage the bar is `advisorBar()`'s own, which is the one that opens the composer. The carried
/// bar takes its place, looking the same, only while a fund's page is up or on its way.
struct FundPush: ViewModifier {
    /// The fund whose page is up; setting it pushes the page, clearing it takes the page back
    @Binding var fund: MutualFund?
    /// The homepage has a bar of tabs at its foot, and its pill is over it: its top `footRise` above the foot of
    /// the screen, and it and its mic `footInset` in from the sides. Without, the pill is in its own place
    var footRise: CGFloat = 100
    var footInset: CGFloat? = nil
    /// The whole foot is being carried between this homepage and the app (`AppRoot`), and the homepage's own
    /// pill is not drawn meanwhile
    var footCarried = false

    /// The fund whose page is drawn, which follows `fund` with the push's spring
    @State private var shown: MutualFund?
    /// Where the bar is between the homepage's, 0, and the fund page's, 1: how far it has travelled, and how far
    /// it has changed size
    @State private var move: CGFloat = 0
    @State private var grow: CGFloat = 0
    /// The carried bar is up, and the homepage's own is hidden under it
    @State private var carries = false
    @State private var hidesOwn = false
    /// The fund's page has something up over the whole of it (its pop-up of holdings), and the bar is out of the way
    @State private var covered = false
    /// The Direct plan's page that a Regular plan's has pushed over itself ("View Direct Fund"); back from it is
    /// the Regular plan's page again
    @State private var direct: MutualFund?

    private static let push = Animation.spring(response: 0.45, dampingFraction: 0.92)
    // The bar's springs are the chat's, from where it grows out of its icon (`RootView`). Opening: it travels a
    // little ahead of its size, which goes just past and settles. Closing: tighter, with only a small give.
    private static let openMove = Animation.spring(response: 0.5, dampingFraction: 0.78)
    private static let openGrow = Animation.spring(response: 0.58, dampingFraction: 0.7)
    private static let closeMove = Animation.spring(response: 0.42, dampingFraction: 0.84)
    private static let closeGrow = Animation.spring(response: 0.46, dampingFraction: 0.76)

    func body(content: Content) -> some View {
        content
            .accessibilityHidden(shown != nil)
            .preference(key: AdvisorBarHiddenKey.self, value: hidesOwn)
            // The advisor stays at the foot of the homepage, as on the other pages
            .advisorBar(pillRise: footRise, pillInset: footInset, carried: footCarried)
            .overlay {
                // iOS push: the fund's page comes in from the trailing edge, over the homepage
                ZStack {
                    if let shown {
                        MutualFundDetailView(fund: shown, ownsFoot: false, onPull: pulled, onDirect: open) { fund = nil }
                            .zIndex(0)
                            .transition(.move(edge: .trailing))
                    }
                    // 188:13578: a Regular plan's Direct one, pushed in over it the same way. The foot stays as
                    // it is under both.
                    if let direct {
                        MutualFundDetailView(fund: direct, ownsFoot: false) {
                            withAnimation(Self.push) { self.direct = nil }
                        }
                        .zIndex(1)
                        .transition(.move(edge: .trailing))
                    }
                }
            }
            .overlay {
                if carries {
                    MutualFundFoot(move: move, grow: grow, homeRise: footRise, homeInset: footInset)
                        .opacity(covered ? 0 : 1)
                        // Out of the way of what covers the page, which has things of its own at its foot ("Switch
                        // fund plan"'s field)
                        .allowsHitTesting(!covered)
                        .animation(.easeOut(duration: 0.2), value: covered)
                }
            }
            .onPreferenceChange(FundFootCoveredKey.self) { covered = $0 }
            .onAppear {
                // Opened with a fund's page already up (`-mfFund`)
                guard fund != nil, shown == nil else { return }
                carries = true
                hidesOwn = true
                move = 1
                grow = 1
                shown = fund
            }
            .onChange(of: fund?.id) {
                if let fund {
                    carries = true
                    hidesOwn = true
                    withAnimation(Self.push) { shown = fund }
                    withAnimation(Self.openMove) { move = 1 }
                    withAnimation(Self.openGrow) { grow = 1 }
                } else {
                    direct = nil
                    withAnimation(Self.push) { shown = nil }
                    withAnimation(Self.closeMove) { move = 0 }
                    // Waits for the spring to come fully to rest: the homepage's own bar stands still
                    withAnimation(Self.closeGrow, completionCriteria: .removed) {
                        grow = 0
                    } completion: {
                        guard fund == nil else { return }
                        // The homepage's own bar comes back under the carried one, which then goes
                        hidesOwn = false
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) {
                            if fund == nil { carries = false }
                        }
                    }
                }
            }
    }

    /// Opens a Regular plan's Direct plan: its page is pushed in over the Regular one's, and back from it is the
    /// Regular plan's page again
    private func open(_ plan: MutualFund) {
        guard direct == nil else { return }
        withAnimation(Self.push) { direct = plan }
    }

    /// The page is being dragged back: the bar goes with the finger. When the finger lets go without taking the
    /// page back, the page's own spring brings both home.
    private func pulled(_ share: CGFloat) {
        move = 1 - share
        grow = 1 - share
    }
}

/// A fund's name on its way in or out as the dial is turned: `away` of the way from its place (none of it when
/// it is there) towards `side`. Going out, it grows smaller and blurs away as it leaves its place; coming in, it
/// is small and blurred and clears and grows to its size as it reaches its place. The one going out is gone
/// by halfway, and the one coming in is not seen until it is well on its way, so that the two are not read
/// through each other where they cross
private struct FundTurnSlide: ViewModifier, Animatable {
    /// How far to one side its whole way is: less than nothing towards the leading side
    let side: CGFloat
    let leaving: Bool
    var away: CGFloat

    /// How small it is, and how blurred, when it is furthest gone
    private static let small: CGFloat = 0.86
    private static let blurred: CGFloat = 11

    var animatableData: CGFloat {
        get { away }
        set { away = newValue }
    }

    func body(content: Content) -> some View {
        // How far gone it is, of what is seen of its way: all of it by halfway out, and from five eighths in
        let gone = min(max(away * (leaving ? 2 : 1.6), 0), 1)
        content
            .scaleEffect(1 - (1 - Self.small) * gone)
            .blur(radius: Self.blurred * gone)
            .opacity(Double(1 - gone * gone))
            .offset(x: side * away)
    }
}

/// The ground of a fund's page under "Research" (454:10400): a near white with three soft lights in it, which
/// are three ellipses blurred until nothing of their shapes is left. Two of them take the tab's colour, a warm
/// pale and a green. The frame is 390 across, and the lights keep their places about the middle of a wider
/// screen.
struct FundGlow: View {
    enum Tint {
        case research
        /// The portfolio page's review sheet (808:14757, 808:14758; `FundPortfolioPage`)
        case review

        /// 454:10401 and 454:10402: the tall light and the one lying across
        var lights: (tall: Color, across: Color) {
            switch self {
            case .research: return (Color(hex: 0xF6EDDF), Color(hex: 0xBCDAC4)) // Gap: #F6EDDF and #BCDAC4, the glow under "Research", are unbound
            case .review: return (Color(hex: 0xF6F5DF), Color(hex: 0xFFEC7F)) // Gap: #F6F5DF and #FFEC7F, the glow in the review sheet, are unbound
            }
        }
    }

    var tint = Tint.research

    private static let ground = Color(hex: 0xFCFCFC) // Gap: #FCFCFC, the ground under the glow, is unbound
    private static let pale = Color(hex: 0xF0F0F0) // Gap: #F0F0F0, the glow's third light, is unbound

    var body: some View {
        GeometryReader { geo in
            let shift = (geo.size.width - 390) / 2
            ZStack(alignment: .topLeading) {
                // 454:10085: 165 × 378, upright
                Ellipse()
                    .fill(tint.lights.tall)
                    .frame(width: 165, height: 378)
                    .position(x: 179.5 + shift, y: 307)
                // 454:10086: 119.4 × 273, turned to lie across
                Ellipse()
                    .fill(tint.lights.across)
                    .frame(width: 119.377, height: 273.036)
                    .rotationEffect(.degrees(-86.94))
                    .position(x: 305.9 + shift, y: 553.3)
                // 454:10087: 359.5 × 446, off the trailing edge
                Ellipse()
                    .fill(Self.pale)
                    .frame(width: 359.537, height: 446)
                    .rotationEffect(.degrees(-3.73))
                    .position(x: 364.9 + shift, y: 215.2)
                // The frame's blur carries on past its trailing edge with what is at that edge: the two lights
                // that cross it, over the rows where they do
                Rectangle()
                    .fill(tint.lights.across)
                    .frame(width: 500, height: 94)
                    .position(x: 390 + shift + 250, y: 553)
                Rectangle()
                    .fill(Self.pale)
                    .frame(width: 500, height: 446)
                    .position(x: 390 + shift + 250, y: 215)
            }
            // 454:10088: the frame blurs all of it by 145. This is the blur that comes nearest its picture
            .blur(radius: 125)
            .frame(width: geo.size.width, height: geo.size.height)
            .background(Self.ground)
            .clipped()
        }
        .accessibilityHidden(true)
    }
}

/// A curve's heights as something SwiftUI can move from one set to another, point by point
struct AnimatableSeries: VectorArithmetic {
    var values: [Double]

    init(_ values: [Double]) { self.values = values }

    static var zero: AnimatableSeries { AnimatableSeries([]) }

    /// Two curves point by point; one with fewer points (or none, as `zero` has) counts as flat there
    private static func each(_ a: AnimatableSeries, _ b: AnimatableSeries, _ combine: (Double, Double) -> Double) -> AnimatableSeries {
        let count = max(a.values.count, b.values.count)
        return AnimatableSeries((0..<count).map { combine($0 < a.values.count ? a.values[$0] : 0, $0 < b.values.count ? b.values[$0] : 0) })
    }

    static func + (a: AnimatableSeries, b: AnimatableSeries) -> AnimatableSeries { each(a, b, +) }
    static func - (a: AnimatableSeries, b: AnimatableSeries) -> AnimatableSeries { each(a, b, -) }
    mutating func scale(by factor: Double) { values = values.map { $0 * factor } }
    var magnitudeSquared: Double { values.reduce(0) { $0 + $1 * $1 } }
}

#Preview {
    MutualFundDetailView()
}
