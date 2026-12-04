import SwiftUI

/// The chat window (Figma `JhfhiW0p34yxOi0tseCiNE` node 10:655, which took the place of "iPhone 14 Plus - 228",
/// 717:11319): a chat with the agent under its header (`ChatHeader`). You type; the agent answers with a canned
/// reply after a short typing indicator, and a widget after that. The keyboard stays up when a message is sent
/// and goes down when the answer's widget comes. The header's squares stand for the widgets so far, and a tap on
/// them opens those over the chat (`widgetsOpened`).
struct ChatExperienceView: View {
    /// A brand-new conversation: it starts empty, and is called "New chat"
    var fresh = false
    /// In a brand-new conversation the agent thinks for a moment and then opens with a message. Without it the
    /// chat stays empty until something is typed (the one the app's tabs open from the advisor's pill)
    var greets = true
    /// The field is being typed in as soon as the window is open
    var focuses = false

    @State private var messages: [ChatMessage]
    @State private var draft = ""
    /// The message being replied to, quoted over the field until the reply is sent or let go
    @State private var replyingTo: ChatQuote?
    /// The message a tap on a quote has gone back to, which pops once it is in view
    @State private var popped: UUID?
    @State private var agentTyping = false
    @State private var replyIndex = 0
    @State private var pendingReplies = 0
    /// Counts up each time the agent is stopped: an answer on its way from before that is not sent
    @State private var answerRun = 0

    /// How long the agent "types" before replying
    private static let typingDuration: Double = 3
    /// The field has the keyboard
    @State private var inputFocused = false
    /// The chat's widgets so far are open over it, out of the header's squares
    @State private var showsWidgets = false
    /// Where the header's squares are on the screen
    @State private var squaresFrame = CGRect.zero
    /// How much of the screen the keyboard has, and how much of that is the home indicator's own room: the window
    /// makes way for the keyboard itself, since the app's pages don't move for it
    @State private var keyboardHeight: CGFloat = 0
    @State private var footInset: CGFloat = 0

    init(fresh: Bool = false, greets: Bool = true, focuses: Bool = false) {
        self.fresh = fresh
        self.greets = greets
        self.focuses = focuses
        _messages = State(initialValue: fresh ? [] : ChatMessage.seed)
    }

    /// What a new chat is called once its first message is sent
    @State private var name: String?

    /// 10:951: the chat's name in the header. A new chat is "New chat" until something is sent in it, and is
    /// then named after that first message (`ChatMessage.chatName`)
    private var title: String { name ?? (fresh ? "New chat" : "Starting Liquid funds") }

    /// How long the agent thinks before its opening message lands
    private static let openingDelay: Double = 4
    @Environment(\.goBack) private var goBack

    var body: some View {
        VStack(spacing: 0) {
            header

            ZStack {
                VStack(spacing: 0) {
                    conversation
                    inputBar
                }
                // Behind the widgets when they are open: blurred, under a veil, and not to be touched
                .blur(radius: showsWidgets ? 28 : 0)
                .overlay {
                    // A veil, so my own dark bubbles are soft greys behind the white widgets and not dark bands
                    Color(hex: 0xECEBE8).opacity(showsWidgets ? 0.6 : 0)
                        .ignoresSafeArea()
                        .allowsHitTesting(false)
                }
                .allowsHitTesting(!showsWidgets)
                .accessibilityHidden(showsWidgets)
                widgetsOpened
                closeWidgetsButton
            }
        }
        .padding(.bottom, max(0, keyboardHeight - footInset))
        .background(Color.white.ignoresSafeArea())
        .ignoresSafeArea(.keyboard)
        .onGeometryChange(for: CGFloat.self) { $0.safeAreaInsets.bottom } action: { footInset = $0 }
        .onReceive(NotificationCenter.default.publisher(for: UIResponder.keyboardWillChangeFrameNotification)) { note in
            guard let end = note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else { return }
            // The keyboard's own pace, near enough
            withAnimation(.spring(response: 0.4, dampingFraction: 0.92)) {
                keyboardHeight = max(0, UIScreen.main.bounds.height - end.minY)
            }
        }
        .onAppear(perform: openConversation)
    }

