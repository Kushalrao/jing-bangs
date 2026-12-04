import SwiftUI

/// The app's Explore tab (Figma `rN4tByoQwh7z7cbpkByZjC` node 84:3350): the tabs' top (the rule and "Explore", H1
/// in the unbound #33302D, 19 in), under it a line on what there is to explore (84:4133), and two sections,
/// "Mutual funds" (84:4201) and "Fixed deposits" (84:4200), 37 apart. A section is its name (H4) and, 17 under
/// it, a card (`ExploreCard`), warm for the mutual funds and pale blue for the fixed deposits: a white list of
/// four rows and under it a black pill, "Explore all".
///
/// The frame's rows are stand-ins: both of its lists are the same four kinds of fund, each with "Personal
/// details" under it and a mark from a settings page. The owner asked for real content only, so the rows here
/// are the app's own:
///
/// - "Mutual funds": the frame's four kinds in its order (equity, hybrid, index, debt), each with what its funds
///   invest in and opening its own page (`MutualFundCategoryView`); the pill opens the mutual funds' explore page.
/// - "Fixed deposits": two banks, each with its best rate and opening its page, and two of what someone might be
///   after ("Short term", "Long term"), each opening the fixed deposits' page narrowed to it; the pill opens that
///   page as it is.
///
/// A row's mark is the frame's tile, 41 across in one of its three colours, with a symbol for what the row is;
/// a bank has its logo there.
struct AppExplorePage: View {
    /// The screen's safe area: the page is laid out over the whole screen
    let insets: EdgeInsets

    @Environment(\.openArea) private var openArea
    @Environment(\.footScrolled) private var footScrolled

    private static let headInk = Color(hex: 0x33302D) // Gap: #33302D, "Explore", is unbound
    private static let ground = Color(hex: 0xFCFCFC) // Gap: #FCFCFC, the page's ground, is unbound
    /// 84:4133: what there is to explore
    static let intro = "Explore mutual funds and fixed deposits with expert financial guidance, backed by verified data and insights from Decade’s SEBI-registered wealth advisors."

    /// The kinds of fund the first list has, in the frame's order, with the symbol and the tile each has
    static let fundKinds: [(kind: FundCategory, symbol: String, tile: ExploreTile)] = [
        (.equity, "chart.line.uptrend.xyaxis", .purple), (.hybrid, "circle.lefthalf.filled", .slate),
        (.index, "list.number", .red), (.debt, "building.columns", .red),
    ]
    /// The banks the second list has: the first two the fixed deposits' page has to browse
    static let banks: [FixedDepositsView.Deposit] = Array(FixedDepositsHomeView.browse.prefix(2))
    /// What someone might be after
    static let intents: [FixedDepositsHomeView.Intent] = [.shortTerm, .longTerm]

    /// The line under a kind of fund: what its funds invest in, in the words its own page has
    static func about(_ kind: FundCategory) -> String { "Invest in \(kind.invests)" }
    /// The line under a bank: its best rate
    static func about(_ bank: FixedDepositsView.Deposit) -> String { "Up to \(bank.rate) PA" }

