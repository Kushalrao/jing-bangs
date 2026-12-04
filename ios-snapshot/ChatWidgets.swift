import SwiftUI

/// The widgets the advisor sends in the chat in place of words (Figma `JhfhiW0p34yxOi0tseCiNE`). Every answer is
/// followed by one, each in its turn (`inTurn`), for now.
enum ChatWidget: String, CaseIterable, Equatable {
    /// 34:578, a fund's NAV and its year's high and low (`FundNavWidget`)
    case nav
    /// 34:732, the top funds of a kind, ranked by score (`TopFundsWidget`)
    case topFunds
    /// 34:787, what the top funds of a kind returned, as bars (`TopFundReturnsWidget`)
    case topReturns
    /// 20:1425, a fund's returns as a line (`FundReturnsWidget`)
    case returns

    /// The order they are sent in, one after each answer
    static let inTurn: [ChatWidget] = [.nav, .topFunds, .topReturns, .returns]

    /// What it is in the field when it is replied to (144:995): the logo of its fund, or of the first of its
    /// funds, its name, and a line on what it shows
    var context: ChatFieldContext {
        switch self {
        case .nav: ChatFieldContext(logo: "MFHomeHDFC", house: "HDFC Mutual Fund", title: "HDFC Mid Cap Fund", about: "NAV, 52 week high and low")
        case .topFunds: ChatFieldContext(logo: "MFHomeInvesco", house: "Invesco Mutual Fund", title: "Top 3 small cap funds", about: "Ranked by score")
        case .topReturns: ChatFieldContext(logo: "MFHomeBandhan", house: "Bandhan Mutual Fund", title: "Top 3 small cap funds", about: "3Y annualised return")
        case .returns: ChatFieldContext(logo: "MFHomePPFAS", house: "PPFAS Mutual Fund", title: "Parag Parikh Flexi Cap Fund", about: "Returns, 1M to 5Y")
        }
    }

    /// What a reply to it quotes, in place of words
    var quoted: String {
        switch self {
        case .nav: "HDFC Mid Cap Fund · NAV"
        case .topFunds: "Top 3 small cap funds · ranked by score"
        case .topReturns: "Top 3 small cap funds · 3Y returns"
        case .returns: "Parag Parikh Flexi Cap Fund · returns"
        }
    }
}

/// A widget of the chat's, by its kind
struct ChatWidgetView: View {
    let kind: ChatWidget

    var body: some View {
        switch kind {
        case .nav: FundNavWidget()
        case .topFunds: TopFundsWidget()
        case .topReturns: TopFundReturnsWidget()
        case .returns: FundReturnsWidget()
        }
    }
}

// MARK: - Where a widget is

/// Where a widget of the chat's is drawn: in the chat, 299 across on the agent's ground, as the frames have it; or
/// opened out of the header's squares, as wide as it is given and on white, which no frame draws
struct ChatWidgetPlace: Equatable {
    var width: CGFloat = 299
    var opened = false
    /// On white with the chat's own faint shadow, as the Chats tab draws a chat's widgets under it (70:1907)
    var onWhite = false

    static let chat = ChatWidgetPlace()
}

private struct ChatWidgetPlaceKey: EnvironmentKey {
    static let defaultValue = ChatWidgetPlace.chat
}

extension EnvironmentValues {
    var chatWidgetPlace: ChatWidgetPlace {
        get { self[ChatWidgetPlaceKey.self] }
        set { self[ChatWidgetPlaceKey.self] = newValue }
    }
}

/// 20:1425, 34:578, 34:732, 34:787: a widget's ground, with corners of 17, its 0.7 edge and its far, faint
/// shadow. Opened, the ground is white and the shadow nearer, so it stands off the blurred chat
private struct ChatWidgetSurface: ViewModifier {
    let place: ChatWidgetPlace

