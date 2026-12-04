import SwiftUI

/// Figma "iPhone 14 Plus - 561" (137:28193, file `sub7vIn6sMBlHb4SIWHyek`): the mutual funds page under its
/// "Portfolio" tab. "Mutual funds portfolio" over a card of what is held (what it is worth against what was put
/// in, as a chart; the stretches it can be over; its worth, what was put in and the gain), then "12 Funds": the
/// kinds of fund as chips, and the funds held in a card, each with what it is worth and how that has moved.
///
/// It is the page only: the bar with the back button and the tabs, the wash at the foot and the advisor's pill
/// are the mutual funds page's own (`MutualFundsHomeV2View`), and stay as the tab changes.
///
/// The chart changes over with the stretch chosen and can be read with a finger (`PortfolioSummary`). A tap on a
/// fund opens what is held of it (232:18617, `MutualFundInvestmentView`). The chips and "RETURNS" do not respond
/// yet.
///
/// Every figure is the frame's own, as written: it says "12 Funds" over the eight it draws, and their worth does
/// not add up to the card's.
struct MutualFundPortfolioView: View {
    /// A fund held, as the frame writes it (241:5646)
    struct Holding: Identifiable {
        /// Its name as the frame writes it, a line break where the frame's has one
        let written: String
        /// The fund house as listed, for its logo: "Nippon India Mutual Fund"
        let house: String
        /// "Direct • Equity • Large cap"
        let kind: String
        /// What is held of it, as written: "Rs4,12,118"
        let worth: String
        /// How that has moved, in percent, and whether it is up
        let moved: Double
        let up: Bool
        /// Its rating out of five
        let score: Double
        /// Its scheme code in the list of active funds, where the list has it
        var code: Int?

        var id: String { name }

        /// What is held of it, in rupees
        var rupees: Double { Double(worth.filter(\.isNumber)) ?? 0 }
        /// What was put into it: what is held, taken back by how it has moved. (A sample: the frames give a fund
        /// what it is worth and how that has moved, not what was put in.)
        var invested: Double { (rupees / (1 + (up ? moved : -moved) / 100)).rounded() }
        /// What it has gained, or lost
        var returns: Double { rupees - invested }
        var name: String { written.replacingOccurrences(of: "\n", with: " ") }
        var listed: ListedFund? { code.flatMap(MutualFundCatalogue.fund(code:)) }
    }

    /// 241:5645: the eight funds the frame draws
    static let holdings: [Holding] = [
        Holding(written: "Nippon India Large Cap\nFund", house: "Nippon India Mutual Fund", kind: "Direct • Equity • Large cap", worth: "Rs4,12,118", moved: 24.2, up: true, score: 4.4, code: 118632),
        Holding(written: "Motilal Oswal Midcap\nFund", house: "Motilal Oswal Mutual Fund", kind: "Direct • Equity • Mid cap", worth: "Rs2,86,540", moved: 31.6, up: true, score: 4.7),
        Holding(written: "Kotak Nifty Midcap 150\nMomentum 50 Index Fund", house: "Kotak Mahindra Mutual Fund", kind: "Direct • Equity • Mid cap", worth: "Rs1,42,300", moved: 6.8, up: false, score: 4.5),
        Holding(written: "quant Small Cap Fund", house: "quant Mutual Fund", kind: "Direct • Equity • Small cap", worth: "Rs98,760", moved: 11.3, up: false, score: 4.0, code: 120828),
        Holding(written: "ICICI Prudential\nInfrastructure Fund", house: "ICICI Prudential Mutual Fund", kind: "Direct • Equity • Sectoral", worth: "Rs75,430", moved: 18.9, up: true, score: 3.6, code: 120621),
        Holding(written: "Aditya Birla Sun Life Liquid\nFund", house: "Aditya Birla Sun Life Mutual Fund", kind: "Direct • Debt • Liquid", worth: "Rs60,215", moved: 6.9, up: true, score: 3.9, code: 119568),
        Holding(written: "LIC MF Small Cap Fund", house: "LIC Mutual Fund", kind: "Direct • Equity • Small cap", worth: "Rs44,890", moved: 3.4, up: false, score: 2.8, code: 152004),
        Holding(written: "Axis Large Cap Fund", house: "Axis Mutual Fund", kind: "Direct • Equity • Large cap", worth: "Rs32,105", moved: 9.4, up: true, score: 3.3, code: 120465),
    ]

