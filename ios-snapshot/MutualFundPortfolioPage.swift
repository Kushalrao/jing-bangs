import SwiftUI

/// Figma "iPhone 14 Plus - 566" (839:7899, file `sub7vIn6sMBlHb4SIWHyek`) and, for its review, "iPhone 14 Plus -
/// 565" (808:14756): the mutual funds' portfolio, a page of its own and not a tab of the explore page's
/// (`MutualFundPortfolioView` is that one). A back button and "Mutual funds" stay at the top. Under them a card
/// of what is held: what it is worth, how that has moved, the chart and the stretches it can be over. Under the
/// card, the review: "From Advisor" and "Your Funds", the monthly portfolio reviews, and what the advisor says
/// to do. At the foot, the advisor's field.
///
/// The review is a sheet over the card, and the two frames are its two places. The page opens on the card
/// alone, which the owner asked for: nothing of the review is seen. A moment later the sheet comes up over the
/// chart to where 808:14756 has it, 90 under the card's top, out of nothing as it comes, with its edge and its
/// light; and the card goes back behind it, a little smaller. At the bar's trailing end an eye shows what the portfolio
/// is worth or hides it (`PortfolioAmountEye`). A drag down on the sheet sends it back under the card, where 839:7899 has the review, and
/// the card comes forward again, whole; a drag up brings the sheet over again. Both are quick
/// (`snap`). With the sheet up the review scrolls inside it, under its tabs, which stay at its top.
///
/// It is one scroll view: the card is behind it and does not scroll, and the sheet is what scrolls, at rest in
/// one of its two places (`rest(from:aimed:)`). Once it is up its ground, its top line and its tabs stay where
/// they are and the rest goes up under the tabs.
///
/// Every figure is the frames' own, as written. The review is 808:14756's throughout ("Monthly portfolio
/// reviews" and "Advisor actions" in H4, the advice on a card with an edge); 839:7899 draws the same things
/// smaller and a little closer together.
///
/// The advisor's field at the foot opens her composer (`AdvisorField`, `advisorComposer`), and the page's three
/// cards are widgets, which the owner asked of every widget: held to lift them out with questions, swiped right
/// to send them to her (`askable`; the card of what is held only while the sheet is not over it). A tap on the
/// advice opens "Switch fund plan" (`FundSwitchPlan`), its two rows carried over, as on a fund's page. The
/// stretches, "Your Funds" and "December" do nothing yet, there being no frame of what they open.
struct FundPortfolioPage: View {
    let onBack: () -> Void

    /// How far under the status bar the card's top is (839:7914: 120 in a frame whose status bar is 44)
    static let cardTop: CGFloat = 76
    /// How far under the status bar the sheet's top is while it is down: its tabs, 14 under it, are where
    /// 839:7907 has them, at 499
    static let downTop: CGFloat = 441
    /// And while it is up (808:14866: at 210), 90 under the card's top, where the chart begins
    static let upTop: CGFloat = 166
    /// How far the sheet comes up
    static let rise = downTop - upTop

    /// How far a drag has to be heading for the sheet to go that way; short of it, it goes to the nearer place
    private static let thrown: CGFloat = 24
    /// How long the card is seen whole before the sheet comes up over it
    /// The sheet sets off 0.4 s before the card's figures have run and its chart is drawn (`PortfolioWorthCard`),
    /// which the owner asked for
    private static let held: Duration = .seconds(PortfolioWorthCard.lead + PortfolioWorthCard.run - 0.4)
    private static let rising = Animation.spring(response: 0.6, dampingFraction: 0.88)
    /// The sheet going to one of its places from under a finger: soft, with no give, and taking up the speed it
    /// was let go at (`settle(to:at:)`). (It was 0.3 s and stiff, which the owner found too harsh.)
    private static let snapTime: Double = 0.62

    /// The spring that takes the sheet to `place` from where it is, let go at `speed` points a second: it starts
    /// at that speed where the finger was taking it there, so that it does not check as the finger lifts
    private func settle(to place: CGFloat, at speed: CGFloat) -> Animation {
        let far = place - scrolled
        let heading = abs(far) > 1 ? speed / far : 0
        return .interpolatingSpring(duration: Self.snapTime, bounce: 0, initialVelocity: min(max(heading, 0), 7))
    }
    /// How much smaller the card is behind the sheet
    private static let setBack: CGFloat = 0.06
    /// The card with the line under it: 322, 15 and 19
    private static let heldHeight: CGFloat = 356
    /// The tabs' room at the sheet's top: 14 over them and their 53
    private static let tabsRoom: CGFloat = 67

    /// Where the page comes to rest, as how far it is scrolled: 0 with the sheet down, `rise` with it up, more
    /// with the review scrolled inside it. `started` is where it was when the finger came down and `aimed` where
    /// it would run on to if left alone.
    ///
    /// From inside the review it goes no lower than up: the sheet stays over the card, and a second drag sends
    /// it down. From under its place it goes no higher than up. Between the two it goes the way it was heading,
    /// or to the nearer when it was hardly moved.
    static func rest(from started: CGFloat, aimed: CGFloat) -> CGFloat {
        if started > rise + 1 { return max(aimed, rise) }
        if aimed >= rise { return started < rise - 1 ? rise : aimed }
        let moved = aimed - started
        if moved > thrown { return rise }
        if moved < -thrown { return 0 }
        return aimed > rise / 2 ? rise : 0
    }

