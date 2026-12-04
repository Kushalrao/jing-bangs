import SwiftUI

/// The app's homepage, the first of its tabs (Figma `rN4tByoQwh7z7cbpkByZjC`, "App architecture", node 42:2772):
/// on a warm ground that pales down the page, "Hello" and who the app is talking to, with a chevron (a tap on
/// the two pushes the profile in); "You’re doing great"; two cards, "Your investment", each with a line and a
/// "Continue" pill; and "Recent chats", the chats as the Chats page has them (`ChatRow`).
///
/// The frame's cards are the same card twice, with nothing drawn in the 105 before their words, and are built so.
/// "Continue" does nothing yet: no frame says what it opens. Each card can be held to lift it out with questions
/// and swiped right to send it to the advisor (`askable`).
///
/// A black rule runs across the top of the page, 15 under the status bar (`PageTopRule`, 42:2860), and goes up
/// with the page. Not taken from the frame: an empty white card 1421 down, far under the chats (42:2856).
///
/// A pull down past the top opens search, as on the homepage before this one (`QuickSearchOverlay`). Scrolled down,
/// the foot over the page draws in to the chosen tab and the advisor's field beside it, and scrolled back up it
/// opens again (`AppFoot`), which the owner asked for.
struct AppHomePage: View {
    /// The screen's safe area: the page is laid out over the whole screen
    let insets: EdgeInsets
    var onOpenFund: () -> Void = {}

    @Environment(\.openProfile) private var openProfile
    /// The foot draws in as the page is scrolled down, and opens as it is scrolled back up (`AppFoot`)
    @Environment(\.footScrolled) private var footScrolled

    // Pull-down search: how far the page is pulled past the top, and whether search is open
    @State private var pull: CGFloat = 0
    @State private var pastThreshold = false
    @State private var searching = false
    // Opening and closing search is one eased move from wherever the page was let go. On release the scroll view
    // is held where it is (a top margin the size of the pull) and the content keeps its pulled-back scale; the
    // page then eases from there to its spot behind the search, and back again when search closes.
    @State private var hold: CGFloat = 0
    @State private var heldScale: CGFloat = 1
    @State private var pageScale: CGFloat = 1
    @State private var pageShift: CGFloat = 0
    @State private var pageCorner: CGFloat = 0
    @State private var scrollPosition = ScrollPosition(edge: .top)

    private static let settleScale: CGFloat = 0.9
    private static let settleTop: CGFloat = 96