    /// The messages, in a scroll that keeps its end in view
    private var conversation: some View {
        ScrollViewReader { proxy in
            ScrollView(showsIndicators: false) {
                VStack(spacing: 19) {
                    ForEach(messages) { message in
                        Group {
                            if let widget = message.widget {
                                // 20:1425, 34:578, 34:732 or 34:787, at the agent's side of the chat
                                ChatWidgetView(kind: widget)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .padding(.horizontal, 15)
                            } else {
                                ChatBubble(message: message, showsRead: message.id == lastUserMessageID, pale: true)
                            }
                        }
                            // A swipe to the right on any message, mine or the advisor's, replies to it
                            .replySwipe { reply(to: message) }
                            // Gone back to from a quote: a slight pop, from the side it is on
                            .scaleEffect(popped == message.id ? 1.04 : 1, anchor: message.fromAgent ? .leading : .trailing)
                            .id(message.id)
                            .transition(.asymmetric(
                                insertion: .scale(scale: 0.9, anchor: message.fromAgent ? .bottomLeading : .bottomTrailing)
                                    .combined(with: .opacity)
                                    .combined(with: .offset(y: 12)),
                                removal: .opacity
                            ))
                    }
                    if agentTyping {
                        TypingBubble(pale: true)
                            .id("typing")
                            .transition(.scale(scale: 0.8, anchor: .bottomLeading).combined(with: .opacity))
                    }
                    // The end of the chat, which it scrolls to: under whatever came last, however tall
                    Color.clear
                        .frame(height: 1)
                        .id("end")
                }
                // 10:747: the first message is 33 under the header
                .padding(.top, 33)
                .padding(.bottom, 24)
                .frame(width: 390)
                .frame(maxWidth: .infinity)
            }
            .scrollDismissesKeyboard(.interactively)
            .environment(\.goToQuoted) { quote in goTo(quote, proxy) }
            .onChange(of: messages.count) {
                scrollToEnd(proxy)
                // Once a tall message (the widget) has its height, again, so the whole of it is in view
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { scrollToEnd(proxy) }
            }
            .onChange(of: agentTyping) { scrollToEnd(proxy) }
            .onChange(of: inputFocused) { scrollToEnd(proxy) }
        }
    }

    // MARK: The widgets so far, out of the header's squares

    /// The messages that are widgets, in the order they came
    private var widgetsSoFar: [ChatMessage] { messages.filter { $0.widget != nil } }

