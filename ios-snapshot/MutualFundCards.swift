import SwiftUI

// The cards of a fund's page that node 541:10823 adds or redraws (Figma `sub7vIn6sMBlHb4SIWHyek`): the
// advisor's recommendation and the user's investment over the chart (839:3366 and 839:5868, which took the
// place of the advisor's review), the fund's holdings as a map, its split by company size and by sector as rings, and its minimum investments. The chart, the charges, the managers and the fund house are the page's own
// (`MutualFundDetailView`, `FundGrowthChart`, `FundHouseCard`).

/// 839:3366, in the colours of 923:6376: the advisor's recommendation, "Switch your fund", 395 tall, on a ground
/// of its own (#FCF0E5 with a soft light, #FFF5D2, in its middle) inside a hairline edge. Under the title and
/// why, the fund to sell and the fund to buy, each on a white row inside a hairline, with a short line joining
/// the two; then a dark brown pill (#301402), "View switch details", a rule and "by advisory team".
///
/// All of it is the frame's, as written: it draws one state, the same for every fund. The pill opens "Switch
/// fund plan" (839:7301, `FundSwitchPlan`), which the two funds' rows are carried over to: the page is told where
/// the two are on screen, and they are not drawn here while they are away (`carried`). The chevron does nothing
/// yet: no frame draws what it opens. A tap anywhere on the widget is the pill's; it is a widget of the page
/// besides, held and swiped (`askable(.advisory(.switchAdvice))`, which the page gives it).
struct FundSwitchAdvice: View {
    /// The two funds' rows are away, on the switch plan's page or on their way there or back
    var carried = false
    /// "View switch details" was tapped: where the fund to sell's row and the fund to buy's are on screen
    var onDetails: ((CGRect, CGRect) -> Void)? = nil

    /// Where the two rows are on screen, kept without redrawing the card as the page scrolls
    private final class Places {
        var sell = CGRect.zero
        var buy = CGRect.zero
    }

    @State private var places = Places()
    @Environment(\.askAbout) private var ask

    // The widget's colours as 923:6376 has them, which took the place of 839:3366's (#F3F2EA, #F5FAD3 and the
    // #1F1513 pill)
    private static let ground = Color(hex: 0xFCF0E5) // Gap: #FCF0E5, the widget's ground, is unbound
    private static let light = Color(hex: 0xFFF5D2) // Gap: #FFF5D2, the light on that ground, is unbound
    private static let ownPill = Color(hex: 0x301402) // Gap: #301402, this widget's pill, is unbound
    // The portfolio page's card of the same advice (839:8047, `PortfolioSwitchCard`) has these too
    static let titleInk = Color(hex: 0x212121) // Gap: #212121, the title's colour, is unbound
    static let sellInk = Color(hex: 0xEC452D) // Gap: brand/500 has no semantic token
    static let buyInk = Color(hex: 0x00A800) // Gap: utility-green/500 has no semantic token
    static let join = Color(hex: 0xD2CECC) // Gap: #D2CECC, the line joining the two funds, is unbound
    static let pill = Color(hex: 0x1F1513) // Gap: #1F1513, the pill of the portfolio page's card and of the switch plan's page, is unbound
    private static let rule = Color.black // Gap: #000000, the rule over "by advisory team", is unbound