    private static let titleInk = Color.black // Gap: #000000, the bar's title, is unbound
    private static let restingInk = Color.black.opacity(0.67) // Gap: black 67%, the tab not chosen, is unbound
    private static let edge = Color.black.opacity(0.18) // Gap: black 18%, the sheet's top edge, is unbound
    private static let footWash = Color(hex: 0xF3F6F3) // Gap: #F3F6F3, the wash under the field, is unbound

    @State private var position = ScrollPosition(edge: .top)
    /// How far the page is scrolled
    @State private var scrolled: CGFloat = 0
    /// The sheet has come up once. Until it has, it is as much there as it is up
    @State private var arrived = false
    /// How many of the digits of what the portfolio is worth are hidden on the card, from its trailing end: none,
    /// or all of them by the eye in the bar, or as many as a finger has dragged over (`hideDrag`)
    @State private var hiddenDigits = 0
    /// Where the worth is written on screen, kept without redrawing the page
    @State private var worthPlace = WorthPlace()
    /// A finger is dragging across the worth: how many digits were hidden when it came down, and how far it has to
    /// go for one more
    @State private var hiding: (from: Int, step: CGFloat)?

    fileprivate final class WorthPlace {
        var frame = CGRect.zero
    }

    /// A drag across what the portfolio is worth hides it digit by digit, which the owner asked for: leftwards,
    /// one more digit is hidden for each digit's width the finger goes, from the trailing end; rightwards, they
    /// come back the same way. A soft tick goes with each. The card is behind the page's scroll, so the drag is
    /// the scroll's: it counts only where it began on the worth, and set off sideways.
    private var hideDrag: some Gesture {
        DragGesture(minimumDistance: 6, coordinateSpace: .global)
            .onChanged { drag in
                if hiding == nil {
                    let place = worthPlace.frame.insetBy(dx: -22, dy: -14)
                    guard place.contains(drag.startLocation), abs(drag.translation.width) > abs(drag.translation.height) else { return }
                    hiding = (hiddenDigits, max(worthPlace.frame.width / CGFloat(PortfolioWorthCard.digits), 12))
                }
                guard let hiding else { return }
                let more = Int((-drag.translation.width / hiding.step).rounded())
                let now = min(max(hiding.from + more, 0), PortfolioWorthCard.digits)
                guard now != hiddenDigits else { return }
                Haptics.meterTick(intensity: 0.5)
                hiddenDigits = now
            }
            .onEnded { _ in hiding = nil }
    }
    /// Where the page was last told to rest (`SheetRest`)
    @State private var resting = Resting()
    /// "Switch fund plan" is up (`FundSwitchPlan`), or on its way there or back: where the advice's two rows, which
    /// it carries over, were on screen when it was opened
    @State fileprivate var switchPlan: SwitchRows?
    /// How far the two rows have travelled to their places on that page, and how far they have grown
    @State fileprivate var switchMove: CGFloat = 0
    @State fileprivate var switchGrow: CGFloat = 0

    fileprivate struct SwitchRows: Equatable {
        let sell: CGRect
        let buy: CGRect
    }

    // The fund page's pop-ups' springs: it travels a little ahead of its size, which goes just past and settles;
    // closing is tighter
    private static let openMove = Animation.spring(response: 0.5, dampingFraction: 0.78)
    private static let openGrow = Animation.spring(response: 0.58, dampingFraction: 0.7)
    fileprivate static let closeMove = Animation.spring(response: 0.42, dampingFraction: 0.84)
    fileprivate static let closeGrow = Animation.spring(response: 0.46, dampingFraction: 0.76)

    /// How far up the sheet is, 0 down to 1 up
    private var raised: CGFloat { min(max(scrolled / Self.rise, 0), 1) }