    var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 0) {
                // 84:3437: H1's type in the unbound #33302D
                GapText("Explore", family: .reckless, medium: false, size: 45, lineHeight: 49, color: Self.headInk)
                    .fixedSize()
                    .padding(.leading, 19) // Gap: "Explore" is 19 in, no spacing token
                    .accessibilityAddTraits(.isHeader)
                // 84:4133: 7 under "Explore", 19 in from each side. Gap: P4 on a 21 pt line (the token's line is 23)
                GapText(Self.intro, family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentTertiary)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 19) // Gap: the line is 19 in, no spacing token
                    .padding(.top, SpacingScale.spaceSm)
                // 84:4201
                section("Mutual funds", tint: .funds, onAll: { openArea(.mutualFunds(held: false)) }) {
                    ForEach(Self.fundKinds, id: \.kind.id) { each in
                        ExploreRow(mark: .symbol(each.symbol, each.tile), title: each.kind.title, detail: Self.about(each.kind)) {
                            openArea(.fundCategory(each.kind))
                        }
                    }
                }
                .padding(.top, 27) // Gap: 27 under the line, no spacing token
                // 84:4200
                section("Fixed deposits", tint: .deposits, onAll: { openArea(.fixedDeposits(held: false)) }) {
                    ForEach(Self.banks) { bank in
                        ExploreRow(mark: .logo(bank.logo), title: bank.name, detail: Self.about(bank)) {
                            openArea(.depositBank(bank))
                        }
                    }
                    ForEach(Self.intents, id: \.self) { intent in
                        ExploreRow(mark: .symbol(intent.icon, .red), title: intent.rawValue, detail: intent.detail) {
                            openArea(.depositIntent(intent))
                        }
                    }
                }
                .padding(.top, 37) // Gap: 37 between the sections, no spacing token
            }
            // 84:3437 is 87 down the frame, 43 under its status bar
            .padding(.top, insets.top + 43) // Gap: 43 under the status bar, no spacing token
            // Room under the last card for the advisor's field and the bar of tabs
            .padding(.bottom, AppTabsView.fieldRise + 40) // Gap: clear of the foot, no spacing token
            .frame(maxWidth: .infinity, alignment: .topLeading)
            .overlay(alignment: .top) { PageTopRule(insets: insets) }
            .background(alignment: .top) { TabGround(shift: insets.top - AppHomePage.frameTop) }
        }
        .onScrollGeometryChange(for: FootScroll.self) {
            FootScroll(down: $0.contentOffset.y + $0.contentInsets.top, most: $0.contentSize.height - $0.containerSize.height)
        } action: { _, spot in
            footScrolled(spot)
        }
        .background(Self.ground)
    }

    /// A section: its name (84:3441, H4 on the frame's 29 pt line, 19 in) and, 17 under it, its card, 15 in
    private func section<Rows: View>(_ name: String, tint: ExploreTint, onAll: @escaping () -> Void, @ViewBuilder rows: () -> Rows) -> some View {
        let rows = rows()
        return VStack(alignment: .leading, spacing: 17) { // Gap: 17 from the name to the card, no spacing token
            // H4's own line is 35: from the top of the frame's 29, its words are where the frame has them
            DsText(name, variant: .h4)
                .fixedSize()
                .frame(height: 29, alignment: .top)
                .padding(.leading, 4) // Gap: the name is 19 in, 4 past the card's edge; no spacing token
                .accessibilityAddTraits(.isHeader)
            ExploreCard(name: name, tint: tint, onAll: onAll) { rows }
        }
        .padding(.horizontal, SpacingScale.spaceLg)
    }
}

/// What a section's card is coloured with: its ground, and the light low in it. None of the four is bound
enum ExploreTint {
    /// 84:3439, the mutual funds': warm
    case funds
    /// 84:4169, the fixed deposits': pale blue
    case deposits

    var ground: Color {
        switch self {
        case .funds: Color(hex: 0xFCF0E5) // Gap: #FCF0E5, the mutual funds' card, is unbound
        case .deposits: Color(hex: 0xE5F3FC) // Gap: #E5F3FC, the fixed deposits' card, is unbound
        }
    }

    var light: Color {
        switch self {
        case .funds: Color(hex: 0xFFF5D2) // Gap: #FFF5D2, the light in the mutual funds' card, is unbound
        case .deposits: Color(hex: 0xFFFCD2) // Gap: #FFFCD2, the light in the fixed deposits' card, is unbound
        }
    }
}

/// The colours the frame's tiles have (84:4141, 84:4147, 84:4153), none of them bound
enum ExploreTile {
    case purple, slate, red

    var color: Color {
        switch self {
        case .purple: Color(hex: 0xA872B3) // Gap: #A872B3, the first tile, is unbound
        case .slate: Color(hex: 0x64768E) // Gap: #64768E, the second tile, is unbound
        case .red: Color(hex: 0xC63F2B) // Gap: #C63F2B, the third and fourth tiles, is unbound
        }
    }
}

/// 84:3439, 84:4169: a section's card, in its section's colour (`ExploreTint`: warm #FCF0E5 for the mutual
/// funds, pale blue #E5F3FC for the fixed deposits) with corners of 35 and a pale yellow light low in it: 9 in from its
/// edges a white list with corners of 23, its rows 31 apart with 17 over the first and under the last, and 21
/// under the list a black pill, "Explore all" with a chevron (84:3511), 25 over the card's foot.
private struct ExploreCard<Rows: View>: View {
    /// What the section is, for the pill's label
    let name: String
    let tint: ExploreTint
    let onAll: () -> Void
    @ViewBuilder let rows: Rows