    var body: some View {
        // The ground is the widget's own colour, so it is drawn behind, with Shadow/2, and not by the surface
        Surface(surface: nil, radius: .radius27, border: .borderSubtle) {
            ZStack {
                // 923:6377: a soft light, 308 × 224, in the widget's middle
                RoundedRectangle(cornerRadius: 26.659, style: .continuous) // Gap: radius 26.66 has no radius token
                    .fill(Self.light)
                    .frame(height: 224)
                    .padding(.horizontal, 28) // Gap: 28 from the widget's edges, no spacing token
                    .blur(radius: 70.85)
                VStack(alignment: .leading, spacing: 0) {
                    // 839:5906, 839:5931: the title and a chevron at the trailing end, 2 under the title's top
                    HStack(alignment: .top, spacing: 0) {
                        // Gap: Outfit Medium 23/29 in the frame (H4 on a 29 pt line), in the unbound #212121; GT
                        // Walsheim Medium here
                        GapText("Switch your fund", family: .walsheim, medium: true, size: 23, lineHeight: 29, color: Self.titleInk)
                            .fixedSize()
                            .padding(.leading, 4) // Gap: the title is 4 further in than the rows, no spacing token
                            .accessibilityAddTraits(.isHeader)
                        Spacer(minLength: 0)
                        Image("MFInvestmentChevron")
                            .frame(width: 9.073, height: 15.679)
                            .padding(.trailing, 6) // Gap: the chevron is 21 from the widget's edge, 6 past the rows'; no spacing token
                            .padding(.top, 2) // Gap: 2 under the title's top, no spacing token
                            .accessibilityHidden(true)
                    }
                    // 839:5938. Gap: Outfit Regular 15/21 in the frame (P4 on a 21 pt line); GT Walsheim here
                    GapText("You have invested a great amount in the fund but stop for now", family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentTertiary)
                        .frame(maxWidth: 308, minHeight: 42, alignment: .topLeading)
                        .padding(.leading, 4) // Gap: as far in as the title, no spacing token
                        .padding(.top, 3) // Gap: 3 under the title, no spacing token
                    // 839:5937: the two funds, 13 apart, and the line joining them behind
                    VStack(spacing: 13) { // Gap: 13 between the two funds, no spacing token
                        // 923:6383, 923:6390: each row has the hairline in the subtle border's colour now
                        FundSwitchRow(word: "Sell", ink: Self.sellInk, logo: "MFHomeKotak", name: "Kotak Pru Large Cap", edged: true, edge: BorderTokens.hairline)
                            .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { places.sell = $0 }
                            .opacity(carried ? 0 : 1)
                        FundSwitchRow(word: "Buy", ink: Self.buyInk, logo: "MFHomeAdityaBirla", name: "Nippon Pru Large Cap", edged: true, edge: BorderTokens.hairline)
                            .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { places.buy = $0 }
                            .opacity(carried ? 0 : 1)
                    }
                    .background {
                        // 839:5936: 3 across and 24 tall, a point before the rows' middle
                        Self.join
                            .frame(width: 3, height: 24)
                            .offset(x: -1, y: 3.5)
                    }
                    .padding(.top, 21) // Gap: 21 under why, no spacing token
                    // 839:6425: the pill, 53 tall. Gap: Md 15/23 has no text style; Shadow/1 is drawn without its spread
                    GapText("View switch details", family: .walsheim, medium: true, size: 15, lineHeight: 23, color: ColorScale.contentOnColor)
                        .fixedSize()
                        .frame(maxWidth: .infinity)
                        .frame(height: 53)
                        .background(Capsule().fill(Self.ownPill).dsShadow(.shadow1))
                        .padding(.horizontal, 2) // Gap: the pill is 17 from the widget's edges, no spacing token
                        .padding(.top, 21) // Gap: 21 under the funds, no spacing token
                        .accessibilityAddTraits(.isButton)
                    // 839:3387: the rule, its foot 27 under the pill, and 4 wider each side than the funds are
                    Self.rule
                        .frame(height: 1)
                        .padding(.horizontal, -4) // Gap: the rule is 11 from the widget's edges, no spacing token
                        .padding(.top, 26) // Gap: the rule's foot is 27 under the pill, no spacing token
                    // 839:3386. Gap: Merriweather Medium 15/19 in the frame, which the app does not have; Reckless
                    // Medium 15/19 here, which has no text style
                    GapText("by advisory team", family: .reckless, medium: true, size: 15, lineHeight: 19, color: ColorScale.contentPrimary)
                        .fixedSize()
                        .padding(.leading, 2) // Gap: 17 from the widget's edge, no spacing token
                        .padding(.top, 9) // Gap: 9 under the rule, no spacing token
                }
                .padding(.horizontal, 15) // Gap: 15 inside the widget, no spacing token
                .padding(.top, 19) // Gap: 19 over the title, no spacing token
                .padding(.bottom, 13) // Gap: 13 under "by advisory team", no spacing token
            }
        }
        .background(RoundedRectangle(cornerRadius: RadiusToken.radius27.value, style: .continuous).fill(Self.ground).dsShadow(.shadow2))
        // A tap anywhere on the widget is the pill's. A finger lifted after a hold is not a tap: the widget is
        // then held, lifted out of the page (`askable`)
        .contentShape(RoundedRectangle(cornerRadius: RadiusToken.radius27.value, style: .continuous))
        .onTapGesture {
            guard let onDetails, !carried, ask.held == nil else { return }
            Haptics.tap()
            onDetails(places.sell, places.buy)
        }
        .accessibilityElement(children: .contain)
    }
}

