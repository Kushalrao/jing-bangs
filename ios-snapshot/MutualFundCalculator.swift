import SwiftUI

/// The calculator on a fund's page (Figma `sub7vIn6sMBlHb4SIWHyek` node 286:10629), 352 tall: "How your money
/// could grow?", what the money comes to in green, how long it is left for (1M to All), how much is put in, on a
/// slider, and whether it is put in every month ("SIP") or once ("One time").
///
/// The frame draws one state: Rs10,000 a month for a year comes to Rs1,28,793. That is 13.8% a year, on money put
/// in at the start of each month, and it is the rate used here for every fund and every stretch. The
/// frame doesn't say what "All" is: ten years here. Nor what the slider runs between: Rs1,000 and Rs31,000 here,
/// in steps of Rs500, which puts Rs10,000 where the frame has its knob. It draws nothing for "One time", which
/// uses the same slider for a single amount.
struct FundCalculator: View {
    enum Mode: String, CaseIterable {
        case sip = "SIP"
        case oneTime = "One time"

        /// What the amount is called over the slider. The frame writes the first; the second is the tab's own words
        var amountName: String { self == .sip ? "Monthly SIP" : "One time" }
    }

    enum Stretch: String, CaseIterable {
        case oneMonth = "1M", sixMonths = "6M", oneYear = "1Y", threeYears = "3Y", fiveYears = "5Y", all = "All"

        var months: Int {
            switch self {
            case .oneMonth: 1
            case .sixMonths: 6
            case .oneYear: 12
            case .threeYears: 36
            case .fiveYears: 60
            case .all: 120
            }
        }

        var spoken: String {
            switch self {
            case .oneMonth: "1 month"
            case .sixMonths: "6 months"
            case .oneYear: "1 year"
            case .threeYears: "3 years"
            case .fiveYears: "5 years"
            case .all: "10 years"
            }
        }
    }

    /// What the money is taken to earn in a year: the rate the frame's own figure works out to
    static let yearly = 0.138
    /// What the slider runs between, and its steps
    static let amounts: ClosedRange<Double> = 1_000...31_000
    static let step: Double = 500

    /// What `amount` comes to after `months`, put in at the start of every month or once at the start
    static func worth(of amount: Double, mode: Mode, months: Int) -> Double {
        // A month's share of the year's rate, so that twelve of them come to the year's
        let monthly = pow(1 + yearly, 1.0 / 12) - 1
        let grown = pow(1 + monthly, Double(months))
        switch mode {
        case .sip: return amount * (grown - 1) / monthly * (1 + monthly)
        case .oneTime: return amount * grown
        }
    }

    @State private var mode = Mode.sip
    @State private var stretch = Stretch.oneYear
    @State private var amount: Double = 10_000
    @Namespace private var ring
    @Namespace private var chosenMode

    private static let worthInk = Color(hex: 0x3FD519) // Gap: utility-green/400 has no semantic token
    private static let filled = Color(hex: 0x00A800) // Gap: utility-green/500 has no semantic token
    private static let track = Color(hex: 0xD9DEE6) // Gap: blue/200 has no semantic token
    private static let stretchInk = Color.black.opacity(0.6) // Gap: black 60%, a stretch not chosen, is unbound
    private static let modeShadow = Color.black.opacity(0.07) // Gap: black 7%, the chosen mode's shadow, is unbound
    private static let change = Animation.spring(response: 0.35, dampingFraction: 0.85)

    var body: some View {
        Surface(surface: .surfaceWidget, radius: .radius23) {
            VStack(spacing: 0) {
                // 286:10630
                DsText("How your money could grow?", variant: .h5)
                    .fixedSize()
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .accessibilityAddTraits(.isHeader)
                // 286:10645. Gap: Md 27/33 has no text style (H3's line is 39)
                GapText(MutualFundPortfolioView.rupees(Self.worth(of: amount, mode: mode, months: stretch.months)), family: .walsheim, medium: true, size: 27, lineHeight: 33, color: Self.worthInk)
                    .fixedSize()
                    .padding(.top, 37) // Gap: 37 under the title, no spacing token
                    .accessibilityLabel("Comes to \(MutualFundPortfolioView.rupees(Self.worth(of: amount, mode: mode, months: stretch.months)))")
                stretches
                    .padding(.top, 16) // Gap: 16 under the figure, no spacing token
                // 286:10632, 286:10633
                HStack(spacing: 0) {
                    // Gap: Rg 17/21 has no text style (P3's line is 25)
                    GapText(mode.amountName, family: .walsheim, medium: false, size: 17, lineHeight: 21, color: ColorScale.contentSecondary)
                        .fixedSize()
                    Spacer(minLength: 0)
                    // Gap: Md 17/21 has no text style (H6's line is 23)
                    GapText(MutualFundPortfolioView.rupees(amount), family: .walsheim, medium: true, size: 17, lineHeight: 21, color: ColorScale.contentPrimary)
                        .fixedSize()
                }
                .padding(.top, 43.5) // Gap: 43.5 under the stretches, no spacing token
                slider
                    .padding(.top, 17) // Gap: 17 under the amount, no spacing token
                modes
                    .padding(.horizontal, 2) // Gap: the two are 330 across, 2 inside the slider's 334; no spacing token
                    .padding(.top, 29.5) // Gap: 29.5 under the slider, no spacing token
            }
            .padding(.horizontal, SpacingScale.spaceLg)
            .padding(.top, 17) // Gap: 17 over the title, no spacing token
            .padding(.bottom, 16) // Gap: 16 under the two, no spacing token
        }
    }

