import SwiftUI

/// What a chat is about, as the Chats tab's chips have it (70:1975), in the frame's order. "All" is every chat
enum ChatTopic: String, CaseIterable, Identifiable {
    case all = "All", funds = "Mutual funds", insurance = "Insurance", stocks = "Stocks", deposits = "Fixed deposits"
    case loans = "Loans", tax = "Tax", gold = "Gold", realEstate = "Real estate", savings = "Savings"

    var id: String { rawValue }

    /// The chip's orb: the frame gives each topic an orb the mutual funds' kinds already have
    var orb: String {
        switch self {
        case .all: "MFDetailOrbMarket"
        case .funds: "MFHome2ChipEquity"
        case .insurance: "MFHome2ChipSmallCap"
        case .stocks: "MFHome2ChipMidCap"
        case .deposits: "MFHome2ChipDebt"
        case .loans: "MFHome2ChipBanking"
        case .tax: "MFHome2ChipTechnology"
        case .gold: "MFHome2ChipLargeCap"
        case .realEstate: "MFHome2ChipRealEstate"
        case .savings: "MFHome2ChipLiquid"
        }
    }
}

/// A chat in the Chats tab's list
struct TabChat: Identifiable, Equatable {
    let id: Int
    let name: String
    let time: String
    let period: String
    let preview: String
    /// How many of its messages are unread: none for a chat that has been read
    var unread = 0
    /// The chat's widgets are shown under it (70:1905)
    var widgets = false
    let topic: ChatTopic
    /// Whose logo the chat has (84:2714, 84:2690, 84:2702), an image set's name, and whose it is
    let logo: String
    let house: String

    /// 42:3322: the frame's four chats. Its first two are the same chat, the first with its widgets under it
    static let all: [TabChat] = [
        TabChat(id: 0, name: "Parag Pariekh", time: "2:45", period: "PM", preview: "Did you know snake plants can improve indoor air quality significantly?", unread: 2, widgets: true, topic: .funds, logo: "MFHomePPFAS", house: "PPFAS Mutual Fund"),
        TabChat(id: 1, name: "Parag Pariekh", time: "2:45", period: "PM", preview: "Did you know snake plants can improve indoor air quality significantly?", unread: 2, topic: .funds, logo: "MFHomePPFAS", house: "PPFAS Mutual Fund"),
        TabChat(id: 2, name: "SBI Mutual fund discussion", time: "9:14", period: "AM", preview: "Have you heard of Calathea? It’s a patterned tropical houseplant…", topic: .funds, logo: "MFHomeSBI", house: "SBI Mutual Fund"),
        TabChat(id: 3, name: "Term insurance", time: "11:05", period: "AM", preview: "I just got a Monstera deliciosa, also known as the Swiss cheese plant. It’s amazing!", topic: .insurance, logo: "MFHoldHDFCBank", house: "HDFC Bank"),
    ]

    /// The chats about a topic, in the list's order
    static func about(_ topic: ChatTopic) -> [TabChat] {
        topic == .all ? all : all.filter { $0.topic == topic }
    }
}

/// The app's Chats tab (Figma `rN4tByoQwh7z7cbpkByZjC` node 42:3217): the tabs' top (the rule and "Chats", H1 in
/// the unbound #33302D), under it a line on what the chats are for (84:2688), a row of chips for what a chat is
/// about, which scrolls sideways, and the chats, 13 apart.
///
/// A chip chosen is white with a black edge and its name in H6; the others are white with a pale edge. The frame
/// draws "All" chosen and says nothing of the others: here a chip narrows the list to the chats about it, with a
/// line in the list's place where there are none. A chat is a white card with a hairline: the logo of whose it
/// is about with the agent's icon at its corner, its name, when it was last written in, and the start of its
/// last message. One with unread messages has its name in
/// medium, its time in green, its message in the primary ink and a green round with how many. The first has the
/// chat's widgets under it (`ChatWidgetsPeek`). A tap on a chat opens the chat window out of it.
struct AppChatsPage: View {
    /// The screen's safe area: the page is laid out over the whole screen
    let insets: EdgeInsets

    @Environment(\.footScrolled) private var footScrolled
    @Environment(\.openChat) private var openChat
    @State private var topic = ChatTopic.all

    private static let headInk = Color(hex: 0x33302D) // Gap: #33302D, "Chats", is unbound
    private static let ground = Color(hex: 0xFCFCFC) // Gap: #FCFCFC, the page's ground, is unbound
    /// 84:2688: what the chats are for
    static let about = "Get informed financial advice backed by verified research and SEBI-registered wealth advisors at Decade."