/// 839:5908, 839:5924: a fund on a white row, 63 tall: the house's logo on its tile, 37, whether it is to sell
/// or to buy in Md 17/23, and the fund's name. On a white card the row has an edge (839:8055, the portfolio
/// page's)
struct FundSwitchRow: View {
    let word: String
    let ink: Color
    let logo: String
    let name: String
    var edged = false
    /// How thick that edge is: 1 on the portfolio page's card, and the hairline on a fund's page (923:6383)
    var edge: CGFloat = 1

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 9) { // Gap: 9 from the word to the name, no spacing token
            // Gap: Md 17/23 in a colour of its own (H6's own face and line)
            GapText(word, family: .walsheim, medium: true, size: 17, lineHeight: 23, color: ink)
                .fixedSize()
            // 839:5919, 839:5926. Gap: Outfit Regular 17/23 in the frame; GT Walsheim Regular 17/23 here, which has
            // no text style
            GapText(name, family: .walsheim, medium: false, size: 17, lineHeight: 23, color: ColorScale.contentPrimary)
                .lineLimit(1)
        }
        .padding(.leading, 61) // Gap: the word starts 61 in, no spacing token
        .padding(.trailing, 13) // Gap: 13 inside the row's trailing end, no spacing token
        .frame(maxWidth: .infinity, minHeight: 63, alignment: .leading)
        .overlay(alignment: .leading) {
            // 839:5920, 839:5927: the frame rounds this tile by 9, a point more than the component's own
            FundHouseLogo(name: logo, side: 37)
                .padding(.leading, 13) // Gap: 13 inside the row, no spacing token
        }
        .background(RoundedRectangle(cornerRadius: RadiusToken.radius23.value, style: .continuous).fill(ColorScale.surfaceWidget))
        .overlay {
            if edged {
                RoundedRectangle(cornerRadius: RadiusToken.radius23.value, style: .continuous)
                    .strokeBorder(ColorScale.borderSubtle, lineWidth: edge) // Gap: a 1 pt edge on the portfolio page's card, not the hairline
            }
        }
        .accessibilityElement(children: .combine)
    }
}

/// 839:5868: "Your investment", 201 tall: under the title, a box with what the user's holding in the fund is
/// worth now, and how far it has risen, over what was put in.
///
/// All of it is the frame's, as written: it draws one state, the same for every fund. The chevron does nothing
/// yet: no frame draws what it opens.
struct FundYourInvestment: View {
    private static let titleInk = Color(hex: 0x212121) // Gap: #212121, the title's colour, is unbound
    private static let risen = Color(hex: 0x3FD519) // Gap: utility-green/400 has no semantic token

