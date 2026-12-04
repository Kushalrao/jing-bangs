import SwiftUI

@main
struct MutualFundsPrototypeApp: App {
    /// With no flag the app opens on the area being worked on (`plainArea`): the app's tabs, on the homepage, for
    /// now (it was the mutual funds' portfolio page, `FundPortfolioPage`, which `-portfolioPage` asks for: it is
    /// pushed over the app's tabs (`AppRoot`) and goes back to them by its back button). On the tabs a tap on the
    /// advisor's field opens the chat.
    /// `-tabs` opens the app under its four tabs (`AppTabsView`), on the homepage; `-tab chats` (or `portfolio`,
    /// `explore`) opens it on another. `-mf` (or any `-mf…` flag) opens the mutual funds homepage
    /// (`MutualFundsHomeV2View`), and `-mfHomeV1` its first version (`MutualFundsHomeView`).
    /// `-onboarding` (or any `-onboarding…` flag) opens the onboarding: the second one (`OnboardingFlowV2`), or the
    /// first with `-onboardingV1`. `-fd` (or any `-fd…` flag) opens the fixed deposits page, `-fund` the fund page,
    /// `-home` (or a flag that names a home version) the home page as it was before the tabs
    static let opensOnFixedDeposits = ProcessInfo.processInfo.arguments.contains { $0.hasPrefix("-fd") }

    /// What a launch with no flag opens. The owner opens the app on a phone, where there are no flags, and asked
    /// for the last area changed to be what it opens on: set this to that area's entry
    enum PlainArea { case tabs, mutualFunds, fundPortfolio }
    static let plainArea = PlainArea.tabs

    /// `-portfolioPage`, and a plain launch while the portfolio page is the area being worked on
    static let opensOnFundPortfolio: Bool = {
        if ProcessInfo.processInfo.arguments.contains("-portfolioPage") { return true }
        return plainLaunch && plainArea == .fundPortfolio
    }()

    /// `-mf`, or any flag that opens a page of the mutual funds' (`-mfPortfolio`, `-mfFund`); and a plain launch
    /// while the mutual funds are the area being worked on
    static let opensOnMutualFunds: Bool = {
        let args = ProcessInfo.processInfo.arguments
        if args.contains(where: { $0.hasPrefix("-mf") }) { return true }
        return plainLaunch && plainArea == .mutualFunds && !args.contains { ["-reportSimple", "-researchGather"].contains($0) }
    }()

    /// No flag of ours that names where to open
    static let plainLaunch: Bool = {
        let args = ProcessInfo.processInfo.arguments
        if args.contains(where: { $0.hasPrefix("-fd") || $0.hasPrefix("-mf") || $0.hasPrefix("-onboarding") || $0.hasPrefix("-welcome") }) { return false }
        return !args.contains { ["chat", "-fund", "-home", "-widgetsOnly", "-homeV1", "-homeV2", "-homeV3", "-homeV4", "-tabs", "-tab", "-portfolioPage"].contains($0) }
    }()

    /// A flag that only picks a version inside the onboarding (`-reportSimple`, `-researchGather`) opens the
    /// onboarding, as it did
    static let opensOnOnboarding: Bool = {
        let args = ProcessInfo.processInfo.arguments
        if args.contains(where: { $0.hasPrefix("-onboarding") }) { return true }
        return plainLaunch && args.contains { ["-reportSimple", "-researchGather"].contains($0) }
    }()

    /// The home page is under the app's tabs unless an earlier one is asked for by its flag
    static let tabbed = !ProcessInfo.processInfo.arguments.contains { ["-home", "-widgetsOnly", "-homeV1", "-homeV2", "-homeV3", "-homeV4"].contains($0) }

