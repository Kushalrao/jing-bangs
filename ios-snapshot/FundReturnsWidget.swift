import SwiftUI

/// The widget the advisor sends after an answer in the chat (Figma `JhfhiW0p34yxOi0tseCiNE` node 20:1425, "Widget /
/// Returns of one fund: line graph"), 299 × 415: a fund's logo, name and kind, what it has returned over the
/// stretch shown, its price over that stretch as a line with a wash under it and three prices at the trailing
/// edge, and the stretches (1M to 5Y) under it. A tap on a stretch shows it: the line changes over to it, the
/// figure and the prices follow, and the black pill goes to it.
///
/// The fund is the frame's, Parag Parikh Flexi Cap Fund. Its line over a year is the frame's own (its 53 points),
/// with the frame's "0.5%" and prices; the other stretches are samples that end where the year does. The frame
/// sets its words in Inter; here they are in the app's own face, GT Walsheim, at the frame's sizes.
struct FundReturnsWidget: View {
    enum Stretch: String, CaseIterable {
        case oneMonth = "1M", sixMonths = "6M", oneYear = "1Y", threeYears = "3Y", fiveYears = "5Y"
    }

    /// A stretch's line and what is written about it
    struct Reading {
        /// The line's heights, 0 at the foot of the chart to 1 at its top, at 53 places
        let heights: [Double]
        let figure: String
        /// The prices at the top, the middle and the foot of the line's range
        let prices: [String]
    }

    @State private var stretch = Stretch.oneYear
    @Namespace private var pill
    /// In the chat it is the frame's 299 across; opened out of the header's squares it is as wide as it is given,
    /// and its chart and stretches spread to that
    @Environment(\.chatWidgetPlace) private var place

    /// The room inside the widget's sides: the frame's 265
    private var inner: CGFloat { place.width - 34 }
    /// How wide the line is: the frame's 235, with 30 kept for the prices beside it
    private var across: CGFloat { inner - 30 }

    private static let rise = Color(hex: 0x3FD519) // Gap: utility-green/400 has no semantic token
    private static let stretchInk = Color(hex: 0xABA6A6) // Gap: #ABA6A6, the stretch beside the figure, is unbound
    private static let priceInk = Color(hex: 0x8D8888) // Gap: #8D8888 as a text colour is unbound (it is border/strong)
    private static let base = Color(hex: 0xD2CECC) // Gap: #D2CECC, the chart's base line, is unbound
    private static let change = Animation.spring(response: 0.45, dampingFraction: 0.86)

    /// 20:1438: the frame's line over a year, as drawn: how far down its 197 pt each of its 53 points is
    private static let yearDrawn: [Double] = [
        15.6, 20.5, 22.6, 16.8, 10.3, 13.6, 16, 0, 2.8, 2.4, 26.4, 35.5, 32.3, 27.5, 58.3, 42.8, 60.2, 99.2, 118.2,
        156, 172.3, 92.8, 69.3, 75.9, 72.1, 67.9, 83.6, 88.1, 100.9, 119.5, 94.4, 93.5, 98, 68, 79.7, 77.7, 88.4,
        35.2, 56.7, 86.2, 74, 81, 94.8, 105.1, 89.1, 115.9, 137, 84.3, 113.5, 108.8, 24.7, 15.1, 7.2,
    ]
    /// Where the line's highest and lowest prices are written, down the chart's 197 pt (the middles of ₹95 and ₹86)
    private static let top: Double = 8.4
    private static let foot: Double = 189.4

