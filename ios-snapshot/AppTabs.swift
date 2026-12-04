import SwiftUI

/// A tab of a bar at the foot of a page (`FloatingTabBar`): its name, and its icon, an SF Symbol's name or an
/// image set's (drawn as a template, in the name's colour)
protocol BarTab: Hashable {
    var title: String { get }
    var icon: BarTabIcon { get }
}

enum BarTabIcon {
    case symbol(String)
    case image(String)
}

/// One of the app's four tabs, in the bar's order (Figma `rN4tByoQwh7z7cbpkByZjC` node 42:3099). The profile is
/// behind the homepage's greeting
enum AppTab: String, CaseIterable, Identifiable, BarTab {
    case home = "Home"
    case chats = "Chats"
    case portfolio = "Portfolio"
    case explore = "Explore"

    var id: String { rawValue }
    var title: String { rawValue }
    var icon: BarTabIcon { .image(image) }

    /// The tab's icon as the frame draws it, 24 × 20, a template drawn in the name's colour
    var image: String {
        switch self {
        case .home: "AppTabHome"
        case .chats: "AppTabChats"
        case .portfolio: "AppTabPortfolio"
        case .explore: "AppTabExplore"
        }
    }

    /// The tab the app opens on: the first, or the one named after `-tab` ("chats", "portfolio", "explore")
    static let atLaunch: AppTab = {
        let args = ProcessInfo.processInfo.arguments
        guard let i = args.firstIndex(of: "-tab"), i + 1 < args.count else { return .home }
        return allCases.first { "\($0)" == args[i + 1].lowercased() } ?? .home
    }()
}

/// The app under its four tabs: the homepage (`AppHomePage`), the chats (`AppChatsPage`), the
/// portfolio (`AppPortfolioPage`: a card each for the mutual funds and the fixed deposits, which open their own
/// pages over the tabs) and explore (`AppExplorePage`, a list of ways into the mutual funds and the fixed deposits). The
/// profile, also a placeholder, is behind the homepage's greeting, and is pushed in over the tabs.
/// The foot is node 42:3098: the bar (`AppTabBar`) floats over the foot of whichever page is up, and the advisor's
/// field ("Ask your advisor", `AppAdvisorField`), black, 13 over the bar, on every tab. A page keeps its place
/// while another is up: each is made when its tab is first chosen and stays.
struct AppTabsView: View {
    /// The screen's safe area: the pages here are laid out over the whole screen, as the homepage is
    let insets: EdgeInsets
    var onOpenFund: () -> Void = {}
    /// The advisor's pill was tapped: the chat window opens out of where it is on screen
    var onOpenChat: (CGRect) -> Void = { _ in }

    @State private var tab = AppTab.atLaunch
    /// The tabs whose pages have been made
    @State private var made: Set<AppTab> = [AppTab.atLaunch]
    /// A page over the tabs has asked for the homepage
    @Environment(\.homeAsked) private var homeAsked
    /// The bar is being carried to or from the mutual funds' (`AppFootNav`), and this one is not drawn meanwhile
    @Environment(\.footCarried) private var footCarried
    /// The profile is pushed over the tabs
    @State private var showsProfile = false

    private static let push = Animation.spring(response: 0.45, dampingFraction: 0.92)
    /// How far above the foot of the screen the advisor's field starts: the bar's foot is `AppFoot.rise` above the
    /// screen's, the bar 61.4 tall, and the field, 58 tall, 13 above the bar
    static let fieldRise: CGFloat = AppFoot.rise + AppTabBar.height + AppFoot.gap + AppAdvisorField.size.height
    /// Where the field is on screen, for the chat that opens out of it
    @State private var fieldFrame = CGRect.zero
    /// The foot is drawn in: the page has been scrolled down. `footMove` and `footGrow` are how far its parts
    /// have gone and changed size, 0 whole to 1 drawn in (`AppFoot`)
    @State private var footIn = false
    @State private var footMove: CGFloat = 0
    @State private var footGrow: CGFloat = 0
    /// How far the page has been scrolled one way since it last turned, kept without redrawing the tabs as the
    /// page scrolls
    private final class ScrollKept {
        var run = FootScrollRun()
    }

    @State private var scrollKept = ScrollKept()
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency

    var body: some View {
        ZStack {
            ForEach(AppTab.allCases) { each in
                if made.contains(each) {
                    page(each)
                        .opacity(each == tab ? 1 : 0)
                        .allowsHitTesting(each == tab)
                        .accessibilityHidden(each != tab)
                }
            }
        }
        // The pages draw no bar of their own under the tabs
        .environment(\.underAppTabs, true)
        .environment(\.openProfile) {
            guard !showsProfile else { return }
            withAnimation(Self.push) { showsProfile = true }
        }
        .environment(\.footScrolled) { scrolled($0) }
        // The foot: the advisor's field over the bar of tabs, on every one of them. A tap on the field opens a new
        // chat in the chat window, out of the field
        .overlay(alignment: .bottom) {
            ZStack(alignment: .bottom) {
                // Behind the foot, which the owner asked for: the page goes soft by degrees, from nothing a
                // little over the foot's top to the most at the screen's foot. It comes down with the foot as
                // the foot draws in
                if !reduceTransparency {
                    ProgressiveBlur(most: AppFoot.blurMost, wholeBy: AppFoot.blurWholeBy)
                        .frame(height: AppFoot.blurTall(move: footMove))
                        .allowsHitTesting(false)
                        .accessibilityHidden(true)
                }
                AppFoot(tab: tab, choose: choose, onField: {
                    Haptics.tap()
                    onOpenChat(fieldFrame)
                }, onOpen: {
                    Haptics.tap()
                    drawFoot(in: false)
                }, move: footMove, grow: footGrow)
                .onPreferenceChange(AppFieldFrameKey.self) { fieldFrame = $0 }
                .accessibilityHidden(showsProfile)
                .opacity(footCarried ? 0 : 1)
                .transaction(value: footCarried) { $0.animation = nil }
            }
        }
        // The pages' widgets can be held and swiped to the advisor: the composer comes out of where the field is
        .advisorComposer(pillRise: footIn ? AppFoot.fieldRiseBeside : Self.fieldRise)
        .preference(key: AppTabKey.self, value: tab)
        .onChange(of: homeAsked) {
            made.insert(.home)
            tab = .home
        }
        .overlay {
            ZStack {
                // iOS push: the profile comes in from the trailing edge, over the page and the bar, from the
                // homepage's button
                if showsProfile {
                    ProfilePage {
                        withAnimation(Self.push) { showsProfile = false }
                    }
                    .safeAreaPadding(insets)
                    .transition(.move(edge: .trailing))
                }
            }
        }
    }

    @ViewBuilder private func page(_ tab: AppTab) -> some View {
        switch tab {
        case .home:
            AppHomePage(insets: insets, onOpenFund: onOpenFund)
        case .chats:
            AppChatsPage(insets: insets)
        case .portfolio:
            AppPortfolioPage(insets: insets)
        case .explore:
            AppExplorePage(insets: insets)
        }
    }

    private func choose(_ each: AppTab) {
        guard each != tab else { return }
        Haptics.tabTop()
        made.insert(each)
        withAnimation(AppTabBar.change) { tab = each }
        // Another page starts with the foot whole
        scrollKept.run.reset()
        drawFoot(in: false)
    }

    /// The page that is up has been scrolled: down far enough, the foot draws in; up, or back at the top, it is
    /// whole again
    private func scrolled(_ spot: FootScroll) {
        if let drawIn = scrollKept.run.turned(to: spot) { drawFoot(in: drawIn) }
    }

    /// The foot draws in or opens: its parts go to their places, and change size a little after
    private func drawFoot(in drawIn: Bool) {
        guard drawIn != footIn else { return }
        footIn = drawIn
        withAnimation(reduceMotion ? AppFoot.plain : AppFoot.moving) { footMove = drawIn ? 1 : 0 }
        withAnimation(reduceMotion ? AppFoot.plain : AppFoot.growing) { footGrow = drawIn ? 1 : 0 }
    }
}

/// Where a page under the app's tabs is scrolled to: how far down, and how far down it can go
struct FootScroll: Equatable {
    var down: CGFloat
    var most: CGFloat
}

/// Which way a page has been scrolled, for the foot: it draws in once the page has gone `far` down in one go, and
/// opens once it has come that far back up, or is at its top. Past either end, where the page only gives, counts
/// for nothing.
struct FootScrollRun {
    static let far: CGFloat = 16
    /// At the top, or this near it, the foot is whole
    static let top: CGFloat = 4

    private var last: CGFloat?
    private var run: CGFloat = 0

    mutating func reset() {
        last = nil
        run = 0
    }

