import SwiftUI

/// The introduction to mutual funds, over the explore page when it first opens: three pop-ups in one card
/// (Figma `sub7vIn6sMBlHb4SIWHyek` nodes 494:7284, 541:19033 and 541:19881, each 368 × 626). The card has the
/// top of a phone drawn in it, what the pop-up says under that in three lines at most, "Next", and under a rule
/// "by advisory research team".
///
/// 1. "Mutual funds are ranked & scored by advisors": the phone has a list of funds, and once the card is in,
///    each fund's rating pops in beside it, one after the other.
/// 2. "Look at best rank funds in categories": the phone zooms into the list's first fund, the best of its
///    kind. The list grows about that fund and is gone, the fund's name goes to the top, and its dial comes out
///    of its logo, with its rank and no score.
/// 3. "And there fund scores": the dial's "SCORE" and its ring come in, the lime going round as the score rolls
///    in.
///
/// The frames draw the second with the score on the dial and the third without; the owner asked for them the
/// other way, the rank first and the score after it. A fourth "Next" takes the card away.
///
/// The frame's list is one fund four times over. Here it is five funds of the list of active funds
/// (`MutualFundCatalogue`): the best large cap fund by score first, then four of other kinds from further down
/// their rankings, so that the ratings differ.
struct FundsIntro: View {
    /// The last "Next"
    var onDone: () -> Void = {}

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// Which pop-up is up: 0, 1 or 2
    @State private var step = 0
    /// The card is in
    @State private var shown = false
    /// How many of the list's funds have their rating
    @State private var rated = 0
    /// The dial has its score
    @State private var scored = false

    static let cardHeight: CGFloat = 626
    /// The phone in the card is the explore page at this size: its 17 pt name is 15.414 here
    static let scale: CGFloat = 15.414 / 17

    /// What each pop-up says
    static let says = ["Mutual funds are ranked & scored by advisors", "Look at best rank funds in categories", "And there fund scores"]

    /// The list's funds: the best large cap fund by score, then one each of four other kinds from further down
    /// their rankings (the 7th, 3rd, 12th and 18th that the app has a logo for), the same every time
    static let funds: [ListedFund] = {
        func ranked(_ category: String) -> [ListedFund] {
            MutualFundCatalogue.funds(category: category)
                .filter { $0.logo != nil }
                .sorted { ($1.score, $1.headline, $0.name) < ($0.score, $0.headline, $1.name) }
        }
        var picked: [ListedFund] = []
        if let best = ranked("Large Cap Fund").first { picked.append(best) }
        for (category, place) in [("Small Cap Fund", 6), ("Mid Cap Fund", 2), ("Flexi Cap Fund", 11), ("ELSS", 17)] {
            let all = ranked(category).filter { fund in !picked.contains { $0.amc == fund.amc } }
            if !all.isEmpty { picked.append(all[min(place, all.count - 1)]) }
        }
        return picked
    }()

    /// What a score is called beside it: "Great fund" from 4.5, "Good fund" from 3.5, "Fair fund" from 2.5
    static func verdict(for score: Double) -> String {
        score >= 4.5 ? "Great fund" : score >= 3.5 ? "Good fund" : score >= 2.5 ? "Fair fund" : "Weak fund"
    }

    private static let cardIn = Animation.spring(response: 0.5, dampingFraction: 0.8)
    private static let pop = Animation.spring(response: 0.36, dampingFraction: 0.58)
    private static let zoom = Animation.spring(response: 0.7, dampingFraction: 0.84)
    private static let gauge = Animation.spring(response: 0.8, dampingFraction: 0.86)
    /// How long after the card comes in the first rating pops, and how long after one the next does
    private static let loadTime = 0.75
    private static let popGap = 0.2