    var body: some View {
        GeometryReader { geo in
            let top = geo.safeAreaInsets.top
            ZStack(alignment: .top) {
                ColorScale.surfaceBase
                // The card goes back behind the sheet as it comes up: smaller, about the line where its chart
                // begins, which is where the sheet's edge comes to, so that none of the chart shows over the edge
                held
                    .scaleEffect(1 - Self.setBack * raised, anchor: UnitPoint(x: 0.5, y: (Self.upTop - Self.cardTop) / Self.heldHeight))
                    .padding(.horizontal, SpacingScale.spaceMdLg)
                    .padding(.top, top + Self.cardTop)
                ScrollView(showsIndicators: false) {
                    sheet(pinned: top + Self.upTop)
                        .opacity(arrived ? 1 : raised)
                        .padding(.top, top + Self.downTop)
                }
                .scrollPosition($position)
                .simultaneousGesture(hideDrag)
                .scrollTargetBehavior(SheetRest(resting: resting))
                .onScrollGeometryChange(for: CGFloat.self) { $0.contentOffset.y + $0.contentInsets.top } action: { _, now in
                    scrolled = now
                }
                .onScrollPhaseChange { before, now, context in
                    if now == .interacting { resting.place = nil }
                    // Let go between its two places, the sheet goes to the one it was told, softly
                    guard before == .interacting, now != .interacting, let place = resting.place else { return }
                    resting.place = nil
                    if abs(scrolled - place) > 0.5 {
                        withAnimation(settle(to: place, at: context.velocity?.dy ?? 0)) { position.scrollTo(y: place) }
                    }
                }
                bar
                    .padding(.top, top)
                foot
                    .frame(maxHeight: .infinity, alignment: .bottom)
            }
            .ignoresSafeArea()
        }
        .overlay {
            if let switchPlan {
                // 839:7301: "Switch fund plan", over the whole page, the advice's two rows carried into it
                FundSwitchPlan(sell: switchPlan.sell, buy: switchPlan.buy, move: switchMove, grow: switchGrow, edged: true, onBack: closeSwitchPlan)
                    .onAppear {
                        withAnimation(Self.openMove) { switchMove = 1 }
                        withAnimation(Self.openGrow) { switchGrow = 1 }
                    }
            }
        }
        // The advisor's composer comes out of her field, 104 above the foot of the screen, and a held card is
        // lifted over everything
        .advisorComposer(pillRise: 104)
        .onChange(of: raised > 0.5) { Haptics.settle() }
        .onChange(of: raised >= 0.999) { _, up in
            if up { arrived = true }
        }
        .task {
            // The card first, then the sheet over it, unless a finger has already moved it
            try? await Task.sleep(for: Self.held)
            guard scrolled < 1 else { return }
            withAnimation(Self.rising) { position.scrollTo(y: Self.rise) }
        }
        .preferredColorScheme(.light)
    }

    // MARK: The top bar

    /// 839:7903, 808:14763: the bar, 67 tall under the status bar: the back button, 50 across, "Mutual funds" a
    /// point before its middle, and at its trailing end, while the sheet is over the card's own, the stretches
    /// (839:7727): the chosen one and the one before it
    private var bar: some View {
        ZStack {
            // Gap: Rg 19/25 has no text style (H5 is Medium, on a 27 pt line)
            GapText("Mutual funds", family: .walsheim, medium: false, size: 19, lineHeight: 25, color: Self.titleInk)
                .fixedSize()
                .offset(x: -1)
                .accessibilityAddTraits(.isHeader)
            HStack(spacing: 0) {
                // 839:7904: the category pages' back button at 49.9. The drawing carries its own soft shadow, 262 ×
                // 261 around its 54 × 53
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
                Spacer(minLength: 0)
                // Not the frame's: it has the stretches here while the sheet is up (839:7727, "All 5Y"). The owner
                // asked for an eye in their place, which shows what the portfolio is worth or hides it
                PortfolioAmountEye(hidden: $hiddenDigits)
            }
            .padding(.leading, SpacingScale.spaceMdLg)
            // The eye's own mark ends 15 from the screen's edge, 9 inside its tap target
            .padding(.trailing, 6) // Gap: 6 from the tap target to the screen's edge, no spacing token
        }
        .frame(height: 67)
    }

    // MARK: What is held

    /// 839:7912: the card, and under it the day its figures are of
    private var held: some View {
        VStack(spacing: 15) { // Gap: 15 under the card, no spacing token
            // Behind the page's scroll, and a widget only while the sheet is not over it
            PortfolioWorthCard(runs: true, hidden: hiddenDigits) { worthPlace.frame = $0 }
                .askable(.advisory(.portfolioWorth), enabled: raised < 0.05 && switchPlan == nil)
            // 839:7913. Gap: Outfit Regular 13/19 in the frame (P5 on a 19 pt line); GT Walsheim here
            GapText("Mutual fund data is refreshed 27 days ago", family: .walsheim, medium: false, size: 13, lineHeight: 19, color: ColorScale.contentSecondary)
                .fixedSize()
        }
    }

    // MARK: The review