    static let readings: [Stretch: Reading] = {
        var all: [Stretch: Reading] = [:]
        all[.oneYear] = Reading(heights: yearDrawn.map { 1 - $0 / 197 }, figure: "0.5%", prices: ["₹95", "₹91", "₹86"])
        // Samples: from where each starts to where the year ends, ₹95.06, moving on the way
        let samples: [(Stretch, Double, Double, Double)] = [
            (.oneMonth, 93.2, 1.1, 1), (.sixMonths, 89.4, 2.8, 2), (.threeYears, 60.8, 6.5, 3), (.fiveYears, 41.3, 8, 4),
        ]
        for (each, start, sway, seed) in samples {
            // A price's own jolt from one place to the next, the same every time: the frame's year is jagged, and the
            // other stretches are drawn the same way
            let jolt: (Int) -> Double = { place in
                let x = sin(Double(place) * 12.9898 + seed * 78.233) * 43758.5453
                return (x - x.rounded(.down)) - 0.5
            }
            let prices = (0..<53).map { place -> Double in
                let along = Double(place) / 52
                let wobble = sin(along * 9.1 + seed) * 0.55 + sin(along * 23.7 + seed * 2.3) * 0.3 + jolt(place) * 0.9
                let ends = place == 0 || place == 52 ? 0 : 1.0
                return start + (95.06 - start) * along + sway * wobble * max(sin(along * .pi), 0.25) * ends
            }
            let high = prices.max() ?? 1, low = prices.min() ?? 0
            let heights = prices.map { 1 - (top + (high - $0) / max(high - low, 0.01) * (foot - top)) / 197 }
            let moved = (95.06 / start - 1) * 100
            all[each] = Reading(
                heights: heights,
                figure: String(format: "%.1f%%", moved),
                prices: [high, (high + low) / 2, low].map { "₹\(Int($0.rounded()))" }
            )
        }
        return all
    }()