    /// 286:10646: how long the money is left for. The chosen one is in the primary ink inside an outlined round
    /// 40 × 31, which goes to whichever is chosen next
    private var stretches: some View {
        HStack(spacing: 17) { // Gap: 17 between them, no spacing token
            ForEach(Stretch.allCases, id: \.self) { each in
                let chosen = each == stretch
                // Gap: Rg 15/21 at 7% tracking has no text style
                GapText(each.rawValue, family: .walsheim, medium: false, size: 15, lineHeight: 21, trackingPercent: 7, color: chosen ? ColorScale.contentPrimary : Self.stretchInk)
                    .fixedSize()
                    .frame(width: chosen ? 40 : nil, height: 31)
                    .background {
                        if chosen {
                            Surface(shape: .capsule, border: .borderStrong, shadow: .none) { Color.clear }
                                .matchedGeometryEffect(id: "ring", in: ring)
                        }
                    }
                    // The tap target is 44 tall
                    .frame(height: 44)
                    .contentShape(Rectangle())
                    .onTapGesture {
                        guard !chosen else { return }
                        Haptics.tap()
                        withAnimation(Self.change) { stretch = each }
                    }
                    .accessibilityLabel(each.spoken)
                    .accessibilityAddTraits(chosen ? [.isButton, .isSelected] : .isButton)
            }
        }
        // The row is 31 tall on the page; the tap targets reach past it
        .frame(height: 31)
    }

    /// 286:10634: a line 5 thick, green up to the knob and pale after it, and the knob, a green round 25 across
    /// with a white middle. A drag along it sets the amount, in steps
    private var slider: some View {
        GeometryReader { bar in
            let run = max(bar.size.width - 25, 1)
            let share = (amount - Self.amounts.lowerBound) / (Self.amounts.upperBound - Self.amounts.lowerBound)
            let knob = run * share
            ZStack(alignment: .leading) {
                Capsule().fill(Self.track).frame(height: 5)
                Capsule().fill(Self.filled).frame(width: knob + 12.5, height: 5)
                Circle()
                    .fill(Self.filled)
                    .overlay(Circle().fill(ColorScale.surfaceWidget).frame(width: 19, height: 19))
                    .frame(width: 25, height: 25)
                    .offset(x: knob)
            }
            .frame(height: 25)
            // The slider answers to a finger anywhere along it, 44 tall
            .frame(height: 44)
            .contentShape(Rectangle())
            .gesture(
                DragGesture(minimumDistance: 0)
                    .onChanged { finger in
                        let at = min(max((finger.location.x - 12.5) / run, 0), 1)
                        let raw = Self.amounts.lowerBound + at * (Self.amounts.upperBound - Self.amounts.lowerBound)
                        let stepped = (raw / Self.step).rounded() * Self.step
                        if stepped != amount { amount = stepped }
                    }
            )
            .frame(height: 25)
        }
        .frame(height: 25)
        .accessibilityElement()
        .accessibilityLabel(mode.amountName)
        .accessibilityValue(MutualFundPortfolioView.rupees(amount))
        .accessibilityAdjustableAction { direction in
            let next = amount + (direction == .increment ? Self.step : -Self.step)
            amount = min(max(next, Self.amounts.lowerBound), Self.amounts.upperBound)
        }
    }

    /// 286:10639: "SIP" and "One time", half the row each. The chosen one is in white on a black pill, which goes
    /// to the other when it is chosen
    private var modes: some View {
        HStack(spacing: 2) { // Gap: 2 between the two, no spacing token
            ForEach(Mode.allCases, id: \.self) { each in
                let chosen = each == mode
                // Gap: Rg 19/27 has no text style (P2's line is 29)
                GapText(each.rawValue, family: .walsheim, medium: false, size: 19, lineHeight: 27, color: chosen ? ColorScale.contentOnColor : ColorScale.contentTertiary)
                    .fixedSize()
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 6) // Gap: 6 over and under the word, no spacing token
                    .background {
                        if chosen {
                            Capsule()
                                .fill(ColorScale.surfaceInverse)
                                .shadow(color: Self.modeShadow, radius: 13.6, x: 0, y: 2.243) // Gap: 0 2.24 27.2 at 7%, not a Shadow style. ds-lint-ignore: no_raw_shadow
                                .matchedGeometryEffect(id: "mode", in: chosenMode)
                        }
                    }
                    .contentShape(Capsule())
                    .onTapGesture {
                        guard !chosen else { return }
                        Haptics.tap()
                        withAnimation(Self.change) { mode = each }
                    }
                    .accessibilityAddTraits(chosen ? [.isButton, .isSelected] : .isButton)
            }
        }
    }
}