    private static let shade = Color.black.opacity(0.18) // Gap: black 18%, the shade over the page behind the card, is unbound
    private static let outline = Color(hex: 0xC6C6C6) // Gap: #C6C6C6, the phone's outline, is unbound
    private static let ruleInk = Color.black // Gap: #000000, the rule over the last line, is unbound
    private static let greatInk = Color(hex: 0x00A800) // Gap: utility-green/500 has no semantic token

    var body: some View {
        GeometryReader { geo in
            ZStack {
                // The explore page stays in sight behind the card, under a light shade: the card is on top of it,
                // not in its place
                Self.shade
                    .opacity(shown ? 1 : 0)
                .ignoresSafeArea()
                // A tap outside the card is not a tap on the page behind it
                .contentShape(Rectangle())
                .onTapGesture {}
                .accessibilityHidden(true)
                // The card is at the foot of the screen, its foot where the page's bar of tabs has its own (21 up),
                // over that bar and the advisor's pill
                card
                    .frame(width: min(geo.size.width - 22, 420), height: Self.cardHeight)
                    .scaleEffect(shown ? 1 : 0.94, anchor: .bottom)
                    .opacity(shown ? 1 : 0)
                    .frame(maxHeight: .infinity, alignment: .bottom)
                    .offset(y: geo.safeAreaInsets.bottom - SpacingScale.spaceXl)
            }
            .frame(width: geo.size.width, height: geo.size.height)
        }
        .onAppear(perform: comeIn)
        .accessibilityAddTraits(.isModal)
    }

    private func comeIn() {
        guard !shown else { return }
        withAnimation(Self.cardIn) { shown = true }
        if reduceMotion {
            rated = Self.funds.count
            return
        }
        Haptics.prepare()
        // The ratings, one after the other, once the list is in
        for place in 0..<Self.funds.count {
            DispatchQueue.main.asyncAfter(deadline: .now() + Self.loadTime + Self.popGap * Double(place)) {
                guard step == 0, rated <= place else { return }
                Haptics.beat(strength: 0.3)
                withAnimation(Self.pop) { rated = place + 1 }
            }
        }
    }

    private func next() {
        Haptics.tap()
        switch step {
        case 0:
            // Into the first fund: its dial, with its rank
            withAnimation(Self.zoom) {
                rated = Self.funds.count
                step = 1
            }
        case 1:
            withAnimation(.spring(response: 0.45, dampingFraction: 0.86)) { step = 2 }
            // The score: the ring, and the lime going round as the figure rolls in
            withAnimation(Self.gauge) { scored = true }
        default:
            onDone()
        }
    }

    // MARK: The card

    private var card: some View {
        Surface(surface: .surfaceWidget, radius: .radius27, shadow: .token(.shadow3)) {
            VStack(spacing: 0) {
                // 541:18160: the top of a phone, 298 across, from 33.3 down to where the words start, 328 down
                phone
                    .padding(.top, 33.3) // Gap: 33.3 over the phone, no spacing token
                // 494:7285, 541:19042, 541:19890: what the pop-up says, 29 under the phone
                // Gap: Reckless Medium 35/43 has no text style
                GapText(Self.says[step], family: .reckless, medium: true, size: 35, lineHeight: 43, color: ColorScale.contentPrimary)
                    .multilineTextAlignment(.center)
                    .frame(width: step == 0 ? 332 : 318)
                    .fixedSize(horizontal: false, vertical: true)
                    .id(step)
                    .transition(.blurReplace)
                    .frame(height: 140, alignment: .top)
                    .padding(.top, 29) // Gap: 29 under the phone, no spacing token
                    .accessibilityAddTraits(.isHeader)
                // 541:18157: "Next", 251 × 47
                Button(action: next) {
                    Surface(surface: .surfaceInverse, radius: .radius27, shadow: .token(.shadow1)) {
                        // P4 on the 21 pt line the frame gives it
                        DsText("Next", variant: .p4, color: .contentOnColor)
                            .fixedSize()
                            .frame(height: 21)
                            .frame(width: 251, height: 47)
                    }
                }
                .buttonStyle(.plain)
                Self.ruleInk
                    .frame(height: 1)
                    .padding(.top, 22.5) // Gap: the rule is 23 under "Next", no spacing token
                // 541:16468. Gap: Merriweather Medium 17/25 in the frame; Reckless Medium 17/25 here, which has
                // no text style
                GapText("by advisory research team", family: .reckless, medium: true, size: 17, lineHeight: 25, color: ColorScale.contentPrimary)
                    .fixedSize()
                    .padding(.top, 17) // Gap: 17 under the rule, no spacing token
                Spacer(minLength: 0)
            }
            .frame(height: Self.cardHeight, alignment: .top)
        }
    }

