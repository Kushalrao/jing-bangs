import SwiftUI

/// Figma "iPhone 14 Plus - 559" (118:26118, file `sub7vIn6sMBlHb4SIWHyek`, which took the place of 101:17619):
/// the mutual funds explore page, the homepage's second version as it now stands, with its top as "iPhone 14
/// Plus - 560" (129:27417) has it. A back button and three tabs ("All", "Portfolio" and "For you") stay at the
/// top. Under "All": the search field and, under it, the fund page's dial with what the advisory says of its
/// ranks and ratings, on a ground of its own (445:8118, `FundsHomeHero`, which took the place of "Mutual funds"
/// over the search field); then a row of fund categories, a tinted card of funds ranked
/// by performance, two plain lists, a list
/// under the cube heading, the categories again, and then "All mutual funds": the kinds of fund as chips over a
/// card of funds. Each list has "FUND" and "3Y RETURNS" over its funds; a tap on the returns brings up the
/// choices of stretch (118:26105), and the one picked is the stretch every list's returns are over. The
/// advisor's pill stays at the foot.
///
/// The frame before it had the month's risers as small charts ("Rising in november") after the lists, and a
/// card for each kind of fund, one under the other, where "All mutual funds" is; this frame took both away.
///
/// It was drawn first as 47:6749, with "Explore Mutual Funds" as a title over the search field and a row of
/// nine kinds of fund where the tabs are; the frame took those away.
///
/// `-mf` opens it (a plain launch opens the app under its tabs, `AppTabsView`); the first version (`MutualFundsHomeView`, with the
/// fund houses' map) is kept behind `-mfHomeV1`. A tap on a fund in a row pushes that
/// fund's page (`MutualFundDetailView`); `-mfFund` opens with the drawn fund's already up. "Portfolio" puts the
/// portfolio page in this one's place (137:28193, `MutualFundPortfolioView`; `-mfPortfolio` opens on it), and
/// "All" brings this one back where it was left; "For you" has no page yet. A category card, a kind's chip or the
/// ranked card's expand button pushes that category's page (`MutualFundCategoryView`), which lists the real funds
/// of the kind.
///
/// The search field searches the list of active funds (`MutualFundCatalogue.search`). A tap on it sends it up
/// into the top bar, brings the keyboard up and puts search over the page, under the bar (161:7836): a card of
/// funds, every fund in the list while nothing is typed and, once something is, the funds found for it, best
/// first. A tap on a fund opens its page. While search is up the back button and the tabs are gone, the field is
/// at the bar's leading edge, and a round button with a cross after it cancels the search and goes back to the
/// page, the field to its place in it. The frame draws it with nothing typed;
/// what it shows for something typed, and for nothing found, is made here from the same parts.
///
/// The funds in its lists are real ones too, from the list of active funds (`MutualFundCatalogue`), where the
/// frame has placeholders: each list is the top of its category by what the funds have returned a year over
/// three years. The two small charts are as drawn, with the frame's one-month figures (the list has no
/// one-month return), and each opens its real fund's page.
struct MutualFundsHomeV2View: View {
    /// Goes to the app's homepage, which this page is pushed over: the round home button beside the tabs
    var onHome: () -> Void = {}
    /// The foot's bar is being carried between this page and the app's tabs (`AppFootNav`): this page's own bar,
    /// and its pill, are not drawn meanwhile
    @Environment(\.footCarried) private var footCarried

    /// The page was opened for a kind's page alone (`opening`, from the app's Explore tab): back from that page
    /// leaves this one too
    var onLeave: (() -> Void)? = nil

    /// `startsOn` is the tab that is up to begin with. Without it, "All", or "Portfolio" with `-mfPortfolio`.
    /// `opening` is a kind whose page is up over this one from the start
    init(startsOn: Tab? = nil, opening: FundCategory? = nil, onHome: @escaping () -> Void = {}, onLeave: (() -> Void)? = nil) {
        self.onHome = onHome
        self.onLeave = onLeave
        let held = ProcessInfo.processInfo.arguments.contains { ["-mfPortfolio", "-mfInvestment"].contains($0) }
        _tab = State(initialValue: startsOn ?? (held ? .portfolio : .all))
        _openedCategory = State(initialValue: opening)
        _cameForKind = State(initialValue: opening != nil)
    }

    /// How a rating is coloured (57:8336, 57:8351, 57:8366)
    enum Tone {
        case lavender, yellow, green

        /// The colour a score out of five is written in: green from 4, lavender from 3, yellow under it, as
        /// the frame's ratings are (4.5, 3.1 and 2.9)
        init(score: Double) {
            self = score >= 4 ? .green : score >= 3 ? .lavender : .yellow
        }

        /// The figure
        var ink: Color {
            switch self {
            case .lavender: Color(hex: 0x74527B) // Gap: accent-lavender/700 has no semantic token
            case .yellow: Color(hex: 0x684600) // Gap: accent-yellow/800 has no semantic token
            case .green: Color(hex: 0x043300) // Gap: utility-green/900 has no semantic token
            }
        }

        /// The filled dots
        var dot: Color {
            switch self {
            case .lavender: Color(hex: 0xA872B3) // Gap: accent-lavender/500 has no semantic token
            case .yellow: Color(hex: 0xB47E00) // Gap: accent-yellow/500 has no semantic token
            case .green: Color(hex: 0x3FD519) // Gap: utility-green/400 has no semantic token
            }
        }
    }

    /// The kinds of fund over "All mutual funds" (47:7331, the row the page's first drawing had), each with its orb
    static let kinds: [(title: String, orb: String)] = [
        ("Equity", "MFHome2ChipEquity"), ("Banking", "MFHome2ChipBanking"), ("Small cap", "MFHome2ChipSmallCap"),
        ("Debt", "MFHome2ChipDebt"), ("Real estate", "MFHome2ChipRealEstate"), ("Mid cap", "MFHome2ChipMidCap"),
        ("Liquid", "MFHome2ChipLiquid"), ("Large cap", "MFHome2ChipLargeCap"), ("Technology", "MFHome2ChipTechnology"),
    ]

    /// 118:26439: "All mutual funds", as the frame lists them: the eight small cap funds that have returned most
    static let all: [ListedFund] = Array(FundCategory.smallCap.funds.prefix(8))

    /// Every other fund in the list, the better return first: what search lists after those eight while nothing
    /// is typed (161:8639 draws the eight)
    static let others: [ListedFund] = {
        let listed = Set(all.map(\.id))
        return MutualFundCatalogue.ranked(MutualFundCatalogue.funds.filter { !listed.contains($0.id) })
    }()