    var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(alignment: .leading, spacing: 0) {
                // 42:3542: H1's type in the unbound #33302D
                GapText("Chats", family: .reckless, medium: false, size: 45, lineHeight: 49, color: Self.headInk)
                    .fixedSize()
                    .padding(.leading, SpacingScale.spaceXl)
                    .accessibilityAddTraits(.isHeader)
                // 84:2688: 7 under "Chats", 21 in from each side. Gap: P4 on a 21 pt line (the token's line is 23)
                GapText(Self.about, family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentTertiary)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, SpacingScale.spaceXl)
                    .padding(.top, SpacingScale.spaceSm)
                // 70:1975: 29 under the line
                chips
                    .padding(.top, SpacingScale.space3xl)
                // 42:3322: the chats, 13 apart, 23 under the chips
                let chats = TabChat.about(topic)
                Stack(gap: .spaceMdLg) {
                    ForEach(chats) { chat in
                        TabChatRow(chat: chat) { frame in
                            Haptics.tap()
                            openChat(ChatSource(frame: frame, fill: ColorScale.surfaceWidget))
                        }
                    }
                    if chats.isEmpty {
                        // No frame draws a topic with no chats
                        DsText("No chats about \(topic.rawValue.lowercased()) yet", variant: .p4, color: .contentTertiary)
                            .frame(maxWidth: .infinity)
                            .padding(.top, SpacingScale.space3xl)
                    }
                }
                .padding(.horizontal, SpacingScale.spaceLg)
                .padding(.top, 23) // Gap: 23 under the chips, no spacing token
            }
            // 42:3542 is 87 down the frame, 43 under its status bar
            .padding(.top, insets.top + 43) // Gap: 43 under the status bar, no spacing token
            // Room under the last chat for the advisor's field and the bar of tabs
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

    /// 70:1975: the chips, 9 apart, from 19 in, in a row that scrolls sideways
    private var chips: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            Stack(direction: .horizontal, gap: .spaceMd, alignment: .center) {
                ForEach(ChatTopic.allCases) { each in
                    ChatTopicChip(topic: each, chosen: each == topic)
                        .onTapGesture {
                            guard each != topic else { return }
                            Haptics.tabInner()
                            withAnimation(.easeOut(duration: 0.2)) { topic = each }
                        }
                }
            }
            .padding(.horizontal, 19) // Gap: the chips start 19 in, no spacing token
        }
        // The chips' shadows are not cut off at the row's edge
        .scrollClipDisabled()
    }
}

/// 70:2205, 70:1978: a chip of the Chats tab, its orb and its name in a white pill 51 tall with an edge of 1.
/// Chosen (70:2205), the edge is black, the name is H6 and the shadow is closer; not chosen, the edge is the
/// subtle border, the name is P4 on a 21 pt line and the shadow is Shadow/1. "All" has its orb 10 in; the others
/// have theirs 16 in.
private struct ChatTopicChip: View {
    let topic: ChatTopic
    let chosen: Bool

    private static let chosenEdge = Color.black // Gap: #000000, the chosen chip's edge, is unbound
    private static let chosenShade = Color.black.opacity(0.07) // Gap: 0 2.2 54.4 3.9 at 7%, the chosen chip's shadow, is not a Shadow style

    var body: some View {
        Stack(direction: .horizontal, gap: .spaceMd, alignment: .center) {
            orb
                .accessibilityHidden(true)
            if chosen {
                // 70:2215
                DsText(topic.rawValue, variant: .h6)
                    .fixedSize()
            } else {
                // Gap: P4 on a 21 pt line (the token's line is 23)
                GapText(topic.rawValue, family: .walsheim, medium: false, size: 15, lineHeight: 21, color: ColorScale.contentPrimary)
                    .fixedSize()
            }
        }
        .padding(.leading, topic == .all ? 10 : 16) // Gap: 9 before "All"'s orb and 15 before the others', and the edge; no spacing token
        .padding(.trailing, 16) // Gap: 15 after the name, and the edge; no spacing token
        .frame(height: 51)
        .background {
            if chosen {
                Capsule()
                    .fill(ColorScale.surfaceWidget)
                    .shadow(color: Self.chosenShade, radius: 27.2, x: 0, y: 2.243) // Gap: the chosen chip's shadow, drawn without its spread. ds-lint-ignore: no_raw_shadow
            } else {
                Capsule()
                    .fill(ColorScale.surfaceWidget)
                    .dsShadow(.shadow1)
            }
        }
        .overlay(Capsule().strokeBorder(chosen ? Self.chosenEdge : ColorScale.borderSubtle, lineWidth: 1)) // Gap: a chip's edge is 1, not the hairline. ds-lint-ignore: no_raw_line_width
        .contentShape(Capsule())
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(chosen ? [.isButton, .isSelected] : .isButton)
    }