    /// How far under the top of its room the title starts: 90 under the mutual funds homepage's bar, as the frame
    /// has it, and less where there is no bar over it (the app's Portfolio tab)
    var titleTop: CGFloat = 90
    /// The page's ground: the base surface, as the frame has it, or the mutual funds' own where it is one of their
    /// tabs (`MutualFundsHomeV2View.ground`)
    var ground: Color = ColorScale.surfaceBase
    /// A fund of the portfolio's was tapped
    let onOpen: (Holding) -> Void

    /// An amount as the frames write one: "Rs3,42,300", its digits in threes and then twos
    static func rupees(_ amount: Double) -> String {
        var digits = String(Int(abs(amount).rounded()))
        var groups: [String] = []
        if digits.count > 3 {
            groups.append(String(digits.suffix(3)))
            digits.removeLast(3)
            while digits.count > 2 {
                groups.insert(String(digits.suffix(2)), at: 0)
                digits.removeLast(2)
            }
        }
        groups.insert(digits, at: 0)
        return (amount < 0 ? "-Rs" : "Rs") + groups.joined(separator: ",")
    }

    private static let columnInk = Color.black.opacity(0.5) // Gap: black 50%, a list's column names, is unbound

    var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 0) {
                // 237:5290. Gap: Md 35/39 has no text style (H2 is Regular 35/51), and its #212121 is unbound: here
                // in the primary content colour
                GapText("Mutual funds portfolio", family: .walsheim, medium: true, size: 35, lineHeight: 43, color: ColorScale.contentPrimary)
                    .fixedSize()
                    // On the 39 pt line the frame gives it: set on the face's own line and held in the middle of 39, as
                    // the frame holds it
                    .frame(height: 39)
                    .accessibilityAddTraits(.isHeader)
                    .padding(.horizontal, 17) // Gap: 17 from the screen's edges, no spacing token
                    // Gap: under the bar the title starts 91 under the status bar, 21 under the bar; no spacing token
                    .padding(.top, titleTop)
                PortfolioSummary()
                    .padding(.horizontal, SpacingScale.spaceMdLg)
                    .padding(.top, SpacingScale.space5xl)
                // 237:5287, 137:29016
                HStack(alignment: .bottom, spacing: 0) {
                    // Gap: H4 on the 29 pt line this file gives it (the token's line is 35)
                    GapText("12 Funds", family: .walsheim, medium: true, size: 23, lineHeight: 29, color: ColorScale.contentPrimary)
                        .fixedSize()
                        .accessibilityAddTraits(.isHeader)
                    Spacer(minLength: 0)
                    HStack(spacing: 6) { // Gap: 6 from the word to the arrow, no spacing token
                        // Gap: Md 15/21 at 5% tracking, in capitals, has no text style
                        GapText("RETURNS", family: .walsheim, medium: true, size: 15, lineHeight: 21, trackingPercent: 5, color: Self.columnInk)
                            .fixedSize()
                        Image("MFExploreChevronDown")
                            .accessibilityHidden(true)
                    }
                    .accessibilityElement(children: .combine)
                }
                .padding(.leading, SpacingScale.spaceXl)
                .padding(.trailing, 17) // Gap: 17 from the screen's edge, no spacing token
                .padding(.top, 46) // Gap: 46 under the card, no spacing token
                // 237:5069: the kinds of fund, running off the trailing edge; the last is written as the frame writes it
                ScrollView(.horizontal, showsIndicators: false) {
                    Stack(direction: .horizontal, gap: .spaceMd) {
                        ForEach(MutualFundsHomeV2View.kinds, id: \.title) { kind in
                            FundKindChip(title: kind.title == "Technology" ? "Technologi" : kind.title, orb: kind.orb)
                                .accessibilityLabel(kind.title)
                                .accessibilityRemoveTraits(.isButton)
                        }
                    }
                    .padding(.horizontal, 17) // Gap: 17 from the screen's edges, no spacing token
                }
                .scrollClipDisabled()
                .padding(.top, 18) // Gap: 18 under the heading, no spacing token
                // 241:5645
                Surface(surface: .surfaceWidget, radius: .radius23) {
                    VStack(spacing: 33) { // Gap: 33 between the funds, no spacing token
                        ForEach(Self.holdings) { holding in
                            PortfolioHoldingRow(holding: holding) { onOpen(holding) }
                        }
                    }
                    .padding(.horizontal, 17) // Gap: 17 inside the card, no spacing token
                    .padding(.vertical, 19) // Gap: 19 over the first fund and under the last, no spacing token
                }
                .padding(.horizontal, SpacingScale.spaceMdLg)
                .padding(.top, 18) // Gap: 18 under the chips, no spacing token
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            // Room to scroll the card clear of the advisor's pill, or of the app's tabs
            .padding(.bottom, SpacingScale.space10xl)
        }
        .background(ground)
    }
}