    var body: some View {
        VStack(spacing: 21) { // Gap: 21 from the list to the pill
            Surface(surface: .surfaceWidget, radius: .radius23) {
                VStack(spacing: 31) { // Gap: 31 between two rows, no spacing token
                    rows
                }
                .padding(.horizontal, SpacingScale.spaceLg)
                .padding(.vertical, 17) // Gap: 17 over the first row and under the last, no spacing token
            }
            pill
        }
        .padding([.horizontal, .top], SpacingScale.spaceMd)
        .padding(.bottom, SpacingScale.space2xl)
        .frame(maxWidth: .infinity)
        .background {
            tint.ground
                // 84:3440, 84:4170: 308 × 224, its middle 85.5 under the card's, blurred
                .overlay {
                    RoundedRectangle(cornerRadius: 26.659, style: .continuous) // Gap: the light's own corners, no radius token
                        .fill(tint.light)
                        .frame(width: 308, height: 224)
                        .blur(radius: 35.4)
                        .offset(x: 2, y: 85.5)
                }
        }
        .clipShape(RoundedRectangle(cornerRadius: RadiusToken.radius35.value, style: .continuous))
    }

    /// 84:3511: P4 on the frame's 21 pt line in white, 9 before a white chevron, in a black pill with Shadow/1
    private var pill: some View {
        Button {
            Haptics.tap()
            onAll()
        } label: {
            Surface(surface: .surfaceInverse, shape: .capsule, shadow: .token(.shadow1)) {
                Stack(direction: .horizontal, gap: .spaceMd, alignment: .center) {
                    DsText("Explore all", variant: .p4, color: .contentOnColor)
                        .fixedSize()
                        .frame(height: 21)
                    Image(systemName: "chevron.right")
                        .font(.system(size: 11, weight: .semibold)) // ds-lint-ignore: no_hand_set_type (an SF Symbol's size)
                        .foregroundStyle(ColorScale.contentOnColor)
                        .frame(width: 7, height: 11)
                        .accessibilityHidden(true)
                }
                .padding(.horizontal, SpacingScale.spaceLg)
                .padding(.vertical, 11) // Gap: 11 over and under the words, no spacing token
            }
        }
        .buttonStyle(ExplorePress())
        .accessibilityLabel("Explore all \(name.lowercased())")
    }
}

/// 84:4163: a row of a section's list, 43 tall: its mark 41 across, 15 before its name (H6) with a line about it
/// 1 under the name (P5 on the frame's 19 pt line, tertiary), and a chevron at the trailing end.
private struct ExploreRow: View {
    enum Mark {
        /// An SF Symbol in white on one of the frame's tiles
        case symbol(String, ExploreTile)
        /// A bank's logo, by its image set
        case logo(String)
    }

    let mark: Mark
    let title: String
    let detail: String
    let action: () -> Void

    private static let markSide: CGFloat = 41
    static let tall: CGFloat = 43

    var body: some View {
        Button {
            Haptics.tap()
            action()
        } label: {
            Stack(direction: .horizontal, gap: .spaceLg, alignment: .center) {
                markView
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 1) { // Gap: 1 from the name to its line, no spacing token
                    DsText(title, variant: .h6)
                        .lineLimit(1)
                        .frame(height: 23)
                    DsText(detail, variant: .p5, color: .contentTertiary)
                        .lineLimit(1)
                        .frame(height: 19)
                }
                Spacer(minLength: 0)
                // 84:4143
                Image(systemName: "chevron.right")
                    .font(.system(size: 13, weight: .semibold)) // ds-lint-ignore: no_hand_set_type (an SF Symbol's size)
                    .foregroundStyle(ColorScale.contentTertiary)
                    .frame(width: 8, height: 13)
                    .accessibilityHidden(true)
            }
            .frame(maxWidth: .infinity, minHeight: Self.tall, alignment: .leading)
            .contentShape(Rectangle())
        }
        .buttonStyle(ExplorePress())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(title), \(detail)")
        .accessibilityAddTraits(.isButton)
    }

    @ViewBuilder private var markView: some View {
        let tile = RoundedRectangle(cornerRadius: 13, style: .continuous) // Gap: radius 13, the tile's, has no radius token
        switch mark {
        case .symbol(let name, let colour):
            Image(systemName: name)
                .font(.system(size: 18, weight: .medium)) // ds-lint-ignore: no_hand_set_type (an SF Symbol's size)
                .foregroundStyle(ColorScale.contentOnColor)
                .frame(width: Self.markSide, height: Self.markSide)
                .background(colour.color, in: tile)
        case .logo(let name):
            Image(name)
                .resizable()
                .aspectRatio(contentMode: .fill)
                .frame(width: Self.markSide, height: Self.markSide)
                .clipShape(tile)
        }
    }
}

/// A row or the pill pressed is fainter while it is
private struct ExplorePress: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .opacity(configuration.isPressed ? 0.55 : 1)
    }
}