    /// The page is at `spot`: true to draw the foot in, false to open it, nil to leave it
    mutating func turned(to spot: FootScroll) -> Bool? {
        let down = min(max(spot.down, 0), max(spot.most, 0))
        defer { last = down }
        guard let last else { return nil }
        if down <= Self.top {
            run = 0
            return false
        }
        let moved = down - last
        // Turned round: the run starts again
        if moved * run < 0 { run = 0 }
        run += moved
        guard abs(run) >= Self.far else { return nil }
        // Far enough one way: the foot is told once, and the run starts again
        defer { run = 0 }
        return run > 0
    }
}

private struct FootScrolledKey: EnvironmentKey {
    static let defaultValue: (FootScroll) -> Void = { _ in }
}

extension EnvironmentValues {
    /// A page under the app's tabs tells the foot where it is scrolled to
    var footScrolled: (FootScroll) -> Void {
        get { self[FootScrolledKey.self] }
        set { self[FootScrolledKey.self] = newValue }
    }
}

/// 42:3543: the foot of the app's tabs. The advisor's field is 13 over the bar and as wide as it: both are 21 in
/// from the screen's sides, the bar's foot `rise` over the screen's.
///
/// Drawn in, which the owner asked for as the page is scrolled down and no frame draws: the bar is the chosen tab
/// alone, a round at the leading side, and the field has come down beside it, on its row, as wide as the room
/// left. `move` is how far the parts have gone to their places there and `grow` how far they have changed size,
/// each 0 whole to 1 drawn in and each on its own spring, as the foot's parts go between a homepage and a fund's
/// page (`MutualFundFoot`): a part arrives a little ahead of its size.
struct AppFoot: View, Animatable {
    let tab: AppTab
    var choose: (AppTab) -> Void = { _ in }
    var onField: () -> Void = {}
    /// The chosen tab, alone, was tapped: the bar opens again
    var onOpen: () -> Void = {}
    var move: CGFloat = 0
    var grow: CGFloat = 0

    var animatableData: AnimatablePair<CGFloat, CGFloat> {
        get { AnimatablePair(move, grow) }
        set {
            move = newValue.first
            grow = newValue.second
        }
    }

    /// How far the bar's foot is over the screen's. The frame has it 47.6 over; the owner asked for the bar a bit
    /// lower, and it is 34 over, where the home indicator's room starts. The field comes down with it
    static let rise: CGFloat = 34
    /// 13 between the field and the bar
    static let gap: CGFloat = 13
    /// Drawn in, the field is this far after the chosen tab's round
    static let beside: CGFloat = 9
    /// All of it, whole: the bar, the gap and the field
    static let tall: CGFloat = AppTabBar.height + gap + AppAdvisorField.size.height
    /// How far above the foot of the screen the field starts when it is beside the chosen tab, its middle level
    /// with the round's
    static let fieldRiseBeside: CGFloat = rise + (AppTabBar.height + AppAdvisorField.size.height) / 2

    /// How the foot goes between whole and drawn in: its parts' places, and their sizes a little after, with a
    /// slight give. Quiet, as the bars are when the app's give way to the mutual funds' (`AppFootNav`)
    static let moving = Animation.spring(response: 0.4, dampingFraction: 0.88)
    static let growing = Animation.spring(response: 0.48, dampingFraction: 0.8)
    /// With motion reduced, one short ease for both
    static let plain = Animation.easeOut(duration: 0.2)

    /// The blur behind the foot (`ProgressiveBlur`): its radius at the screen's foot, how far down it is whole,
    /// and how far it starts over the foot's top
    static let blurMost: CGFloat = 12
    static let blurWholeBy: CGFloat = 0.8
    static let blurOver: CGFloat = 24

    /// How tall the blur behind the foot is: from the screen's foot to `blurOver` past the foot's top, which is
    /// the field's top when the foot is whole and the bar's when it is drawn in
    static func blurTall(move: CGFloat) -> CGFloat {
        let whole = rise + tall + blurOver
        let drawnIn = rise + AppTabBar.height + blurOver
        return whole + (drawnIn - whole) * min(max(move, 0), 1)
    }

    /// How wide the field is whole, on a screen `across`: the bar's width, 348 on the frame's 390
    static func fieldWhole(across: CGFloat) -> CGFloat {
        across - 2 * SpacingScale.spaceXl
    }

    /// How wide the field is beside the chosen tab, on a screen `across`
    static func fieldBeside(across: CGFloat) -> CGFloat {
        across - 2 * SpacingScale.spaceXl - AppTabBar.height - beside
    }