    var body: some View {
        Surface(surface: .surfaceWidget, radius: .radius23) {
            VStack(alignment: .leading, spacing: 0) {
                // 839:5869, 839:5870: the title and a chevron at the trailing end
                HStack(spacing: 0) {
                    // Gap: Md 19/27 in the unbound #212121 (H5's own face and line)
                    GapText("Your investment", family: .walsheim, medium: true, size: 19, lineHeight: 27, color: Self.titleInk)
                        .fixedSize()
                        .accessibilityAddTraits(.isHeader)
                    Spacer(minLength: 0)
                    Image("MFInvestmentChevron")
                        .frame(width: 9.073, height: 15.679)
                        .padding(.trailing, 6) // Gap: the chevron is 21 from the card's edge, 6 past the box's; no spacing token
                        .accessibilityHidden(true)
                }
                .padding(.leading, 4) // Gap: the title is 4 further in than the box, no spacing token
                // 839:5871: the box, 116 tall
                VStack(spacing: 0) {
                    // The worth is 17 under the box's top, and what is before it a little under that
                    HStack(alignment: .top, spacing: 0) {
                        label("Current value")
                            .padding(.top, 3) // Gap: 3 under the worth's top, no spacing token
                        // 839:5879, 839:5877: the mark points up, 9 after the words and 3 before the figure
                        Image("MFInvestmentRise")
                            .frame(width: 10, height: 10)
                            .padding(.leading, 9) // Gap: 9 after the words, no spacing token
                            .padding(.top, 8) // Gap: 8 under the worth's top, no spacing token
                            .accessibilityHidden(true)
                        // Gap: Md 15/23 has no text style
                        GapText("38.32%", family: .walsheim, medium: true, size: 15, lineHeight: 23, color: Self.risen)
                            .fixedSize()
                            .padding(.leading, 3) // Gap: 3 after the mark, no spacing token
                            .padding(.top, 2) // Gap: 2 under the worth's top, no spacing token
                        Spacer(minLength: SpacingScale.spaceXs)
                        // 839:5876. Gap: Md 19/25 has no text style
                        GapText("Rs3,84,508", family: .walsheim, medium: true, size: 19, lineHeight: 25, color: Self.risen)
                            .fixedSize()
                    }
                    .padding(.top, 17) // Gap: 17 inside the box, no spacing token
                    .padding(.bottom, 14) // Gap: 14 over the rule, no spacing token
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("Current value Rs3,84,508, up 38.32%")
                    // 839:5872
                    ColorScale.borderSubtle
                        .frame(height: 1) // Gap: a 1 pt rule, not the hairline
                        .padding(.leading, -15) // Gap: the rule is the box's whole width, no spacing token
                        .padding(.trailing, -17) // Gap: the rule is the box's whole width, no spacing token
                    HStack(alignment: .top, spacing: 0) {
                        label("Invested")
                            .padding(.top, 3) // Gap: 3 under the figure's top, no spacing token
                        Spacer(minLength: SpacingScale.spaceXs)
                        // 839:5878: P3
                        DsText("Rs2,77,986", variant: .p3, color: .contentPrimary)
                            .fixedSize()
                    }
                    .padding(.top, 15) // Gap: 15 under the rule, no spacing token
                    .padding(.bottom, 19) // Gap: 19 inside the box, no spacing token
                    .accessibilityElement(children: .combine)
                }
                .padding(.leading, 15) // Gap: 15 inside the box, no spacing token
                .padding(.trailing, 17) // Gap: 17 inside the box's trailing edge, no spacing token
                .clipShape(RoundedRectangle(cornerRadius: RadiusToken.radius15.value, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: RadiusToken.radius15.value, style: .continuous).strokeBorder(ColorScale.borderSubtle, lineWidth: 1)) // Gap: a 1 pt edge, not the hairline
                .padding(.top, 17) // Gap: 17 under the title, no spacing token
            }
            .padding(.horizontal, 15) // Gap: 15 inside the card, no spacing token
            .padding(.top, 17) // Gap: 17 over the title, no spacing token
            .padding(.bottom, 24) // Gap: 24 under the box, no spacing token
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .contain)
    }

    /// 839:5874, 839:5875: P4 on this page's 21 pt line
    private func label(_ words: String) -> some View {
        GapText(words, family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentSecondary)
            .fixedSize()
    }
}

/// A card of the page with a title and a few words at its leading side and a picture at its trailing side
/// (541:11943, 541:12061, 541:12093), 203 tall: the title 19 in and 17 down, the words in a column 130 across
/// under it, and the picture in the middle of the card's height, `trailing` from its trailing edge
struct FundPictureCard<Picture: View>: View {
    let title: String
    let words: String
    /// How far the picture is from the card's trailing edge
    let trailing: CGFloat
    @ViewBuilder let picture: () -> Picture

    private static var titleInk: Color { Color(hex: 0x212121) } // Gap: #212121, the titles' colour, is unbound