    /// The chat's widgets so far, one under another, over the chat while it is blurred and under the header,
    /// which stays as it is. Here they are as wide as the screen but for 16 at each side, and on white
    /// (`ChatWidgetPlace`). They open out of the header's squares one by one, from the first: each grows from
    /// where the squares are to its place, the next sooner after it than it was after the one before, and a
    /// little quicker (`arrivalWait`, `arrival`). They close back into the squares together. The cross under
    /// them closes them (`closeWidgetsButton`), as does a tap between them or on the squares' place.
    private var widgetsOpened: some View {
        GeometryReader { geo in
            let open = showsWidgets
            let squares = squaresFrame
            ScrollViewReader { proxy in
                ScrollView(showsIndicators: false) {
                    VStack(spacing: 16) {
                        ForEach(Array(widgetsSoFar.enumerated()), id: \.element.id) { place, message in
                            if let widget = message.widget {
                                ChatWidgetView(kind: widget)
                                    // A tap on a widget is its own, and doesn't close them
                                    .contentShape(Rectangle())
                                    .onTapGesture {}
                                    // Closed, it is a square's size (27 of a widget's 299) where the squares are
                                    .visualEffect { content, own in
                                        let frame = own.frame(in: .global)
                                        let size: CGFloat = open ? 1 : 0.09
                                        return content
                                            .scaleEffect(size)
                                            .offset(
                                                x: (1 - size) * (squares.midX - frame.midX),
                                                y: (1 - size) * (squares.midY - frame.midY)
                                            )
                                            .opacity(open ? 1 : 0)
                                    }
                                    .animation(open ? Self.arrival(place) : Self.leaving, value: open)
                            }
                        }
                    }
                    .environment(\.chatWidgetPlace, ChatWidgetPlace(width: max(299, geo.size.width - 32), opened: true))
                    .padding(.top, 24)
                    // Room for the cross under the last one
                    .padding(.bottom, 150)
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: geo.size.height, alignment: .top)
                    .background {
                        Color.clear
                            .contentShape(Rectangle())
                            .onTapGesture(perform: closeWidgets)
                    }
                    .id("first")
                }
                // They come from the first, so the first is what is in view as they open
                .onChange(of: showsWidgets) { if showsWidgets { proxy.scrollTo("first", anchor: .top) } }
            }
        }
        .ignoresSafeArea(edges: .bottom)
        .allowsHitTesting(showsWidgets)
        .accessibilityHidden(!showsWidgets)
    }

    /// How long after the first widget the one at `place` starts out of the squares: 0.17 s for the second, and
    /// each wait after that 0.72 of the one before, so they come quicker and quicker
    static func arrivalWait(_ place: Int) -> Double {
        (0..<max(0, place)).reduce(0) { $0 + 0.17 * pow(0.72, Double($1)) }
    }

    /// A widget's way out of the squares: after its wait, and each a little quicker than the one before it
    private static func arrival(_ place: Int) -> Animation {
        .spring(response: max(0.3, 0.52 * pow(0.9, Double(place))), dampingFraction: 0.84).delay(arrivalWait(place))
    }

    private static let leaving = Animation.spring(response: 0.42, dampingFraction: 0.9)

    /// The cross at the foot of the opened widgets, in the middle, 23 over the home indicator as the field is: a
    /// white round 53 across, which closes them. It comes and goes with them.
    private var closeWidgetsButton: some View {
        VStack(spacing: 0) {
            Spacer(minLength: 0)
            Button(action: closeWidgets) {
                Image(systemName: "xmark")
                    .font(.system(size: 17, weight: .semibold))
                    .foregroundStyle(Color.black.opacity(0.78))
                    .frame(width: 53, height: 53)
                    .background(Circle().fill(Color.white))
                    .overlay(Circle().strokeBorder(Color.black.opacity(0.1), lineWidth: 0.7))
                    .shadow(color: Color.black.opacity(0.12), radius: 15, x: 0, y: 5)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Close the widgets")
            .padding(.bottom, 23)
        }
        .frame(maxWidth: .infinity)
        .scaleEffect(showsWidgets ? 1 : 0.6, anchor: .bottom)
        .opacity(showsWidgets ? 1 : 0)
        .allowsHitTesting(showsWidgets)
        .accessibilityHidden(!showsWidgets)
    }

    /// A tap on the header's squares: the widgets open out of them, or close back into them
    private func toggleWidgets() {
        guard !widgetsSoFar.isEmpty else { return }
        guard !showsWidgets else { return closeWidgets() }
        // The keyboard goes first
        inputFocused = false
        Haptics.expand()
        withAnimation(.spring(response: 0.5, dampingFraction: 0.84)) { showsWidgets = true }
    }

    private func closeWidgets() {
        guard showsWidgets else { return }
        Haptics.settle()
        withAnimation(.spring(response: 0.42, dampingFraction: 0.9)) { showsWidgets = false }
    }

    /// New chat: the agent's thinking dots come in once the page has opened, and its first message replaces them
    private func openConversation() {
        if focuses {
            // Once the window has grown to its place
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) { inputFocused = true }
        }
        guard fresh, greets, messages.isEmpty, !agentTyping else { return }
        let run = answerRun
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) {
            guard run == answerRun else { return }
            withAnimation(.spring(response: 0.35, dampingFraction: 0.85)) { agentTyping = true }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.openingDelay) {
            guard run == answerRun else { return }
            withAnimation(.spring(response: 0.42, dampingFraction: 0.8)) {
                agentTyping = false
                messages.append(ChatMessage(text: ChatMessage.opening, fromAgent: true))
            }
            Haptics.thresholdCrossed()
        }
    }

    private var lastUserMessageID: UUID? { messages.last(where: { !$0.fromAgent })?.id }

    private func scrollToEnd(_ proxy: ScrollViewProxy) {
        withAnimation(.spring(response: 0.4, dampingFraction: 0.9)) {
            proxy.scrollTo("end", anchor: .bottom)
        }
    }

    // MARK: Header (10:946: back, and the pill with the chat's name)

    private var header: some View {
        ChatHeader(
            title: title,
            widgets: widgetsSoFar.count,
            widgetsOpen: showsWidgets,
            onWidgets: toggleWidgets,
            onSquaresPlaced: { squaresFrame = $0 }
        ) {
            // With the widgets open, back closes them
            guard !showsWidgets else { return closeWidgets() }
            // The keyboard goes first, so the window doesn't leave with it up
            inputFocused = false
            goBack()
        }
        .frame(maxWidth: .infinity)
        .background(Color.white)
        // Its shadow falls over the messages
        .zIndex(1)
    }

    // MARK: Input (10:658 + mic 10:662)

    private var inputBar: some View {
        VStack(spacing: 8) {
            if let replyingTo, replyingTo.widget == nil {
                // What is being replied to, over the field and as wide as it. A widget replied to is not here:
                // it is in the field, as its context (144:995)
                ReplyingBar(quote: replyingTo) {
                    withAnimation(.spring(response: 0.38, dampingFraction: 0.86)) { self.replyingTo = nil }
                }
                .frame(width: 348)
                .transition(.move(edge: .bottom).combined(with: .opacity).combined(with: .scale(scale: 0.96, anchor: .bottom)))
            }
            // 144:1027, in whichever of its states it is in
            ChatInputField(
                text: $draft,
                focused: $inputFocused,
                busy: agentTyping || pendingReplies > 0,
                context: replyingTo?.widget?.context,
                onRemoveContext: { withAnimation(.spring(response: 0.38, dampingFraction: 0.86)) { replyingTo = nil } },
                onSend: send,
                onStop: stopAnswering
            )
            // Not while the widgets are open over it
            .environment(\.chatFieldLive, !showsWidgets)
        }
        .frame(maxWidth: .infinity)
        .padding(.top, 10)
        // 10:658: 23 over the home indicator; 8 over the keyboard, as it was
        .padding(.bottom, keyboardHeight > 0 ? 8 : 23)
        .background(
            LinearGradient(colors: [Color.white.opacity(0), Color.white], startPoint: .top, endPoint: .center)
                .ignoresSafeArea()
        )
    }

    // MARK: Replying

    /// A quote is tapped: the chat scrolls back to the message it quotes, and once it is in view the message pops,
    /// a little larger and back, with a light tick
    private func goTo(_ quote: ChatQuote, _ proxy: ScrollViewProxy) {
        guard messages.contains(where: { $0.id == quote.id }) else { return }
        withAnimation(.spring(response: 0.5, dampingFraction: 0.9)) {
            proxy.scrollTo(quote.id, anchor: .center)
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.42) {
            Haptics.tabInner()
            withAnimation(.spring(response: 0.22, dampingFraction: 0.55)) { popped = quote.id }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) {
                withAnimation(.spring(response: 0.35, dampingFraction: 0.7)) {
                    if popped == quote.id { popped = nil }
                }
            }
        }
    }

    /// A message is swiped: it is quoted over the field, and the field is typed in
    private func reply(to message: ChatMessage) {
        withAnimation(.spring(response: 0.38, dampingFraction: 0.86)) { replyingTo = ChatQuote(message) }
        inputFocused = true
    }

    // MARK: Sending

    /// The field's arrow, or return: what was typed is sent, or a recording, which goes as words saying how long
    /// it is, since no frame draws a recording once sent (nor what was attached, which goes with nothing to show)
    private func send(_ sent: ChatInputField.Sent) {
        let text = sent.voiceSeconds.map { "Voice message · \(ChatInputParts.clock($0))" } ?? sent.text
        guard !text.isEmpty else { return }
        Haptics.tap()
        // A new chat takes its name from the first message sent in it
        if fresh, name == nil {
            withAnimation(.spring(response: 0.45, dampingFraction: 0.9)) { name = ChatMessage.chatName(from: text) }
        }
        // The keyboard stays as it is after a message is sent (`ChatFieldEditor` keeps it on return); it goes down
        // when the answer's widget comes
        withAnimation(.spring(response: 0.42, dampingFraction: 0.8)) {
            // What was being replied to goes with it, as its context, and is let go from over the field
            messages.append(ChatMessage(text: text, fromAgent: false, replyTo: replyingTo))
            replyingTo = nil
        }

        // The agent shows the typing dots for ~3s, then answers; unless it is stopped before (`stopAnswering`)
        pendingReplies += 1
        let run = answerRun
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
            guard run == answerRun else { return }
            withAnimation(.spring(response: 0.35, dampingFraction: 0.85)) { agentTyping = true }
        }
        let reply = ChatMessage.agentReplies[replyIndex % ChatMessage.agentReplies.count]
        // The widget that follows this answer: each in its turn
        let widget = ChatWidget.inTurn[replyIndex % ChatWidget.inTurn.count]
        replyIndex += 1
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5 + Self.typingDuration) {
            guard run == answerRun else { return }
            withAnimation(.spring(response: 0.42, dampingFraction: 0.8)) {
                messages.append(ChatMessage(text: reply, fromAgent: true))
            }
            Haptics.thresholdCrossed()
            // For now every answer is followed by a widget, each in its turn (`ChatWidget.inTurn`): the dots stay a
            // moment longer, and the widget takes their place
            DispatchQueue.main.asyncAfter(deadline: .now() + Self.widgetDelay) {
                guard run == answerRun else { return }
                pendingReplies -= 1
                withAnimation(.spring(response: 0.42, dampingFraction: 0.8)) {
                    // Keep the dots if another reply is still on its way
                    agentTyping = pendingReplies > 0
                    messages.append(.fundWidget(widget))
                }
                // The widget is here: the keyboard goes down, so the whole of it is in view. Not while another
                // answer is on its way, or while the next message is being typed
                if pendingReplies == 0, draft.isEmpty { inputFocused = false }
                Haptics.thresholdCrossed()
            }
        }
    }

    /// The field's stop (144:965, 168:2320): whatever the agent was thinking of or still to send is let go, and
    /// its dots go
    private func stopAnswering() {
        answerRun += 1
        pendingReplies = 0
        withAnimation(.spring(response: 0.35, dampingFraction: 0.85)) { agentTyping = false }
    }

    /// How long after an answer its widget comes
    private static let widgetDelay: Double = 1.4
}