    var body: some View {
        GeometryReader { geo in
            let across = geo.size.width
            let side = SpacingScale.spaceXl
            let narrow = Self.fieldBeside(across: across)
            // Whole, the field is as wide as the bar
            let whole = Self.fieldWhole(across: across)
            let fieldWide = whole + (narrow - whole) * grow
            // The field's middle: the screen's, then the middle of the room after the round
            let fieldMiddle = across / 2 + (side + AppTabBar.height + Self.beside + narrow / 2 - across / 2) * move
            // Its foot over the bar's foot: over the bar and the gap, then level with the round
            let fieldUp = (AppTabBar.height + Self.gap) * (1 - move) + (AppTabBar.height - AppAdvisorField.size.height) / 2 * move
            ZStack(alignment: .bottomLeading) {
                AppTabBar(tab: tab, choose: choose, onOpen: onOpen, move: move, grow: grow)
                    .frame(width: across - 2 * side)
                    .offset(x: side)
                AppAdvisorField(width: fieldWide, onTap: onField)
                    .offset(x: fieldMiddle - fieldWide / 2, y: -fieldUp)
            }
            .frame(width: across, height: Self.tall, alignment: .bottomLeading)
        }
        .frame(height: Self.tall)
        .padding(.bottom, Self.rise)
    }
}

/// 42:3099: the app's bar of tabs: a white capsule 61.4 tall with a pale edge and a soft shadow, its four tabs
/// each 63 across and 17 apart in its middle. A tab is its icon, 24 × 20, over its name (Lb2), in the primary ink
/// when it is the one chosen and the quaternary when it is not: nothing else marks it.
///
/// Drawn in (`AppFoot`), it is a round as wide as it is tall at its leading end, with the chosen tab alone in it:
/// the capsule narrows to the round (`grow`) while the tabs gather to the chosen one's place in it (`move`), the
/// others fading as they go. A tap on the round opens the bar again.
struct AppTabBar: View {
    let tab: AppTab
    var choose: (AppTab) -> Void = { _ in }
    var onOpen: () -> Void = {}
    var move: CGFloat = 0
    var grow: CGFloat = 0

    static let height: CGFloat = 61.365
    /// A tab is 63 across, and two are 17 apart
    private static let slot: CGFloat = 63
    private static let apart: CGFloat = 17
    /// One page giving way to the next
    static var change: Animation { .spring(response: 0.36, dampingFraction: 0.82) }
    private static let edge = Color.black.opacity(0.05) // Gap: black 5%, the bar's edge, is unbound
    private static let shade = Color.black.opacity(0.03) // Gap: 0 2.5 25.2 6.7 at 3%, the bar's shadow, is not a Shadow style

    /// How much of the others is left, for how far the bar has drawn in: gone by halfway
    static func others(grow: CGFloat) -> Double { Double(min(max(1 - grow * 2, 0), 1)) }

    var body: some View {
        GeometryReader { geo in
            let whole = geo.size.width
            let wide = whole + (Self.height - whole) * min(max(grow, 0), 1.2)
            let tabs = AppTab.allCases
            // The tabs' places in the whole bar, in its middle, and the one place in the round
            let first = (whole - CGFloat(tabs.count) * Self.slot - CGFloat(tabs.count - 1) * Self.apart) / 2
            let alone = (Self.height - Self.slot) / 2
            ZStack(alignment: .leading) {
                ForEach(Array(tabs.enumerated()), id: \.element) { place, each in
                    let at = first + CGFloat(place) * (Self.slot + Self.apart)
                    slot(each)
                        .opacity(each == tab ? 1 : Self.others(grow: grow))
                        .offset(x: at + (alone - at) * move)
                        .allowsHitTesting(each == tab || grow < 0.5)
                }
            }
            .frame(width: max(wide, Self.height), height: Self.height, alignment: .leading)
            .clipShape(Capsule())
            .background {
                Capsule()
                    .fill(ColorScale.surfaceWidget)
                    .shadow(color: Self.shade, radius: 12.619, x: 0, y: 2.524) // Gap: the bar's shadow, drawn without its spread. ds-lint-ignore: no_raw_shadow
            }
            .overlay(Capsule().strokeBorder(Self.edge, lineWidth: 1.683)) // Gap: the bar's edge is 1.68, not the hairline
        }
        .frame(height: Self.height)
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Tabs")
    }