/// 237:5291: what is held, 472 tall. On the page's own ground, the chart: what the portfolio is worth, in green,
/// over what was put into it, in grey, with the gain between the two washed green, and how the portfolio has moved
/// over the chosen stretch written at its top. Under the chart the stretches, the chosen one ringed, then three
/// figures with a line between each, and the day they are of.
///
/// The chart is drawn from the frame's own two lines (`PortfolioHistory`), so under "All" it is the frame's. A
/// tap on a stretch moves the ring to it and the chart over to the end of that history: the last month of it,
/// the last six, and so on. The frame draws "All" only: its figure at the top is the frame's, and the other
/// stretches' are worked out from the chart.
///
/// It can be read with a finger, as a fund's chart can (`FundGrowthChart`): a drag across it puts a line through
/// the two lines where the finger is, with a dot on each and, in a pill over the line, what the portfolio was
/// worth that day and the day. The wash then reaches only as far as the finger. A drag up or down is the page's.
private struct PortfolioSummary: View {
    /// A stretch the chart can be over (237:5295)
    enum Stretch: String, CaseIterable {
        case oneMonth = "1M", sixMonths = "6M", oneYear = "1Y", threeYears = "3Y", fiveYears = "5Y", all = "All"

        /// How long it is, in years. The history is six years long.
        var years: Double {
            switch self {
            case .oneMonth: 1.0 / 12
            case .sixMonths: 0.5
            case .oneYear: 1
            case .threeYears: 3
            case .fiveYears: 5
            case .all: PortfolioSummary.span
            }
        }

        /// Where the frame has its middle in the row, 327 across
        var middle: CGFloat {
            switch self {
            case .oneMonth: 20.5
            case .sixMonths: 71
            case .oneYear: 130.5
            case .threeYears: 188
            case .fiveYears: 247
            case .all: 307
            }
        }

        var spoken: String {
            switch self {
            case .oneMonth: "over a month"
            case .sixMonths: "over six months"
            case .oneYear: "over a year"
            case .threeYears: "over three years"
            case .fiveYears: "over five years"
            case .all: "since the start"
            }
        }
    }

    /// The stretch of the history a chart shows: both lines at 199 places across it, and how far up the chart each
    /// place is
    struct Reading {
        /// Heights over the base line, as `PortfolioHistory` has them
        let worth: [Double]
        let invested: [Double]
        /// 0 at the foot of the chart, 1 at its top
        let worthRise: [Double]
        let investedRise: [Double]
        let years: Double

        init(_ stretch: Stretch) {
            let last = Double(PortfolioHistory.worth.count - 1)
            let first = last * (1 - stretch.years / PortfolioSummary.span)
            let places = (0..<PortfolioSummary.places).map { first + (last - first) * Double($0) / Double(PortfolioSummary.places - 1) }
            worth = places.map(PortfolioSummary.worth(at:))
            invested = places.map(PortfolioSummary.invested(at:))
            years = stretch.years
            // The lowest of the two is as far over the base line as the frame's first reading is under "All",
            // and the highest is at the top: of the chart under "All", as the frame has it, where the highest is
            // well along it; under the other stretches no higher than clear of the figure written at the chart's
            // top, which a line that begins high would run through
            let low = min(worth.min() ?? 0, invested.min() ?? 0)
            let high = max(max(worth.max() ?? 1, invested.max() ?? 1), low + 0.01)
            let foot = PortfolioHistory.worth[0] / 198
            let top = stretch == .all ? 1 : 0.8
            func rise(_ height: Double) -> Double { foot + (top - foot) * (height - low) / (high - low) }
            worthRise = worth.map(rise)
            investedRise = invested.map(rise)
        }