    var body: some View {
        Surface(surface: .surfaceWidget, radius: .radius23) {
            HStack(alignment: .center, spacing: 0) {
                VStack(alignment: .leading, spacing: 3) { // Gap: 3 under the title, no spacing token
                    // Gap: Md 19/27 in the unbound #212121 (H5's own face and line)
                    GapText(title, family: .walsheim, medium: true, size: 19, lineHeight: 27, color: Self.titleInk)
                        .fixedSize()
                        .accessibilityAddTraits(.isHeader)
                    // P5 on its 19 pt line, in the secondary ink
                    GapText(words, family: .walsheim, medium: false, size: 13, lineHeight: 19, color: ColorScale.contentSecondary)
                        .frame(width: 130, alignment: .leading)
                    Spacer(minLength: 0)
                }
                .padding(.leading, 19) // Gap: 19 inside the card, no spacing token
                .padding(.top, 17) // Gap: 17 over the title, no spacing token
                Spacer(minLength: 0)
                picture()
                    .padding(.trailing, trailing)
            }
            .frame(height: 203)
        }
    }
}

/// 541:11947: a fund's holdings as a map, 190 × 169: a cell for each holding, as large as its share of what is
/// shown, the largest first from the leading side, with the company's logo, its short name where there is room,
/// and its share. The frame's is 20 holdings; a fund's largest twenty are mapped.
struct FundHoldingsMap: View {
    let holdings: [MutualFund.Holding]

    static let size = CGSize(width: 190, height: 169)
    private static let shareInk = Color(hex: 0x00A800) // Gap: utility-green/500 has no semantic token
    private static let gapInk = Color(hex: 0x8C8886, opacity: 0.2) // Gap: #8C8886 20%, between the cells, is unbound

    /// Where each of `shares` goes in `room`, the largest first: laid in rows along the room's shorter side, each
    /// row taking holdings while that keeps its cells nearer to square (a squarified map)
    static func cells(for shares: [Double], in room: CGRect) -> [CGRect] {
        let total = shares.reduce(0, +)
        guard total > 0, room.width > 0, room.height > 0 else { return shares.map { _ in .zero } }
        let scale = Double(room.width * room.height) / total
        var areas = shares.map { $0 * scale }
        var cells: [CGRect] = []
        var left = room
        // How far from square the worst cell of a row is, the row laid along a side `side` long
        func worst(_ row: [Double], _ side: Double) -> Double {
            let sum = row.reduce(0, +)
            guard let most = row.max(), let least = row.min(), sum > 0, least > 0 else { return .infinity }
            return max(side * side * most / (sum * sum), sum * sum / (side * side * least))
        }
        while !areas.isEmpty {
            let side = Double(min(left.width, left.height))
            var row = [areas[0]]
            var next = 1
            while next < areas.count, worst(row + [areas[next]], side) <= worst(row, side) {
                row.append(areas[next])
                next += 1
            }
            let sum = row.reduce(0, +)
            let thick = CGFloat(sum / side)
            var along: CGFloat = 0
            for area in row {
                let long = CGFloat(area / sum * side)
                if left.width >= left.height {
                    // A column down the leading side
                    cells.append(CGRect(x: left.minX, y: left.minY + along, width: thick, height: long))
                } else {
                    cells.append(CGRect(x: left.minX + along, y: left.minY, width: long, height: thick))
                }
                along += long
            }
            if left.width >= left.height {
                left = CGRect(x: left.minX + thick, y: left.minY, width: max(left.width - thick, 0), height: left.height)
            } else {
                left = CGRect(x: left.minX, y: left.minY + thick, width: left.width, height: max(left.height - thick, 0))
            }
            areas.removeFirst(row.count)
        }
        return cells
    }

    var body: some View {
        let shown = Array(holdings.sorted { $0.share > $1.share }.prefix(20))
        let cells = Self.cells(for: shown.map(\.share), in: CGRect(origin: .zero, size: Self.size))
        ZStack(alignment: .topLeading) {
            Self.gapInk
            ForEach(Array(shown.enumerated()), id: \.element.id) { place, holding in
                let cell = cells[place]
                cellView(holding, in: cell)
                    .frame(width: max(cell.width - 0.555, 0), height: max(cell.height - 0.555, 0))
                    .background(ColorScale.surfaceWidget)
                    .offset(x: cell.minX + 0.277, y: cell.minY + 0.277)
            }
        }
        .frame(width: Self.size.width, height: Self.size.height, alignment: .topLeading)
        .clipShape(RoundedRectangle(cornerRadius: RadiusToken.radius15.value, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: RadiusToken.radius15.value, style: .continuous).strokeBorder(ColorScale.borderSubtle, lineWidth: 0.555)) // Gap: the map's 0.555 edge is not the hairline
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Holdings: " + shown.prefix(5).map { "\($0.short) \(String(format: "%.2f", $0.share)) percent" }.joined(separator: ", "))
    }