    /// 808:14866: the sheet. Its ground and its top edge stop at `pinned`, as far down the screen as the sheet's
    /// top is when it is up, while what is in it scrolls on under that edge.
    private func sheet(pinned: CGFloat) -> some View {
        // Gap: the sheet's top corners are rounded by 33, which has no radius token
        let outline = UnevenRoundedRectangle(topLeadingRadius: 33, topTrailingRadius: 33, style: .continuous)
        return VStack(alignment: .leading, spacing: 0) {
            // The tabs' room: they are over this, and stay at the sheet's top
            Color.clear
                .frame(height: Self.tabsRoom)
            // 839:7888
            heading("Monthly portfolio reviews")
                .padding(.top, SpacingScale.space4xl)
            // (The frame had "View previous reports" small under the heading, 839:7898, and took it away.)
            PortfolioMonthCard()
                .askable(.advisory(.monthlyReview))
                .padding(.horizontal, SpacingScale.spaceMdLg)
                .padding(.top, 23) // Gap: 23 over the card, no spacing token
            // 839:7889
            heading("Advisor actions")
                .padding(.top, 37) // Gap: 37 under the card, no spacing token
            PortfolioSwitchCard(carried: switchPlan != nil) { sell, buy in
                openSwitchPlan(SwitchRows(sell: sell, buy: buy))
            }
            .askable(.advisory(.portfolioSwitch))
            .padding(.horizontal, SpacingScale.spaceMdLg)
            .padding(.top, 23) // Gap: 23 under the heading, no spacing token
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        // Room to scroll the last card clear of the field
        .padding(.bottom, SpacingScale.space10xl)
        .padding(.bottom, SpacingScale.spaceMdLg)
        .mask {
            // What scrolls goes out under the tabs: gone by their foot
            VStack(spacing: 0) {
                Color.clear
                    .frame(height: Self.tabsRoom - 12)
                LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .black, location: 1)], startPoint: .top, endPoint: .bottom) // ds-lint-ignore: no_colour_literal (a mask's black and clear, not colours of the page)
                    .frame(height: 20)
                Color.black // ds-lint-ignore: no_colour_literal (a mask's black, not a colour of the page)
            }
            .visualEffect { shape, place in
                shape.offset(y: max(0, pinned - place.frame(in: .scrollView(axis: .vertical)).minY))
            }
        }
        .background {
            ground(outline)
                .visualEffect { ground, place in
                    ground.offset(y: max(0, pinned - place.frame(in: .scrollView(axis: .vertical)).minY))
                }
        }
        .overlay(alignment: .top) {
            tabs
                .padding(.horizontal, SpacingScale.spaceLg)
                .padding(.top, 14) // Gap: 14 under the sheet's top, no spacing token
                .visualEffect { tabs, place in
                    tabs.offset(y: max(0, pinned - place.frame(in: .scrollView(axis: .vertical)).minY))
                }
        }
        .overlay(alignment: .top) {
            // 808:14866: a line along the sheet's top, which thins out round the corners
            outline
                .strokeBorder(Self.edge, lineWidth: 1) // Gap: a 1 pt edge, not the hairline
                .frame(height: 66)
                .mask(LinearGradient(stops: [.init(color: .black, location: 0), .init(color: .clear, location: 0.5)], startPoint: .top, endPoint: .bottom)) // ds-lint-ignore: no_colour_literal (a mask's black and clear, not colours of the page)
                .opacity(raised)
                .visualEffect { edge, place in
                    edge.offset(y: max(0, pinned - place.frame(in: .scrollView(axis: .vertical)).minY))
                }
                .allowsHitTesting(false)
                .accessibilityHidden(true)
        }
    }

    /// The sheet's ground. Down, it is the page's own and has no edge, as 839:7899 has it; coming up it takes
    /// the light of 808:14757 … 808:14760 (the fund page's, in two yellows: `FundGlow`).
    private func ground(_ outline: UnevenRoundedRectangle) -> some View {
        ColorScale.surfaceBase
            .overlay(alignment: .top) {
                // The light is drawn 146 further down in the fund's page than it is in the sheet
                FundGlow(tint: .review)
                    .frame(height: 1000)
                    .offset(y: -146)
                    .opacity(raised)
            }
            .clipShape(outline)
            .accessibilityHidden(true)
    }

    /// 839:7907, 808:14867: "From Advisor", chosen, on a black pill, and "Your Funds". Their ground is the
    /// sunken one on the page and white on the sheet
    private var tabs: some View {
        HStack(spacing: 2) { // Gap: 2 between the two halves, no spacing token
            // 839:7911: P4 on the 21 pt line the frame gives it (the token's line is 23)
            GapText("From Advisor", family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentOnColor)
                .fixedSize()
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(Capsule().fill(ColorScale.surfaceInverse))
                .accessibilityAddTraits(.isSelected)
            // 839:7909. Gap: Rg 17/23 at black 67% (P3's face on a 23 pt line), 38 into its half
            GapText("Your Funds", family: .walsheim, medium: false, size: 17, lineHeight: 23, color: Self.restingInk)
                .fixedSize()
                .padding(.leading, 38) // Gap: the words start 38 into their half, no spacing token
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        }
        .padding(3) // Gap: 3 inside the tabs' ground, no spacing token
        .frame(height: 53)
        .background {
            RoundedRectangle(cornerRadius: RadiusToken.radius27.value, style: .continuous)
                .fill(ColorScale.surfaceSunken2)
                .overlay(RoundedRectangle(cornerRadius: RadiusToken.radius27.value, style: .continuous).fill(ColorScale.surfaceWidget).opacity(raised))
        }
        .accessibilityElement(children: .contain)
    }

    /// A heading of the review's (839:7888, 839:7889): H4 on the 29 pt line the frame gives it (the token's line
    /// is 35). Gap: Outfit Medium in the frame; GT Walsheim here. (It was 19/27 at #212121 80% until the frame
    /// was redrawn.)
    private func heading(_ words: String) -> some View {
        GapText(words, family: .walsheim, medium: true, size: 23, lineHeight: 29, color: ColorScale.contentPrimary)
            .fixedSize()
            .padding(.leading, SpacingScale.spaceLg)
            .accessibilityAddTraits(.isHeader)
    }

    // MARK: The foot

    /// 839:7948: the foot, 125 tall with the home indicator's room: the page fades into a pale wash, and on it
    /// the advisor's field (839:7951, the chat's input as the agent's entrypoint), its foot 49 over the screen's
    private var foot: some View {
        AdvisorField()
        .padding(.bottom, 49) // Gap: the field's foot is 49 over the screen's, no spacing token
        .frame(maxWidth: .infinity)
        .frame(height: 125, alignment: .bottom)
        .background(alignment: .bottom) {
            // Behind the field, what scrolls under it is blurred, more the lower it is (`AdvisorFootBlur`), which
            // the owner asked for; the frame's pale wash is over the blur, thinner than drawn so the blur shows
            ZStack {
                AdvisorFootBlur()
                LinearGradient(colors: [Self.footWash.opacity(0), Self.footWash.opacity(0.5)], startPoint: .top, endPoint: .bottom)
            }
            .frame(height: 150)
        }
    }
}