    func body(content: Content) -> some View {
        content
            .background(place.opened || place.onWhite ? ColorScale.surfaceWidget : WidgetInk.ground)
            .clipShape(RoundedRectangle(cornerRadius: 17, style: .continuous)) // Gap: radius 17 has no radius token
            .overlay(RoundedRectangle(cornerRadius: 17, style: .continuous).strokeBorder(WidgetInk.edge, lineWidth: BorderTokens.hairline)) // Gap: radius 17 has no radius token
            .shadow(color: place.opened ? WidgetInk.openedShadow : WidgetInk.shadowTint, radius: place.opened ? 24 : 50, x: 0, y: place.opened ? 8 : 2) // Gap: 0 2 100 at 3%; opened, 0 8 48 at 8%, which no frame draws. ds-lint-ignore: no_raw_shadow
    }
}

extension View {
    /// The ground, corners, edge and shadow of a widget of the chat's
    func chatWidgetSurface(_ place: ChatWidgetPlace) -> some View { modifier(ChatWidgetSurface(place: place)) }
}

// MARK: - What the three have in common

/// The widgets' own colours and measures that have no token
private enum WidgetInk {
    static let ground = Color(hex: 0xF5F5F2) // Gap: #F5F5F2, the chat's agent ground, is unbound
    static let edge = Color.black.opacity(0.05) // Gap: black 5%, the widget's edge, is unbound
    static let shadowTint = Color.black.opacity(0.03) // Gap: 0 2 100 at 3%, near Shadow/1, not a Shadow style
    static let openedShadow = Color.black.opacity(0.08) // Gap: black 8%, an opened widget's shadow, is unbound
    static let rise = Color(hex: 0x3FD519) // Gap: utility-green/400 has no semantic token
    static let score = Color(hex: 0x043300) // Gap: utility-green/900 has no semantic token
    static let dotEdge = Color(hex: 0xD2CECC) // Gap: #D2CECC, the edge of a dot not earned, is unbound
}

/// 34:578, 34:732, 34:787: the widget, 299 across in the chat (as wide as it is given when opened) with 17
/// inside its 0.7 edge, on its surface
private struct ChatWidgetShell: ViewModifier {
    @Environment(\.chatWidgetPlace) private var place

    func body(content: Content) -> some View {
        content
            .padding(17.7) // Gap: 17 inside the 0.7 edge, no spacing token
            .frame(width: place.width, alignment: .leading)
            .chatWidgetSurface(place)
    }
}

private extension View {
    func chatWidgetShell() -> some View { modifier(ChatWidgetShell()) }
}

/// 34:580, 34:738: a fund house's logo, 41 across, on its white tile of 51. The tile's edge is the frame's
/// #DFDCDA (border/default), which the rows' and cards' tile (`FundHouseLogo`) doesn't have
private struct WidgetLogo: View {
    let name: String
    let house: String

    var body: some View {
        FundHouseLogo(name: name, side: 51, bordered: false, house: house)
            .overlay(RoundedRectangle(cornerRadius: 11, style: .continuous).strokeBorder(ColorScale.borderDefault, lineWidth: BorderTokens.hairline)) // Gap: radius 11 has no radius token
    }
}

/// 34:586, 34:733, 34:788: a widget's heading and the line under it. The frames set their words in Inter; here
/// they are in the app's own face, GT Walsheim, at the frames' sizes, as in `FundReturnsWidget`.
private struct WidgetHeading: View {
    let title: String
    let sub: String
    /// 34:788 has its heading quieter: Rg 17/23 in the secondary ink, where the others have Md 19/27
    var quiet = false