    // MARK: The phone

    /// 541:18161 … 541:18163: the phone's two outlines, rounded at the top, and what is on its screen, cut off
    /// 294.7 down where the pop-up's words start
    private var phone: some View {
        ZStack(alignment: .topLeading) {
            UnevenRoundedRectangle(topLeadingRadius: 52.327, topTrailingRadius: 52.327, style: .continuous) // Gap: radius 52.33 has no radius token
                .strokeBorder(Self.outline, lineWidth: 1.774) // Gap: the outer outline is 1.77, not the hairline
                .frame(width: 298, height: 522.387)
            UnevenRoundedRectangle(topLeadingRadius: 43.458, topTrailingRadius: 43.458, style: .continuous) // Gap: radius 43.46 has no radius token
                .fill(ColorScale.surfaceWidget)
                .overlay(
                    UnevenRoundedRectangle(topLeadingRadius: 43.458, topTrailingRadius: 43.458, style: .continuous)
                        .strokeBorder(Self.outline, lineWidth: 2.661) // Gap: the inner outline is 2.66, not the hairline
                )
                .frame(width: 276.714, height: 511.744)
                .offset(x: 10.643, y: 10.643)
            screen
                .frame(width: 271.393, height: 506.423, alignment: .topLeading)
                .clipShape(RoundedRectangle(cornerRadius: 40.798, style: .continuous)) // Gap: radius 40.8 has no radius token
                .offset(x: 13.304, y: 13.303)
        }
        .frame(width: 298, height: 294.7, alignment: .topLeading)
        .clipped()
    }

    /// Where the first fund's logo is on the screen, and where the dial's own 200 starts once it is zoomed into
    private static let logoMiddle = CGPoint(x: 18.7 + 23.12, y: 25.39 + 23.12)
    private static let dialPlace = CGPoint(x: 34.84, y: 78.7)

    /// What is on the phone's screen: the list, and over it the first fund's name and its dial
    private var screen: some View {
        let zoomed = step > 0
        return ZStack(alignment: .topLeading) {
            // 541:20236 …: the funds, 76 from one to the next, from 18.7 in and 25.4 down. Zoomed into, the list
            // grows about the first fund's logo and is gone
            VStack(alignment: .leading, spacing: 19) { // Gap: 19 between the funds, no spacing token
                ForEach(Array(Self.funds.enumerated()), id: \.element.id) { place, fund in
                    row(fund, rated: place < rated, named: place > 0)
                }
            }
            .offset(x: 18.7, y: 25.39)
            .frame(width: 271.393, height: 506.423, alignment: .topLeading)
            .scaleEffect(zoomed ? 2.6 : 1, anchor: UnitPoint(x: Self.logoMiddle.x / 271.393, y: Self.logoMiddle.y / 506.423))
            .opacity(zoomed ? 0 : 1)
            .blur(radius: zoomed ? 6 : 0)
            .accessibilityHidden(zoomed)
            if let first = Self.funds.first {
                // 541:19947: the first fund's dial, out of its logo: with its rank, and then its score. The frame
                // has the dial as it was; this is the fund page's dial as it is now (917:6334)
                FundDial.Still(rank: "1", score: first.score, worded: true, scored: scored)
                    .scaleEffect(zoomed ? 1 : 0.2)
                    .offset(x: zoomed ? Self.dialPlace.x : Self.logoMiddle.x - 100, y: zoomed ? Self.dialPlace.y : Self.logoMiddle.y - 100)
                    .opacity(zoomed ? 1 : 0)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(scored ? "Rank 1, score \(String(format: "%.1f", first.score)) of 5" : "Rank 1")
                    .accessibilityHidden(!zoomed)
                // 541:20237, 541:20303: its name, in its place in the list and then in the middle over its dial
                // Gap: Rg 15.41/20.85, the explore page's P3 at the phone's size, has no text style
                GapText(first.name, family: .walsheim, medium: false, size: 15.414, lineHeight: 20.854, color: ColorScale.contentPrimary)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                    .frame(width: 183, alignment: zoomed ? .center : .leading)
                    .offset(x: zoomed ? (271.393 - 183) / 2 : 78.54, y: zoomed ? 36.39 : 25.39)
            }
        }
    }