    /// 57:8327: the ranked card's three funds: the small cap funds that have returned most a year over three
    /// years, which are the first three of the page its expand button opens
    static let ranked: [ListedFund] = Array(FundCategory.smallCap.funds.prefix(3))

    /// 57:8429: "Upcoming mid caps", the first three mid cap funds by the same measure
    static let midCaps: [ListedFund] = Array(FundCategory.midCap.funds.prefix(3))

    /// 57:8430: "New infrastructure funds", the first three infrastructure funds by the same measure
    static let infrastructure: [ListedFund] = Array(FundCategory.infrastructure.funds.prefix(3))

    /// 57:8659: "Rising small cap funds", the three small cap funds after the ranked card's, so that no fund
    /// is on the page twice. The frame repeats the infrastructure funds here.
    static let rising: [ListedFund] = Array(FundCategory.smallCap.funds.dropFirst(3).prefix(3))

    /// 47:7226: the categories. The frame's third and fourth cards are empty, and are kept so.
    static let categories: [(title: String, art: String, artTop: CGFloat)?] = [
        ("Equity funds", "MFHome2CatEquity", 70), ("Hybrid funds", "MFHome2CatHybrid", 79), nil, nil,
    ]

    private static let barShadow = Color.black.opacity(0.08) // Gap: black 8%, the top bar's shadow, is Shadow/1 at a stronger tint
    private static let tabShadow = Color.black.opacity(0.07) // Gap: black 7%, the chosen tab's shadow and the search field's, is unbound
    private static let promptInk = Color.black.opacity(0.5) // Gap: black 50%, the search field's word, is unbound
    private static let rankedInk = Color(hex: 0xA872B3) // Gap: accent-lavender/500 has no semantic token
    private static let rankedTop = Color(hex: 0xD0F7F4, opacity: 0.44) // Gap: #D0F7F4 44%, the top of the ranked card, is unbound
    private static let rankedFoot = Color(hex: 0xE7FCE4, opacity: 0.44) // Gap: #E7FCE4 44%, the foot of the ranked card, is unbound
    private static let rankedShadow = Color.black.opacity(0.08) // Gap: black 8%, the ranked card's shadow, is Shadow/1 at a stronger tint
    private static let footWash = Color(hex: 0xF3F6F3) // Gap: #F3F6F3, the wash under the pill, is unbound

    /// The fund whose page is pushed over this one; `-mfFund` opens with the drawn fund's already up
    @State private var openedFund: MutualFund? = ProcessInfo.processInfo.arguments.contains("-mfFund") ? .kotak : nil

    /// The fund of the portfolio's whose investment details are pushed over this page; `-mfInvestment` opens with
    /// the drawn fund's already up
    @State private var openedHolding: MutualFundPortfolioView.Holding? = ProcessInfo.processInfo.arguments.contains("-mfInvestment") ? MutualFundPortfolioView.holdings[2] : nil

    /// The category whose page is pushed over this one, under the advisor's pill
    @State private var openedCategory: FundCategory?
    /// A kind's page was what this page was opened for
    @State private var cameForKind: Bool
    private static let push = Animation.spring(response: 0.45, dampingFraction: 0.92)

    /// The page's tabs (129:27424), in the order the bar has them
    enum Tab: String, CaseIterable, BarTab {
        case all = "All", portfolio = "Portfolio", forYou = "For you"

        var title: String { rawValue }

        /// The frames have one grid before all three, in a row at the top. At the foot each has its own, an SF
        /// Symbol, as the owner asked
        var icon: BarTabIcon {
            switch self {
            case .all: .symbol("square.grid.2x2")
            case .portfolio: .symbol("chart.pie")
            case .forYou: .symbol("sparkles")
            }
        }
    }

    /// The tab that is up; `-mfPortfolio` opens on "Portfolio"
    @State private var tab: Tab
    /// The tabs are at the foot of the page, under the advisor's pill, while the page itself is up: a category's
    /// page covers them, search puts them away, and the pill goes back down to its own place
    private var tabsUp: Bool { openedCategory == nil && !searching }
    /// How far above the foot of the screen the pill's top is over the tabs: the bar is 64 tall and 21 above the
    /// foot, and the pill, 53 tall, is 9 above the bar (as under the app's own tabs, `AppTabsView`)
    private static let pillRise: CGFloat = 147

    /// Search is up over the page
    @State private var searching = false
    /// How far the page under "All" is scrolled, for the ground of its top
    @State private var heroScroll = FundsHomeScroll()
    /// The search field goes from its place in the page up into the bar, and back
    @Namespace private var searchField
    /// The field widens over the back button, and narrows again, on this spring
    private static let searchSpring = Animation.spring(response: 0.35, dampingFraction: 0.85)
    /// What is typed into the search field
    @State private var query = ""

    /// The stretch every list's returns are over (118:26105), and where on the screen the column's words that were
    /// tapped are while its choices are up
    @State private var period = FundPeriod.threeYears
    @State private var pickingAt: CGRect?
    /// The list whose column brought them up: they stay with its words if the page moves under them
    @State private var pickingIn: String?
    /// How far the choices have come out from under the column's words (0 to 1), and how far they've grown from
    /// the words' size to their own: each on its own spring, as a fund's card opens out
    @State private var pillMove: CGFloat = 0
    @State private var pillGrow: CGFloat = 0
    /// The pill sliding to the stretch picked
    private static let pickSpring = Animation.spring(response: 0.32, dampingFraction: 0.8)
    // The springs a fund's card opens out and goes back on (`MutualFundDetailView`)
    private static let openMove = Animation.spring(response: 0.5, dampingFraction: 0.78)
    private static let openGrow = Animation.spring(response: 0.58, dampingFraction: 0.7)
    private static let closeMove = Animation.spring(response: 0.42, dampingFraction: 0.84)
    private static let closeGrow = Animation.spring(response: 0.46, dampingFraction: 0.76)

    /// Brings the choices up from the column's words at `place`; they come out once they're there (`periodLayer`)
    private func openPeriods(in list: String, at place: CGRect) {
        guard pickingAt == nil else { return }
        Haptics.tap()
        pillMove = 0
        pillGrow = 0
        pickingIn = list
        pickingAt = place
    }

    /// Sends the choices back under the column's words, and takes them away once they're there
    private func closePeriods() {
        guard pickingAt != nil, pillGrow > 0 else { return }
        withAnimation(Self.closeGrow) { pillGrow = 0 }
        withAnimation(Self.closeMove, completionCriteria: .removed) {
            pillMove = 0
        } completion: {
            if pillMove == 0 { pickingAt = nil }
        }
    }