        /// How the portfolio has moved over the stretch, in percent: what it gained beyond what was put in, on
        /// what it was worth at the start and what was put in since
        var moved: Double {
            let put = PortfolioSummary.rupeesInvested(invested[invested.count - 1]) - PortfolioSummary.rupeesInvested(invested[0])
            let start = PortfolioSummary.rupees(worth[0])
            return (PortfolioSummary.rupees(worth[worth.count - 1]) - start - put) / (start + put) * 100
        }
    }

    /// How long the history is, in years, and how many places across a chart is drawn at
    static let span: Double = 6
    static let places = 199
    /// The history's last day, the day the card says its figures are of
    private static let today = Calendar.current.date(from: DateComponents(year: 2025, month: 11, day: 23)) ?? .now

    /// A day as the card writes one: "23 Nov 2025"
    private static let dayWritten: DateFormatter = {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_GB")
        formatter.dateFormat = "d MMM yyyy"
        return formatter
    }()

    /// What the portfolio was worth at a place along the history, as a height. Between two readings it is on the
    /// line between them, with a small movement of its own from day to day, so that a short stretch isn't ruled
    /// straight; the movement is the same every time for the same day. (A sample: the frame has no finer history.)
    static func worth(at place: Double) -> Double {
        let series = PortfolioHistory.worth
        let index = min(max(Int(place), 0), series.count - 2)
        let between = min(max(place - Double(index), 0), 1)
        func wobble(_ step: Int) -> Double {
            Double((UInt64(truncatingIfNeeded: step) &* 2_654_435_761) >> 12 % 1000) / 1000 - 0.5
        }
        /// The movement at `pace` steps to a reading, eased from one step to the next
        func movement(_ pace: Double, _ salt: Int) -> Double {
            let fine = place * pace
            let part = fine - fine.rounded(.down)
            let eased = part * part * (3 - 2 * part)
            return wobble(Int(fine) &+ salt) + (wobble(Int(fine) &+ salt &+ 1) - wobble(Int(fine) &+ salt)) * eased
        }
        // A slow drift, about a step a week, and a small one from day to day
        let moved = movement(2, 0) * 1.1 + movement(11, 7919) * 0.35
        // None at a reading itself, so "All" is the frame's line
        return series[index] + (series[index + 1] - series[index]) * between + moved * sin(between * .pi)
    }

    /// What had been put in by then, as a height: it steps, as money put in does
    static func invested(at place: Double) -> Double {
        let series = PortfolioHistory.invested
        return series[min(max(Int(place.rounded()), 0), series.count - 1)]
    }

    /// A height of the worth's line in rupees: the last is the card's Rs3,42,300
    static func rupees(_ height: Double) -> Double {
        342_300 * height / (PortfolioHistory.worth.last ?? 1)
    }

    /// A height of the invested line in rupees: the last is the card's Rs2,00,000
    static func rupeesInvested(_ height: Double) -> Double {
        200_000 * height / (PortfolioHistory.invested.last ?? 1)
    }

    private static let gainInk = Color(hex: 0x3FD519) // Gap: utility-green/400 has no semantic token
    private static let lossInk = Color(hex: 0xF0453A) // Gap: utility-red/500 has no semantic token
    private static let chartFill = Color(hex: 0x85FF66) // Gap: #85FF66, under the curve, is unbound
    private static let baseInk = Color.black.opacity(0.33) // Gap: black 33%, the chart's base line, is unbound
    private static let periodInk = Color.black.opacity(0.6) // Gap: black 60%, the stretches not chosen, is unbound

    @State private var stretch = Stretch.all
    /// Each stretch's lines, made once when the chart appears
    @State private var readings: [Stretch: Reading] = [:]
    /// The place across the chart under the finger, while it is being read
    @State private var read: Int?
    @Namespace private var ring
    private static let change = Animation.spring(response: 0.5, dampingFraction: 0.86)

    private var shown: Reading { readings[stretch] ?? Reading(stretch) }

    private func choose(_ chosen: Stretch) {
        guard chosen != stretch else { return }
        Haptics.tap()
        withAnimation(Self.change) {
            read = nil
            stretch = chosen
        }
    }