    private func slot(_ each: AppTab) -> some View {
        let chosen = each == tab
        return VStack(spacing: 5) { // Gap: 5 between the icon and the name, no spacing token
            Image(each.image)
                .foregroundStyle(chosen ? ColorScale.contentPrimary : ColorScale.contentQuaternary)
                .frame(width: 24, height: 20)
            DsText(each.title, variant: .lb2, color: chosen ? .contentPrimary : .contentQuaternary)
                .fixedSize()
        }
        .padding(.top, 7) // Gap: 7 over the icon, no spacing token
        .padding(.bottom, 3) // Gap: 3 under the name, no spacing token
        .frame(width: Self.slot, height: Self.height)
        .contentShape(Rectangle())
        .onTapGesture {
            // Drawn in, the one tab left opens the bar; whole, a tab is chosen
            if grow > 0.5 { onOpen() } else { choose(each) }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(each.title)
        .accessibilityAddTraits(chosen ? [.isButton, .isSelected] : .isButton)
    }
}

/// 84:3789: the advisor's field over the app's tabs, the chat's input as the agent's entrypoint in black: 348 × 58
/// on the frame's 390, with a hairline edge, a band of light inside its top and foot, and Shadow/3. In it the
/// agent's icon (51:5058), 7 before "Ask your advisor" in white, and a white plus at its trailing end. All of it
/// is one thing to tap, which opens a new chat out of it; it is out of the way while the advisor's composer is up.
struct AppAdvisorField: View {
    /// How wide it is: the bar's width, or less beside the chosen tab when the foot is drawn in (`AppFoot`)
    var width: CGFloat = AppAdvisorField.size.width
    var onTap: () -> Void = {}
    @Environment(\.askAbout) private var ask

    static let size = CGSize(width: 348, height: 58)
    private static let glow = Color.white.opacity(0.11) // Gap: white 11%, the field's highlight, is unbound

    var body: some View {
        Stack(direction: .horizontal, gap: .spaceSm, alignment: .center) {
            // 84:3792: the agent's icon, which took her picture's place here: a face in profile, 29 × 29
            Image("AppAgentIcon")
                .frame(width: 29, height: 29)
            // Gap: GT Walsheim Rg 17/23, which has no text style
            GapText("Ask your advisor", family: .walsheim, medium: false, size: 17, lineHeight: 23, color: ColorScale.contentOnColor)
                .fixedSize()
                .frame(maxWidth: .infinity, alignment: .leading)
            // 84:3804: the plus, in white
            Image("PlusIcon")
                .renderingMode(.template)
                .resizable()
                .frame(width: 13.0239, height: 13.0156)
                .foregroundStyle(ColorScale.contentOnColor)
        }
        .padding(.leading, 14) // Gap: 14 before the icon, no spacing token
        .padding(.trailing, 12) // Gap: 12 after the plus, no spacing token
        .padding(BorderTokens.hairline)
        .frame(width: width, height: Self.size.height)
        .background {
            ZStack {
                ColorScale.surfaceInverse
                // 42:3120: a band of light along the top and the foot, just inside the edge
                ChatInputHighlight(radius: 37)
                    .fill(Self.glow, style: FillStyle(eoFill: true))
            }
        }
        .clipShape(Capsule())
        .overlay(Capsule().strokeBorder(ChatInputParts.edge, lineWidth: BorderTokens.hairline))
        .dsShadow(.shadow3)
        .contentShape(Capsule())
        .onTapGesture(perform: onTap)
        .background {
            GeometryReader { field in
                Color.clear.preference(key: AppFieldFrameKey.self, value: field.frame(in: .global))
            }
        }
        .opacity(ask.composing ? 0 : 1)
        .animation(.easeOut(duration: 0.2), value: ask.composing)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Ask your advisor")
        .accessibilityAddTraits(.isButton)
    }
}

/// Where the advisor's field over the tabs is on screen
struct AppFieldFrameKey: PreferenceKey {
    static let defaultValue = CGRect.zero
    static func reduce(value: inout CGRect, nextValue: () -> CGRect) {
        let next = nextValue()
        if next != .zero { value = next }
    }
}

/// A bar of tabs after the one in Meta's Muse app, which the mutual funds homepage has for its own three tabs
/// (the app's tabs had it too, before `AppTabBar`): a pale capsule floating over the foot of the page, its tabs
/// sharing its width, and the chosen one on a capsule that slides to whichever is chosen next. Each tab has its
/// name under its icon, and the chosen one is in white on black.
struct FloatingTabBar<Tab: BarTab>: View {
    let tabs: [Tab]
    let tab: Tab
    let choose: (Tab) -> Void

    @Namespace private var chosenGround