    private func pick(_ picked: FundPeriod) {
        Haptics.tap()
        withAnimation(Self.pickSpring) { period = picked }
        // A moment to see the pill land on it, and the choices go back
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { closePeriods() }
    }

    /// A list's funds, the better return over the chosen stretch first; a fund that hasn't run that long is last
    private func ordered(_ funds: [ListedFund]) -> [ListedFund] {
        guard period != .threeYears else { return funds }
        return funds.enumerated().sorted {
            let first = $0.element.returned(over: period), second = $1.element.returned(over: period)
            return (first == nil ? 1 : 0, -(first ?? 0), $0.offset) < (second == nil ? 1 : 0, -(second ?? 0), $1.offset)
        }.map(\.element)
    }

    /// 118:26105: the choices of stretch, under the column's words that brought them up (over them where there's
    /// no room under), their trailing end 10 from the screen's as the frame has it. They come out from under those
    /// words: starting behind them at their size, moving out to their place and growing to their own size, and go
    /// back the same way once one's picked. A tap anywhere else puts them away too.
    private var periodLayer: some View {
        GeometryReader { screen in
            if let at = pickingAt {
                let top = screen.frame(in: .global).minY
                let under = at.maxY - top + 6
                // Clear of the advisor's pill at the foot
                let fits = under + 57 < screen.size.height - 167
                let rest = fits ? under : at.minY - top - 6 - 57
                // Behind the words: as wide as they are, its trailing end at theirs, its middle on theirs
                let small = min(1, at.width / 352)
                let grown = min(max(pillGrow, 0), 1)
                let scale = small + (1 - small) * pillGrow
                let behind = at.midY - top - 57 / 2
                Color.clear
                    .contentShape(Rectangle())
                    .onTapGesture { closePeriods() }
                    .accessibilityLabel("Close")
                    .accessibilityAddTraits(.isButton)
                FundPeriodPicker(chosen: period, onPick: pick)
                    .fixedSize()
                    .scaleEffect(scale, anchor: .trailing)
                    .opacity(min(1, grown / 0.3))
                    .frame(maxWidth: .infinity, alignment: .trailing)
                    .padding(.trailing, 10 + (screen.size.width - at.maxX + screen.frame(in: .global).minX - 10) * (1 - pillMove)) // Gap: 10 from the screen's trailing edge, no spacing token
                    .offset(y: behind + (rest - behind) * pillMove)
                    .onAppear {
                        withAnimation(Self.openMove) { pillMove = 1 }
                        withAnimation(Self.openGrow) { pillGrow = 1 }
                    }
            }
        }
    }

    @FocusState private var searchFocused: Bool

    private func open(_ category: FundCategory?) {
        guard let category, openedCategory == nil else { return }
        Haptics.tap()
        withAnimation(Self.push) { openedCategory = category }
    }

    /// Opens a listed fund's page
    private func open(_ fund: ListedFund?) {
        guard let fund, openedFund == nil else { return }
        Haptics.tap()
        searchFocused = false
        openedFund = .listed(fund)
    }

    /// Brings a tab's page up. "For you" has no page yet, and stays as it is.
    private func choose(_ chosen: Tab) {
        guard chosen != tab, chosen != .forYou else { return }
        Haptics.tabInner()
        closePeriods()
        withAnimation(FloatingTabBar<Tab>.slide) { tab = chosen }
    }

    /// A tap on the page's search field: search comes up, and its field in the bar takes the keyboard
    private func beginSearch() {
        guard !searching else { return }
        Haptics.tap()
        withAnimation(Self.searchSpring) { searching = true }
    }

    private func endSearch() {
        guard searching else { return }
        Haptics.tap()
        searchFocused = false
        withAnimation(Self.searchSpring) { searching = false }
        query = ""
    }