    var body: some Scene {
        WindowGroup {
            // `-experience chat` opens the standalone chat (the "ChatPrototype" scheme sets it)
            if ProcessInfo.processInfo.arguments.contains("-chatField") {
                // The chat's input field in all of its states (144:1027)
                ChatInputStates()
            } else if ProcessInfo.processInfo.arguments.contains("chat") {
                ChatExperienceView()
            } else if Self.opensOnFixedDeposits {
                // The page by default; `-fdListV1` keeps the earlier list
                if ProcessInfo.processInfo.arguments.contains("-fdListV1") {
                    FixedDepositsView()
                } else {
                    FixedDepositsHomeView()
                }
            } else if ProcessInfo.processInfo.arguments.contains("-mfHomeV1") {
                // The first mutual funds homepage, with the fund houses' map, kept on its own
                MutualFundsHomeView()
            } else {
                AppRoot()
            }
        }
    }
}

/// The app, and the parts of it that are pushed in over it. The app is `RootView` (the onboarding, then the
/// tabs); the mutual funds' homepage and the fixed deposits' page come in over it from the trailing edge, from the
/// cards of the Portfolio tab (`AppPortfolioPage`). The fixed deposits go back by their back button; the mutual
/// funds, which have none, by their home button, which puts the tabs on the homepage. The mutual funds are up from the start
/// when the app opens on them (`opensOnMutualFunds`).
///
/// The foot does not come in with the mutual funds' page. The advisor's pill is in the same place on both, and
/// stays; under it the app's bar of tabs minimises into its middle and the mutual funds' comes out of its middle
/// and scales up to its size (`AppFootNav`), and back to the homepage the other way. While they change, the
/// pages' own bars, and the mutual funds' own pill, are not drawn (`footCarried`): the two bars and a likeness of
/// the pill are over both.
struct AppRoot: View {
    @State private var showsMutualFunds = MutualFundsPrototypeApp.opensOnMutualFunds
    /// The introduction to mutual funds is still to be seen (`FundsIntro`): it is up over the explore page the
    /// first time that page is, and gone for good once it has been gone through. A launch into a page of the
    /// mutual funds' other than the explore page (`-mfFund`, `-mfPortfolio` …) has none, and nor has `-mfNoIntro`
    @State private var fundsIntro = !ProcessInfo.processInfo.arguments.contains { $0.hasPrefix("-mf") && $0 != "-mf" && $0 != "-mfIntro" }
    /// The mutual funds open on what is held ("Portfolio") when they are opened from the Portfolio tab
    @State private var fundsHeld = false
    @State private var showsFixedDeposits = false
    @State private var depositsHeld = false
    /// What the app's Explore tab opened a page for: a kind of fund, a bank, or what someone is after in a deposit
    @State private var fundsOpening: FundCategory?
    @State private var depositsOpening: FixedDepositsView.Deposit?
    @State private var depositsIntent: FixedDepositsHomeView.Intent?
    /// The mutual funds' portfolio page (`FundPortfolioPage`) is up, as it is from the start when the app opens
    /// on it. The Portfolio tab's "Mutual Funds" card opens it
    @State private var showsFundPortfolio = MutualFundsPrototypeApp.opensOnFundPortfolio
    /// How often a page over the tabs has asked for the homepage
    @State private var homeAsked = 0

    /// The tab that is up at each end, for the bar that is carried between them
    @State private var appTab = AppTab.atLaunch
    @State private var fundsTab = MutualFundsHomeV2View.Tab.all
    /// How far each bar is in, 0 minimised into its middle to 1 at its size
    @State private var appNavShown: CGFloat = MutualFundsPrototypeApp.opensOnMutualFunds ? 0 : 1
    @State private var fundsNavShown: CGFloat = MutualFundsPrototypeApp.opensOnMutualFunds ? 1 : 0
    /// The carried bar is up, and the pages' own are not drawn under it
    @State private var carrying = false
    @State private var carried = false

    private static let push = Animation.spring(response: 0.45, dampingFraction: 0.92)
    // What goes draws in quickly and with no give; what comes grows a moment later with only a slight one. Both
    // quiet: the owner found a bigger move too evident
    private static let shrink = Animation.spring(response: 0.32, dampingFraction: 1)
    private static let grow = Animation.spring(response: 0.42, dampingFraction: 0.86).delay(0.06)
    /// How far above the foot of the screen the pill's top is over the mutual funds' bar of tabs
    private static let pillRise: CGFloat = 147