    /// The frame's status bar is 44 tall: what is under it is that far under the phone's own
    static let frameTop: CGFloat = 44
    private static let ground = Color(hex: 0xFCFCFC) // Gap: #FCFCFC, the page's ground, is unbound
    private static let behind = Color(hex: 0xE4E3DF) // Gap: #E4E3DF, behind the page while search is up, is unbound
    private static let headInk = Color(hex: 0x33302D) // Gap: #33302D, "You’re doing great", is unbound
    private static let chatsInk = Color.black // Gap: #000000, "Recent chats", is unbound

    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .top) {
                Self.behind.ignoresSafeArea()
                ScrollView(showsIndicators: false) {
                    content
                        .frame(width: geo.size.width, alignment: .topLeading)
                        .background(alignment: .top) { HomeGround(shift: insets.top - Self.frameTop) }
                        // While pulling, the content eases back a touch. Scaled inside the scroll view, so the
                        // drag under the finger isn't thrown off.
                        .scaleEffect(hold > 0 ? heldScale : Self.pullScale(pull), anchor: .top)
                }
                .contentMargins(.top, hold, for: .scrollContent)
                .scrollPosition($scrollPosition)
                .onScrollGeometryChange(for: CGFloat.self) { $0.contentOffset.y + $0.contentInsets.top } action: { _, offset in
                    pull = max(0, -offset)
                    let past = pull > QuickSearchOverlay.threshold
                    if past != pastThreshold {
                        pastThreshold = past
                        if past { Haptics.thresholdCrossed() }
                    }
                }
                .onScrollGeometryChange(for: FootScroll.self) {
                    FootScroll(down: $0.contentOffset.y + $0.contentInsets.top, most: $0.contentSize.height - $0.containerSize.height)
                } action: { _, spot in
                    if !searching { footScrolled(spot) }
                }
                .onScrollPhaseChange { old, new in
                    // Letting go past the threshold opens search
                    if old == .interacting, new != .interacting, pastThreshold, !searching { openSearch() }
                }
                .background(Self.ground)
                // Once search is open the page sits lower and further back
                .clipShape(RoundedRectangle(cornerRadius: pageCorner, style: .continuous))
                .scaleEffect(pageScale, anchor: .top)
                .offset(y: pageShift)
                .allowsHitTesting(!searching)

                if searching {
                    QuickSearchOverlay(onClose: closeSearch)
                }
            }
        }
        .ignoresSafeArea()
        .ignoresSafeArea(.keyboard)
    }

    // MARK: The page

    private var content: some View {
        VStack(alignment: .leading, spacing: 0) {
            greeting
                .padding(.leading, SpacingScale.spaceXl)
            // 44:5051: H1, in the unbound #33302D. The frame's Merriweather breaks after "doing" in its 352; the
            // app's Reckless is narrower, and is broken there too
            GapText("You’re doing\ngreat", family: .reckless, medium: false, size: 45, lineHeight: 49, color: Self.headInk)
                .fixedSize()
                .padding(.leading, SpacingScale.spaceXl)
                .padding(.top, SpacingScale.spaceMdLg)
                .accessibilityLabel("You’re doing great")
                .accessibilityAddTraits(.isHeader)
            // 42:2864: the two cards, 13 apart, 36 under the words
            Stack(gap: .spaceMdLg) {
                HomeInvestmentCard()
                    .askable(.advisory(.homeInvestment(0)))
                HomeInvestmentCard()
                    .askable(.advisory(.homeInvestment(1)))
            }
            .padding(.horizontal, SpacingScale.spaceLg)
            .padding(.top, 36) // Gap: 36 under the words, no spacing token
            // 42:2876. Gap: GT Walsheim Md 23/29 (H4's size on a 29 pt line) has no text style
            GapText("Recent chats", family: .walsheim, medium: true, size: 23, lineHeight: 29, color: Self.chatsInk)
                .fixedSize()
                .padding(.leading, SpacingScale.spaceLg)
                .padding(.top, SpacingScale.spaceXl)
                .accessibilityAddTraits(.isHeader)
            // 42:2877: the chats, 5 apart, 17 under their heading
            VStack(spacing: 5) { // Gap: 5 between two chats, no spacing token
                ForEach(ChatPreview.all) { chat in
                    ChatRow(chat: chat, width: nil, action: onOpenFund)
                }
            }
            .padding(.horizontal, SpacingScale.spaceLg)
            .padding(.top, 17) // Gap: 17 under the heading, no spacing token
        }
        // 44:5048 is 81 down the frame, 37 under its status bar
        .padding(.top, insets.top + 37) // Gap: 37 under the status bar, no spacing token
        // Room under the last chat for the advisor's field and the bar of tabs
        .padding(.bottom, AppTabsView.fieldRise + 40) // Gap: clear of the foot, no spacing token
        .overlay(alignment: .top) { PageTopRule(insets: insets) }
    }

    /// 44:5048: "Hello Arindam" in the frame, H3, and a chevron 7 after it, 8.9 under its top. Here it is who the
    /// app is talking to (`AppUser`). The two are the way to the profile
    private var greeting: some View {
        Button {
            Haptics.tap()
            openProfile()
        } label: {
            HStack(alignment: .top, spacing: 7.133) { // Gap: 7.1 before the chevron, no spacing token
                // H3 is on a 39 pt line; the frame's is 35
                DsText("Hello \(AppUser.name)", variant: .h3, color: .contentPrimary)
                    .fixedSize()
                    .frame(height: 35)
                Image("HomeGreetingChevron")
                    .padding(.top, 8.851) // Gap: the chevron is 8.9 under the words' top, no spacing token
            }
            // The tap target is 44 tall, around the 35
            .padding(.vertical, 4.5) // Gap: the tap target's room over and under the words, no spacing token
            .contentShape(Rectangle())
            .padding(.vertical, -4.5) // Gap: the tap target's room over and under the words, no spacing token
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Hello \(AppUser.name)")
        .accessibilityHint("Opens your profile")
    }

    // MARK: Search

    /// How far the content eases back while being pulled
    private static func pullScale(_ pull: CGFloat) -> CGFloat { 1 - 0.06 * min(1, pull / QuickSearchOverlay.threshold) }

    private func openSearch() {
        Haptics.lift()
        // Freeze the page exactly where it was let go, so nothing springs back first
        heldScale = Self.pullScale(pull)
        hold = pull
        searching = true
        // Then one eased move to its spot behind the search: content top at `settleTop`, overall scale `settleScale`
        withAnimation(.timingCurve(0.3, 0, 0.2, 1, duration: 0.6)) {
            pageScale = Self.settleScale / heldScale
            pageShift = Self.settleTop - hold * pageScale
            pageCorner = 44
        }
    }

    private func closeSearch() {
        // Ease back to exactly the resting layout (content at the top, full size)...
        withAnimation(.timingCurve(0.3, 0, 0.2, 1, duration: 0.5)) {
            pageScale = 1 / heldScale
            pageShift = -hold * pageScale
            pageCorner = 0
        } completion: {
            // ...then swap the held state for the real one, which looks identical
            var plain = Transaction()
            plain.disablesAnimations = true
            withTransaction(plain) {
                hold = 0
                heldScale = 1
                pageScale = 1
                pageShift = 0
                scrollPosition.scrollTo(edge: .top)
                searching = false
            }
        }
    }
}

/// 55:5222 (and the homepage's 42:2860): the rule across the top of a page under the app's tabs: black, 1.07 thick,
/// 11.8 in from the screen's sides, its middle 59.3 down the frame, which is 15.3 under the frame's status bar.
/// The owner asked for it to be kept: it had been left out as the rule of the card the frames' top was made from.
/// It is part of the page, and goes up with it.
struct PageTopRule: View {
    /// The screen's safe area: the rule is under the phone's own status bar
    let insets: EdgeInsets