    var body: some View {
        Surface(surface: .surfaceWidget, radius: .radius23, border: .borderSubtle, shadow: .token(.shadow1)) {
            VStack(alignment: .leading, spacing: 0) {
                chart
                periods
                    .padding(.leading, 17) // Gap: 17 inside the card, no spacing token
                    .padding(.trailing, 20) // Gap: 20 from the card's trailing edge, no spacing token
                    .padding(.top, SpacingScale.spaceMdLg)
                // 241:5858
                VStack(spacing: 11) { // Gap: 11 between a figure and a line, no spacing token
                    PortfolioFigure(name: "Current value", moved: (13.8, true)) {
                        DsText("Rs3,42,300", variant: .h5)
                    }
                    PortfolioFigureLine()
                    PortfolioFigure(name: "Invested") {
                        DsText("Rs2,00,000", variant: .p3)
                    }
                    PortfolioFigureLine()
                    PortfolioFigure(name: "Total returns") {
                        // Gap: P3 in utility-green/400, which has no content token
                        GapText("Rs1,42,300", family: .walsheim, medium: false, size: 17, lineHeight: 25, color: Self.gainInk)
                    }
                }
                .padding(.horizontal, 17) // Gap: 17 inside the card, no spacing token
                .padding(.top, 27) // Gap: 27 under the stretches, no spacing token
                // 237:5311
                // Gap: Lb2 on the 17 pt line this file gives it (the token's line is 19)
                GapText("Details as of 23 Nov 2025", family: .walsheim, medium: false, size: 12, lineHeight: 17, color: ColorScale.contentTertiary)
                    .fixedSize()
                    .padding(.leading, 17) // Gap: 17 inside the card, no spacing token
                    .padding(.top, 19) // Gap: 19 under the figures, no spacing token
                    .padding(.bottom, 17) // Gap: 17 over the card's foot, no spacing token
            }
            .clipShape(RoundedRectangle(cornerRadius: RadiusToken.radius23.value, style: .continuous))
        }
        .onAppear {
            if readings.isEmpty {
                readings = Dictionary(uniqueKeysWithValues: Stretch.allCases.map { ($0, Reading($0)) })
            }
        }
    }

    // MARK: The chart

    /// The place across the chart nearest a point of it
    private func nearest(_ x: CGFloat, in plot: CGRect) -> Int {
        let along = (x - plot.minX) / plot.width
        return min(max(Int((along * CGFloat(Self.places - 1)).rounded()), 0), Self.places - 1)
    }

    private func touch(at place: CGPoint, in plot: CGRect) {
        let index = nearest(place.x, in: plot)
        guard index != read else { return }
        if read == nil { Haptics.tap() }
        // The first touch brings the pill in; after that it keeps up with the finger
        withAnimation(read == nil ? .spring(response: 0.3, dampingFraction: 0.86) : nil) { read = index }
    }

    private func touchOver() {
        guard read != nil else { return }
        withAnimation(.spring(response: 0.4, dampingFraction: 0.86)) { read = nil }
    }

    /// The day a place across the chart is of
    private func day(_ index: Int) -> String {
        let back = shown.years * 365.25 * 86_400 * Double(Self.places - 1 - index) / Double(Self.places - 1)
        return Self.dayWritten.string(from: Self.today.addingTimeInterval(-back))
    }