extension FundPortfolioPage {
    /// The advice was tapped: "Switch fund plan" opens with the two rows in their places, and they set off once
    /// it is there
    fileprivate func openSwitchPlan(_ rows: SwitchRows) {
        guard switchPlan == nil else { return }
        switchMove = 0
        switchGrow = 0
        switchPlan = rows
    }

    /// Back: the two cards go back into their rows, and the page goes once they are there
    fileprivate func closeSwitchPlan() {
        guard switchPlan != nil, switchGrow > 0 else { return }
        withAnimation(Self.closeMove) { switchMove = 0 }
        withAnimation(Self.closeGrow, completionCriteria: .removed) {
            switchGrow = 0
        } completion: {
            switchPlan = nil
        }
    }
}

/// Where the page was last told to rest, when that is one of the sheet's two places and it was let go at or
/// under the higher: the page then takes it there itself, more quickly than the scroll view would
private final class Resting {
    var place: CGFloat?
}

/// Brings the page to rest with the sheet in one of its two places (`FundPortfolioPage.rest(from:aimed:)`)
private struct SheetRest: ScrollTargetBehavior {
    let resting: Resting

    func updateTarget(_ target: inout ScrollTarget, context: TargetContext) {
        let started = context.originalTarget.rect.minY
        let place = FundPortfolioPage.rest(from: started, aimed: target.rect.minY)
        target.rect.origin.y = place
        resting.place = started <= FundPortfolioPage.rise + 1 && (place == 0 || place == FundPortfolioPage.rise) ? place : nil
    }
}

/// 839:7914, 808:14873: what is held, 322 tall. "Current value" and what it comes to, with how that has moved
/// under the figure; the chart, what the portfolio is worth in green over what was put into it in grey, with
/// the gain between the two washed green; and the stretches, "All" ringed.
///
/// The chart is the portfolio's history as the explore page's card draws it (`PortfolioHistory`), 170 tall here
/// where it is 198 there. It is the frame's one state: the stretches and the arrow after the figure do nothing.
///
/// On the page the card comes in with nothing counted yet (`runs`), which the owner asked for: a moment after it
/// appears (`lead`) its worth and how that has moved run up from nothing to the frame's figures, their digits
/// rolling as the system's do (`numericText`), while the chart is drawn in from its leading end, the two keeping
/// together, over `run`. A copy of the card drawn elsewhere (a held widget's) has it all from the start.
struct PortfolioWorthCard: View {
    /// 839:7928: the stretches, and where the frame has each one's middle in the row, 327 across
    private static let stretches: [(name: String, middle: CGFloat)] = [
        ("1M", 20.5), ("6M", 71), ("1Y", 130.5), ("3Y", 188), ("5Y", 247), ("All", 307),
    ]
    /// The history as far up the chart as it goes, 0 at the base line and 1 at the top: the explore page's chart
    /// is 198 tall, and the readings are heights in it
    private static let worth = PortfolioHistory.worth.map { $0 / 198 }
    private static let invested = PortfolioHistory.invested.map { $0 / 198 }

    private static let labelInk = Color(hex: 0x212121, opacity: 0.8) // Gap: #212121 80%, "Current value", is unbound
    private static let gainInk = Color(hex: 0x3FD519) // Gap: utility-green/400 has no semantic token
    private static let chartFill = Color(hex: 0x85FF66) // Gap: #85FF66, under the curve, is unbound
    private static let baseInk = Color.black.opacity(0.33) // Gap: black 33%, the chart's base line, is unbound
    private static let stretchInk = Color.black.opacity(0.6) // Gap: black 60%, the stretches not chosen, is unbound

    /// What the portfolio is worth, in rupees, and how that has moved, in percent (839:7937, 839:7941)
    private static let worthNow: Double = 830_280
    private static let movedNow: Double = 13.8
    /// How long after the card appears its figures start to run, how long they run for, and in how many steps
    static let lead: Double = 0.35
    static let run: Double = 1.6
    private static let steps = 20

    /// The figures run and the chart is drawn in when the card appears
    private let runs: Bool
    /// How many of the worth's digits are hidden, from its trailing end, as dots (the page's eye, and a drag
    /// across the worth)
    private let hidden: Int
    /// Told where the worth is written on screen, as it moves
    private let onWorthPlace: (CGRect) -> Void
    /// The worth, hidden: its rupee sign and a dot for each digit, grouped as the digits are
    static let digits = 6
    /// How much of the chart is drawn, from its leading end, 0 to 1
    @State private var drawn: CGFloat
    /// The figures as they are written now
    @State private var worthShown: Double
    @State private var movedShown: Double
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    init(runs: Bool = false, hidden: Int = 0, onWorthPlace: @escaping (CGRect) -> Void = { _ in }) {
        self.runs = runs
        self.hidden = hidden
        self.onWorthPlace = onWorthPlace
        _drawn = State(initialValue: runs ? 0 : 1)
        _worthShown = State(initialValue: runs ? 0 : Self.worthNow)
        _movedShown = State(initialValue: runs ? 0 : Self.movedNow)
    }