    /// The orb's drawing is 44.18 across around its 27, with its own soft shadow on white. For "All", whose
    /// drawing has a black ground round it, only the orb's round is drawn
    @ViewBuilder private var orb: some View {
        let drawing = Image(topic.orb)
            .resizable()
            .frame(width: 44.18, height: 44.18)
            .frame(width: 27, height: 27)
        if topic == .all {
            drawing.clipShape(Circle())
        } else {
            drawing
        }
    }
}

/// 42:3467, 70:1765, 42:3323: a chat of the Chats tab, a white card with a hairline and corners of 30: the
/// logo of whose it is about (`ChatLogoMark`), 14 before the words; the chat's name with its time at the trailing end, and 2 under them
/// the start of its last message. Unread, the name is medium, the time green, the message in the primary ink and
/// 222 across, with a green round 12 after it for how many are unread. `onOpen` is told where the card is on
/// screen.
private struct TabChatRow: View {
    let chat: TabChat
    let onOpen: (CGRect) -> Void

    @State private var frame = CGRect.zero

    private static let nameInk = Color.black // Gap: #000000, a chat's name, is unbound
    private static let readTime = Color(hex: 0xE0E0E2) // Gap: #E0E0E2, a read chat's time, is unbound
    private static let unreadTime = Color(hex: 0x00A800) // Gap: #00A800, an unread chat's time, is unbound
    private static let readInk = Color(hex: 0x8C8C8C) // Gap: #8C8C8C, a read chat's message, is unbound
    private static let countGround = Color(hex: 0x3FD519) // Gap: #3FD519, the unread round, is unbound

    private var unread: Bool { chat.unread > 0 }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 30, style: .continuous) // Gap: radius 30 has no radius token
        VStack(spacing: 0) {
            HStack(alignment: .center, spacing: 14) { // Gap: 14 from the picture to the words, no spacing token
                ChatLogoMark(logo: chat.logo, house: chat.house)
                VStack(alignment: .leading, spacing: SpacingScale.space2xs) {
                    // A long name runs under the time, as the frame's does
                    ZStack(alignment: .leading) {
                        // Gap: GT Walsheim 17/19, medium when unread, has no text style
                        GapText(chat.name, family: .walsheim, medium: unread, size: 17, lineHeight: 19, color: Self.nameInk)
                            .fixedSize()
                        // Gap: SF Pro Regular 15/17, the frame's own face for the time, has no text style
                        HStack(spacing: 1) { // Gap: 1 between the time and its half of the day, no spacing token
                            Text(verbatim: chat.time) // ds-lint-ignore: no_raw_text
                            Text(verbatim: chat.period) // ds-lint-ignore: no_raw_text
                        }
                        .font(.system(size: 15)) // ds-lint-ignore: no_hand_set_type
                        .foregroundStyle(unread ? Self.unreadTime : Self.readTime)
                        .fixedSize()
                        .frame(maxWidth: .infinity, alignment: .trailing)
                    }
                    .frame(height: 19)
                    HStack(alignment: .top, spacing: 12) { // Gap: 12 from the message to the round, no spacing token
                        // Gap: GT Walsheim Rg 15/21 (P4 on a 21 pt line) has no text style
                        GapText(chat.preview, family: .walsheim, medium: false, size: 15, lineHeight: 21, color: unread ? ColorScale.contentPrimary : Self.readInk)
                            .fixedSize(horizontal: false, vertical: true)
                            .frame(maxWidth: .infinity, alignment: .leading)
                        if unread {
                            // 70:1695: 22 tall, and as wide for one figure. Gap: Md 13/16 has no text style
                            GapText("\(chat.unread)", family: .walsheim, medium: true, size: 13, lineHeight: 16, color: Self.nameInk)
                                .fixedSize()
                                .padding(.horizontal, 7) // Gap: 7 beside the figure, no spacing token
                                .frame(minWidth: 22, minHeight: 22)
                                .background(Self.countGround, in: Capsule())
                        }
                    }
                }
            }
            .padding(.horizontal, 20) // Gap: 20 inside the card, no spacing token
            .padding(.vertical, 16) // Gap: 16 over and under, no spacing token
            if chat.widgets {
                ChatWidgetsPeek()
            }
        }
        .background(ColorScale.surfaceWidget)
        .clipShape(shape)
        .overlay(shape.strokeBorder(ColorScale.borderSubtle, lineWidth: BorderTokens.hairline))
        .contentShape(shape)
        .onGeometryChange(for: CGRect.self) { $0.frame(in: .global) } action: { frame = $0 }
        .onTapGesture { onOpen(frame) }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(unread ? "\(chat.name), \(chat.unread) unread, \(chat.time) \(chat.period). \(chat.preview)" : "\(chat.name), \(chat.time) \(chat.period). \(chat.preview)")
        .accessibilityAddTraits(.isButton)
    }
}