    /// 241:5878 and the chart over it, 223 tall. Its lines run from 20 in to 10 short of the card's trailing edge,
    /// and from 25 down to the base line at 223, as the frame's do in a card 364 across.
    private var chart: some View {
        GeometryReader { card in
            let reading = shown
            let plot = CGRect(x: 20, y: 25, width: card.size.width - 30, height: 198)
            ZStack(alignment: .topLeading) {
                ColorScale.surfaceBase
                // 237:5293: the wash under what it is worth. While the chart is being read it stops at the finger.
                GrowthCurve(heights: AnimatableSeries(reading.worthRise), closed: true)
                    .fill(LinearGradient(
                        stops: [.init(color: Self.chartFill.opacity(0.6), location: 0), .init(color: Self.chartFill.opacity(0.04), location: 1)],
                        startPoint: .top, endPoint: .bottom
                    ))
                    .frame(width: plot.width, height: plot.height)
                    .mask(alignment: .leading) {
                        Rectangle()
                            .frame(width: read.map { plot.width * CGFloat($0) / CGFloat(Self.places - 1) } ?? plot.width)
                    }
                    .at(plot.minX, plot.minY)
                // 237:5489: white under what was put in, so the wash is left between the two lines only
                GrowthCurve(heights: AnimatableSeries(reading.investedRise), closed: true)
                    .fill(ColorScale.surfaceWidget)
                    .frame(width: plot.width, height: plot.height)
                    .at(plot.minX, plot.minY)
                // 237:5292
                Self.baseInk
                    .frame(width: plot.width - 1, height: 1)
                    .at(plot.minX, plot.maxY - 1)
                // 237:5481: what was put in
                GrowthCurve(heights: AnimatableSeries(reading.investedRise), closed: false)
                    .stroke(ColorScale.borderStrong, style: StrokeStyle(lineWidth: 1.5)) // Gap: the line is 1.5 pt, not the hairline
                    .frame(width: plot.width, height: plot.height)
                    .at(plot.minX, plot.minY)
                // 237:5294: what it is worth
                GrowthCurve(heights: AnimatableSeries(reading.worthRise), closed: false)
                    .stroke(Self.gainInk, style: StrokeStyle(lineWidth: 2.5, lineJoin: .round)) // Gap: the curve is 2.5 pt, not the hairline
                    .frame(width: plot.width, height: plot.height)
                    .at(plot.minX, plot.minY)
                // The chart is read from all of its ground
                Color.clear
                    .contentShape(Rectangle())
                    .gesture(ChartDrag(onMove: { touch(at: $0, in: plot) }, onEnd: touchOver))
                // 241:5873: how the portfolio has moved, which gives way to the pill while the chart is being read
                gain(of: reading)
                    .at(17, 19)
                    .opacity(read == nil ? 1 : 0)
                    .allowsHitTesting(false)
                if let read {
                    pointer(at: read, of: reading, in: plot)
                    pill(for: read, of: reading)
                        .frame(width: card.size.width)
                        .offset(x: min(max(plot.minX + plot.width * CGFloat(read) / CGFloat(Self.places - 1), 88), card.size.width - 88) - card.size.width / 2)
                        .at(0, 2)
                        .allowsHitTesting(false)
                        .transition(.opacity)
                }
            }
            .frame(width: card.size.width, height: 223, alignment: .topLeading)
        }
        .frame(height: 223)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("The portfolio's worth against what was put in, \(stretch.spoken)")
    }

    /// 241:5873: how the portfolio has moved over the chosen stretch, as a fund's page writes a fund's. Under "All"
    /// it is the frame's figure, as written; the others are the chart's own (`Reading.moved`).
    private func gain(of reading: Reading) -> some View {
        let moved = stretch == .all ? -14.7 : reading.moved
        let up = moved >= 0
        let figure = String(format: "%.1f%%", abs(moved))
        return HStack(spacing: 5.5) { // Gap: 5.5 between the arrow, the figure and the stretch, no spacing token
            Image("MFDetailUp")
                .foregroundStyle(up ? Self.gainInk : Self.lossInk)
                .scaleEffect(x: 1, y: up ? 1 : -1)
            // Gap: Md 21.6/28 has no text style
            GapText(figure, family: .walsheim, medium: true, size: 21.6, lineHeight: 28, color: up ? Self.gainInk : Self.lossInk)
                .fixedSize()
            GapText(stretch.rawValue, family: .walsheim, medium: true, size: 21.6, lineHeight: 28, color: ColorScale.contentDisabled)
                .fixedSize()
        }
        .frame(height: 28)
        // One stretch's figure gives way to the next's
        .id(stretch)
        .transition(.opacity)
    }

    /// The line through the chart where the finger is, from under the pill to the base line, and a dot on each
    /// of the two lines
    private func pointer(at index: Int, of reading: Reading, in plot: CGRect) -> some View {
        let x = plot.minX + plot.width * CGFloat(index) / CGFloat(Self.places - 1)
        let worth = plot.maxY - plot.height * CGFloat(reading.worthRise[index])
        let invested = plot.maxY - plot.height * CGFloat(reading.investedRise[index])
        return ZStack(alignment: .topLeading) {
            Hairline(.borderStrong, axis: .vertical)
                .frame(height: plot.maxY - 58)
                .offset(x: x, y: 58)
            Circle()
                .fill(ColorScale.borderStrong)
                .frame(width: 7, height: 7)
                .padding(2) // Gap: a 2 pt white ring round the dot, no spacing token
                .background(Circle().fill(ColorScale.surfaceWidget))
                .offset(x: x - 5.5, y: invested - 5.5)
            Circle()
                .fill(Self.gainInk)
                .frame(width: 9, height: 9)
                .padding(2) // Gap: a 2 pt white ring round the dot, no spacing token
                .background(Circle().fill(ColorScale.surfaceWidget))
                .offset(x: x - 6.5, y: worth - 6.5)
        }
        .allowsHitTesting(false)
        .transition(.opacity)
    }