    /// An amount as the card writes one: "₹8,30,280", its digits in threes and then twos
    static func written(_ rupees: Double) -> String {
        MutualFundPortfolioView.rupees(rupees).replacingOccurrences(of: "Rs", with: "₹")
    }

    /// The same with its last `hidden` digits as dots: "₹8,30,•••" with three hidden
    static func written(_ rupees: Double, hiding hidden: Int) -> String {
        var left = hidden
        let dotted = written(rupees).reversed().map { (figure: Character) -> Character in
            guard figure.isNumber, left > 0 else { return figure }
            left -= 1
            return "•"
        }
        return String(dotted.reversed())
    }

    /// How far along something is that starts and ends gently, as the chart's drawing does
    static func eased(_ part: Double) -> Double {
        let t = min(max(part, 0), 1)
        return t * t * (3 - 2 * t)
    }

    /// The figures run up and the chart is drawn in, together
    private func runUp() async {
        guard runs, drawn == 0 else { return }
        if reduceMotion {
            drawn = 1
            worthShown = Self.worthNow
            movedShown = Self.movedNow
            return
        }
        try? await Task.sleep(for: .seconds(Self.lead))
        withAnimation(.easeInOut(duration: Self.run)) { drawn = 1 }
        for step in 1...Self.steps {
            try? await Task.sleep(for: .seconds(Self.run / Double(Self.steps)))
            let part = Self.eased(Double(step) / Double(Self.steps))
            // Each step's digits roll over to the next's
            withAnimation(.snappy(duration: 0.22)) {
                worthShown = (Self.worthNow * part).rounded()
                movedShown = Self.movedNow * part
            }
        }
    }

    var body: some View {
        Surface(surface: .surfaceWidget, radius: .radius23, border: .borderSubtle, shadow: .token(.shadow1)) {
            GeometryReader { card in
                // The lines run from 20 in to 10 short of the trailing edge, and from 95 down to the base line at 265
                let plot = CGRect(x: 20, y: 95, width: card.size.width - 30, height: 170)
                ZStack(alignment: .topLeading) {
                    // 839:7915: the page's ground under the chart, which shows under its foot
                    ColorScale.surfaceBase
                        .frame(height: 17)
                        .at(0, 256)
                    chart(in: plot)
                    // 839:7939. Gap: Outfit Medium 19/27 in the frame (H5's line) in an unbound ink; GT Walsheim here
                    GapText("Current value", family: .walsheim, medium: true, size: 19, lineHeight: 27, color: Self.labelInk)
                        .fixedSize()
                        .at(19, 21)
                    figure
                        .frame(width: card.size.width, alignment: .topTrailing)
                    stretches
                        .frame(width: card.size.width - 37)
                        .at(17, 278)
                }
                .frame(width: card.size.width, height: 322, alignment: .topLeading)
            }
            .frame(height: 322)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(hidden == 0 ? "Current value ₹8,30,280, up 13.8% since the start" : "Current value hidden, up 13.8% since the start")
        .task { await runUp() }
    }

    /// 839:7936, 839:7940: the figure, its arrow after it, and under it how it has moved
    private var figure: some View {
        VStack(alignment: .trailing, spacing: 3) { // Gap: 3 from the figure to how it has moved, no spacing token
            // Gap: Outfit SemiBold 27/35 in the frame; GT Walsheim Medium 27/35 here, which has no text style
            GapText(Self.written(worthShown, hiding: hidden), family: .walsheim, medium: true, size: 27, lineHeight: 35, color: ColorScale.contentPrimary)
                .fixedSize()
                .contentTransition(.numericText(value: worthShown))
                // A digit hidden or shown rolls over to its dot, or back
                .animation(.snappy(duration: 0.25), value: hidden)
                .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { onWorthPlace($0) }
                // A drag across the worth is the worth's, to hide it (`FundPortfolioPage.hideDrag`), and does not
                // send the card to the advisor
                .background(SwipeShield())
            HStack(spacing: 3.5) { // Gap: 3.5 from the arrow to the figure, no spacing token
                Image("MFDetailUp")
                    .resizable()
                    .frame(width: 9.62, height: 9.88)
                    .foregroundStyle(Self.gainInk)
                // Gap: Md 12.97/16.8 has no text style
                GapText(String(format: "%.1f%%", movedShown), family: .walsheim, medium: true, size: 12.966, lineHeight: 16.807, color: Self.gainInk)
                    .fixedSize()
                    .contentTransition(.numericText(value: movedShown))
            }
        }
        .padding(.trailing, 42) // Gap: the figure ends 42 from the card's edge, no spacing token
        .padding(.top, 17) // Gap: 17 under the card's top, no spacing token
        .overlay(alignment: .topTrailing) {
            // 839:7938: 15 × 9, 14 under the figure's top
            Image("MFPortfolioChevronDown")
                .padding(.trailing, SpacingScale.spaceXl)
                .padding(.top, 31) // Gap: 31 under the card's top, no spacing token
        }
    }

    /// 839:7916: the chart
    private func chart(in plot: CGRect) -> some View {
        ZStack(alignment: .topLeading) {
            // The wash under what it is worth
            GrowthCurve(heights: AnimatableSeries(Self.worth), closed: true)
                .fill(LinearGradient(
                    stops: [.init(color: Self.chartFill.opacity(0.6), location: 0), .init(color: Self.chartFill.opacity(0.04), location: 1)],
                    startPoint: .top, endPoint: .bottom
                ))
                .frame(width: plot.width, height: plot.height)
                // As far as the chart is drawn
                .mask(alignment: .leading) {
                    Rectangle()
                        .frame(width: plot.width * drawn)
                }
                .at(plot.minX, plot.minY)
            // White under what was put in, so the wash is left between the two lines only
            GrowthCurve(heights: AnimatableSeries(Self.invested), closed: true)
                .fill(ColorScale.surfaceWidget)
                .frame(width: plot.width, height: plot.height)
                .at(plot.minX, plot.minY)
            Self.baseInk
                .frame(width: plot.width - 1, height: 1)
                .at(plot.minX, plot.maxY - 1)
            // What was put in
            GrowthCurve(heights: AnimatableSeries(Self.invested), closed: false)
                .trim(from: 0, to: drawn)
                .stroke(ColorScale.borderStrong, style: StrokeStyle(lineWidth: 1.5)) // Gap: the line is 1.5 pt, not the hairline
                .frame(width: plot.width, height: plot.height)
                .at(plot.minX, plot.minY)
            // What it is worth
            GrowthCurve(heights: AnimatableSeries(Self.worth), closed: false)
                .trim(from: 0, to: drawn)
                .stroke(Self.gainInk, style: StrokeStyle(lineWidth: 2.5, lineJoin: .round)) // Gap: the curve is 2.5 pt, not the hairline
                .frame(width: plot.width, height: plot.height)
                .at(plot.minX, plot.minY)
        }
    }

    /// 839:7928: the stretches, each where the frame puts it across the row, 31 tall, with the ring round "All"
    private var stretches: some View {
        GeometryReader { row in
            ForEach(Self.stretches, id: \.name) { each in
                // Gap: Rg 15/21 at 7% tracking has no text style
                GapText(each.name, family: .walsheim, medium: false, size: 15, lineHeight: 21, trackingPercent: 7, color: each.name == "All" ? ColorScale.contentPrimary : Self.stretchInk)
                    .fixedSize()
                    .frame(width: 40, height: 31)
                    .background {
                        if each.name == "All" {
                            Surface(shape: .capsule, border: .borderStrong, shadow: .none) { Color.clear }
                        }
                    }
                    .position(x: each.middle * row.size.width / 327, y: 15.5)
            }
        }
        .frame(height: 31)
    }
}

/// The eye at the bar's trailing end, which the owner asked for and no frame draws (it was a black switch first):
/// open, what the portfolio is worth is written on its card; struck through, it is hidden. A tap changes it
/// over.
private struct PortfolioAmountEye: View {
    /// How many of the worth's digits are hidden
    @Binding var hidden: Int