struct ChatMessage: Identifiable, Equatable {
    let id = UUID()
    let text: String
    let fromAgent: Bool
    /// The agent's widget (`ChatWidget`) in place of words
    var widget: ChatWidget? = nil
    /// The message this one replies to, shown at its top as context
    var replyTo: ChatQuote? = nil

    /// A widget the agent sends after an answer: the fund's returns (20:1425) unless another is named
    static func fundWidget(_ kind: ChatWidget = .returns) -> ChatMessage { ChatMessage(text: "", fromAgent: true, widget: kind) }

    /// 10:747, 10:665: the question first, then the agent's answer, as the frame has them
    static let seed: [ChatMessage] = [
        ChatMessage(text: "Why do you think this happened with my fund? why did you not remind me?", fromAgent: false),
        ChatMessage(text: "Siddarth, For the next few weeks the number will move around a bit, up and down. That’s normal and it doesn’t mean anything yet. The part that matters is the 1st of every month, and that’s already handled.", fromAgent: true),
    ]

    /// What a new chat is called after its first message: the message's first words, up to four and to 22
    /// letters (what the header's pill has room for beside the squares), without the punctuation at their end
    /// and with a capital first. A message with no words in it leaves it "New chat".
    static func chatName(from message: String) -> String {
        var name = ""
        for word in message.split(whereSeparator: \.isWhitespace).prefix(4) {
            let longer = name.isEmpty ? String(word) : name + " " + word
            guard longer.count <= 22 || name.isEmpty else { break }
            name = longer
        }
        name = String(name.prefix(22))
        while let last = name.last, last.isPunctuation || last.isWhitespace { name.removeLast() }
        guard let first = name.first else { return "New chat" }
        return first.uppercased() + name.dropFirst()
    }