    /// The pill over the line while the chart is being read, as a fund's chart has it: what the portfolio was
    /// worth at the finger, and the day
    private func pill(for index: Int, of reading: Reading) -> some View {
        Surface(surface: .surfaceWidget, radius: .radius35) {
            VStack(spacing: 1) { // Gap: 1 between the figure and its line, no spacing token
                // Gap: Md 27/29 at 4% tracking; N2 is the same at 9%
                GapText(MutualFundPortfolioView.rupees(Self.rupees(reading.worth[index])), family: .walsheim, medium: true, size: 27, lineHeight: 29, trackingPercent: 4, color: ColorScale.contentPrimary)
                    .fixedSize()
                // Gap: Rg 13/17, Lb1 on the line this file gives it
                GapText(day(index), family: .walsheim, medium: false, size: 13, lineHeight: 17, color: ColorScale.contentTertiary)
                    .fixedSize()
            }
            // The words change at once: fading from one figure to the next blurs them under a moving finger
            .animation(nil, value: read)
            .padding(.horizontal, 19) // Gap: 19 inside the pill, no spacing token
            .padding(.top, SpacingScale.spaceSm)
            .padding(.bottom, SpacingScale.spaceXs)
        }
    }

    /// 237:5295: the stretches, each where the frame puts it across the row, with the ring round the chosen one.
    /// A tap moves the ring, and the chart changes over.
    private var periods: some View {
        GeometryReader { row in
            ForEach(Stretch.allCases, id: \.self) { each in
                Button {
                    choose(each)
                } label: {
                    // Gap: Rg 15/21 at 7% tracking has no text style
                    GapText(each.rawValue, family: .walsheim, medium: false, size: 15, lineHeight: 21, trackingPercent: 7, color: each == stretch ? ColorScale.contentPrimary : Self.periodInk)
                        .fixedSize()
                        .frame(width: 40, height: 31)
                        .background {
                            if each == stretch {
                                Surface(shape: .capsule, border: .borderStrong, shadow: .none) { Color.clear }
                                    .matchedGeometryEffect(id: "ring", in: ring)
                            }
                        }
                        // A stretch is 31 tall in the frame; its tap target is 52 by 44
                        .frame(width: 52, height: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(each.spoken)
                .accessibilityAddTraits(each == stretch ? .isSelected : [])
                .position(x: each.middle * row.size.width / 327, y: 15.5)
            }
        }
        .frame(height: 31)
    }
}

/// 241:5859, 237:3748: a figure of a card's, 27 tall: its name at the leading edge and the figure at the trailing
/// one, and after the name, where it is given, how the figure has moved (241:5862)
struct PortfolioFigure<Figure: View>: View {
    let name: String
    /// How it has moved, in percent, and whether that is up
    var moved: (by: Double, up: Bool)?
    @ViewBuilder let figure: () -> Figure

    private static var labelInk: Color { Color(hex: 0x212121, opacity: 0.8) } // Gap: #212121 80%, the figures' names, is unbound
    private static var gainInk: Color { Color(hex: 0x3FD519) } // Gap: utility-green/400 has no semantic token
    private static var lossInk: Color { Color(hex: 0xF0453A) } // Gap: utility-red/500 has no semantic token

    var body: some View {
        HStack(alignment: .center, spacing: 0) {
            // Gap: P4 on the 21 pt line the frame gives it (the token's line is 23), in an unbound ink
            GapText(name, family: .walsheim, medium: false, size: 15, lineHeight: 21, color: Self.labelInk)
                .fixedSize()
                .padding(.top, 5) // Gap: the name sits 5 down in the row, no spacing token
                .padding(.bottom, 1) // Gap: and 1 off its foot, no spacing token
            if let moved {
                let written = String(format: "%.1f%%", moved.by)
                HStack(spacing: 3.5) { // Gap: 3.5 from the arrow to the figure, no spacing token
                    Image("MFDetailUp")
                        .resizable()
                        .frame(width: 9.62, height: 9.88)
                        .foregroundStyle(moved.up ? Self.gainInk : Self.lossInk)
                        .scaleEffect(x: 1, y: moved.up ? 1 : -1)
                    // Gap: Md 12.97/16.8 has no text style
                    GapText(written, family: .walsheim, medium: true, size: 12.966, lineHeight: 16.807, color: moved.up ? Self.gainInk : Self.lossInk)
                        .fixedSize()
                }
                .padding(.leading, 6) // Gap: 6 after the name, no spacing token
                .padding(.top, 4) // Gap: it sits 2 under the name's middle, no spacing token
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("\(moved.up ? "up" : "down") \(written)")
            }
            Spacer(minLength: 0)
            figure()
                .fixedSize()
        }
        .frame(height: 27)
        .accessibilityElement(children: .combine)
    }
}

/// 241:5865, 237:3749: a line between two figures. It takes no room of its own, as in the frames.
struct PortfolioFigureLine: View {
    var body: some View {
        Color.clear
            .frame(height: 0)
            .overlay(alignment: .top) { Hairline() }
    }
}

/// 241:5646: a fund held, as a row: its house's logo, its name over what kind it is and its rating (the figure
/// and one dot), and at the trailing edge what is held of it over how that has moved. 65 tall with a name of one
/// line and 86 with one of two.
private struct PortfolioHoldingRow: View {
    let holding: MutualFundPortfolioView.Holding
    let onTap: () -> Void

    private static let upInk = Color(hex: 0x3FD519) // Gap: utility-green/400 has no semantic token
    private static let downInk = Color(hex: 0xF0453A) // Gap: utility-red/500 has no semantic token

    var body: some View {
        let tone = MutualFundsHomeV2View.Tone(score: holding.score)
        let rating = String(format: "%.1f", holding.score)
        let moved = String(format: "%.1f%%", holding.moved)
        HStack(alignment: .top, spacing: SpacingScale.spaceLg) {
            FundHouseLogo(name: MutualFundCatalogue.logos[holding.house] ?? "", side: 39, house: holding.house)
                .padding(.top, 3) // Gap: the logo sits 3 down, no spacing token
            VStack(alignment: .leading, spacing: 0) {
                // Gap: P4 on the 21 pt line the frame gives it (the token's line is 23)
                GapText(holding.written, family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                // Gap: Lb2 on the 17 pt line this file gives it (the token's line is 19)
                GapText(holding.kind, family: .walsheim, medium: false, size: 12, lineHeight: 17, color: ColorScale.contentTertiary)
                    .fixedSize()
                    .padding(.top, 1) // Gap: 1 under the name, no spacing token
                Stack(direction: .horizontal, gap: .spaceXs, alignment: .center) {
                    // Gap: Md 17/21 at 4% tracking has no text style
                    GapText(rating, family: .walsheim, medium: true, size: 17, lineHeight: 21, trackingPercent: 4, color: tone.ink)
                        .fixedSize()
                    Circle()
                        .fill(tone.dot)
                        .frame(width: 15, height: 15)
                }
                // The figure's line is 21, as the frame has it
                .frame(height: 21)
                .padding(.top, SpacingScale.spaceXs)
            }
            // All the room up to what it is worth, so a name's lines are set in that room and not in their own width
            .frame(maxWidth: .infinity, alignment: .leading)
            VStack(alignment: .trailing, spacing: 0) {
                DsText(holding.worth, variant: .h6)
                    .fixedSize()
                HStack(spacing: 4) { // Gap: 4 from the arrow to the figure, no spacing token
                    Image("MFDetailUp")
                        .resizable()
                        .frame(width: 7, height: 7)
                        .foregroundStyle(holding.up ? Self.upInk : Self.downInk)
                        .scaleEffect(x: 1, y: holding.up ? 1 : -1)
                    // Gap: Lb2 on its 17 pt line, in a utility colour with no content token
                    GapText(moved, family: .walsheim, medium: false, size: 12, lineHeight: 17, color: holding.up ? Self.upInk : Self.downInk)
                        .fixedSize()
                }
            }
        }
        .contentShape(Rectangle())
        .onTapGesture {
            Haptics.tap()
            onTap()
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(holding.name), \(holding.worth), \(holding.up ? "up" : "down") \(moved), rated \(rating) of 5, \(holding.kind)")
        .accessibilityAddTraits(.isButton)
    }
}

#Preview {
    MutualFundPortfolioView { _ in }
}