    private static let ink = Color.black // Gap: #000000, the rule, is unbound
    private static let thick: CGFloat = 1.071
    /// How far under the status bar its middle is
    static let down: CGFloat = 59.286 - AppHomePage.frameTop

    var body: some View {
        Self.ink
            .frame(height: Self.thick)
            .padding(.horizontal, 11.786) // Gap: 11.8 in from the screen's sides, no spacing token
            .padding(.top, insets.top + Self.down - Self.thick / 2)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}

/// 42:2865: a card of the homepage's, 222 tall, white with Shadow/1 and no edge. Its words start 105 in, with
/// nothing drawn before them: "Your investment" (H5 in the unbound #212121), a line 232 across, and a "Continue"
/// pill, 117 × 49, 20 under the line's four rows
struct HomeInvestmentCard: View {
    static let line = "Your accounts look in control this morning. Savings are on track, your investments are doing their job quietly."
    private static let lineInk = Color.black.opacity(0.71) // Gap: black 71%, the card's line, is unbound

    var body: some View {
        Surface(surface: .surfaceWidget, radius: .radius23, shadow: .token(.shadow1)) {
            VStack(alignment: .leading, spacing: 0) {
                // Gap: H5's type in the unbound #212121
                GapText("Your investment", family: .walsheim, medium: true, size: 19, lineHeight: 27, color: FundSwitchAdvice.titleInk)
                    .fixedSize()
                    .accessibilityAddTraits(.isHeader)
                // Gap: Outfit Regular 15/21 in the frame (P4 on a 21 pt line); GT Walsheim here
                GapText(Self.line, family: .walsheim, medium: false, size: 15, lineHeight: 21, color: Self.lineInk)
                    .frame(width: 232, alignment: .leading)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(height: 84, alignment: .top)
                    .padding(.top, 5) // Gap: 5 under the title, no spacing token
                // 42:2868: the pill, in the switch card's #1F1513, with Shadow/1
                Button {
                    Haptics.tap()
                } label: {
                    DsText("Continue", variant: .h6, color: .contentOnColor)
                        .fixedSize()
                        .frame(width: 117, height: 49)
                        .background(Capsule().fill(FundSwitchAdvice.pill).dsShadow(.shadow1))
                        .contentShape(Capsule())
                }
                .buttonStyle(.plain)
                .padding(.top, 20) // Gap: 20 under the line, no spacing token
            }
            .padding(.leading, 105) // Gap: the words start 105 in, no spacing token
            .padding(.top, 17) // Gap: 17 over the title, no spacing token
            .frame(maxWidth: .infinity, alignment: .topLeading)
            .frame(height: 222, alignment: .top)
        }
        .accessibilityElement(children: .contain)
    }
}

/// The homepage's ground, which scrolls with the page: the frame's top (42:2858, #FCF0E5 with a soft #FDF4D7 light
/// in its middle), which a blurred wash (42:2862) carries into the page's pale ground, itself faint blurs of
/// colour under white (42:2850 … 42:2854). The frame builds it from blurs of what is behind them, which cannot be
/// drawn here as they are: these are the colours the frame's picture has down its side, at the frame's heights.
/// `shift` is how much lower the page starts than the frame's does, for a taller status bar.
private struct HomeGround: View {
    let shift: CGFloat

    /// How far down the frame the ground reaches the page's own #FCFCFC
    private static let tall: CGFloat = 1130
    /// The colour down the frame's side, by how far down
    private static let stops: [(down: CGFloat, hue: UInt32)] = [
        (0, 0xFCF0E5), (200, 0xFCF0E5), (300, 0xF7EBDD), (420, 0xF5EFE5), (520, 0xF4F2EE), (600, 0xEEEFEC),
        (700, 0xEDEDEC), (900, 0xF8F8F8), (1130, 0xFCFCFC),
    ]
    private static let top = Color(hex: 0xFCF0E5) // Gap: #FCF0E5, the top's ground, is unbound
    private static let light = Color(hex: 0xFDF4D7) // Gap: #FDF4D7, the light on it, is unbound

    var body: some View {
        let whole = Self.tall + shift
        ZStack(alignment: .top) {
            LinearGradient(
                stops: Self.stops.map { stop in
                    Gradient.Stop(color: Color(hex: stop.hue), location: (stop.down + shift) / whole) // Gap: the ground's colours are unbound
                },
                startPoint: .top, endPoint: .bottom
            )
            // 42:2859: 330 × 240, 93 down, blurred by 152
            Self.light
                .frame(width: 330, height: 240)
                .blur(radius: 75.9)
                .offset(y: 93.214 + shift)
        }
        .frame(height: whole)
        .frame(maxWidth: .infinity)
        .clipped()
        // Pulled down, the page has the top's colour over it
        .background(alignment: .top) {
            Self.top
                .frame(height: 800)
                .offset(y: -799)
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}