    /// All of it is hidden: a drag across the worth can hide some
    private var shut: Bool { hidden >= PortfolioWorthCard.digits }

    var body: some View {
        Button {
            Haptics.tap()
            // Some of it showing, it is all hidden; all hidden, it is all shown
            withAnimation(.snappy(duration: 0.3)) { hidden = shut ? 0 : PortfolioWorthCard.digits }
        } label: {
            Image(systemName: shut ? "eye.slash" : "eye")
                .font(.system(size: 20, weight: .medium)) // ds-lint-ignore: no_hand_set_type (an SF Symbol's size and weight)
                .foregroundStyle(ColorScale.surfaceInverse)
                .contentTransition(.symbolEffect(.replace))
                // The eye is about 26 across; its tap target is 44
                .frame(width: 44, height: 44)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(shut ? "Show portfolio amount" : "Hide portfolio amount")
    }
}

/// 808:14903: the month's review, 114 tall: the month with its mark, and under a line "View previous reports"
struct PortfolioMonthCard: View {
    var body: some View {
        Surface(surface: .surfaceWidget, radius: .radius23) {
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: SpacingScale.spaceMdLg) {
                    // 839:7890
                    Image("MFPortfolioMonth")
                        .accessibilityHidden(true)
                    // 808:14906: P3 on the 23 pt line the frame gives it (the token's line is 25). Gap: Outfit in the
                    // frame; GT Walsheim here
                    GapText("December", family: .walsheim, medium: false, size: 17, lineHeight: 23, color: ColorScale.contentPrimary)
                        .fixedSize()
                }
                .padding(.leading, 19) // Gap: 19 inside the card, no spacing token
                .frame(height: 56)
                // 808:14904
                ColorScale.borderSubtle
                    .frame(height: 1) // Gap: a 1 pt rule, not the hairline
                // 839:7897: P4 on the 21 pt line the frame gives it (the token's line is 23). Gap: Outfit in the frame
                GapText("View previous reports", family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentSecondary)
                    .fixedSize()
                    .padding(.leading, 19) // Gap: 19 inside the card, no spacing token
                    .padding(.top, 17) // Gap: 17 under the line, no spacing token
                    .padding(.bottom, 19) // Gap: 19 over the card's foot, no spacing token
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .combine)
    }
}

/// 839:8047: the advisor's "Switch your fund" as the portfolio page has it, 351 tall, on a white card with an
/// edge: the title and why, the fund to sell and the fund to buy with a short line joining the two, and a black
/// pill, "View switch details". (A fund's page has the same advice on a ground of its own: `FundSwitchAdvice`.)
/// A tap anywhere on it opens "Switch fund plan" (`FundSwitchPlan`), which the two funds' rows are carried over
/// to, as from a fund's page: the page is told where the two are on screen, and they are not drawn here while
/// they are away (`carried`). The chevron does nothing of its own.
struct PortfolioSwitchCard: View {
    /// The two funds' rows are away, on the switch plan's page or on their way there or back
    var carried = false
    /// The card was tapped: where the fund to sell's row and the fund to buy's are on screen
    var onDetails: ((CGRect, CGRect) -> Void)? = nil