    /// 541:20236: a fund in the list: its house's logo, its name, how it is classed, and its rating, which pops
    /// in once the list has loaded. The first fund's name is drawn over the list, to go with its dial
    private func row(_ fund: ListedFund, rated: Bool, named: Bool) -> some View {
        let tone = MutualFundsHomeV2View.Tone(score: fund.score)
        let ink = tone == .green ? Self.greatInk : tone.dot
        return HStack(alignment: .top, spacing: 13.6) { // Gap: 13.6 from the logo to the words, no spacing token
            FundHouseLogo(name: fund.logo ?? "", side: 46.241, house: fund.house)
            VStack(alignment: .leading, spacing: 0) {
                // Gap: Rg 15.41/20.85 has no text style
                GapText(fund.name, family: .walsheim, medium: false, size: 15.414, lineHeight: 20.854, color: ColorScale.contentPrimary)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                    .frame(width: 183, alignment: .leading)
                    .opacity(named ? 1 : 0)
                // Gap: Rg 10.88/15.41, in the quaternary ink, has no text style
                GapText(fund.kindLine, family: .walsheim, medium: false, size: 10.88, lineHeight: 15.414, color: ColorScale.contentQuaternary)
                    .lineLimit(1)
                    .padding(.top, 0.9) // Gap: 0.9 under the name, no spacing token
                // 541:20244: what the score is called, the score and its dots
                HStack(spacing: 5.5) { // Gap: 5.5 between the three, no spacing token
                    // Gap: Md 10.88 at 3% tracking, in capitals, has no text style
                    GapText(Self.verdict(for: fund.score).uppercased(), family: .walsheim, medium: true, size: 10.88, lineHeight: 13.6, trackingPercent: 3, color: ink)
                        .fixedSize()
                    // Gap: Md 11.79 at 3% tracking has no text style
                    GapText(String(format: "%.1f", fund.score), family: .walsheim, medium: true, size: 11.787, lineHeight: 15.414, trackingPercent: 3, color: ink)
                        .fixedSize()
                    HStack(spacing: 2.72) { // Gap: 2.72 between the dots, no spacing token
                        ForEach(0..<5, id: \.self) { dot in
                            if dot < Int(fund.score.rounded()) {
                                Circle().fill(tone.dot).frame(width: 10.664, height: 10.664)
                            } else {
                                Circle().strokeBorder(ColorScale.borderDefault, lineWidth: 0.82).frame(width: 10.664, height: 10.664) // Gap: a 0.82 pt ring, not the hairline
                            }
                        }
                    }
                }
                .frame(height: 15.414)
                .padding(.top, 4.5) // Gap: 4.5 under how it is classed, no spacing token
                .scaleEffect(rated ? 1 : 0.5, anchor: .leading)
                .opacity(rated ? 1 : 0)
            }
        }
        .frame(height: 57, alignment: .top)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(fund.name), \(fund.kindLine), \(Self.verdict(for: fund.score)), \(String(format: "%.1f", fund.score)) of 5")
    }
}

#Preview {
    FundsIntro()
}
