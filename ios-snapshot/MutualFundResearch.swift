import SwiftUI

/// What is under "Research" on a fund's page (Figma `sub7vIn6sMBlHb4SIWHyek` node 541:11332, on the page 494:8396):
/// the advisory's research on the fund, as an article on a card 368 across and 10,398 tall. It runs in
/// sections, each after a rule: a note with a mark, a few lines, a card with a chart or a table, a line on where
/// the figures are from, and a question in a pill; then "Our read", the small print, and "How this affects my
/// portfolio?".
///
/// The frame is written for one fund, Parag Parikh Flexi Cap, and the owner asked for it to be the same for every
/// fund for now: every word and figure here is the frame's, as written, whatever fund's page it is under. The
/// frame marks sample values with †. The questions and the pill at the end do nothing yet: no frame draws what
/// they open.
///
/// The charts are drawn here where they are bars on a grid; the score's bar, the two gauges, the timeline, the
/// rivals' zones and the two cards' grounds are the frame's own drawings.
struct FundResearch: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            opening
            verdict
            money
            ride
            basket
            heroes
            brains
            faceOff
            ourRead
        }
        .padding(.horizontal, 17) // Gap: 17 inside the article, no spacing token
        .padding(.top, 18.2) // Gap: 18.2 over the first note, no spacing token
        .padding(.bottom, 18.6) // Gap: 18.6 under the last pill, no spacing token
        .frame(maxWidth: .infinity, alignment: .leading)
        .background {
            RoundedRectangle(cornerRadius: RadiusToken.radius27.value, style: .continuous)
                .fill(ColorScale.surfaceBase)
                .shadow(color: Self.articleShadow, radius: 65, x: 0, y: 4) // Gap: 0 4 130 at 9%, not a Shadow style. ds-lint-ignore: no_raw_shadow
        }
    }

    private static let articleShadow = Color.black.opacity(0.09) // Gap: black 9%, the article's shadow, is unbound

    // MARK: The sections

    /// 541:11353 …: "A steady core fund", and the SIP's returns against the index's
    private var opening: some View {
        VStack(alignment: .leading, spacing: 0) {
            ResearchNote("A steady core fund")
            ResearchBody([("Meet the tortoise that keeps beating the hare. It rarely tops the charts in a hot year, but its 10-year SIP earned ", false), ("+16.34%", true), (" a year, against 12.07% for the index.", false)])
                .padding(.top, 12) // Gap: 12 under the note, no spacing token
            ResearchCaption("SIP returns a year, Direct Plan, Growth\n(XIRR to 31 Oct 2026, “vs” is the NIFTY 500 TRI)")
                .padding(.top, 29) // Gap: 29 under the lines, no spacing token
            ResearchColumns(
                title: nil, height: 327, plotTop: 68, step: 45, ticks: ["15", "10", "5", "0"], zero: 203, unit: 9,
                bars: [(-4.63, "-4.63%", .outlined), (3.31, "+3.31%", .blue), (10.42, "+10.42%", .blue), (16.34, "+16.34%", .green)],
                lefts: [15, 94, 173, 252], labels: ["1 year\nvs -7.40%", "3 years\nvs +0.91%", "5 years\nvs +7.46%", "10 years\nvs +12.07%"],
                labelTop: 284, axisAt: 277
            )
            .padding(.top, 13) // Gap: 13 under the caption, no spacing token
            ResearchQuestion("Why was the 1-year SIP negative?")
                .padding(.top, 17) // Gap: 17 under the card, no spacing token
        }
    }

    /// 541:11382 …: the verdict, the score on its bar, the five pillars, who it suits, and the fund's facts
    private var verdict: some View {
        VStack(alignment: .leading, spacing: 0) {
            ResearchDivider()
                .padding(.top, 60) // Gap: 60 under the pill, no spacing token
            ResearchNote("Our verdict: recommend, and watch†")
                .padding(.top, 19) // Gap: 19 under the rule, no spacing token
            ResearchBody([("We score it ", false), ("73†", true), (" out of 100. We’d buy it as a first big equity holding, and we’re watching its shrinking lead over the index.", false)])
                .padding(.top, 12) // Gap: 12 under the note, no spacing token
            scoreCard
                .padding(.top, 24) // Gap: 24 under the lines, no spacing token
            ResearchTable(
                columns: ("Pillar", "Score out of 100†"),
                rows: [("Process", 48, "78†", .green), ("Performance", 44, "72†", .mid), ("Attribution", 43, "71†", .mid), ("Risk", 41, "67†", .pale), ("Behaviour", 41, "67†", .pale)]
            )
            .padding(.top, 17) // Gap: 17 between the cards, no spacing token
            suitsCard
                .padding(.top, 17) // Gap: 17 between the cards, no spacing token
            ResearchCaption("Flexi Cap · benchmark NIFTY 500 TRI · launched 24 May 2013 · NAV ₹89.23 (30 Oct 2026) · minimum ₹1,000 · riskometer Very High")
                .padding(.top, 13) // Gap: 13 under the card, no spacing token
            ResearchQuestion("Is this fund right for me?")
                .padding(.top, 22) // Gap: 22 under the caption, no spacing token
        }
    }

    /// 541:11387: "Our score and label†": the score on a bar of the four labels
    private var scoreCard: some View {
        ArticleCard(height: 228) {
            ZStack(alignment: .topLeading) {
                ResearchCardTitle("Our score and label†")
                    .offset(x: 13, y: 13)
                Image("MFResearchScoreBar")
                    .offset(x: 17, y: 76)
                ResearchFigure("73†", medium: true)
                    .offset(x: 248, y: 53)
                ForEach(Array([("Review", 43.0), ("Hold", 144), ("Watch", 207), ("Recommend", 250)].enumerated()), id: \.offset) { _, label in
                    ResearchAxisLabel(label.0)
                        .offset(x: label.1, y: 146)
                }
                ResearchSmall("Below 65 is Hold. It is 2 points† short of Recommend.")
                    .frame(width: 300, alignment: .leading)
                    .offset(x: 17, y: 172)
            }
        }
    }

    /// 541:11421: who it suits and who it does not
    private var suitsCard: some View {
        ArticleCard(height: nil) {
            VStack(alignment: .leading, spacing: 0) {
                VStack(alignment: .leading, spacing: 12) { // Gap: 12 between the lines, no spacing token
                    ResearchMark(good: true)
                    ForEach(["Want one fund to anchor your portfolio for 5+ years", "Would panic-sell in a 30% crash", "Want some Google, Netflix and Amazon without a US account", "Prefer low costs and low drama"], id: \.self) { line in
                        ResearchCaption(line)
                            .frame(width: 300, alignment: .leading)
                    }
                }
                .padding(.horizontal, 17) // Gap: 17 inside the card, no spacing token
                .padding(.top, 16) // Gap: 16 over the first heading, no spacing token
                ResearchRule()
                    .padding(.top, 15) // Gap: 15 under the last line, no spacing token
                VStack(alignment: .leading, spacing: 12) { // Gap: 12 between the lines, no spacing token
                    ResearchMark(good: false)
                    ForEach(["Want to beat everyone in a bull run", "Already own a NIFTY 50 or large-cap index fund (lots of overlap)", "Want mid- and small-cap growth stories", "Might need the money within 2 years (exit load up to 2%)"], id: \.self) { line in
                        ResearchCaption(line)
                            .frame(width: 300, alignment: .leading)
                    }
                }
                .padding(.horizontal, 17) // Gap: 17 inside the card, no spacing token
                .padding(.top, 16) // Gap: 16 under the rule, no spacing token
                .padding(.bottom, 16) // Gap: 16 under the last line, no spacing token
            }
        }
    }

    /// 541:11441 …: "Show me the money": what ₹1 lakh became, and how often it won
    private var money: some View {
        VStack(alignment: .leading, spacing: 0) {
            ResearchDivider()
                .padding(.top, 60) // Gap: 60 under the pill, no spacing token
            ResearchHeading("Show me the money")
                .padding(.top, 37) // Gap: 37 under the rule, no spacing token
            ResearchNote("Performance score 72†")
                .padding(.top, 28) // Gap: 28 under the heading, no spacing token
            ResearchBody([("Over 10 years it turned ₹1 lakh into about ", false), ("₹4.67 lakh", true), (". The index made ₹3.25 lakh.", false)])
                .padding(.top, 12) // Gap: 12 under the note, no spacing token
            ResearchWorth()
                .padding(.top, 24) // Gap: 24 under the lines, no spacing token
            ResearchBody([("How often did it win?† We checked every possible holding period since launch.", false)])
                .padding(.top, 28) // Gap: 28 under the cards, no spacing token
            ResearchTable(columns: ("If you held for", "Beat the index†"), rows: [("5 years", 61, "100%†", .green), ("3 years", 57, "94%†", .mid), ("1 year", 43, "71%†", .pale)])
                .padding(.top, 24) // Gap: 24 under the lines, no spacing token
            ResearchTable(columns: ("If you held for", "Worst case, a year†"), rows: [("5 years", 32, "+10.4%†", .green), ("3 years", 19, "+6.1%†", .mid), ("1 year", -48, "-15.8%†", .red)])
                .padding(.top, 17) // Gap: 17 between the cards, no spacing token
            ResearchBody([("Nobody who stayed 5 years ever lost money or lagged the index†. Hold for only 1 year and it’s more of a coin toss, though one with decent odds.", false)])
                .padding(.top, 24) // Gap: 24 under the card, no spacing token
            ResearchQuestion("What is a rolling return?")
                .padding(.top, 24) // Gap: 24 under the lines, no spacing token
        }
    }

    /// 541:11505 …: "How bumpy is the ride?": the share of the market's moves it takes, and its 3-year measures
    private var ride: some View {
        VStack(alignment: .leading, spacing: 0) {
            ResearchDivider()
                .padding(.top, 60) // Gap: 60 under the pill, no spacing token
            ResearchHeading("How bumpy is the ride?")
                .padding(.top, 37) // Gap: 37 under the rule, no spacing token
            ResearchNote("Risk score 67†")
                .padding(.top, 28) // Gap: 28 under the heading, no spacing token
            ResearchBody([("This is the fund with airbags. When the market drops ₹100, it has typically dropped about ", false), ("₹64†", true), (". The catch: when the market gains ₹100, it gains only about ₹72†.", false)])
                .padding(.top, 12) // Gap: 12 under the note, no spacing token
            gaugesCard
                .padding(.top, 24) // Gap: 24 under the lines, no spacing token
            measuresCard
                .padding(.top, 17) // Gap: 17 between the cards, no spacing token
            ResearchCaption("Fund standard deviation, beta and Sharpe are from the Oct 2026 factsheet. The category average takes 94%† of index losses.")
                .padding(.top, 13) // Gap: 13 under the card, no spacing token
            ResearchQuestion("Why does it fall less than the market?")
                .padding(.top, 22) // Gap: 22 under the caption, no spacing token
        }
    }

    /// 541:11510: "Share of market moves it takes†": two gauges, of the index's losses and of its gains
    private var gaugesCard: some View {
        ArticleCard(height: 314) {
            ZStack(alignment: .topLeading) {
                ResearchCardTitle("Share of market moves it takes†")
                    .offset(x: 13, y: 13)
                gauge("64%† /", "of index losses", art: "MFResearchGaugeLosses", top: 52, figureX: 126, wordsX: 207)
                gauge("72%† /", "of index gains", art: "MFResearchGaugeGains", top: 186, figureX: 132, wordsX: 211)
            }
        }
    }

    private func gauge(_ figure: String, _ words: String, art: String, top: CGFloat, figureX: CGFloat, wordsX: CGFloat) -> some View {
        ZStack(alignment: .topLeading) {
            // Gap: Md 23/29 has no text style
            GapText(figure, family: .walsheim, medium: true, size: 23, lineHeight: 29, color: ResearchInk.body)
                .fixedSize()
                .offset(x: figureX, y: top)
            // Gap: Rg 17/23 in black 40% has no text style
            GapText(words, family: .walsheim, medium: false, size: 17, lineHeight: 23, color: ResearchInk.tick)
                .fixedSize()
                .offset(x: wordsX, y: top + 5)
            Image(art)
                .offset(x: 17, y: top + 36)
            HStack(spacing: 0) {
                ForEach(Array(["0%", "20%", "40%", "60%", "80%", "100%"].enumerated()), id: \.offset) { place, tick in
                    if place > 0 { Spacer(minLength: 0) }
                    ResearchTick(tick)
                }
            }
            .frame(width: 300)
            .offset(x: 17, y: top + 95)
        }
    }

    /// 541:11538: the 3-year measures, the fund's against the index's
    private var measuresCard: some View {
        ArticleCard(height: 262) {
            ZStack(alignment: .topLeading) {
                ResearchHead("3-year measure").offset(x: 17, y: 15)
                ResearchHead("Fund").offset(x: 186, y: 15)
                ResearchHead("Index").offset(x: 262, y: 15)
                ResearchRule().frame(width: 334).offset(y: 51)
                ForEach(Array([("Swing, % a year", "10.06%", "14.5%†"), ("Beta", "0.60", "1.00"), ("Sharpe ratio", "0.59", "0.36†"), ("Upside capture", "72%†", "100%"), ("Downside capture", "64%†", "100%")].enumerated()), id: \.offset) { place, row in
                    let y = 66 + CGFloat(place) * 40
                    ResearchCaption(row.0).fixedSize().offset(x: 19, y: y)
                    ResearchFigure(row.1, medium: false).offset(x: 186, y: y)
                    ResearchFigure(row.2, medium: false).offset(x: 262, y: y)
                }
            }
        }
    }

    /// 541:11562 …: "What’s in the basket?": its asset mix, and the big names it skips
    private var basket: some View {
        VStack(alignment: .leading, spacing: 0) {
            ResearchDivider()
                .padding(.top, 60) // Gap: 60 under the pill, no spacing token
            ResearchHeading("What’s in the basket?")
                .padding(.top, 37) // Gap: 37 under the rule, no spacing token
            ResearchNote("A quarter sits outside Indian shares")
                .padding(.top, 28) // Gap: 28 under the heading, no spacing token
            ResearchBody([("The main course is big, profitable, slightly unfashionable Indian companies: banks, IT, power, tobacco. On the side: Google, Netflix, Amazon and Microsoft, plus a cash cushion.", false)])
                .padding(.top, 12) // Gap: 12 under the note, no spacing token
            ResearchTable(columns: ("Asset", "% of fund, Oct 2026"), rows: [("Indian shares", 61, "75.25%", .green), ("US shares", 8, "10.07%", .mid), ("Cash and debt", 6, "7.44%", .pale), ("REITs", 5, "5.90%", .pale), ("Arbitrage", 2, "1.34%", .ochre)])
                .padding(.top, 24) // Gap: 24 under the lines, no spacing token
            ResearchBody([("It also skips some of the biggest names in the index†.", false)])
                .padding(.top, 28) // Gap: 28 under the card, no spacing token
            ResearchTable(columns: ("Stock", "Gap to index weight†"), rows: [("Reliance Industries", 61, "-5.6†", .red), ("Larsen & Toubro", 32, "-2.9†", .paleRed), ("State Bank of India", 26, "-2.4†", .paleRed), ("Hindustan Unilever", 21, "-1.9†", .paleRed)])
                .padding(.top, 24) // Gap: 24 under the lines, no spacing token
            ResearchCaption("Asset mix from the Oct 2026 factsheet. Turnover is a sleepy 20% a year: the average stock stays about 5 years†.")
                .padding(.top, 13) // Gap: 13 under the card, no spacing token
            ResearchQuestion("What changed last month?")
                .padding(.top, 22) // Gap: 22 under the caption, no spacing token
        }
    }

    /// 541:11607 …: "Heroes and zeros": where its edge over the index came from
    private var heroes: some View {
        VStack(alignment: .leading, spacing: 0) {
            ResearchDivider()
                .padding(.top, 60) // Gap: 60 under the pill, no spacing token
            ResearchHeading("Heroes and zeros")
                .padding(.top, 37) // Gap: 37 under the rule, no spacing token
            ResearchNote("Attribution score 71†")
                .padding(.top, 28) // Gap: 28 under the heading, no spacing token
            ResearchBody([("Google was the MVP, Coal India the benchwarmer. Over 3 years the fund beat the NIFTY 500 TRI by ", false), ("2.15 points", true), (" a year, mostly by choosing where to be†.", false)])
                .padding(.top, 12) // Gap: 12 under the note, no spacing token
            ResearchColumns(
                title: "Where the edge came from†", height: 292, plotTop: 94, step: 65, ticks: ["2", "1", "0"], zero: 224, unit: 65,
                bars: [(0.15, "+0.15†", .outlined), (0.40, "+0.40†", .outlined), (1.60, "+1.60†", .outlined), (2.15, "+2.15", .green)],
                lefts: [15, 94, 173, 252], labels: ["Both together", "Stock picking", "Where it invested", "Total edge"],
                labelTop: 239, axisAt: nil
            )
            .padding(.top, 24) // Gap: 24 under the lines, no spacing token
            ResearchCaption("Points a year over 3 years. Fund 12.42% vs index 10.27% a year (factsheet).")
                .padding(.top, 13) // Gap: 13 under the card, no spacing token
            ResearchQuestion("What is an Allocator?")
                .padding(.top, 22) // Gap: 22 under the caption, no spacing token
        }
    }

    /// 541:11636 …: "Meet the brains": who runs it, and since when
    private var brains: some View {
        VStack(alignment: .leading, spacing: 0) {
            ResearchDivider()
                .padding(.top, 60) // Gap: 60 under the pill, no spacing token
            ResearchHeading("Meet the brains")
                .padding(.top, 37) // Gap: 37 under the rule, no spacing token
            ResearchNote("13 years, same captain")
                .padding(.top, 28) // Gap: 28 under the heading, no spacing token
            ResearchBody([("CIO Rajeev Thakkar has run it since day one, with a home-grown bench behind him. They let winners run brilliantly, but hold on to losers a bit too long†.", false)])
                .padding(.top, 12) // Gap: 12 under the note, no spacing token
            ArticleCard(height: 228) {
                ZStack(alignment: .topLeading) {
                    ResearchCardTitle("Who joined when").offset(x: 13, y: 13)
                    Image("MFResearchTimeline").offset(x: 17, y: 66)
                    ForEach(Array([("May 2013", 91.0), ("May 2022", 167.5), ("Sep 2025", 243.5)].enumerated()), id: \.offset) { _, date in
                        ResearchAxisLabel(date.0)
                            .frame(width: 80)
                            .offset(x: date.1 - 40, y: 44)
                    }
                    ForEach(Array([("Thakkar, Onkar", 47.0, 157.0), ("Tarachandani", 127, 189), ("Mehta", 225, 157)].enumerated()), id: \.offset) { _, name in
                        // Gap: Lb1 on its 21 pt line, in the unbound #222222
                        GapText(name.0, family: .walsheim, medium: false, size: 13, lineHeight: 21, color: ResearchInk.name)
                            .fixedSize()
                            .offset(x: name.1, y: name.2)
                    }
                }
            }
            .padding(.top, 24) // Gap: 24 under the lines, no spacing token
            ResearchCaption("Timeline is not to scale. Oct 2026 factsheet and PPFAS profiles. No stock goes above 10%, and the biggest is 7.49%.")
                .padding(.top, 13) // Gap: 13 under the card, no spacing token
            ResearchQuestion("What happens if the CIO leaves?")
                .padding(.top, 22) // Gap: 22 under the caption, no spacing token
        }
    }

    /// 541:11667 …: "The face-off": where its rivals' scores land, their scores, and their costs
    private var faceOff: some View {
        VStack(alignment: .leading, spacing: 0) {
            ResearchDivider()
                .padding(.top, 60) // Gap: 60 under the pill, no spacing token
            ResearchHeading("The face-off")
                .padding(.top, 37) // Gap: 37 under the rule, no spacing token
            ResearchNote("Silver medal among 5 rivals†")
                .padding(.top, 28) // Gap: 28 under the heading, no spacing token
            ResearchBody([("It’s the calmest and the cheapest of its closest rivals, but not the top performer lately†.", false)])
                .padding(.top, 12) // Gap: 12 under the note, no spacing token
            ArticleCard(height: 254) {
                ZStack(alignment: .topLeading) {
                    ResearchCardTitle("Where each rival’s score lands†").offset(x: 13, y: 13)
                    Image("MFResearchScoreZones").offset(x: 17, y: 50)
                    ResearchFigure("Parag Parikh 73†", medium: true)
                        .frame(width: 140)
                        .offset(x: 192 - 70, y: 49)
                    ResearchAxisLabel("Review").offset(x: 26, y: 173)
                    ResearchAxisLabel("Hold").offset(x: 128, y: 154)
                    ResearchAxisLabel("Recommend").offset(x: 229, y: 136)
                    ResearchSmall("Each dot is a fund and the ring is Parag Parikh. Recommend here includes “Recommend, watch”†.")
                        .frame(width: 300, alignment: .leading)
                        .offset(x: 17, y: 198)
                }
            }
            .padding(.top, 24) // Gap: 24 under the lines, no spacing token
            ResearchTable(
                columns: ("Flexi cap fund", "Our score†"),
                rows: [("HDFC", 48, "78†", .green), ("Parag Parikh", 45, "73†", .mid), ("Franklin India", 42, "69†", .mid), ("Kotak", 38, "63†", .amber), ("UTI", 32, "52†", .salmon)],
                starred: 1
            )
            .padding(.top, 17) // Gap: 17 between the cards, no spacing token
            ResearchColumns(
                title: "Cost a year (TER, %), Direct Plans", height: 295, plotTop: 77, step: 75, ticks: ["1.0", "0.5", "0"], zero: 227, unit: 150,
                bars: [(0.53, "0.53", .green), (0.62, "0.62", .outlined), (0.74, "0.74", .outlined), (0.88, "0.88†", .outlined), (0.95, "0.95†", .outlined)],
                lefts: [8, 67, 126, 185, 244], labels: ["Parag\nParikh", "Kotak", "HDFC", "UTI", "Franklin\nIndia"],
                labelTop: 242, axisAt: nil, labelWidth: 57
            )
            .padding(.top, 17) // Gap: 17 between the cards, no spacing token
            ResearchBody([("On ₹10 lakh growing at 12% a year before costs, paying 0.53% instead of 0.72% leaves you about ", false), ("₹50,000 richer", true), (" after 10 years.", false)])
                .padding(.top, 24) // Gap: 24 under the card, no spacing token
            ResearchQuestion("How do their returns compare?")
                .padding(.top, 24) // Gap: 24 under the lines, no spacing token
        }
    }

    /// 541:11739 …: "Our read": the questions it leaves, the small print, and the way to the portfolio
    private var ourRead: some View {
        VStack(alignment: .leading, spacing: 0) {
            ResearchDivider()
                .padding(.top, 60) // Gap: 60 under the pill, no spacing token
            ResearchHeading("Our read")
                .padding(.top, 43) // Gap: 43 under the rule, no spacing token
            // 541:11740. Gap: Reckless Medium 35/43 in the unbound #33302D has no text style
            GapText("Our read on the fund", family: .reckless, medium: true, size: 35, lineHeight: 43, color: ResearchInk.read)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 47) // Gap: 47 under the heading, no spacing token
                .accessibilityAddTraits(.isHeader)
            readAnswer("Why is it so calm?", "About a quarter of the fund sits in things that don’t move with Indian shares: US stocks (10%), REITs (6%) and cash, debt and arbitrage (9%). That cushions crashes, and it’s also why the fund lags in sharp rallies.")
                .padding(.top, 27) // Gap: 27 under the title, no spacing token
            readAnswer("What is the biggest people risk?", "Succession from the CIO, and PPFAS has been building a bench from within. The one habit we’d like fixed: they held or added to 78%† of big winners, but cut only 44%† of big losers.")
                .padding(.top, 21) // Gap: 21 between the answers, no spacing token
            // 541:11745. Gap: Reckless Regular 19/27 has no text style
            GapText("Prepared by [Firm name]†", family: .reckless, medium: false, size: 19, lineHeight: 27, color: ColorScale.contentSecondary)
                .fixedSize()
                .padding(.top, 15) // Gap: 15 under the answer, no spacing token
            readAnswer("What would change our view?", "A named manager leaving or joining, a score drop of 10 or more points, or a fall of 15% or more in a month. Today the score is down 1 point† (74† to 73†), with 8 points† of headroom before a downgrade to Hold.")
                .padding(.top, 48) // Gap: 48 under the byline, no spacing token
            readAnswer("What about tax and exit loads?", "Held over 1 year, the first ₹1.25 lakh of gains each financial year is tax-free and the rest is taxed at 12.5%. Sold within 1 year, the whole gain is taxed at 20%. The exit load is 2% within 1 year, 1% in year 2, then nil. Check current rules before investing.")
                .padding(.top, 21) // Gap: 21 between the answers, no spacing token
            ResearchSmall("Mutual fund investments are subject to market risks. Read all scheme-related documents carefully before investing. Past performance may or may not be sustained in future and is not a guarantee of future returns. Returns over 1 year are compounded annualised (CAGR); SIP returns are XIRR. Figures are for the Direct Plan, Growth option, before tax and exit loads. The scheme’s SEBI riskometer is “Very High”. Our scores and labels are opinions, not guarantees, and not personalised advice.")
                .padding(.top, 32) // Gap: 32 under the last answer, no spacing token
            ResearchSmall("Sources: PPFAS Oct and Sep 2026 factsheets, fund manager profiles and investment process; HDFC, Kotak and UTI fund pages. † marks sample values.")
                .padding(.top, 12) // Gap: 12 under the small print, no spacing token
            portfolioPill
                .padding(.top, 60) // Gap: 60 under the sources, no spacing token
        }
    }

    /// A question of "Our read" (Md 19/27 in black) over its answer (Rg 19/27 in the secondary ink)
    private func readAnswer(_ question: String, _ answer: String) -> some View {
        VStack(alignment: .leading, spacing: 15) { // Gap: 15 under the question, no spacing token
            // Gap: Md 19/27 in black; H5's line is 27, but its colour is the primary ink
            GapText(question, family: .walsheim, medium: true, size: 19, lineHeight: 27, color: ResearchInk.black)
                .fixedSize(horizontal: false, vertical: true)
            // Gap: Rg 19/27 (P2's line is 29)
            GapText(answer, family: .walsheim, medium: false, size: 19, lineHeight: 27, color: ColorScale.contentSecondary)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    /// 541:11752: "How this affects my portfolio?", a dark pill 321 × 53 with a chart's mark before the words and
    /// a round arrow after them
    private var portfolioPill: some View {
        Button {
            Haptics.tap()
        } label: {
            HStack(spacing: 7) { // Gap: 7 from the mark to the words, no spacing token
                Image(systemName: "chart.bar")
                    .font(.system(size: 17, weight: .regular)) // ds-lint-ignore: no_hand_set_type
                    .foregroundStyle(ColorScale.contentOnColor)
                    .frame(width: 25, height: 23)
                    .accessibilityHidden(true)
                // Gap: Rg 17/23 (P3's line is 25)
                GapText("How this affects my portfolio?", family: .walsheim, medium: false, size: 17, lineHeight: 23, color: ColorScale.contentOnColor)
                    .fixedSize()
                Spacer(minLength: 0)
                Image("MFResearchArrow")
                    .accessibilityHidden(true)
            }
            .padding(.horizontal, 32) // Gap: 32 inside the pill (15 and the 17 to its row), no spacing token
            .frame(width: 321, height: 53)
            .background(Capsule().fill(ResearchInk.pill))
            .overlay(Capsule().strokeBorder(Color.black.opacity(0.05), lineWidth: 2)) // Gap: a 2 pt edge at black 5%, not the hairline
            .shadow(color: Color.black.opacity(0.03), radius: 15, x: 0, y: 3) // Gap: 0 3 30 at 3%, not a Shadow style. ds-lint-ignore: no_raw_shadow
        }
        .buttonStyle(.plain)
        .frame(maxWidth: .infinity)
    }
}

// MARK: - The article's parts

/// The article's own colours, none of which has a token but the ones named
enum ResearchInk {
    static let body = Color(hex: 0x212121) // Gap: #212121, the article's lines, is unbound
    static let note = Color(hex: 0x5C4261) // Gap: accent-lavender/800 has no semantic token
    static let noteMark = Color(hex: 0x74527B) // Gap: accent-lavender/700 has no semantic token
    static let up = Color(hex: 0x00A800) // Gap: utility-green/500 has no semantic token
    static let down = Color(hex: 0xF0453A) // Gap: utility-red/500 has no semantic token
    static let figure = Color.black.opacity(0.9) // Gap: black 90%, a figure, is unbound
    static let axis = Color.black.opacity(0.6) // Gap: black 60%, a chart's label, is unbound
    static let tick = Color.black.opacity(0.4) // Gap: black 40%, a chart's tick, is unbound
    static let grid = Color.black.opacity(0.05) // Gap: black 5%, a chart's grid, is unbound
    static let rule = Color.black.opacity(0.09) // Gap: black 9%, a table's rule, is unbound
    static let divider = Color(hex: 0x8D8888) // Gap: #8D8888, the rule between sections, is unbound
    static let name = Color(hex: 0x222222) // Gap: #222222, a manager's name, is unbound
    static let read = Color(hex: 0x33302D) // Gap: #33302D, "Our read on the fund", is unbound
    static let black = Color.black // Gap: #000000, a question of "Our read", is unbound
    static let pill = Color(hex: 0x2C2825) // Gap: ivory/900 has no semantic token
    static let worthLabel = Color(hex: 0x4F4F4F) // Gap: #4F4F4F, a worth card's name, is unbound
    static let cardShadow = Color.black.opacity(0.05) // Gap: black 5%, a card's shadow, is Shadow/1's colour
}

/// A bar's colour in the article's charts and tables
enum ResearchBar {
    case green, mid, pale, blue, outlined, red, paleRed, ochre, amber, salmon

    var fill: Color {
        switch self {
        case .green: Color(hex: 0x3FD519) // Gap: utility-green/400 has no semantic token
        case .mid: Color(hex: 0x7CE469) // Gap: #7CE469, a bar, is unbound
        case .pale: Color(hex: 0xC6F8BD) // Gap: #C6F8BD, a bar, is unbound
        case .blue: Color(hex: 0x0D6DDC) // Gap: #0D6DDC, a bar, is unbound
        case .outlined: ColorScale.surfaceWidget
        case .red: Color(hex: 0xFF6E5F) // Gap: #FF6E5F, a bar, is unbound
        case .paleRed: Color(hex: 0xFFA99C) // Gap: #FFA99C, a bar, is unbound
        case .ochre: Color(hex: 0xDBD213) // Gap: #DBD213, a bar, is unbound
        case .amber: Color(hex: 0xF6D38A) // Gap: #F6D38A, a bar, is unbound
        case .salmon: Color(hex: 0xF4A593) // Gap: #F4A593, a bar, is unbound
        }
    }
}

/// 541:11353: a note: a thumb up in lavender and a few words in Md 17/23
private struct ResearchNote: View {
    let words: String
    init(_ words: String) { self.words = words }

    var body: some View {
        HStack(spacing: 5) { // Gap: 5 from the mark to the words, no spacing token
            Image(systemName: "hand.thumbsup.fill")
                .font(.system(size: 15, weight: .regular)) // ds-lint-ignore: no_hand_set_type
                .foregroundStyle(ResearchInk.noteMark)
                .frame(width: 20, height: 23)
                .accessibilityHidden(true)
            // Gap: H6 in accent-lavender/800, which has no content token
            GapText(words, family: .walsheim, medium: true, size: 17, lineHeight: 23, color: ResearchInk.note)
                .fixedSize()
        }
        .frame(height: 24, alignment: .top)
        .accessibilityElement(children: .combine)
    }
}

/// A paragraph of the article, Rg 19/27 in #212121, with some of its words in green
private struct ResearchBody: View {
    let parts: [(String, Bool)]
    init(_ parts: [(String, Bool)]) { self.parts = parts }

    private static let spec = TextStyleSpec(family: FoundationTokens.fontFamilyGtWalsheim, weight: FoundationTokens.fontWeightGtwalsheimRegular, size: 19, lineHeight: 27, trackingPercent: 0) // ds-lint-ignore: no_tier1

    var body: some View {
        parts.reduce(Text(verbatim: "")) { text, part in // ds-lint-ignore: no_raw_text
            text + Text(verbatim: part.0).foregroundColor(part.1 ? ResearchInk.up : ResearchInk.body) // ds-lint-ignore: no_raw_text
        }
        .modifier(DsTextStyle(spec: Self.spec))
        .frame(width: 334, alignment: .leading)
        .fixedSize(horizontal: false, vertical: true)
    }
}

/// A line on where the figures are from: Rg 15/21 in the secondary ink
private struct ResearchCaption: View {
    let words: String
    init(_ words: String) { self.words = words }

    var body: some View {
        // Gap: P4 on its 21 pt line (the token's line is 23)
        GapText(words, family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentSecondary)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// Small print: Rg 13/21 in the tertiary ink
private struct ResearchSmall: View {
    let words: String
    init(_ words: String) { self.words = words }

    var body: some View {
        // Gap: Lb1 on its 21 pt line (the token's line is 17)
        GapText(words, family: .walsheim, medium: false, size: 13, lineHeight: 21, color: ColorScale.contentTertiary)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// A section's heading: Reckless Regular 53/51
private struct ResearchHeading: View {
    let words: String
    init(_ words: String) { self.words = words }

    var body: some View {
        // Gap: Reckless Regular 53/51 has no text style
        GapText(words, family: .reckless, medium: false, size: 53, lineHeight: 51, color: ColorScale.contentPrimary)
            .frame(width: 334, alignment: .leading)
            .fixedSize(horizontal: false, vertical: true)
            .accessibilityAddTraits(.isHeader)
    }
}

/// 541:11380: a question, in a white pill 328 across with a fine edge, its words in the middle
private struct ResearchQuestion: View {
    let words: String
    init(_ words: String) { self.words = words }

    var body: some View {
        Button {
            Haptics.tap()
        } label: {
            Surface(surface: .surfaceWidget, shape: .capsule, border: .borderDefault, shadow: .none) {
                ResearchCaption(words)
                    .fixedSize()
                    .frame(width: 328)
                    .padding(.vertical, SpacingScale.spaceMdLg)
            }
            .shadow(color: Color.black.opacity(0.03), radius: 15, x: 0, y: 3) // Gap: 0 3 30 at 3%, not a Shadow style. ds-lint-ignore: no_raw_shadow
        }
        .buttonStyle(.plain)
        .padding(.leading, 10) // Gap: the pill is 27 in, 10 further than the article's lines; no spacing token
    }
}

/// The rule between sections, 334 across in #8D8888
private struct ResearchDivider: View {
    var body: some View {
        ResearchInk.divider
            .frame(width: 334, height: 1) // Gap: a 1 pt rule, not the hairline
            .accessibilityHidden(true)
    }
}

/// The rule under a table's heads, the card's width in black 9%
private struct ResearchRule: View {
    var body: some View {
        ResearchInk.rule
            .frame(height: 1) // Gap: a 1 pt rule, not the hairline
            .accessibilityHidden(true)
    }
}

/// A card of the article: white, rounded 13, with a soft shadow, 334 across
private struct ArticleCard<Content: View>: View {
    let height: CGFloat?
    @ViewBuilder let content: () -> Content

    var body: some View {
        content()
            .frame(width: 334, height: height, alignment: .topLeading)
            .background(
                RoundedRectangle(cornerRadius: 13, style: .continuous) // Gap: radius 13 has no radius token
                    .fill(ColorScale.surfaceWidget)
                    .shadow(color: ResearchInk.cardShadow, radius: 50, x: 0, y: 4) // Gap: Shadow/1 without its spread. ds-lint-ignore: no_raw_shadow
            )
            .clipShape(RoundedRectangle(cornerRadius: 13, style: .continuous)) // Gap: radius 13 has no radius token
    }
}

/// A card's title: Rg 17/23 in the secondary ink
private struct ResearchCardTitle: View {
    let words: String
    init(_ words: String) { self.words = words }

    var body: some View {
        // Gap: Rg 17/23 (P3's line is 25)
        GapText(words, family: .walsheim, medium: false, size: 17, lineHeight: 23, color: ColorScale.contentSecondary)
            .fixedSize()
    }
}

/// A table's head: Md 15/21 in black 90%
private struct ResearchHead: View {
    let words: String
    init(_ words: String) { self.words = words }

    var body: some View {
        // Gap: Md 15/21 has no text style
        GapText(words, family: .walsheim, medium: true, size: 15, lineHeight: 21, color: ResearchInk.figure)
            .fixedSize()
    }
}

/// A figure: Rg or Md 15/21 at 3% tracking in black 90%
private struct ResearchFigure: View {
    let words: String
    let medium: Bool
    init(_ words: String, medium: Bool) { self.words = words; self.medium = medium }

    var body: some View {
        // Gap: 15/21 at 3% tracking has no text style
        GapText(words, family: .walsheim, medium: medium, size: 15, lineHeight: 21, trackingPercent: 3, color: ResearchInk.figure)
            .fixedSize()
    }
}

/// A chart's label: Rg 12/17 at 7% tracking in black 60%
private struct ResearchAxisLabel: View {
    let words: String
    init(_ words: String) { self.words = words }

    var body: some View {
        // Gap: Rg 12/17 at 7% tracking has no text style
        GapText(words, family: .walsheim, medium: false, size: 12, lineHeight: 17, trackingPercent: 7, color: ResearchInk.axis)
            .multilineTextAlignment(.center)
            .fixedSize()
    }
}

/// A chart's tick: Rg 12/17 at 7% tracking in black 40%
private struct ResearchTick: View {
    let words: String
    init(_ words: String) { self.words = words }

    var body: some View {
        // Gap: Rg 12/17 at 7% tracking has no text style
        GapText(words, family: .walsheim, medium: false, size: 12, lineHeight: 17, trackingPercent: 7, color: ResearchInk.tick)
            .fixedSize()
    }
}

/// 541:11422, 541:11430: "Good fit if you…" with a green thumb up, or "Skip it if you…" with a red thumb down
private struct ResearchMark: View {
    let good: Bool

    var body: some View {
        HStack(spacing: 5) { // Gap: 5 from the mark to the words, no spacing token
            Image(systemName: good ? "hand.thumbsup.fill" : "hand.thumbsdown.fill")
                .font(.system(size: 13, weight: .regular)) // ds-lint-ignore: no_hand_set_type
                .foregroundStyle(good ? ResearchInk.up : ResearchInk.down)
                .frame(width: 15, height: 19)
            // Gap: Rg 13/21 in a utility colour, which has no text style
            GapText(good ? "Good fit if you…" : "Skip it if you…", family: .walsheim, medium: false, size: 13, lineHeight: 21, color: good ? ResearchInk.up : ResearchInk.down)
                .fixedSize()
        }
        .frame(height: 21)
        .accessibilityElement(children: .combine)
    }
}

/// A table card (541:11402 …): two heads, a rule, and a row every 40 with its name, a bar 15 tall from 172 in
/// (`width` long; less than nothing goes to the leading side) and its figure 11 after the bar's end
private struct ResearchTable: View {
    let columns: (String, String)
    let rows: [(name: String, width: CGFloat, figure: String, bar: ResearchBar)]
    /// The row with a star before its name
    var starred: Int? = nil

    var body: some View {
        ArticleCard(height: 51 + CGFloat(rows.count) * 40 + 11) {
            ZStack(alignment: .topLeading) {
                ResearchHead(columns.0).offset(x: 17, y: 15)
                ResearchHead(columns.1).offset(x: 172, y: 15)
                ResearchRule().frame(width: 334).offset(y: 51)
                ForEach(Array(rows.enumerated()), id: \.offset) { place, row in
                    let y = 66 + CGFloat(place) * 40
                    if place == starred {
                        Image("MFResearchStar").offset(x: 20.8, y: y + 2.2)
                    }
                    ResearchCaption(row.name).fixedSize().offset(x: place == starred ? 40 : 19, y: y)
                    Rectangle()
                        .fill(row.bar.fill)
                        .frame(width: abs(row.width), height: 15)
                        .offset(x: row.width < 0 ? 172 + row.width : 172, y: y + 3)
                    ResearchFigure(row.figure, medium: false)
                        .offset(x: 172 + max(row.width, 0) + 11, y: y)
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(columns.0), \(columns.1): " + rows.map { "\($0.name) \($0.figure)" }.joined(separator: ", "))
    }
}

/// A card with bars standing on a grid (541:11358, 541:11612, 541:11712): its title, lines across `step` apart
/// from `plotTop` with their ticks at the trailing side, a bar for each figure from the zero line, `unit` points
/// to one of the chart's units (going under the line for less than nothing), its figure over it, and a label
/// under each
private struct ResearchColumns: View {
    let title: String?
    let height: CGFloat
    let plotTop: CGFloat
    let step: CGFloat
    let ticks: [String]
    let zero: CGFloat
    let unit: CGFloat
    let bars: [(value: Double, figure: String, bar: ResearchBar)]
    let lefts: [CGFloat]
    let labels: [String]
    let labelTop: CGFloat
    /// Where the line over the labels is, where there is one
    let axisAt: CGFloat?
    var labelWidth: CGFloat = 75

    var body: some View {
        ArticleCard(height: height) {
            ZStack(alignment: .topLeading) {
                if let title {
                    ResearchCardTitle(title).offset(x: 13, y: 13)
                }
                ForEach(Array(ticks.enumerated()), id: \.offset) { place, tick in
                    let y = plotTop + CGFloat(place) * step
                    ResearchInk.grid
                        .frame(width: 300, height: 1) // Gap: a 1 pt grid line, not the hairline
                        .offset(x: -5, y: y - 0.5)
                    ResearchTick(tick)
                        .frame(width: 24)
                        .offset(x: 303.5, y: y - 9)
                }
                if let axisAt {
                    ColorScale.borderDefault
                        .frame(width: 338, height: 1) // Gap: a 1 pt line, not the hairline
                        .offset(x: -5, y: axisAt - 0.5)
                }
                ForEach(Array(bars.enumerated()), id: \.offset) { place, bar in
                    let tall = CGFloat(abs(bar.value)) * unit
                    let top = bar.value < 0 ? zero : zero - tall
                    Rectangle()
                        .fill(bar.bar.fill)
                        .overlay(Rectangle().strokeBorder(bar.bar == .outlined ? ResearchInk.divider : .clear, lineWidth: 1)) // Gap: a 1 pt edge, not the hairline
                        .frame(width: 43, height: max(tall, 1))
                        .offset(x: lefts[place], y: top)
                    ResearchFigure(bar.figure, medium: true)
                        .frame(width: 70)
                        .offset(x: lefts[place] + 21.5 - 35, y: bar.value < 0 ? zero + tall + 3 : top - 24)
                    ResearchAxisLabel(labels[place])
                        .frame(width: labelWidth)
                        .offset(x: lefts[place] + 21.5 - labelWidth / 2, y: labelTop)
                }
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel((title ?? "") + " " + zip(labels, bars).map { "\($0.0.replacingOccurrences(of: "\n", with: " ")) \($0.1.figure)" }.joined(separator: ", "))
    }
}

/// 541:11446: what ₹1 lakh became: the fund's card, on a ground of light, and the index's, on dots, side by side
private struct ResearchWorth: View {
    private static let fundGround = Color(hex: 0xECE7E4) // Gap: #ECE7E4, the fund's card, is unbound
    private static let fundEdge = Color(hex: 0xE6E3D2) // Gap: #E6E3D2, its edge, is unbound
    private static let indexGround = Color(hex: 0xFCFCFB) // Gap: #FCFCFB, the index's card, is unbound
    private static let indexEdge = Color(hex: 0xE7E6E3) // Gap: #E7E6E3, its edge, is unbound
    private static let fundFigure = Color(hex: 0x111111) // Gap: #111111, the fund's figure, is unbound
    private static let indexFigure = Color(hex: 0xD2D1CF) // Gap: #D2D1CF, the index's figure, is unbound

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 12) { // Gap: 12 between the cards, no spacing token
                card(name: "Parag Parikh Flexi Cap", nameTop: 11.38, figure: "₹4.67L", figureInk: Self.fundFigure, ground: Self.fundGround, edge: Self.fundEdge) {
                    Image("MFResearchRays")
                        .frame(width: 185.962, height: 263.341, alignment: .topLeading)
                        .offset(y: -37.44)
                }
                card(name: "NIFTY 500 TRI", nameTop: 42.38, figure: "₹3.25L", figureInk: Self.indexFigure, ground: Self.indexGround, edge: Self.indexEdge) {
                    Image("MFResearchDots")
                }
            }
            ResearchCaption("What ₹1 lakh invested 10 years ago is worth today (L = lakh).")
                .frame(width: 334, alignment: .leading)
                .padding(.top, 13) // Gap: 13 under the cards, no spacing token
        }
    }

    private func card<Ground: View>(name: String, nameTop: CGFloat, figure: String, figureInk: Color, ground: Color, edge: Color, @ViewBuilder art: () -> Ground) -> some View {
        ZStack(alignment: .topLeading) {
            ground
            art()
            // Gap: Lb1 on its 21 pt line, in the unbound #4F4F4F
            GapText(name, family: .walsheim, medium: false, size: 13, lineHeight: 21, color: ResearchInk.worthLabel)
                .frame(width: 131, alignment: .leading)
                .fixedSize(horizontal: false, vertical: true)
                .offset(x: 14.38, y: nameTop)
            // Gap: Rg 34/40 has no text style
            GapText(figure, family: .walsheim, medium: false, size: 34, lineHeight: 40, color: figureInk)
                .fixedSize()
                .offset(x: 13.38, y: 175.38)
        }
        .frame(width: 161, height: 225.899, alignment: .topLeading)
        .clipShape(RoundedRectangle(cornerRadius: 7.488, style: .continuous)) // Gap: radius 7.49 has no radius token
        .overlay(RoundedRectangle(cornerRadius: 7.488, style: .continuous).strokeBorder(edge, lineWidth: 0.624)) // Gap: a 0.62 pt edge, not the hairline
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(name): \(figure)")
    }
}

#Preview {
    ScrollView {
        FundResearch()
            .padding(SpacingScale.spaceMd)
    }
}
