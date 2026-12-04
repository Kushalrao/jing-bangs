import SwiftUI

/// "Fund rank & review" (Figma `sub7vIn6sMBlHb4SIWHyek` node 532:9525, 368 × 706): what a tap on a fund page's
/// dial opens. Under its title, the dial; where the fund ranks, "In Small cap funds" over "17th Rank"; and, on
/// a ground of its own, a card with the fund's score and what it is made of, over "by advisory research team".
///
/// The dial itself is not drawn here: the page draws it over the sheet (`FundDial.Still`), carrying it up out of
/// the page as the sheet opens, and this leaves its room (`dialPlace`).
///
/// The rank, the kind of fund and the score are the fund's own. What the score is made of is the frame's, as
/// written: it draws one state, and three of its six lines are the same. "In Small cap funds" has a mark after
/// it and no frame for what it opens: it does nothing yet.
struct FundRankSheet: View {
    let rank: Int
    /// What the fund is ranked among: "Small cap funds"
    let among: String
    let score: Double
    var onClose: () -> Void = {}

    /// How tall the sheet is
    static let height: CGFloat = 706
    /// The dial in the sheet is 179.04 of its 200 across (541:10779)
    static let dialScale: CGFloat = 179.038 / 200
    /// Where the dial's own 200 starts, in a sheet `across` wide: its 208 is in the middle, 70 down, and the
    /// dial 14.48 and 17.3 into that
    static func dialPlace(in across: CGFloat) -> CGPoint {
        CGPoint(x: (across - 208) / 2 + 14.481, y: 70 + 17.307)
    }

    /// What the score is made of, as the frame has it (541:14926)
    static let parts: [(name: String, marks: String)] = [
        ("New return advantage", "19.1 / 25"), ("Consistency", "10 / 10"), ("Downside Risk", "10 / 10"),
        ("New return advantage", "19.1 / 25"), ("New return advantage", "19.1 / 25"), ("New return advantage", "19.1 / 25"),
    ]

    /// A rank as it is said: 1st, 2nd, 3rd, 4th … 11th, 12th, 13th … 21st
    static func ordinal(_ rank: Int) -> String {
        let last = rank % 10, lastTwo = rank % 100
        if (11...13).contains(lastTwo) { return "th" }
        switch last {
        case 1: return "st"
        case 2: return "nd"
        case 3: return "rd"
        default: return "th"
        }
    }

    private static let titleInk = Color.black // Gap: #000000, the sheet's title and rules, is unbound
    private static let ruleInk = Color.black.opacity(0.57) // Gap: black 57%, the rule under the title, is unbound
    private static let groundTop = Color(hex: 0xECF1F6) // Gap: #ECF1F6, the top of the score's ground, is unbound
    private static let groundLight = Color(hex: 0xFAFFE0, opacity: 0.8) // Gap: #FAFFE0 80%, the light on that ground, is unbound

    var body: some View {
        VStack(spacing: 0) {
            header
            // The dial's room (541:10777): its 208 × 209.3, 19 under the rule
            Color.clear
                .frame(height: 209.316)
                .padding(.top, 19) // Gap: 19 under the rule, no spacing token
            FundRankLine(rank: rank, among: among)
                .padding(.top, 9.7) // Gap: 9.7 under the dial, no spacing token
            scored
                .padding(.top, 15) // Gap: 15 under the rank, no spacing token
        }
        .frame(height: Self.height, alignment: .top)
        .accessibilityElement(children: .contain)
    }