    /// Where the two rows are on screen, kept without redrawing the card as the page scrolls
    private final class Places {
        var sell = CGRect.zero
        var buy = CGRect.zero
    }

    @State private var places = Places()
    @Environment(\.askAbout) private var ask

    var body: some View {
        Surface(surface: .surfaceWidget, radius: .radius27, border: .borderSubtle, shadow: .token(.shadow2)) {
            VStack(alignment: .leading, spacing: 0) {
                // 839:8051, 839:8052: the title and a chevron at the trailing end, 4 under the title's top
                HStack(alignment: .top, spacing: 0) {
                    // Gap: Outfit Medium 19/27 in the frame (H5's line), in the unbound #212121; GT Walsheim here
                    GapText("Switch your fund", family: .walsheim, medium: true, size: 19, lineHeight: 27, color: FundSwitchAdvice.titleInk)
                        .fixedSize()
                        .padding(.leading, 4) // Gap: the title is 4 further in than the rows, no spacing token
                        .accessibilityAddTraits(.isHeader)
                    Spacer(minLength: 0)
                    Image("MFInvestmentChevron")
                        .frame(width: 9.073, height: 15.679)
                        .padding(.trailing, 6) // Gap: the chevron is 21 from the card's edge, 6 past the rows'; no spacing token
                        .padding(.top, 4) // Gap: 4 under the title's top, no spacing token
                        .accessibilityHidden(true)
                }
                // 839:8069. Gap: Outfit Regular 15/21 in the frame (P4 on a 21 pt line); GT Walsheim here
                GapText("You have invested a great amount in the fund but stop for now", family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentTertiary)
                    .frame(maxWidth: 308, minHeight: 42, alignment: .topLeading)
                    .padding(.leading, 4) // Gap: as far in as the title, no spacing token
                    .padding(.top, 3) // Gap: 3 under the title, no spacing token
                // 839:8053: the two funds, 13 apart, and the line joining them behind
                VStack(spacing: 13) { // Gap: 13 between the two funds, no spacing token
                    FundSwitchRow(word: "Sell", ink: FundSwitchAdvice.sellInk, logo: "MFHomeKotak", name: "Kotak Pru Large Cap", edged: true)
                        .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { places.sell = $0 }
                        .opacity(carried ? 0 : 1)
                    FundSwitchRow(word: "Buy", ink: FundSwitchAdvice.buyInk, logo: "MFHomeAdityaBirla", name: "Nippon Pru Large Cap", edged: true)
                        .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { places.buy = $0 }
                        .opacity(carried ? 0 : 1)
                }
                .background {
                    // 839:8054: 3 across and 24 tall, a point before the rows' middle
                    FundSwitchAdvice.join
                        .frame(width: 3, height: 24)
                        .offset(x: -1, y: 3.5)
                }
                .padding(.top, 25) // Gap: 25 under why, no spacing token
                // 839:8070: the pill, 53 tall. Gap: Md 15/23 has no text style; Shadow/1 is drawn without its spread
                GapText("View switch details", family: .walsheim, medium: true, size: 15, lineHeight: 23, color: ColorScale.contentOnColor)
                    .fixedSize()
                    .frame(maxWidth: .infinity)
                    .frame(height: 53)
                    .background(Capsule().fill(FundSwitchAdvice.pill).dsShadow(.shadow1))
                    .padding(.horizontal, 2) // Gap: the pill is 17 from the card's edges, no spacing token
                    .padding(.top, 21) // Gap: 21 under the funds, no spacing token
                    .accessibilityAddTraits(.isButton)
            }
            .padding(.horizontal, 15) // Gap: 15 inside the card, no spacing token
            .padding(.top, 17) // Gap: 17 over the title, no spacing token
            .padding(.bottom, 24) // Gap: 24 under the pill, no spacing token
        }
        // A finger lifted after a hold is not a tap: the card is then held, lifted out of the page (`askable`)
        .contentShape(RoundedRectangle(cornerRadius: RadiusToken.radius27.value, style: .continuous))
        .onTapGesture {
            guard let onDetails, !carried, ask.held == nil else { return }
            Haptics.tap()
            onDetails(places.sell, places.buy)
        }
        .accessibilityElement(children: .contain)
    }
}

#Preview {
    FundPortfolioPage {}
}