    /// How the agent opens a new conversation
    static let opening = "Morning \(AppUser.name). Markets opened a little shaky today, but your portfolio is holding steady. Want me to walk you through what moved?"

    /// Placeholder agent answers, cycled in order
    static let agentReplies: [String] = [
        "Good question. Most of the dip came from large tech stocks cooling off this month — your fund holds a lot of them, so it moved with them.",
        "I didn’t flag it because short swings like this are expected for this fund. I’ll ping you if it drops more than 8% in a week.",
        "Your SIP on the 1st buys more units when prices are lower, so a dip like this quietly works in your favour.",
        "Want me to show how this fund did in past dips and how long it took to recover?",
        "Got it. I’ll keep an eye on it and send you a short note every Friday.",
    ]
}

// MARK: - Bubbles

struct ChatBubble: View {
    let message: ChatMessage
    let showsRead: Bool
    /// When it was sent, shown under it on its own side
    var timestamp: String? = nil
    /// The chat window's agent bubble (10:665): on #F5F5F2, and 299 across like the user's. The onboardings keep
    /// theirs, on #EDECEC
    var pale = false

    var body: some View {
        VStack(alignment: message.fromAgent ? .leading : .trailing, spacing: 7) {
            VStack(alignment: .leading, spacing: 9) {
                // What it replies to, at its top, as its context
                if let quote = message.replyTo {
                    QuoteInBubble(quote: quote, onDark: !message.fromAgent)
                }
                Text(message.text)
                    .font(FigmaFont.walsheim(17))
                    .lineSpacing(2)
                    .foregroundStyle(message.fromAgent ? Color.black.opacity(0.71) : Color.white.opacity(0.87))
                    .fixedSize(horizontal: false, vertical: true)
            }
                .frame(maxWidth: 265, alignment: .leading)
                .fixedSize(horizontal: false, vertical: true)
                .padding(message.fromAgent ? 15 : 17)
                .padding(.bottom, message.fromAgent ? 6 : 0)
                .padding(.trailing, message.fromAgent && pale ? 4 : 0)
                .background(
                    RoundedRectangle(cornerRadius: 25, style: .continuous)
                        .fill(message.fromAgent ? Color(hex: pale ? 0xF5F5F2 : 0xEDECEC) : Color(hex: 0x212121))
                )
                .overlay(alignment: message.fromAgent ? .bottomLeading : .bottomTrailing) { tail }
                .shadow(color: Color.black.opacity(0.03), radius: 7.5, x: 0, y: 3)

            if let timestamp {
                Text(timestamp)
                    .font(FigmaFont.walsheim(13))
                    .foregroundStyle(Color(hex: 0x89898D))
                    .frame(height: 19)
                    // 10pt under the bubble, just clear of its tail, as under every message in the chat
                    .padding(.top, 10 - 7)
                    .padding(message.fromAgent ? .leading : .trailing, 4)
            }
            if showsRead {
                HStack(spacing: 4) {
                    Text("Read").font(FigmaFont.walsheimMedium(13))
                    Text(Self.time).font(FigmaFont.walsheim(13))
                }
                .foregroundStyle(Color(hex: 0x89898D))
                .padding(.trailing, 23)
            }
        }
        .frame(maxWidth: .infinity, alignment: message.fromAgent ? .leading : .trailing)
        .padding(.horizontal, 15)
    }