/// 42:3468: what a chat has before its words, 50 × 50: the logo of whose it is about on its white tile (84:2714:
/// 47 across with corners of 10 and an edge of 1, the logo 37 across with corners of 6) and, over its trailing
/// lower corner, the agent's icon on a white square 18 across (42:3530, 84:2716).
private struct ChatLogoMark: View {
    let logo: String
    let house: String

    var body: some View {
        let tile = RoundedRectangle(cornerRadius: 10, style: .continuous) // Gap: radius 10, the tile's, has no radius token
        ZStack(alignment: .topLeading) {
            Group {
                if UIImage(named: logo) != nil {
                    Image(logo)
                        .resizable()
                        .scaledToFit()
                } else {
                    // No frame draws a chat without its logo: its first letter on the sunken surface
                    ColorScale.surfaceSunken1
                        .overlay {
                            DsText(String(house.prefix(1)).uppercased(), variant: .h6, color: .contentSecondary)
                                .fixedSize()
                        }
                }
            }
            .frame(width: 37, height: 37)
            .clipShape(RoundedRectangle(cornerRadius: 6, style: .continuous)) // Gap: radius 6, the logo's, has no radius token
            .frame(width: 47, height: 47)
            .background(tile.fill(ColorScale.surfaceWidget))
            .overlay(tile.strokeBorder(ColorScale.borderSubtle, lineWidth: 1)) // Gap: the tile's edge is 1, not the hairline. ds-lint-ignore: no_raw_line_width
            // 84:2716: the agent's icon, drawn 29 across, here 18
            Image("AppAgentIcon")
                .resizable()
                .frame(width: 18, height: 18)
                .background(ColorScale.surfaceWidget, in: RoundedRectangle(cornerRadius: 5.625, style: .continuous)) // Gap: radius 5.625 has no radius token
                .offset(x: 31, y: 31)
        }
        .frame(width: 50, height: 50, alignment: .topLeading)
        .accessibilityHidden(true)
    }
}

/// 70:1905: the chat's widgets, under the chat in its card, 179 tall: on a warm ground with corners of 17 at its
/// top and a faint edge (70:1906, #FCF1E3 to #FBF2D6 at 74%), the returns of one fund (`FundReturnsWidget`, 252
/// across here, turned 2.8 degrees back) and over it the top funds of a kind (`TopFundsWidget`, 218 across,
/// turned 5.9 degrees on), both cut off at the card's foot. They are the chat's own widgets, drawn small: nothing
/// in them answers a tap here.
private struct ChatWidgetsPeek: View {
    static let tall: CGFloat = 179
    /// The chat's widgets are 299 across
    private static let whole: CGFloat = 299
    private static let top = Color(hex: 0xFCF1E3, opacity: 0.74) // Gap: #FCF1E3 74%, the top of the widgets' ground, is unbound
    private static let foot = Color(hex: 0xFBF2D6, opacity: 0.74) // Gap: #FBF2D6 74%, its foot, is unbound
    private static let edge = Color.black.opacity(0.05) // Gap: black 5%, the ground's edge, is unbound

    var body: some View {
        // The card's own corners cut the ground's foot
        let ground = UnevenRoundedRectangle(topLeadingRadius: 17, topTrailingRadius: 17, style: .continuous) // Gap: radius 17 has no radius token
        LinearGradient(colors: [Self.top, Self.foot], startPoint: .top, endPoint: .bottom)
            .frame(height: Self.tall)
            .frame(maxWidth: .infinity)
            // 70:1907: its corner 35.7 in and 27.8 down, turned about that corner
            .overlay(alignment: .topLeading) {
                FundReturnsWidget()
                    .scaleEffect(252 / Self.whole, anchor: .topLeading)
                    .rotationEffect(.degrees(-2.758), anchor: .topLeading)
                    .frame(width: 0, height: 0, alignment: .topLeading)
                    .offset(x: 35.73, y: 27.766)
            }
            // 70:1932: its corner 115 in and 9.1 down, turned about that corner
            .overlay(alignment: .topLeading) {
                TopFundsWidget()
                    .scaleEffect(218 / Self.whole, anchor: .topLeading)
                    .rotationEffect(.degrees(5.927), anchor: .topLeading)
                    .frame(width: 0, height: 0, alignment: .topLeading)
                    .offset(x: 115, y: 9.086)
            }
            // The frame has the two on white, where the chat has them on the agent's ground
            .environment(\.chatWidgetPlace, ChatWidgetPlace(onWhite: true))
            .clipShape(ground)
            .overlay(ground.strokeBorder(Self.edge, lineWidth: BorderTokens.hairline))
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}