    var body: some View {
        ZStack {
            // Nothing in the onboarding moves for the keyboard; each screen places itself around it. The pages
            // over the app do move for it, and are outside this
            RootView()
                .ignoresSafeArea(.keyboard)
                .environment(\.openArea) { open($0) }
                .environment(\.homeAsked, homeAsked)
                .environment(\.footCarried, carried)
                .onPreferenceChange(AppTabKey.self) { if let tab = $0 { appTab = tab } }
                .accessibilityHidden(showsMutualFunds || showsFixedDeposits || showsFundPortfolio)
            if showsMutualFunds {
                MutualFundsHomeV2View(startsOn: fundsHeld ? .portfolio : nil, opening: fundsOpening, onHome: {
                    closeFunds(home: true)
                }, onLeave: {
                    // Back from a kind's page that the Explore tab opened: the tabs are as they were under it
                    withAnimation(Self.push) { showsMutualFunds = false }
                })
                .environment(\.footCarried, carried)
                .onPreferenceChange(FundsTabKey.self) { if let tab = $0 { fundsTab = tab } }
                .transition(.move(edge: .trailing))
                .zIndex(1)
            }
            if showsMutualFunds && fundsIntro && fundsOpening == nil {
                // 494:7284 …: the introduction, over the explore page and its foot
                FundsIntro {
                    withAnimation(.easeOut(duration: 0.28)) { fundsIntro = false }
                }
                .transition(.opacity)
                .zIndex(3)
            }
            if showsFixedDeposits {
                FixedDepositsHomeView(startsOnYours: depositsHeld, opening: depositsOpening, narrowedTo: depositsIntent) {
                    withAnimation(Self.push) { showsFixedDeposits = false }
                }
                .transition(.move(edge: .trailing))
                .zIndex(1)
            }
            if showsFundPortfolio {
                FundPortfolioPage {
                    withAnimation(Self.push) { showsFundPortfolio = false }
                }
                .transition(.move(edge: .trailing))
                .zIndex(1)
            }
            if carrying {
                // The foot, over both pages: the pill as it is on both, and the bar between the two
                ZStack {
                    // The mutual funds' pill comes and goes with their bar: the app's tabs have a field of their own
                    MutualFundFoot(move: 0, grow: 0, homeRise: Self.pillRise, homeInset: SpacingScale.spaceXl)
                        .opacity(Double(min(max(fundsNavShown, 0), 1)))
                    AppFootNav(appShown: appNavShown, fundsShown: fundsNavShown, appTab: appTab, fundsTab: fundsTab)
                }
                .zIndex(2)
            }
        }
    }

    private func open(_ area: AppArea) {
        guard !showsMutualFunds, !showsFixedDeposits, !showsFundPortfolio, !carrying else { return }
        switch area {
        case .fundCategory(let kind):
            // The kind's page covers the mutual funds' own foot, so nothing of the foot is carried: the page
            // comes in over the tabs and their foot
            fundsHeld = false
            fundsOpening = kind
            withAnimation(Self.push) { showsMutualFunds = true }
        case .depositBank(let bank):
            depositsHeld = false
            depositsOpening = bank
            depositsIntent = nil
            withAnimation(Self.push) { showsFixedDeposits = true }
        case .depositIntent(let intent):
            depositsHeld = false
            depositsOpening = nil
            depositsIntent = intent
            withAnimation(Self.push) { showsFixedDeposits = true }
        case .mutualFunds(let held):
            fundsHeld = held
            fundsOpening = nil
            fundsTab = held ? .portfolio : .all
            // The bars take the app's own bar's place as it is, and change from the next frame
            appNavShown = 1
            fundsNavShown = 0
            carried = true
            carrying = true
            DispatchQueue.main.async {
                withAnimation(Self.push) { showsMutualFunds = true }
                withAnimation(Self.shrink) { appNavShown = 0 }
                growing()
                withAnimation(Self.grow, completionCriteria: .logicallyComplete) {
                    fundsNavShown = 1
                } completion: {
                    settle()
                }
            }
        case .fixedDeposits(let held):
            depositsHeld = held
            depositsOpening = nil
            depositsIntent = nil
            withAnimation(Self.push) { showsFixedDeposits = true }
        case .fundPortfolio:
            withAnimation(Self.push) { showsFundPortfolio = true }
        }
    }