    var body: some View {
        VStack(alignment: .leading, spacing: SpacingScale.space2xs) {
            Group {
                if quiet {
                    // Gap: Inter 17 in the frame; GT Walsheim Rg 17/23 here, which has no text style
                    GapText(title, family: .walsheim, medium: false, size: 17, lineHeight: 23, color: ColorScale.contentSecondary)
                } else {
                    // Gap: Inter Md 19 in the frame; GT Walsheim Md 19/27 here, which has no text style
                    GapText(title, family: .walsheim, medium: true, size: 19, lineHeight: 27, color: ColorScale.contentPrimary)
                }
            }
            .accessibilityAddTraits(.isHeader)
            // Gap: Inter 13 in the frame; GT Walsheim Rg 13/19 here, which has no text style
            GapText(sub, family: .walsheim, medium: false, size: 13, lineHeight: 19, color: ColorScale.contentTertiary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

// MARK: - 34:578, a fund's NAV

/// "Widget / NAV of a fund: key figures" (34:578), 299 × 323: the fund's logo, name and kind, then "NAV" with the
/// day it is as of, and three figures in rows with a line between them: the latest NAV and the year's high and low.
/// The fund and its figures are the frame's.
struct FundNavWidget: View {
    static let fund = "HDFC Mid Cap Fund"
    static let kind = "Direct • Equity • Mid Cap"
    static let asOf = "As of 20 Nov 2026"
    /// 34:590 to 34:600
    static let figures: [(label: String, value: String)] = [
        ("Latest NAV", "₹232.52"), ("52 week high", "₹237.63"), ("52 week low", "₹198.62"),
    ]

    var body: some View {
        VStack(alignment: .leading, spacing: SpacingScale.spaceXl) {
            identity
            VStack(alignment: .leading, spacing: SpacingScale.spaceMdLg) {
                WidgetHeading(title: "NAV", sub: Self.asOf)
                rows
            }
        }
        .chatWidgetShell()
        .accessibilityElement(children: .contain)
    }

    /// 34:579: the logo on its tile, and the name with the kind under it, level with the tile's middle
    private var identity: some View {
        HStack(alignment: .center, spacing: SpacingScale.spaceLg) {
            WidgetLogo(name: "MFHomeHDFC", house: "HDFC Mutual Fund")
            VStack(alignment: .leading, spacing: 3) { // Gap: 3 under the name, no spacing token
                // Gap: Inter 17 in the frame; GT Walsheim Rg 17/23 here, which has no text style
                GapText(Self.fund, family: .walsheim, medium: false, size: 17, lineHeight: 23, color: ColorScale.contentPrimary)
                    .accessibilityAddTraits(.isHeader)
                // Gap: Inter 13 in the frame; GT Walsheim Rg 13/19 here, which has no text style
                GapText(Self.kind, family: .walsheim, medium: false, size: 13, lineHeight: 19, color: ColorScale.contentTertiary)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    /// 34:589: each figure 13 over and under, its name leading and the figure trailing, a 1 pt line between two
    private var rows: some View {
        VStack(spacing: 0) {
            ForEach(Array(Self.figures.enumerated()), id: \.offset) { place, figure in
                if place > 0 {
                    ColorScale.borderDefault
                        .frame(height: 1)
                }
                HStack(alignment: .center, spacing: SpacingScale.spaceMdLg) {
                    // Gap: Inter 15 in the frame; GT Walsheim Rg 15/21 here, which has no text style
                    GapText(figure.label, family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentSecondary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    // Gap: Inter Md 17 in the frame; GT Walsheim Md 17/23 here, which has no text style
                    GapText(figure.value, family: .walsheim, medium: true, size: 17, lineHeight: 23, color: ColorScale.contentPrimary)
                        .fixedSize()
                }
                .padding(.vertical, SpacingScale.spaceMdLg)
                .accessibilityElement(children: .combine)
            }
        }
    }
}

// MARK: - 34:732, the top funds of a kind

/// "Widget / Top funds of a kind: ranked list" (34:732), 299 across: the heading, then the funds in their order,
/// each with its place, its house's logo, its name beside what it returned, its score with the five dots, and its
/// kind. The funds are the frame's.
struct TopFundsWidget: View {
    struct Fund: Equatable {
        let name: String
        let house: String
        let logo: String
        /// What it returned, in percent
        let returned: Double
        /// Its score, out of ten
        let score: Double

        /// How many of the five dots it has: one for every two of its score, to the nearest
        var dots: Int { min(5, max(0, Int((score / 2).rounded()))) }
    }

    static let title = "Top 3 small cap funds"
    static let sub = "Ranked by score · As of 20 Nov 2026"
    static let kind = "Direct • Equity • Small Cap"
    /// 34:736, 34:753, 34:770
    static let funds: [Fund] = [
        Fund(name: "Invesco India Small Cap Fund", house: "Invesco Mutual Fund", logo: "MFHomeInvesco", returned: 21.0, score: 9.7),
        Fund(name: "BANK OF INDIA Small Cap Fund", house: "Bank of India Mutual Fund", logo: "MFHomeBankOfIndia", returned: 18.0, score: 9.1),
        Fund(name: "Bandhan Small Cap Fund", house: "Bandhan Mutual Fund", logo: "MFHomeBandhan", returned: 21.2, score: 8.7),
    ]

    var body: some View {
        VStack(alignment: .leading, spacing: SpacingScale.spaceXl) {
            WidgetHeading(title: Self.title, sub: Self.sub)
            ForEach(Array(Self.funds.enumerated()), id: \.offset) { place, fund in
                row(place + 1, fund)
            }
        }
        .chatWidgetShell()
        .accessibilityElement(children: .contain)
    }

    /// 34:736: the place, the tile, and the fund's details, all from the top
    private func row(_ place: Int, _ fund: Fund) -> some View {
        HStack(alignment: .top, spacing: SpacingScale.spaceLg) {
            // Gap: Inter Md 23 in the frame; GT Walsheim Md 23/29 here, which has no text style
            GapText("\(place)", family: .walsheim, medium: true, size: 23, lineHeight: 29, color: ColorScale.contentPrimary)
                .fixedSize()
            WidgetLogo(name: fund.logo, house: fund.house)
            VStack(alignment: .leading, spacing: 3) { // Gap: 3 between the name, the score and the kind, no spacing token
                HStack(alignment: .top, spacing: SpacingScale.spaceMd) {
                    // Gap: Inter 17 in the frame; GT Walsheim Rg 17/23 here, which has no text style
                    GapText(fund.name, family: .walsheim, medium: false, size: 17, lineHeight: 23, color: ColorScale.contentPrimary)
                        .fixedSize(horizontal: false, vertical: true)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    // Gap: Inter Md 17 in the frame; GT Walsheim Md 17/23 here, which has no text style
                    GapText(String(format: "%.1f%%", fund.returned), family: .walsheim, medium: true, size: 17, lineHeight: 23, color: WidgetInk.rise)
                        .fixedSize()
                }
                HStack(alignment: .center, spacing: SpacingScale.spaceXs) {
                    // Gap: Inter Md 17 in the frame; GT Walsheim Md 17/21 here, which has no text style
                    GapText(String(format: "%.1f", fund.score), family: .walsheim, medium: true, size: 17, lineHeight: 21, color: WidgetInk.score)
                        .fixedSize()
                    dots(fund.dots)
                }
                // Gap: Inter 13 in the frame; GT Walsheim Rg 13/19 here, which has no text style
                GapText(Self.kind, family: .walsheim, medium: false, size: 13, lineHeight: 19, color: ColorScale.contentTertiary)
                    .fixedSize()
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(place). \(fund.name), returned \(String(format: "%.1f", fund.returned)) percent, score \(String(format: "%.1f", fund.score)) out of 10")
    }

    /// 34:746: five dots, 15 across and 3 apart; those earned are green, the rest an outline
    private func dots(_ earned: Int) -> some View {
        HStack(spacing: 3) { // Gap: 3 between two dots, no spacing token
            ForEach(0..<5, id: \.self) { place in
                if place < earned {
                    Circle()
                        .fill(WidgetInk.rise)
                        .frame(width: 15, height: 15)
                } else {
                    Circle()
                        .strokeBorder(WidgetInk.dotEdge, lineWidth: 1) // Gap: the dot's edge is 1 thick, not the hairline
                        .frame(width: 15, height: 15)
                }
            }
        }
        .accessibilityHidden(true)
    }
}

// MARK: - 34:787, what the top funds returned

/// "Widget / Returns of the top funds: bar graph" (34:787), 299 × 345: the heading, then a bar for each fund, 43
/// across and as tall as what it returned (the most is 186), with the figure over it and the house's name under
/// the base line. The fund that returned the most has its bar green; the others are outlines. The funds are the
/// frame's.
struct TopFundReturnsWidget: View {
    static let title = "Top 3 small cap funds"
    static let sub = "3Y annualised return · As of 20 Nov 2026"
    /// 34:793, 34:796, 34:799: the house, and what its fund returned in percent
    static let bars: [(house: String, returned: Double)] = [("Bandhan", 21.2), ("Invesco", 21.0), ("ITI", 20.4)]

    /// How tall the bar of the fund that returned the most is
    static let tallest: CGFloat = 186

    /// How tall a fund's bar is: its share of the most returned
    static func height(of returned: Double) -> CGFloat {
        let most = bars.map(\.returned).max() ?? 1
        return tallest * returned / max(most, 0.01)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: SpacingScale.spaceXl) {
            WidgetHeading(title: Self.title, sub: Self.sub, quiet: true)
            VStack(spacing: SpacingScale.spaceMdLg) {
                plot
                labels
            }
        }
        .chatWidgetShell()
        .accessibilityElement(children: .contain)
    }

    /// 34:792: the bars standing on the base line, 215 with the line, the first and last 17 from the sides
    private var plot: some View {
        let most = Self.bars.map(\.returned).max() ?? 0
        return VStack(spacing: 0) {
            HStack(alignment: .bottom, spacing: 0) {
                ForEach(Array(Self.bars.enumerated()), id: \.offset) { place, bar in
                    if place > 0 { Spacer(minLength: 0) }
                    VStack(spacing: SpacingScale.space2xs) {
                        // Gap: Inter Md 15 in the frame; GT Walsheim Md 15/21 here, which has no text style
                        GapText(String(format: "%.1f%%", bar.returned), family: .walsheim, medium: true, size: 15, lineHeight: 21, color: ColorScale.contentPrimary)
                            .fixedSize()
                        Group {
                            if bar.returned == most {
                                Rectangle().fill(WidgetInk.rise)
                            } else {
                                Rectangle().strokeBorder(ColorScale.borderStrong, lineWidth: 1) // Gap: the bar's edge is 1 thick, not the hairline
                            }
                        }
                        .frame(width: 43, height: Self.height(of: bar.returned))
                    }
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("\(bar.house), \(String(format: "%.1f", bar.returned)) percent")
                }
            }
            .padding(.horizontal, 17) // Gap: 17 beside the first and last bar, no spacing token
            .frame(height: 214, alignment: .bottom)
            ColorScale.borderDefault
                .frame(height: 1)
        }
    }

    /// 34:802: each house's name, 55 across, under the middle of its bar
    private var labels: some View {
        HStack(alignment: .top, spacing: 0) {
            ForEach(Array(Self.bars.enumerated()), id: \.offset) { place, bar in
                if place > 0 { Spacer(minLength: 0) }
                // Gap: Inter 12 in the frame; GT Walsheim Rg 12/17 here, which has no text style
                GapText(bar.house, family: .walsheim, medium: false, size: 12, lineHeight: 17, color: ColorScale.contentTertiary)
                    .fixedSize()
                    .frame(width: 55)
            }
        }
        .padding(.horizontal, 11) // Gap: 11 beside the first and last name, no spacing token
        .accessibilityHidden(true)
    }
}

#Preview {
    ScrollView {
        VStack(spacing: SpacingScale.spaceXl) {
            FundNavWidget()
            TopFundsWidget()
            TopFundReturnsWidget()
        }
        .padding(.vertical, SpacingScale.spaceXl)
    }
}