    @ViewBuilder private var tail: some View {
        if message.fromAgent {
            // 717:11331 + 717:11333
            ZStack(alignment: .topLeading) {
                Image(pale ? "ChatTailPale" : "BubbleTail")
                    .resizable()
                    .frame(width: 24.3238, height: 14.976)
                    .rotationEffect(.degrees(7.22))
                    .offset(x: 1.97, y: 0)
                Image(pale ? "ChatTailPaleInner" : "Vector83Grey")
                    .resizable()
                    .frame(width: 15.4967, height: 8.07787)
                    .rotationEffect(.degrees(7.34))
                    .offset(x: 14.85, y: 0.08)
            }
            .frame(width: 30, height: 17, alignment: .topLeading)
            .offset(y: 8.45)
        } else {
            // 717:11336
            Image("UserBubbleTail")
                .resizable()
                .frame(width: 24, height: 14)
                .offset(y: 6)
        }
    }

    private static let time: String = {
        let f = DateFormatter()
        f.dateFormat = "h:mm"
        return f.string(from: Date())
    }()
}

/// Three dots pulsing in an agent bubble
struct TypingBubble: View {
    /// On the chat window's paler agent bubble (10:665)
    var pale = false

    var body: some View {
        TimelineView(.animation) { timeline in
            let t = timeline.date.timeIntervalSinceReferenceDate
            HStack(spacing: 6) {
                ForEach(0..<3) { i in
                    let phase = (sin((t * 5) - Double(i) * 0.8) + 1) / 2
                    Circle()
                        .fill(Color.black.opacity(0.25 + 0.35 * phase))
                        .frame(width: 8, height: 8)
                        .offset(y: -3 * phase)
                }
            }
            .padding(.horizontal, 20)
            .padding(.vertical, 18)
            .background(RoundedRectangle(cornerRadius: 25, style: .continuous).fill(Color(hex: pale ? 0xF5F5F2 : 0xEDECEC)))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 15)
    }
}

#Preview {
    ChatExperienceView()
}