    private var reading: Reading { Self.readings[stretch] ?? Self.readings[.oneYear]! }

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            header
            figure
                .padding(.top, 22) // Gap: 22 under the kind, no spacing token
            chart
                .padding(.top, 18) // Gap: 18 under the figure, no spacing token
            stretches
                .padding(.top, 18) // Gap: 18 under the chart, no spacing token
        }
        .padding(.horizontal, 17) // Gap: 17 inside the widget, no spacing token
        .padding(.top, 17.7) // Gap: 17.7 over the name, no spacing token
        .padding(.bottom, 17) // Gap: 17 under the stretches, no spacing token
        .frame(width: place.width, alignment: .leading)
        .chatWidgetSurface(place)
        .accessibilityElement(children: .contain)
    }

    /// 20:1427 to 20:1431: the logo on its tile, 51 across, and the name over two lines with the kind under it
    private var header: some View {
        HStack(alignment: .top, spacing: SpacingScale.spaceLg) {
            FundHouseLogo(name: "MFHomePPFAS", side: 51, house: "PPFAS Mutual Fund")
                .padding(.top, 7.8) // Gap: the tile is 7.8 lower than the name, no spacing token
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 0) {
                // Gap: Inter 17 in the frame; GT Walsheim Rg 17/23 here, which has no text style
                GapText("Parag Parikh Flexi Cap\nFund", family: .walsheim, medium: false, size: 17, lineHeight: 23, color: ColorScale.contentPrimary)
                    .fixedSize()
                    .accessibilityLabel("Parag Parikh Flexi Cap Fund")
                    .accessibilityAddTraits(.isHeader)
                // Gap: Inter 13 in the frame; P5 on the 19 pt line this file gives it
                GapText("Direct • Equity • Flexi Cap", family: .walsheim, medium: false, size: 13, lineHeight: 19, color: ColorScale.contentTertiary)
                    .fixedSize()
                    .padding(.top, 1) // Gap: 1 under the name, no spacing token
            }
        }
    }

    /// 20:1432 to 20:1436: an arrow going up, what was returned in green, and the stretch in grey
    private var figure: some View {
        HStack(alignment: .center, spacing: 0) {
            Image(systemName: "arrow.up.right")
                .font(.system(size: 13, weight: .semibold)) // ds-lint-ignore: no_hand_set_type (an SF Symbol's size)
                .foregroundStyle(Self.rise)
                .frame(width: 19, height: 19)
                .accessibilityHidden(true)
            // Gap: Inter Md 23 in the frame; GT Walsheim Md 23/28 here, which has no text style
            GapText(reading.figure, family: .walsheim, medium: true, size: 23, lineHeight: 28, color: Self.rise)
                .fixedSize()
                .contentTransition(.numericText())
                .padding(.leading, 7) // Gap: 7 after the arrow, no spacing token
            GapText(stretch.rawValue, family: .walsheim, medium: true, size: 23, lineHeight: 28, color: Self.stretchInk)
                .fixedSize()
                .contentTransition(.numericText())
                .padding(.leading, 10.6) // Gap: 10.6 after the figure, no spacing token
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Up \(reading.figure) over \(stretch.rawValue)")
    }

    /// 20:1437, 20:1438, 20:1441 to 20:1443: the line and its wash in 235 × 197, its base line, and the prices at
    /// the trailing edge level with the top, the middle and the foot of its range
    private var chart: some View {
        ZStack(alignment: .topLeading) {
            let series = AnimatableSeries(reading.heights)
            GrowthCurve(heights: series, closed: true)
                .fill(LinearGradient(colors: [Self.rise.opacity(0.35), Self.rise.opacity(0.02)], startPoint: .top, endPoint: .bottom))
                .frame(width: across, height: 197)
            GrowthCurve(heights: series, closed: false)
                .stroke(Self.rise, style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round)) // Gap: the line is 2 thick, not the hairline
                .frame(width: across, height: 197)
            Self.base
                .frame(width: across - 0.4, height: 1)
                .offset(y: 197)
            ForEach(Array(reading.prices.enumerated()), id: \.offset) { place, price in
                // Gap: Inter 12 in the frame; GT Walsheim Rg 12/15 here, which has no text style
                GapText(price, family: .walsheim, medium: false, size: 12, lineHeight: 15, color: Self.priceInk)
                    .fixedSize()
                    .contentTransition(.numericText())
                    .frame(width: 30, alignment: .trailing)
                    .offset(x: across, y: Self.top + (Self.foot - Self.top) * Double(place) / 2 - 7.5)
            }
        }
        .frame(width: inner, height: 198, alignment: .topLeading)
        .accessibilityHidden(true)
    }

    /// 20:1444 to 20:1449: the stretches, each on its own place across the 265; the chosen one in white on a
    /// black pill 38 × 31, which goes to the next one chosen
    private var stretches: some View {
        // The frame's places across its 265; across more, the first and last keep their 19 from the sides and
        // the rest spread between them
        let middles: [CGFloat] = [19, 76.5, 134, 189.9, 246.1].map { 19 + ($0 - 19) * (inner - 37.9) / 227.1 }
        return ZStack(alignment: .topLeading) {
            ForEach(Array(Stretch.allCases.enumerated()), id: \.offset) { place, each in
                let chosen = each == stretch
                // Gap: Inter 15 in the frame; GT Walsheim Rg 15/18 here, which has no text style
                GapText(each.rawValue, family: .walsheim, medium: false, size: 15, lineHeight: 18, color: chosen ? ColorScale.contentOnColor : ColorScale.contentSecondary)
                    .fixedSize()
                    .frame(width: 38, height: 31)
                    .background {
                        if chosen {
                            Capsule()
                                .fill(ColorScale.surfaceInverse)
                                .matchedGeometryEffect(id: "pill", in: pill)
                        }
                    }
                    // The tap target is 44 across and tall
                    .frame(width: 44, height: 44)
                    .contentShape(Rectangle())
                    .onTapGesture {
                        guard !chosen else { return }
                        Haptics.tabInner()
                        withAnimation(Self.change) { stretch = each }
                    }
                    .position(x: middles[place], y: 15.5)
                    .accessibilityLabel(each.rawValue)
                    .accessibilityAddTraits(chosen ? [.isButton, .isSelected] : .isButton)
            }
        }
        .frame(width: inner, height: 31)
    }
}