    /// The mutual funds' page goes back, its bar minimises and the app's comes back out; its home button puts the
    /// tabs on the homepage as well
    private func closeFunds(home: Bool) {
        guard showsMutualFunds, !carrying else { return }
        if home {
            homeAsked += 1
            appTab = .home
        }
        appNavShown = 0
        fundsNavShown = 1
        carried = true
        carrying = true
        DispatchQueue.main.async {
            withAnimation(Self.push) { showsMutualFunds = false }
            withAnimation(Self.shrink) { fundsNavShown = 0 }
            growing()
            withAnimation(Self.grow, completionCriteria: .logicallyComplete) {
                appNavShown = 1
            } completion: {
                settle()
            }
        }
    }

    /// The bar coming starts to grow, a moment after the one going has started drawing in: a soft swell is felt
    /// with it. (The tap that set it off has given its own.)
    private func growing() {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.06) { Haptics.expand() }
    }

    /// The page that is up draws its own bar again, under the one drawn over it, which then goes; a soft knock
    /// is felt as the bar comes to rest
    private func settle() {
        Haptics.settle()
        carried = false
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.12) {
            if !carried { carrying = false }
        }
    }
}

/// Opens on the app's three tabs (`AppTabsView`), whose homepage is the v5 home page. With a home flag it opens on
/// that home page as it was before the tabs (`-home` for the v5 living-pattern widgets; `-homeV1` for the Chats grid, `-homeV2` for the greeting, `-homeV3` for the pinned widgets, `-homeV4` for the plastic widgets); its Investments entries
/// and chats push the fund page. Launch with `-fund` for the fund page (pushed over the home page), `-mf` for the
/// mutual funds homepage, `-onboarding` for the onboarding flow (`-onboardingStep N` starts it at step N), `-fd` for fixed deposits.
struct RootView: View {
    // The onboarding shows only when asked for (`-onboarding`, or any `-onboarding…` flag)
    @State private var onboarded = !MutualFundsPrototypeApp.opensOnOnboarding
    /// The screen's safe area, for the pages under the tabs: everything here is laid out over the whole screen
    @State private var insets = EdgeInsets()
    @State private var showsFund = ProcessInfo.processInfo.arguments.contains("-fund")
    /// The chat page and the icon it grew out of; `chatMove` and `chatGrow` run 0 (in the icon) → 1 (full screen)
    @State private var chatSource: ChatSource?
    @State private var chatMove: CGFloat = 0
    @State private var chatGrow: CGFloat = 0
    @State private var screen: CGSize = .zero
    /// The + button's market-mood dial
    @State private var showsMoodDial = false
    private let homeVersion = {
        let args = ProcessInfo.processInfo.arguments
        return args.contains("-homeV1") ? 1 : args.contains("-homeV2") ? 2 : args.contains("-homeV3") ? 3 : args.contains("-homeV4") ? 4 : 5
    }()

    private static let push = Animation.spring(response: 0.45, dampingFraction: 0.92)
    // Opening: the page travels up a little ahead of its size, which swells just past full screen and settles back.
    // Closing: tighter, so it tucks into the icon with only a small give.
    private static let openMove = Animation.spring(response: 0.5, dampingFraction: 0.78)
    private static let openGrow = Animation.spring(response: 0.58, dampingFraction: 0.7)
    private static let closeMove = Animation.spring(response: 0.42, dampingFraction: 0.84)
    private static let closeGrow = Animation.spring(response: 0.46, dampingFraction: 0.76)