    var body: some View {
        VStack(spacing: 0) {
            // Keeps the page from running up under the status bar as it scrolls
            Color.clear.frame(height: 1)
            ZStack {
            ScrollView(showsIndicators: false) {
                VStack(alignment: .leading, spacing: 0) {
                    // 445:8118: the page's top, which took the place of "Mutual funds" over the search field
                    // (129:27473). The search field (437:7147) is first, 15 under the status bar and 15 from the
                    // sides; it is in the bar while search is up
                    // The field itself is in the bar over the page (`bar`), where it stays as the page scrolls
                    // under it: this is its room
                    Color.clear
                        .frame(height: 57)
                        .padding(.top, 14) // Gap: 15 under the status bar, 1 of it the line over the page; no spacing token
                    // 437:7137 …: the dial, what is said of it, and "Learn more", down to the foot of the top's
                    // ground, 24 under the pill
                    FundsHomeHero()
                        .padding(.top, 23.2) // Gap: 23.2 under the search field, no spacing token
                        .padding(.bottom, 24) // Gap: 24 under the pill, no spacing token
                    // 597:20929 (which took the place of the row of category cards, 129:27438): "Categories", six to
                    // a grid, 15 from the screen's sides
                    categoryGrid
                        .padding(.horizontal, 15) // Gap: 15 from the screen's sides, no spacing token
                        .padding(.top, SpacingScale.spaceXl)
                    rankedCard
                        .padding(.horizontal, SpacingScale.spaceMdLg)
                        .padding(.top, 32) // Gap: 32 under the categories, no spacing token
                    // The sections after it are 47 apart
                    Group {
                        list("Upcoming mid caps", Self.midCaps)
                            .padding(.horizontal, 17) // Gap: 17 from the screen's edges, no spacing token
                        list("New infrastructure funds", Self.infrastructure)
                            .padding(.horizontal, 17) // Gap: 17 from the screen's edges, no spacing token
                        cubeList
                            .padding(.horizontal, 17) // Gap: 17 from the screen's edges, no spacing token
                        categories("Rising small cap funds", across: 173)
                        allFunds
                    }
                    .padding(.top, SpacingScale.space6xl)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                // Room to scroll the last card clear of the advisor's pill, and of the tabs under it
                .padding(.bottom, SpacingScale.space10xl)
                .padding(.bottom, SpacingScale.space6xl)
            }
            // The top's ground goes up and down with the page
            .onScrollGeometryChange(for: CGFloat.self) { $0.contentOffset.y + $0.contentInsets.top } action: { _, down in
                heroScroll.offset = down
            }
            // The search field stays at the top: the page goes out under it, gone by the field's foot, whatever
            // ground is behind it there (the top's own moves with the page and is not cut)
            .mask {
                VStack(spacing: 0) {
                    Color.clear.frame(height: 60)
                    LinearGradient(colors: [.clear, .black], startPoint: .top, endPoint: .bottom) // Gap: a mask, not a colour. ds-lint-ignore: no_colour_literal
                        .frame(height: 22)
                    Color.black // Gap: a mask, not a colour
                }
            }
            .opacity(searching || tab != .all ? 0 : 1)
            .allowsHitTesting(!searching && tab == .all)
            .accessibilityHidden(searching || tab != .all)
            if tab == .portfolio {
                // 137:28193: the page under "Portfolio", over the one under "All", which keeps its place
                MutualFundPortfolioView(ground: Self.ground) { holding in
                    guard openedHolding == nil else { return }
                    withAnimation(Self.push) { openedHolding = holding }
                }
                // Its last fund scrolls clear of the tabs under the advisor's pill
                .safeAreaPadding(.bottom, SpacingScale.space6xl)
                .transition(.opacity)
            }
            if searching {
                search
                    .transition(.opacity)
            }
            }
        }
        // A tap on the field brings search up
        .onChange(of: searchFocused) {
            if searchFocused, !searching {
                withAnimation(Self.searchSpring) { searching = true }
            }
        }
        // 437:7134: the ground of the page's top, under "All", behind the page and up under the status bar
        .background(alignment: .top) {
            FundsHomeHeroGround(scroll: heroScroll)
                .opacity(searching || tab != .all ? 0 : 1)
        }
        // The frame under "All" has no fill of its own: white. The one under "Portfolio" is on the base surface.
        .background(ground.ignoresSafeArea())
        .overlay(alignment: .top) {
            // No frame draws the page scrolled: the page fades out into its own ground as it goes up to where the
            // bar is while search is up. (Search's card doesn't go up.)
            VStack(spacing: 0) {
                ground.frame(height: 68)
                LinearGradient(colors: [ground, ground.opacity(0)], startPoint: .top, endPoint: .bottom)
                    .frame(height: 20)
            }
            // Not under "All", whose page goes out under its search field by itself
            .opacity(searching || tab == .all ? 0 : 1)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
        .overlay(alignment: .top) { bar }
        .overlay { periodLayer }
        .overlay {
            // 47:6970: the page fades into a pale wash behind the pill, 125 up from the foot of the screen, and as
            // much further up as the tabs put the pill
            VStack(spacing: 0) {
                Spacer(minLength: 0)
                LinearGradient(colors: [Self.footWash.opacity(0), Self.footWash], startPoint: .top, endPoint: .bottom)
                    .frame(height: 172)
            }
            .ignoresSafeArea(edges: .bottom)
            .allowsHitTesting(false)
        }
        .overlay {
            // The three tabs, at the foot of the page under the advisor's pill, where they were in a row beside
            // the back button (129:27424): the app's own bar of tabs (`FloatingTabBar`), 21 in from the screen's
            // sides and its foot. They go while search is up
            // Before them, apart from them, is a round button as tall as the bar with a house on it, which goes
            // back to the app's homepage (`FundsFootNav`)
            VStack(spacing: 0) {
                Spacer(minLength: 0)
                FundsFootNav(tab: tab, choose: choose, onHome: onHome)
                    .padding(.horizontal, SpacingScale.spaceXl)
                    .padding(.bottom, SpacingScale.spaceXl)
            }
            .ignoresSafeArea(edges: .bottom)
            .opacity(searching || footCarried ? 0 : 1)
            .allowsHitTesting(!searching && !footCarried)
            .accessibilityHidden(searching)
            .transaction(value: footCarried) { $0.animation = nil }
        }
        .preference(key: FundsTabKey.self, value: tab)
        .overlay {
            // iOS push: a category's page comes in from the trailing edge, over this one and under the advisor's
            // pill, which stays where it is. Its funds open their pages as the homepage's do.
            ZStack {
                if let openedCategory {
                    MutualFundCategoryView(category: openedCategory) { fund in
                        guard openedFund == nil else { return }
                        Haptics.tap()
                        openedFund = .listed(fund)
                    } onKind: { kind in
                        // Another kind's page takes this one's place, from its top
                        Haptics.tap()
                        self.openedCategory = kind
                    } onBack: {
                        // Opened for this page alone, back leaves the mutual funds
                        if cameForKind, let onLeave {
                            onLeave()
                        } else {
                            withAnimation(Self.push) { self.openedCategory = nil }
                        }
                    }
                    .id(openedCategory.id)
                    .transition(.move(edge: .trailing))
                }
            }
        }
        // The advisor stays at the foot of the page; a fund's page is pushed over it, and the bar is carried across
        .modifier(FundPush(fund: $openedFund, footRise: tabsUp ? Self.pillRise : 100, footInset: tabsUp ? SpacingScale.spaceXl : nil, footCarried: footCarried))
        .overlay {
            // 232:18617: what is held of a fund of the portfolio's, pushed in over the page and its foot, with a
            // foot of its own
            ZStack {
                if let openedHolding {
                    MutualFundInvestmentView(holding: openedHolding) {
                        withAnimation(Self.push) { self.openedHolding = nil }
                    }
                    .transition(.move(edge: .trailing))
                }
            }
        }
        .preferredColorScheme(.light)
    }

    // MARK: The top bar and the tabs

    /// The ground of the page under every tab, and of search: #FDFEFA, which the owner asked for (the frames have
    /// white under "All" and the base surface under "Portfolio")
    static let ground = Color(hex: 0xFDFEFA) // Gap: #FDFEFA has no semantic token
    private var ground: Color { Self.ground }

    /// 161:7838: the bar at the top while search is up: the search field, come up from the page, at the leading
    /// edge, and after it a round button with a cross, which cancels the search and goes back to the page. Without
    /// search, under "All", it has the search field as the page has it (437:7147), which stays there as the page
    /// scrolls under it: the owner asked for it to stick. The frame 129:27419 has a round back button and the
    /// three tabs there, and the owner asked for the tabs at the foot of the page (`FloatingTabBar`) and for the
    /// button to go. The way back to the app is the home button beside the tabs.
    private var bar: some View {
        HStack(spacing: 0) {
            if searching {
                // 101:18267: the search field, 57 tall
                Surface(surface: .surfaceWidget, shape: .capsule, border: .borderSubtle, shadow: .none) {
                    FundSearchField(prompt: "SEARCH MID CAP", text: $query, focused: $searchFocused)
                        .padding(.leading, 18.3) // Gap: 18.3 inside the field, no spacing token
                        .padding(.trailing, SpacingScale.spaceXs)
                        .frame(height: 57)
                        // A tap anywhere in the field is a tap on what is typed
                        .contentShape(Rectangle())
                        .onTapGesture { searchFocused = true }
                }
                .shadow(color: Self.barShadow, radius: 25, x: 0, y: 4) // Gap: 0 4 50 at 8%, Shadow/1's shape at a stronger tint. ds-lint-ignore: no_raw_shadow
                .matchedGeometryEffect(id: "field", in: searchField)
                .onAppear { searchFocused = true }
                // 161:7839: the cross, on a round button 49.9 × 49 with Shadow/2
                Button(action: endSearch) {
                    Surface(surface: .surfaceWidget, shape: .capsule, border: .borderSubtle, shadow: .token(.shadow2)) {
                        Image("MFExploreClose")
                            .frame(width: 49.9, height: 49)
                    }
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Cancel search")
                .padding(.leading, 7) // Gap: 7 from the field to the button, no spacing token
                .padding(.trailing, SpacingScale.spaceMdLg)
                .transition(.scale(scale: 0.6).combined(with: .opacity))
            } else if tab == .all {
                // 437:7147: the field as it is on the page, 15 from the screen's sides and 15 under the status
                // bar. It stays here as the page scrolls under it, and a tap brings search up
                searchEntry
                    .matchedGeometryEffect(id: "field", in: searchField)
                    .padding(.trailing, 15) // Gap: 15 from the screen's trailing side, no spacing token
            } else {
                Spacer(minLength: 0)
            }
        }
        // The field's height
        .frame(height: 57)
        .padding(.leading, searching ? SpacingScale.spaceMdLg : 15) // Gap: 15 from the screen's leading side, no spacing token
        .padding(.top, searching ? 11 : 15) // Gap: 10 under the status bar while search is up, 3 inside the bar's 63, and 15 on the page; no spacing token
    }

    /// 437:7147 (129:28190 before it): the search field as it is in the page, 57 tall: the glass and "SEARCH MID
    /// CAP". A tap brings search up, and the field goes up into the bar.
    private var searchEntry: some View {
        Surface(surface: .surfaceWidget, shape: .capsule, border: .borderSubtle, shadow: .none) {
            Stack(direction: .horizontal, gap: .spaceMd, alignment: .center) {
                Image("MFHome2Search")
                    .accessibilityHidden(true)
                // Gap: Md 15/21 at 5% tracking, in capitals, has no text style
                GapText("SEARCH MID CAP", family: .walsheim, medium: true, size: 15, lineHeight: 21, trackingPercent: 5, color: Self.promptInk)
                    .fixedSize()
                Spacer(minLength: 0)
            }
            .padding(.leading, 18) // Gap: 18 inside the field, no spacing token
            .frame(height: 57)
        }
        .shadow(color: Self.tabShadow, radius: 24.25, x: 0, y: 4) // Gap: 0 4 48.5 at 7%, not a Shadow style. ds-lint-ignore: no_raw_shadow
        .contentShape(Capsule())
        .onTapGesture(perform: beginSearch)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Search mutual funds")
        .accessibilityAddTraits(.isSearchField)
    }

    // MARK: Search

    /// Search, over the page and under the top bar (161:7836): the funds in the widget card, as "All mutual
    /// funds" has them. With nothing typed it is every fund in the list: the page's own eight first, as the frame
    /// draws them, then the rest, the better return first. With something typed it is the funds the list finds
    /// for it, best first. The card keeps its place under the top bar and the funds scroll inside it
    /// (`FundSearchCard`); a drag on them puts the keyboard away.
    private var search: some View {
        let typed = query.trimmingCharacters(in: .whitespaces)
        let found = typed.isEmpty ? ordered(Self.all) + Self.others : MutualFundCatalogue.search(typed, limit: 50)
        // (the frame's "Highest 3Y return" is on the first of them all; among the funds found it isn't said)
        let leader = typed.isEmpty ? found.first.flatMap { $0.returned(over: period) == nil ? nil : $0.id } : nil
        return Group {
            if found.isEmpty {
                // No frame draws this
                VStack(alignment: .leading, spacing: 0) {
                    title("No funds found")
                    // Gap: P4 on the 21 pt line this file gives it (the token's line is 23)
                    GapText("Nothing in the list of active funds matches “\(typed)”. Try a fund house, or a kind such as small cap or liquid.", family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentTertiary)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.top, SpacingScale.spaceMd)
                }
                .padding(.horizontal, 17) // Gap: 17 from the screen's edges, no spacing token
                .padding(.top, 93) // Gap: 30 under the top bar, no spacing token
            } else {
                // 161:8639
                FundSearchCard { fundRows(found, leader: leader) }
                    .padding(.horizontal, SpacingScale.spaceMdLg)
                    .padding(.top, 86) // Gap: the card starts 87 under the status bar, 20 under the field; no spacing token
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(Self.ground)
    }

    /// 118:26439, 161:8639: funds in the widget card with its designed shadow
    private func fundCard(_ funds: [ListedFund], leader: Int?) -> some View {
        Surface(surface: .surfaceWidget, radius: .radius23) {
            fundRows(funds, leader: leader)
        }
    }

    /// A card's funds, 41 apart, each with its return to two decimals; `leader` is the one that says it has
    /// returned most over the chosen stretch
    private func fundRows(_ funds: [ListedFund], leader: Int?) -> some View {
        LazyVStack(spacing: 41) { // Gap: 41 between the rows, no spacing token
            ForEach(funds) { fund in
                MutualFundRow(fund, over: period, decimals: 2, badge: fund.id == leader ? "Highest \(period.rawValue) return" : nil) {
                    open(fund)
                }
            }
        }
        .padding(.horizontal, 17) // Gap: 17 inside the card, no spacing token
        .padding(.top, 24) // Gap: 24 over the first fund, no spacing token
        .padding(.bottom, 28) // Gap: 28 under the last, no spacing token
    }

    // MARK: Lists

    /// A list's title (57:8326). Gap: H4 on the 29 pt line this file gives it (the token's line is 35)
    private func title(_ string: String) -> some View {
        GapText(string, family: .walsheim, medium: true, size: 23, lineHeight: 29, color: ColorScale.contentPrimary)
            .fixedSize()
            .accessibilityAddTraits(.isHeader)
    }

    /// 57:8325: "Performing small caps", ranked, in a tinted card with a soft shadow and a white card inside it
    private var rankedCard: some View {
        VStack(alignment: .leading, spacing: 22) { // Gap: 22 under the title, no spacing token
            HStack(alignment: .top, spacing: 0) {
                VStack(alignment: .leading, spacing: 1) { // Gap: 1 between the two lines, no spacing token
                    // Gap: Rg 15/21 in accent-lavender/500 has no text style or content token
                    GapText("Ranked by performance", family: .walsheim, medium: false, size: 15, lineHeight: 21, color: Self.rankedInk)
                        .fixedSize()
                    title("Performing small caps")
                }
                Spacer(minLength: 0)
                // 57:8377: the expand button, 35 across
                Image("MFHome2Expand")
                    .frame(width: 35, height: 35)
                    .background(Circle().fill(ColorScale.surfaceWidget))
                    // Its tap target is 44 across
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
                    .onTapGesture { open(.performingSmallCap) }
                    .padding(-4.5) // Gap: the 44 pt tap target reaches 4.5 past the 35 pt button, no spacing token
                    .accessibilityLabel("See all performing small caps")
                    .accessibilityAddTraits(.isButton)
            }
            .padding(.horizontal, 17) // Gap: 17 inside the card, no spacing token
            Surface(surface: .surfaceWidget, radius: .radius15, shadow: .none) {
                VStack(spacing: 37) { // Gap: 37 between the rows, no spacing token
                    ForEach(ordered(Self.ranked)) { row($0) }
                }
                .padding(17) // Gap: 17 inside the white card, no spacing token
            }
            .padding(.horizontal, SpacingScale.spaceMdLg)
        }
        .padding(.vertical, 17) // Gap: 17 above and below, no spacing token
        .background {
            let outline = RoundedRectangle(cornerRadius: RadiusToken.radius23.value, style: .continuous)
            // The tint is see-through, and its shadow must not show through it: the shadow is cast by a white
            // card under the tint, which on the white page looks the same as the tint alone
            outline
                .fill(ColorScale.surfaceWidget)
                .shadow(color: Self.rankedShadow, radius: 50, x: 0, y: 4) // Gap: 0 4 100 at 8%, Shadow/1's shape at a stronger tint, spread not drawn. ds-lint-ignore: no_raw_shadow
                .overlay(outline.fill(LinearGradient(colors: [Self.rankedTop, Self.rankedFoot], startPoint: .top, endPoint: .bottom)))
        }
    }

    /// 57:8429: a title over three funds
    private func list(_ heading: String, _ funds: [ListedFund]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            title(heading)
            listed(heading, funds)
                .padding(.top, 17) // Gap: 17 under the title, no spacing token
        }
    }

    /// The column names, then the funds 15 under them
    private func listed(_ heading: String, _ funds: [ListedFund]) -> some View {
        Stack(gap: .spaceLg) {
            FundColumns(period: period) {
                openPeriods(in: heading, at: $0)
            } onMove: { place in
                if pickingAt != nil, pickingIn == heading { pickingAt = place }
            }
            rows(ordered(funds))
        }
    }

    private func rows(_ funds: [ListedFund]) -> some View {
        Stack(gap: .space3xl) {
            ForEach(funds) { row($0) }
        }
    }

    /// 57:8328: one of the homepage's funds as a row; a tap opens its page
    private func row(_ fund: ListedFund) -> some View {
        MutualFundRow(fund, over: period) { open(fund) }
    }

    /// 57:8659: the cube, a title and a line about it, then three funds
    private var cubeList: some View {
        VStack(alignment: .leading, spacing: 17) { // Gap: 17 under the heading, no spacing token
            HStack(alignment: .top, spacing: 17) { // Gap: 17 from the picture to the words, no spacing token
                // 47:7266: the cube, 59.23 × 57.21 here
                Image("TopicCubeGreen")
                    .resizable()
                    .frame(width: 59.23, height: 57.21)
                    .padding(.top, 3.67) // Gap: the picture sits 3.67 down, no spacing token
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 3) { // Gap: 3 under the title, no spacing token
                    DsText("Rising small cap funds", variant: .h5)
                        .lineLimit(1)
                        .accessibilityAddTraits(.isHeader)
                    // Gap: P5 on the 19 pt line this file gives it (the token's line is 21)
                    GapText("Symbol the soaring bird formed from geometric shapes and fluid arcs, expressing", family: .walsheim, medium: false, size: 13, lineHeight: 19, color: ColorScale.contentTertiary)
                        .lineLimit(2)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.trailing, SpacingScale.spaceLg)
            .frame(height: 68, alignment: .top)
            listed("Rising small cap funds", Self.rising)
        }
    }

    // MARK: All mutual funds

    /// 118:26436: "All mutual funds": the kinds of fund as chips, running off the trailing edge (a tap opens that
    /// kind's page; the last is written as the frame writes it), then "FUND" and the returns' stretch over the
    /// funds in the widget card, as a category's page lists them: returns to two decimals, and the first marked
    /// as the highest
    private var allFunds: some View {
        let funds = ordered(Self.all)
        let leader = funds.first.flatMap { $0.returned(over: period) == nil ? nil : $0.id }
        return VStack(alignment: .leading, spacing: 0) {
            title("All mutual funds")
                .padding(.leading, 17) // Gap: 17 from the screen's edge, no spacing token
            ScrollView(.horizontal, showsIndicators: false) {
                Stack(direction: .horizontal, gap: .spaceMd) {
                    ForEach(Self.kinds, id: \.title) { kind in
                        FundKindChip(title: kind.title == "Technology" ? "Technologi" : kind.title, orb: kind.orb)
                            .onTapGesture { open(FundCategory.named(kind.title)) }
                            .accessibilityLabel(kind.title)
                    }
                }
                .padding(.horizontal, SpacingScale.spaceMdLg)
            }
            .scrollClipDisabled()
            .padding(.top, SpacingScale.spaceMdLg)
            FundColumns(period: period) {
                openPeriods(in: "All mutual funds", at: $0)
            } onMove: { place in
                if pickingAt != nil, pickingIn == "All mutual funds" { pickingAt = place }
            }
            .padding(.horizontal, 17) // Gap: 17 from the screen's edges, no spacing token
            .padding(.top, SpacingScale.spaceLg)
            // 118:26439
            fundCard(funds, leader: leader)
                .padding(.horizontal, SpacingScale.spaceMdLg)
            .padding(.top, SpacingScale.spaceLg)
        }
    }

    // MARK: Categories

    /// 118:26173, 118:26210: a title over a row of cards, running off the trailing edge: "Mutual funds" at the top
    /// of the page, its cards 168 across, and "Rising small cap funds" further down, its cards 173
    private func categories(_ heading: String, across: CGFloat) -> some View {
        Stack(gap: .space2xl) {
            DsText(heading, variant: .h3)
                .fixedSize()
                // H3 on the 35 pt line the frame gives it (the token's line is 39)
                .frame(height: 35)
                .accessibilityAddTraits(.isHeader)
                .padding(.leading, 17) // Gap: 17 from the screen's edge, no spacing token
            categoryCards(across: across)
        }
    }

    /// 129:27438: the row of category cards on its own, as it is under the search field at the top of the page
    private func categoryCards(across: CGFloat) -> some View {
        Group {
            ScrollView(.horizontal, showsIndicators: false) {
                Stack(direction: .horizontal, gap: .spaceMdLg) {
                    ForEach(Array(Self.categories.enumerated()), id: \.offset) { _, category in
                        // 47:7227. Gap: #FEFEFE with a 1 pt edge in the frame; here the white widget surface with the hairline
                        Surface(surface: .surfaceWidget, radius: .radius23, border: .borderSubtle, shadow: .none) {
                            ZStack(alignment: .topLeading) {
                                if let category {
                                    // Gap: P3 in the unbound #212121; here in the primary content colour
                                    DsText(category.title, variant: .p3)
                                        .fixedSize()
                                        .at(17, 17)
                                    Image(category.art)
                                        .at(17, category.artTop)
                                        .accessibilityHidden(true)
                                }
                            }
                            .frame(width: across, height: 173, alignment: .topLeading)
                        }
                        .contentShape(Rectangle())
                        .onTapGesture { open(category.flatMap { FundCategory.named($0.title) }) }
                        .accessibilityElement(children: .combine)
                        .accessibilityAddTraits(category == nil ? [] : .isButton)
                        .accessibilityHidden(category == nil)
                    }
                }
                .padding(.horizontal, 17) // Gap: 17 from the screen's edges, no spacing token
            }
        }
    }


    /// 597:20929: "Categories" over a grid of six, three to a row, 13 apart across and 15 down: a white tile
    /// 109 tall with a fine edge, its drawing at the top and its name under it. Each opens its kind's page;
    /// "View all" opens every fund in the list
    static let gridCategories: [(title: String, art: String, across: CGFloat)] = [
        ("Equity funds", "MFExploreCatEquity", 40.997), ("Debt funds", "MFExploreCatDebt", 52.879), ("Hybrid funds", "MFExploreCatHybrid", 56.755),
        ("Index funds", "MFExploreCatIndex", 62.177), ("ELSS", "MFExploreCatELSS", 47.349), ("View all", "MFExploreCatAll", 53.003),
    ]

    private var categoryGrid: some View {
        VStack(alignment: .leading, spacing: 0) {
            // 541:10712. Gap: Outfit Medium 23/29 in the frame, which the app does not have; GT Walsheim Medium
            // 23/29 here (H4's line is 35)
            GapText("Categories", family: .walsheim, medium: true, size: 23, lineHeight: 29, color: ColorScale.contentPrimary)
                .fixedSize()
                .padding(.leading, 2) // Gap: the title is 2 further in than the tiles, no spacing token
                .accessibilityAddTraits(.isHeader)
            Grid(horizontalSpacing: 13, verticalSpacing: 15) { // Gap: 13 across and 15 down between the tiles, no spacing token
                ForEach(0..<2, id: \.self) { row in
                    GridRow {
                        ForEach(0..<3, id: \.self) { column in
                            categoryTile(Self.gridCategories[row * 3 + column])
                        }
                    }
                }
            }
            .padding(.top, 19) // Gap: the tiles start 48 down, 19 under the title; no spacing token
        }
    }

    /// 541:9743: a tile. Gap: #FEFEFE in the frame; the widget surface here
    private func categoryTile(_ category: (title: String, art: String, across: CGFloat)) -> some View {
        Button {
            open(FundCategory.named(category.title))
        } label: {
            Surface(surface: .surfaceWidget, radius: .radius15, border: .borderSubtle, shadow: .none) {
                VStack(spacing: 0) {
                    Image(category.art)
                        .frame(width: category.across, height: 54)
                        .padding(.top, SpacingScale.spaceXs)
                        .accessibilityHidden(true)
                    Spacer(minLength: 0)
                    // Gap: P4 on its 21 pt line (the token's line is 23), in the unbound #212121; the frame's is
                    // in Outfit
                    GapText(category.title, family: .walsheim, medium: false, size: 15, lineHeight: 21, color: Self.tileInk)
                        .fixedSize()
                        .padding(.bottom, SpacingScale.spaceXs)
                }
                .frame(maxWidth: .infinity)
                .frame(height: 109)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(category.title)
    }

    private static let tileInk = Color(hex: 0x212121) // Gap: #212121, a tile's name, is unbound
}

/// Search's card of funds on the explore page (161:8639): the widget card, in the room it's given, with the funds
/// scrolling inside it. It keeps its place and its rounded top as they go up under it. A few funds, and it is
/// only as tall as they are; more than there's room for, and it runs on past the foot of that room, as the frame
/// has it run off the foot of the screen, the last of them scrolling clear of the advisor's pill.
private struct FundSearchCard<Funds: View>: View {
    @ViewBuilder let funds: () -> Funds

    /// How tall the funds are, as far as it matters: past this they don't fit any screen. (A long list's height is
    /// a guess that changes as it's scrolled; this keeps that from redrawing the card.)
    private static var most: CGFloat { 2000 }
    @State private var tall = FundSearchCard.most

    var body: some View {
        GeometryReader { room in
            let fits = tall < room.size.height
            Surface(surface: .surfaceWidget, radius: .radius23) {
                ScrollView(showsIndicators: false) {
                    funds()
                        .onGeometryChange(for: CGFloat.self) { min($0.size.height, Self.most) } action: { tall = $0 }
                }
                .contentMargins(.bottom, fits ? 0 : SpacingScale.space10xl, for: .scrollContent)
                .scrollBounceBehavior(.basedOnSize)
                .scrollDismissesKeyboard(.immediately)
                // 24 past the foot: its lower corners are never seen
                .frame(height: fits ? tall : room.size.height + 24)
            }
        }
    }
}

/// A rating out of five as a figure and five dots (57:8336, 101:15361)
struct FundRatingMark: View {
    /// As written: "4.7"
    let rating: String
    /// How many of the five dots are filled
    let filled: Int
    let tone: MutualFundsHomeV2View.Tone

    var body: some View {
        Stack(direction: .horizontal, gap: .spaceXs, alignment: .center) {
            // Gap: Md 17/21 at 4% tracking has no text style
            GapText(rating, family: .walsheim, medium: true, size: 17, lineHeight: 21, trackingPercent: 4, color: tone.ink)
                .fixedSize()
            FundRatingDots(filled: filled, tone: tone)
        }
    }
}

/// Five 15 pt dots, the first of them filled (57:8338, 101:15224)
struct FundRatingDots: View {
    let filled: Int
    let tone: MutualFundsHomeV2View.Tone

    var body: some View {
        HStack(spacing: 3) { // Gap: 3 between the dots, no spacing token
            ForEach(0..<5, id: \.self) { place in
                if place < filled {
                    Circle().fill(tone.dot).frame(width: 15, height: 15)
                } else {
                    Circle().strokeBorder(ColorScale.borderDefault, lineWidth: 1).frame(width: 15, height: 15) // Gap: a 1 pt ring, not the hairline
                }
            }
        }
        .accessibilityHidden(true)
    }
}

extension MutualFundRow {
    /// A fund from the list of active funds: its name in full, its house's logo, the return it is ranked by, and
    /// its score among its category's funds as the figure and dots
    /// The return is written to one decimal, as the explore page has it, or to two, as a category's page does
    /// over the stretch asked for; a fund that hasn't run that long has a dash
    /// `holdable`: the row can be held to lift it out with questions, and swiped to the right to send it to the
    /// advisor, as a card of a fund's page can (`askable`); off for the lifted copy itself
    init(_ fund: ListedFund, over period: FundPeriod = .threeYears, decimals: Int = 1, badge: String? = nil, holdable: Bool = true, onTap: @escaping () -> Void) {
        let returned = fund.returned(over: period)
        self.init(
            name: fund.name, logo: fund.logo ?? "", house: fund.house,
            returned: returned.map { String(format: "%.\(decimals)f%%", $0) } ?? "–", up: (returned ?? 0) >= 0,
            rating: String(format: "%.1f", fund.score), filled: Int(fund.score.rounded()),
            tone: MutualFundsHomeV2View.Tone(score: fund.score),
            kind: fund.kindLine, badge: badge, widest: decimals > 1 ? "49." + String(repeating: "5", count: decimals) + "%" : "49.5%",
            context: holdable ? .listed(fund) : nil, onTap: onTap
        )
    }
}

/// Figma 57:8328: a mutual fund as a list row, 71 tall. Its fund house's logo, its name in full with its return
/// at the trailing edge, its rating as a figure and five dots, and what kind of fund it is. It is the row the mutual
/// funds pages list funds with: the homepage's lists, and the category pages'.
struct MutualFundRow: View {
    let name: String
    /// The fund house's logo, an image set's name
    let logo: String
    /// The fund house, whose first letter stands in where the app has no logo for it
    var house = ""
    /// What it has returned, as written: "18.7%"
    let returned: String
    /// Written in green, or in red for a loss
    var up = true
    /// Its rating out of five, as written, and how many of the five dots are filled
    let rating: String
    let filled: Int
    let tone: MutualFundsHomeV2View.Tone
    /// "Direct • Equity • Large cap"
    let kind: String
    /// What the fund is first at, written over its name where its rating would be (79:12044): "Highest 3Y return"
    var badge: String? = nil
    /// The widest return the row keeps room for: "49.5%" to one decimal, "49.55%" to two
    var widest = "49.5%"
    /// What the row is to the advisor, when it can be held and swiped (a fund of the catalogue's)
    var context: FundContext? = nil
    let onTap: () -> Void

    private static let upInk = Color(hex: 0x3FD519) // Gap: utility-green/400 has no semantic token
    private static let downInk = Color(hex: 0xF0453A) // Gap: utility-red/500 has no semantic token

    var body: some View {
        Stack(direction: .horizontal, gap: .spaceLg) {
            FundHouseLogo(name: logo, side: 51, house: house)
            VStack(alignment: .leading, spacing: 0) {
                if let badge {
                    // 79:12044: the mark and what the fund is first at
                    Stack(direction: .horizontal, gap: .spaceXs, alignment: .center) {
                        Image("MFCatTop")
                            .accessibilityHidden(true)
                        // Gap: Reckless Regular 15/21 has no text style
                        GapText(badge, family: .reckless, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentPrimary)
                            .fixedSize()
                    }
                    .padding(.bottom, 1) // Gap: 1 over the name, no spacing token
                }
                HStack(alignment: .top, spacing: SpacingScale.spaceXs) {
                    // The name is given in full, over as many lines as it needs; the return keeps to the first
                    DsText(name, variant: .p3)
                        .fixedSize(horizontal: false, vertical: true)
                    Spacer(minLength: 0)
                    // The return's room is always that of the widest it's set for ("49.5%"), so the name beside it
                    // breaks the same way whatever the return is
                    // Gap: H6 (Md 17/23) in a utility colour with no content token
                    GapText(widest, family: .walsheim, medium: true, size: 17, lineHeight: 23, color: Self.upInk)
                        .fixedSize()
                        .hidden()
                        .overlay(alignment: .trailing) {
                            GapText(returned, family: .walsheim, medium: true, size: 17, lineHeight: 23, color: up ? Self.upInk : Self.downInk)
                                .fixedSize()
                        }
                }
                if badge == nil {
                    FundRatingMark(rating: rating, filled: filled, tone: tone)
                        .padding(.top, 3) // Gap: 3 under the name, no spacing token
                }
                // Gap: P5 on the 19 pt line this file gives it (the token's line is 21)
                GapText(kind, family: .walsheim, medium: false, size: 13, lineHeight: 19, color: ColorScale.contentTertiary)
                    .lineLimit(1)
                    .padding(.top, badge == nil ? SpacingScale.spaceXs : 3) // Gap: 3 under the name where there is no rating, no spacing token
            }
        }
        // 71 with a name of one line, as the frame draws it, and a line taller for each line more; 67 with a badge
        .frame(minHeight: badge == nil ? 71 : 67, alignment: .top)
        .contentShape(Rectangle())
        .onTapGesture(perform: onTap)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(name), \(badge.map { $0 + ", " } ?? "")\(returned), rated \(rating) of 5, \(kind)")
        .accessibilityAddTraits(.isButton)
        // Our usual: hold to lift it out with questions, swipe it right to ask the advisor about it
        .modifier(Holdable(context: context))
    }
}

/// A fund row's hold and swipe, where it has a context. They take hold of the row with a margin round it, so
/// that what is lifted (`FundContext.listed`'s card) is the row on a card a little bigger than it; the margin is
/// taken back again, so the row lies in its list as it did.
private struct Holdable: ViewModifier {
    let context: FundContext?

    func body(content: Content) -> some View {
        if let context {
            content
                .padding(SpacingScale.spaceLg)
                .contentShape(Rectangle())
                .askable(context)
                .padding(-SpacingScale.spaceLg)
        } else {
            content
        }
    }
}

#Preview {
    MutualFundsHomeV2View()
}