    /// A cell: the logo, the short name and the share, in one of the frame's three sizes by the room there is;
    /// the smallest has no name
    @ViewBuilder private func cellView(_ holding: MutualFund.Holding, in cell: CGRect) -> some View {
        let least = min(cell.width, cell.height)
        // The frame's sizes, at the 190 the map is drawn at (its own is 178)
        let tier: (logo: CGFloat, name: CGFloat?, share: CGFloat, gap: CGFloat) = least >= 46 ? (14.2, 5.9, 6.5, 1.8) : least >= 28 ? (10.6, 4.7, 5.3, 1.2) : (8.3, nil, 4.7, 1.2)
        VStack(spacing: tier.gap) {
            Image(holding.logo)
                .resizable()
                .scaledToFit()
                .frame(width: tier.logo * 0.8, height: tier.logo * 0.8)
                .clipShape(RoundedRectangle(cornerRadius: tier.logo * 0.14, style: .continuous)) // Gap: a logo's own small radius
                .frame(width: tier.logo, height: tier.logo)
            if let name = tier.name {
                // Gap: Rg at the map's own small sizes, which have no text style
                GapText(holding.short, family: .walsheim, medium: false, size: name, lineHeight: name * 1.2, color: ColorScale.contentPrimary)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                    .padding(.horizontal, 1) // Gap: 1 from the cell's sides, no spacing token
            }
            GapText(String(format: "%.2f%%", holding.share), family: .walsheim, medium: false, size: tier.share, lineHeight: tier.share * 1.2, color: Self.shareInk)
                .fixedSize()
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

/// 433:5344 ("Pie chart"): shares of a whole as a ring, 129 across: up to five parts, the largest first from
/// twelve o'clock, clockwise, with a little room between them. `centre` is what is written in its middle.
struct FundPie: View {
    /// The parts, in any order and of any sum: the five largest are drawn, as shares of those five
    let shares: [Double]
    var centre: (figure: String, under: String)?

    static let side: CGFloat = 129
    /// The ring is between 43 and 61 out from the middle, and its parts are 1.5 degrees apart
    static let ring = (inner: CGFloat(43), outer: CGFloat(61), apart: 1.5)
    /// The parts' colours, in turn. Gap: none of them has a semantic token
    static let inks: [UInt32] = [0x3FD519, 0xCC97D7, 0xFEBD12, 0xFF678F, 0x7B8AA0]

    /// Where each part starts and how far round it goes, in degrees from twelve o'clock: the five largest,
    /// the largest first
    static func parts(_ shares: [Double]) -> [(from: Double, sweep: Double)] {
        let drawn = Array(shares.filter { $0 > 0 }.sorted(by: >).prefix(5))
        let total = drawn.reduce(0, +)
        guard total > 0 else { return [] }
        var from = 0.0
        return drawn.map { share in
            let sweep = share / total * 360
            defer { from += sweep }
            return (from, sweep)
        }
    }

    var body: some View {
        let parts = Self.parts(shares)
        ZStack {
            ForEach(Array(parts.enumerated()), id: \.offset) { place, part in
                FundDial.Band(inner: Self.ring.inner, outer: Self.ring.outer, from: part.from + (parts.count > 1 ? Self.ring.apart / 2 : 0), sweep: max(part.sweep - (parts.count > 1 ? Self.ring.apart : 0), 0.02))
                    .fill(Color(hex: Self.inks[place % Self.inks.count])) // Gap: the ring's colours have no semantic token
            }
            if let centre {
                VStack(spacing: 0) {
                    // Gap: Md 16.43 at 9% tracking, which has no text style
                    GapText(centre.figure, family: .walsheim, medium: true, size: 16.429, lineHeight: 17.646, trackingPercent: 9, color: ColorScale.contentPrimary)
                        .fixedSize()
                    // Gap: Rg 7.91, which has no text style
                    GapText(centre.under, family: .walsheim, medium: false, size: 7.91, lineHeight: 11.561, color: ColorScale.contentSecondary)
                        .fixedSize()
                }
            }
        }
        .frame(width: Self.side, height: Self.side)
        .accessibilityHidden(true)
    }
}

/// 541:10982: "Minimum investments", 317 tall: the least for a first and a second investment in a box, and
/// under "SIP" the least for an SIP in a box of its own
struct FundMinimums: View {
    /// The least for an SIP, as the fund's facts have it ("Rs500")
    let sip: String

    private static var titleInk: Color { Color(hex: 0x212121) } // Gap: #212121, the titles' colour, is unbound
    private static let sipInk = Color(hex: 0xB47E00) // Gap: accent-yellow/500 has no semantic token
    /// The least for an investment that is not an SIP, as the frame writes it for both
    static let lumpSum = "Rs1,000"

    var body: some View {
        Surface(surface: .surfaceWidget, radius: .radius23) {
            VStack(alignment: .leading, spacing: 0) {
                // Gap: Md 19/27 in the unbound #212121 (H5's own face and line)
                GapText("Minimum investments", family: .walsheim, medium: true, size: 19, lineHeight: 27, color: Self.titleInk)
                    .fixedSize()
                    .padding(.leading, 4) // Gap: the title is 4 further in than the boxes, no spacing token
                    .accessibilityAddTraits(.isHeader)
                box {
                    line("Minimum for 1st investment", Self.lumpSum)
                        .frame(height: 57)
                    ColorScale.borderSubtle.frame(height: 1) // Gap: a 1 pt rule, not the hairline
                    line("Minimum for 2nd investment", Self.lumpSum)
                        .frame(height: 58)
                }
                .padding(.top, 17) // Gap: 17 under the title, no spacing token
                // 541:10995: P4 on this page's 21 pt line, in the charges' yellow
                GapText("SIP", family: .walsheim, medium: false, size: 15, lineHeight: 21, color: Self.sipInk)
                    .fixedSize()
                    .padding(.leading, 15) // Gap: 15 inside the boxes' edge, no spacing token
                    .padding(.top, 34) // Gap: 34 under the first box, no spacing token
                box {
                    line("Minimum for SIP", sip)
                        .frame(height: 61)
                }
                .padding(.top, 7) // Gap: 7 under "SIP", no spacing token
            }
            .padding(.horizontal, 15) // Gap: 15 inside the card, no spacing token
            .padding(.top, 17) // Gap: 17 over the title, no spacing token
            .padding(.bottom, 17) // Gap: 17 under the last box, no spacing token
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func box<Lines: View>(@ViewBuilder lines: () -> Lines) -> some View {
        VStack(spacing: 0, content: lines)
            .clipShape(RoundedRectangle(cornerRadius: RadiusToken.radius15.value, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: RadiusToken.radius15.value, style: .continuous).strokeBorder(ColorScale.borderSubtle, lineWidth: 1)) // Gap: a 1 pt edge, not the hairline
    }

    /// 541:10987, 541:10989: what it is the least for, and the least, in Md 21/27, both in the secondary ink
    private func line(_ name: String, _ least: String) -> some View {
        HStack(spacing: 0) {
            GapText(name, family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentSecondary)
                .lineLimit(1)
            Spacer(minLength: SpacingScale.spaceXs)
            // Gap: Md 21/27 has no text style
            GapText(least, family: .walsheim, medium: true, size: 21, lineHeight: 27, color: ColorScale.contentSecondary)
                .fixedSize()
        }
        .padding(.horizontal, 15) // Gap: 15 inside a box, no spacing token
        .accessibilityElement(children: .combine)
    }
}

#Preview {
    ScrollView {
        VStack(spacing: 23) { // Gap: 23 between the cards, no spacing token
            FundSwitchAdvice()
            FundYourInvestment()
            FundPictureCard(title: "Market cap split", words: "What the fund holds hybrid fund here in simple paragraph", trailing: 40) {
                FundPie(shares: [66, 24, 10], centre: ("₹4.82L", "Total value"))
            }
            FundMinimums(sip: "Rs500")
        }
        .padding(SpacingScale.spaceMdLg)
    }
}