    var body: some View {
        ZStack {
            if onboarded {
                GeometryReader { geo in
                    ZStack {
                        // iOS push: the home page drifts left under the incoming fund page
                        home
                            .environment(\.openChat) { openChat(from: $0) }
                            .environment(\.openMoodDial) { showsMoodDial = true }
                            .offset(x: showsFund ? -geo.size.width * 0.3 : 0)
                            .overlay(Color.black.opacity(showsFund ? 0.08 : 0).allowsHitTesting(false))
                            .allowsHitTesting(!showsFund && chatSource == nil)
                            // Settles back slightly while the chat is open over it
                            .overlay(Color.black.opacity(0.12 * min(1, chatGrow)).allowsHitTesting(false))

                        if showsFund {
                            FundExperienceView()
                                .environment(\.goBack) { withAnimation(Self.push) { showsFund = false } }
                                .shadow(color: Color.black.opacity(0.12), radius: 20, x: 0, y: 0)
                                .transition(.move(edge: .trailing))
                                .zIndex(1)
                        }
                    }
                    .onGeometryChange(for: CGSize.self) { $0.size } action: { screen = $0 }
                }
                .ignoresSafeArea()
                .transition(.opacity)

                if let chatSource {
                    ChatExperienceView(fresh: chatSource.fresh, greets: chatSource.greets, focuses: chatSource.focuses)
                        .environment(\.goBack) { closeChat() }
                        .modifier(ZoomFromSource(move: chatMove, grow: chatGrow, source: chatSource, screen: screen))
                        .zIndex(2)
                }

                if showsMoodDial {
                    MoodDialSheet { showsMoodDial = false }
                        .zIndex(3)
                }
            } else {
                // The second onboarding unless the first is asked for (`-onboardingV1`)
                Group {
                    switch OnboardingVersion.current {
                    case .v1: OnboardingFlow { withAnimation(.easeInOut(duration: 0.35)) { onboarded = true } }
                    case .v2: OnboardingFlowV2 { withAnimation(.easeInOut(duration: 0.35)) { onboarded = true } }
                    }
                }
                // The onboardings keep the advisor's picture where the app has the agent's face (`AgentFace`)
                .environment(\.advisorPictured, true)
                .transition(.opacity)
            }
        }
        .onGeometryChange(for: EdgeInsets.self) { $0.safeAreaInsets } action: { insets = $0 }
    }
}

extension RootView {
    @ViewBuilder fileprivate var home: some View {
        let open = { withAnimation(Self.push) { showsFund = true } }
        if MutualFundsPrototypeApp.tabbed {
            // The advisor's pill opens a new chat, with nothing in it, out of itself
            AppTabsView(insets: insets, onOpenFund: open) { pill in
                openChat(from: ChatSource(frame: pill, fill: Color.black, fresh: true, greets: false, focuses: true))
            }
        } else {
            bareHome(open)
        }
    }

    /// The home page as it was before the tabs, with its own bar at its foot
    @ViewBuilder private func bareHome(_ open: @escaping () -> Void) -> some View {
        switch homeVersion {
        case 1: HomeView(onOpenFund: open)
        case 2: HomeV2View(onOpenFund: open)
        case 3: HomeV3View(onOpenFund: open)
        case 4: HomeV4View(onOpenFund: open)
        default: HomeV5View(onOpenFund: open)
        }
    }

    /// Grows the chat page out of the tapped icon
    fileprivate func openChat(from source: ChatSource) {
        guard chatSource == nil else { return }
        chatMove = 0
        chatGrow = 0
        chatSource = source
        // Inserted at the icon first, then opened on the next frame
        DispatchQueue.main.async {
            withAnimation(Self.openMove) { chatMove = 1 }
            withAnimation(Self.openGrow) { chatGrow = 1 }
        }
    }

    /// Shrinks the chat back into the icon it came from
    fileprivate func closeChat() {
        withAnimation(Self.closeMove) { chatMove = 0 }
        withAnimation(Self.closeGrow) {
            chatGrow = 0
        } completion: {
            chatSource = nil
        }
    }
}

private struct GoBackKey: EnvironmentKey {
    static let defaultValue: () -> Void = {}
}

extension EnvironmentValues {
    /// Pops the current page (the header's back chevron)
    var goBack: () -> Void {
        get { self[GoBackKey.self] }
        set { self[GoBackKey.self] = newValue }
    }
}