    /// 532:9697, 532:9696, 532:9701, 532:9694: the mark, "Fund rank & review", the cross, and the rule under
    /// them, 51 down
    private var header: some View {
        VStack(spacing: 0) {
            HStack(spacing: 0) {
                Image("MFRankSheetMark")
                    .frame(width: 24.924, height: 21)
                    .offset(y: 1) // Gap: the mark sits 1 under the middle of the title's line, as the frame has it
                    .accessibilityHidden(true)
                // Gap: Md 19 on a 29 pt line (H5's line is 27)
                GapText("Fund rank & review", family: .walsheim, medium: true, size: 19, lineHeight: 29, color: Self.titleInk)
                    .fixedSize()
                    .offset(y: 2) // Gap: the face sits 2 higher in its line here than the frame's does
                    .padding(.leading, 11) // Gap: 11 from the mark to the title, no spacing token
                    .accessibilityAddTraits(.isHeader)
                Spacer(minLength: 0)
                Button {
                    onClose()
                } label: {
                    Image("MFRankSheetClose")
                        .frame(width: 27, height: 27)
                        // Its tap target is 44
                        .frame(width: 44, height: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .frame(width: 27, height: 27)
                .accessibilityLabel("Close")
            }
            .frame(height: 29)
            .padding(.top, 11) // Gap: 11 over the title, no spacing token
            .padding(.horizontal, 19) // Gap: 19 inside the sheet, no spacing token
            Self.ruleInk
                .frame(height: 1)
                .padding(.horizontal, 19) // Gap: 19 inside the sheet, no spacing token
                .padding(.top, 10.5) // Gap: the rule is 51 down, no spacing token
        }
    }

    /// 532:9526: the foot of the sheet, 329 tall, on a ground of its own: the card with the score, a rule from
    /// side to side, and "by advisory research team"
    private var scored: some View {
        VStack(spacing: 0) {
            FundScoreBreakdown(score: score)
                .padding(.horizontal, 13) // Gap: 13 inside the sheet, no spacing token
                .padding(.top, 13) // Gap: 13 over the card, no spacing token
            Self.titleInk
                .frame(height: 1)
                .padding(.top, 30.5) // Gap: the rule is 31 under the card, no spacing token
            // 532:9528. Gap: Merriweather Medium 17/25 in the frame; Reckless Medium 17/25 here, which has no
            // text style
            GapText("by advisory research team", family: .reckless, medium: true, size: 17, lineHeight: 25, color: ColorScale.contentPrimary)
                .fixedSize()
                .padding(.top, 17) // Gap: 17 under the rule, no spacing token
            Spacer(minLength: 0)
        }
        .frame(height: 329, alignment: .top)
        .frame(maxWidth: .infinity)
        .background {
            ZStack(alignment: .top) {
                LinearGradient(colors: [Self.groundTop, ColorScale.surfaceWidget], startPoint: .top, endPoint: .bottom)
                // 532:9527: a soft light, 341 × 288, from 49 over the ground's top, blurred by 26.2
                RoundedRectangle(cornerRadius: 26.659, style: .continuous) // Gap: radius 26.66 has no radius token
                    .fill(Self.groundLight)
                    .padding(.horizontal, 13) // Gap: 13 inside the sheet, no spacing token
                    .frame(height: 288)
                    .offset(y: -49)
                    .blur(radius: 26.195)
            }
            .clipped()
        }
    }
}

/// 541:14917, 541:14781: what a fund is ranked among, with a mark after it, and its rank under that, the rank's
/// ending raised: "In Small cap funds" over "17th Rank". The mark has no frame for what it opens: it does nothing
/// yet.
struct FundRankLine: View {
    let rank: Int
    /// What the fund is ranked among: "Small cap funds"
    let among: String

    private static let amongInk = Color(hex: 0x212121) // Gap: #212121, "In Small cap funds", is unbound
    /// The face the rank is in. Gap: Merriweather SemiBold in the frame, which the app does not have
    private static let rankFace = "RecklessStandardS-TRIAL-Medium"

    var body: some View {
        VStack(spacing: 3) { // Gap: 3 from the one to the other, no spacing token
            HStack(spacing: 3) { // Gap: 3 before the mark, no spacing token
                // Gap: Rg 17/23 in the unbound #212121 (P3's line is 25)
                GapText("In \(among)", family: .walsheim, medium: false, size: 17, lineHeight: 23, color: Self.amongInk)
                    .fixedSize()
                Image(systemName: "chevron.right")
                    .font(.system(size: 14, weight: .medium)) // ds-lint-ignore: no_hand_set_type
                    .foregroundStyle(Self.amongInk)
                    .frame(width: 12, height: 23)
                    .accessibilityHidden(true)
            }
            // Gap: Merriweather SemiBold 37, the ending at 23.87 and raised; Reckless Medium here, which has no
            // text style
            (Text(verbatim: String(rank)).font(.custom(Self.rankFace, fixedSize: 37)) // ds-lint-ignore: no_raw_text. ds-lint-ignore: no_hand_set_type
                + Text(verbatim: FundRankSheet.ordinal(rank)).font(.custom(Self.rankFace, fixedSize: 23.865)).baselineOffset(12) // ds-lint-ignore: no_raw_text. ds-lint-ignore: no_hand_set_type
                + Text(verbatim: " Rank").font(.custom(Self.rankFace, fixedSize: 37))) // ds-lint-ignore: no_raw_text. ds-lint-ignore: no_hand_set_type
                .foregroundStyle(ColorScale.contentPrimary)
                .fixedSize()
                .frame(height: 47)
                .accessibilityLabel("\(rank)\(FundRankSheet.ordinal(rank)) rank")
        }
        .frame(height: 73)
        .accessibilityElement(children: .combine)
    }
}

/// 541:14923, 541:12243: the card with a fund's score, 226 tall: "Fund score", the score and its dots at the
/// leading side, and what it is made of at the trailing side, six lines with a rule between each (the frame's,
/// as written: `FundRankSheet.parts`). The lines are 188 across, `trailing` from the card's trailing edge
struct FundScoreBreakdown: View {
    let score: Double
    var trailing: CGFloat = 15

    private static let dotInk = Color(hex: 0x3FD519) // Gap: utility-green/400 has no semantic token

    var body: some View {
        Surface(surface: .surfaceWidget, radius: .radius23, shadow: .token(.shadow1)) {
            HStack(alignment: .top, spacing: 0) {
                VStack(alignment: .leading, spacing: 0) {
                    // 541:14924: H5 in the tertiary ink
                    DsText("Fund score", variant: .h5, color: .contentTertiary)
                        .fixedSize()
                        .frame(height: 27)
                    // 541:14925. Gap: Syncopate Bold 33 in the frame, which the app does not have; the system's
                    // face at its widest and heaviest, as on the dial
                    Text(verbatim: String(format: "%.1f", score)) // ds-lint-ignore: no_raw_text
                        .font(.system(size: 31.4, weight: .heavy).width(.expanded)) // ds-lint-ignore: no_hand_set_type
                        .foregroundStyle(ColorScale.contentPrimary)
                        .fixedSize()
                        .frame(height: 34)
                        .padding(.top, 7) // Gap: 7 under "Fund score", no spacing token
                    // 541:14950: five dots, 11.76 across, as many filled as the score has whole points
                    HStack(spacing: 3) { // Gap: 3 between the dots, no spacing token
                        ForEach(0..<5, id: \.self) { place in
                            if place < Int(score) {
                                Circle().fill(Self.dotInk).frame(width: 11.762, height: 11.762)
                            } else {
                                Circle().strokeBorder(ColorScale.borderDefault, lineWidth: 0.905).frame(width: 11.762, height: 11.762) // Gap: a 0.9 pt ring, not the hairline
                            }
                        }
                    }
                    .padding(.top, 5) // Gap: 5 under the score, no spacing token
                    .accessibilityHidden(true)
                }
                .padding(.leading, 17) // Gap: 17 inside the card, no spacing token
                .padding(.top, 15) // Gap: 15 over "Fund score", no spacing token
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Fund score \(String(format: "%.1f", score)) of 5")
                Spacer(minLength: 0)
                // 541:14926: 188 across
                VStack(spacing: 0) {
                    ForEach(Array(FundRankSheet.parts.enumerated()), id: \.offset) { place, part in
                        if place > 0 {
                            Hairline()
                                .padding(.vertical, 8.65) // Gap: 9 over and under a rule, less half its own thickness; no spacing token
                        }
                        HStack(spacing: 0) {
                            DsText(part.name, variant: .lb2, color: .contentTertiary)
                                .lineLimit(1)
                            Spacer(minLength: SpacingScale.spaceXs)
                            DsText(part.marks, variant: .lb1, color: .contentTertiary)
                                .fixedSize()
                        }
                        .frame(height: 17)
                        .accessibilityElement(children: .combine)
                    }
                }
                .frame(width: 188)
                .padding(.trailing, trailing)
                .padding(.top, 19) // Gap: 19 over the first line, no spacing token
            }
            .frame(height: 226, alignment: .top)
        }
    }
}

/// 541:14860: what a fund's page ends with, 843 tall and the screen's whole width: "Fund rank and review" over
/// the dial as a picture, the fund's rank in what it is ranked among, the card with its score, and under a rule
/// from side to side "by advisory research team" with a black pill, "View research", at the trailing side. Its
/// ground goes from the page's to a pale yellow, with a soft green light behind the card and a shade behind
/// the dial.
///
/// The dial here is the one the frame draws, with the score over the ring and no words on it (`FundDial.Still`),
/// not the page's own at its top. The rank, the kind of fund and the score are the fund's.
struct FundRankReview: View {
    let rank: Int
    let among: String
    let score: Double
    /// "View research"
    var onResearch: () -> Void = {}

    static let height: CGFloat = 843

    private static let groundTop = Color(hex: 0xFCFCFA) // Gap: #FCFCFA, the top of its ground, is unbound
    private static let ground = Color(hex: 0xFFFBE5) // Gap: #FFFBE5, its ground, is unbound
    private static let light = Color(hex: 0xE8F4ED, opacity: 0.6) // Gap: #E8F4ED 60%, the light on its ground, is unbound
    private static let shade = Color(hex: 0x828182) // Gap: #828182, the shade behind the dial, is unbound
    private static let ruleInk = Color.black // Gap: #000000, the rule, is unbound

    var body: some View {
        VStack(spacing: 0) {
            // 541:12127. Gap: Outfit Medium 27/35 in the frame, which the app does not have; GT Walsheim Medium
            // 27/35 here (H3's line is 39), in the secondary ink
            GapText("Fund rank and review", family: .walsheim, medium: true, size: 27, lineHeight: 35, color: ColorScale.contentSecondary)
                .fixedSize()
                .padding(.top, 104) // Gap: 104 down, no spacing token
                .accessibilityAddTraits(.isHeader)
            // 541:12139: the dial, with a deeper shadow than it casts at the page's top (0 2 13 at 23%)
            FundDial.Still(rank: String(rank), score: score, cast: (0.23, 6.5))
                .padding(.top, 34) // Gap: 34 under the title, no spacing token
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("Fund rank \(rank), score \(String(format: "%.1f", score)) of 5")
            FundRankLine(rank: rank, among: among)
                .padding(.top, 16) // Gap: 16 under the dial, no spacing token
            FundScoreBreakdown(score: score, trailing: 19)
                .padding(.horizontal, SpacingScale.spaceMdLg)
                .padding(.top, 33) // Gap: 33 under the rank, no spacing token
            Self.ruleInk
                .frame(height: 1)
                .padding(.top, 48.5) // Gap: the rule is 49 under the card, no spacing token
            HStack(spacing: 0) {
                // 541:12126. Gap: Merriweather Medium 17/25 in the frame; Reckless Medium 17/25 here, which has
                // no text style
                GapText("by advisory research team", family: .reckless, medium: true, size: 17, lineHeight: 25, color: ColorScale.contentPrimary)
                    .fixedSize()
                Spacer(minLength: SpacingScale.spaceXs)
                // 541:14857: "View research", 43 tall
                Button {
                    onResearch()
                } label: {
                    Surface(surface: .surfaceInverse, radius: .radius27, shadow: .token(.shadow1)) {
                        // P4 on the 21 pt line the frame gives it
                        DsText("View research", variant: .p4, color: .contentOnColor)
                            .fixedSize()
                            .frame(height: 21)
                            .padding(.horizontal, 15) // Gap: 15 inside the pill, no spacing token
                            .padding(.vertical, 11) // Gap: 11 over and under its words, no spacing token
                    }
                }
                .buttonStyle(.plain)
            }
            .padding(.leading, 18) // Gap: 18 from the leading edge, no spacing token
            .padding(.trailing, 20) // Gap: 20 from the trailing edge, no spacing token
            .padding(.top, 14.5) // Gap: the pill is 15 under the rule, no spacing token
            .padding(.bottom, 15) // Gap: 15 under the pill, no spacing token
        }
        .frame(maxWidth: .infinity)
        .frame(height: Self.height, alignment: .top)
        .background(alignment: .top) {
            ZStack(alignment: .top) {
                // 541:12123: from the page's ground into the pale yellow, which carries on under the page's foot
                VStack(spacing: 0) {
                    LinearGradient(
                        stops: [.init(color: Self.groundTop.opacity(0), location: 0), .init(color: Self.groundTop, location: 0.056), .init(color: Self.ground, location: 0.273), .init(color: Self.ground, location: 1)],
                        startPoint: .top, endPoint: .bottom
                    )
                    .frame(height: Self.height)
                    Self.ground.frame(height: 400)
                }
                // 541:12124: a shade behind the dial, 121.6 × 138.6, which the light over it blurs
                Ellipse()
                    .fill(Self.shade)
                    .frame(width: 121.564, height: 138.626)
                    .offset(x: 18.3, y: 220.3)
                    .blur(radius: 30)
                    .opacity(0.5)
                // 541:12125: a soft light, 362 × 574 from 88 down, blurred by 51
                RoundedRectangle(cornerRadius: 26.659, style: .continuous) // Gap: radius 26.66 has no radius token
                    .fill(Self.light)
                    .padding(.horizontal, SpacingScale.spaceMdLg)
                    .frame(height: 574)
                    .offset(y: 88)
                    .blur(radius: 48)
            }
            .frame(height: Self.height, alignment: .top)
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
    }
}

#Preview {
    FundRankSheet(rank: 17, among: "Small cap funds", score: 3.7)
        .frame(width: 368)
}