    /// The chosen tab's ground going from one tab to the next
    static var slide: Animation { .spring(response: 0.36, dampingFraction: 0.82) }

    var body: some View {
        Surface(surface: .surfaceWidget, shape: .capsule, border: .borderSubtle, shadow: .token(.shadow2)) {
            Stack(direction: .horizontal, gap: .spaceNone, padding: .spaceXs) {
                ForEach(tabs, id: \.self) { each in
                    slot(each)
                }
            }
            // One ground, under every tab's icon and name, which takes the chosen tab's place
            .background {
                Capsule()
                    .fill(ColorScale.surfaceInverse)
                    .matchedGeometryEffect(id: tab, in: chosenGround, isSource: false)
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Tabs")
    }

    private func slot(_ each: Tab) -> some View {
        let chosen = each == tab
        return Stack(gap: .spaceNone, alignment: .center) {
            Group {
                switch each.icon {
                case .symbol(let name):
                    Image(systemName: name)
                        .font(.system(size: 20)) // ds-lint-ignore: no_hand_set_type (an SF Symbol's size)
                case .image(let name):
                    Image(name)
                        .renderingMode(.template)
                }
            }
            .foregroundStyle(chosen ? ColorScale.contentOnColor : ColorScale.contentPrimary)
            .frame(width: 28, height: 26)
            DsText(each.title, variant: .lb2, color: chosen ? .contentOnColor : .contentPrimary)
                .fixedSize()
        }
        .frame(maxWidth: .infinity)
        .frame(height: 54)
        .matchedGeometryEffect(id: each, in: chosenGround)
        .contentShape(Capsule())
        .onTapGesture { choose(each) }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(each.title)
        .accessibilityAddTraits(chosen ? [.isButton, .isSelected] : .isButton)
    }
}

/// The way to the profile as the homepage before this one had it (`HomeV5View`), at its top trailing corner: a
/// white round with the first letter of who the app is talking to. The homepage's greeting is the way now
struct ProfileButton: View {
    @Environment(\.openProfile) private var openProfile

    var body: some View {
        Button {
            Haptics.tap()
            openProfile()
        } label: {
            Surface(surface: .surfaceWidget, shape: .capsule, border: .borderSubtle, shadow: .token(.shadow1)) {
                DsText(String(AppUser.name.prefix(1)), variant: .h6)
                    .frame(width: 41, height: 41)
            }
            // The tap target is 44
            .frame(width: 44, height: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Profile")
    }
}

/// The profile, which no frame draws yet: a back button, its name, and who the app is talking to
private struct ProfilePage: View {
    let onBack: () -> Void

    var body: some View {
        Stack(gap: .spaceNone, alignment: .leading) {
            // The chat window's back button (`ChatHeader`), in the same place: its drawing carries its own soft
            // shadow, 237.3 around the 45, with the round 3.7 above the drawing's middle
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
            .frame(height: 63)
            .padding(.leading, SpacingScale.spaceMdLg)
            Stack(gap: .space3xl, alignment: .leading) {
                DsText("Profile", variant: .h2)
                    .accessibilityAddTraits(.isHeader)
                Surface(surface: .surfaceWidget, radius: .radius23, border: .borderSubtle) {
                    Stack(direction: .horizontal, gap: .spaceMdLg, padding: .spaceLg, alignment: .center) {
                        Surface(surface: .surfaceSunken2, shape: .capsule) {
                            DsText(String(AppUser.name.prefix(1)), variant: .h5)
                                .frame(width: 51, height: 51)
                        }
                        .accessibilityHidden(true)
                        DsText(AppUser.name, variant: .h5)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            .padding(.horizontal, SpacingScale.spaceLg)
            .padding(.top, SpacingScale.spaceMd)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(ColorScale.surfaceBase.ignoresSafeArea())
    }
}

private struct OpenProfileKey: EnvironmentKey {
    static let defaultValue: () -> Void = {}
}

extension EnvironmentValues {
    /// Pushes the profile in over the app's tabs (the homepage's round button)
    var openProfile: () -> Void {
        get { self[OpenProfileKey.self] }
        set { self[OpenProfileKey.self] = newValue }
    }
}

private struct UnderAppTabsKey: EnvironmentKey {
    static let defaultValue = false
}

extension EnvironmentValues {
    /// The page is under the app's tabs, whose bar is at its foot in place of the page's own
    var underAppTabs: Bool {
        get { self[UnderAppTabsKey.self] }
        set { self[UnderAppTabsKey.self] = newValue }
    }
}
