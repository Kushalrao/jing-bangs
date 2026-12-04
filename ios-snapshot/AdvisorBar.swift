import SwiftUI

/// The fund page's "Ask your advisor" pill and mic, pinned to the foot of any page: a tap grows it into the
/// composer above the keyboard. With no tabs under it here, the pill rests just above the home indicator.
///
/// It also carries the fund page's two ways of asking about a widget, for any view marked `askable(_:)` inside
/// the page: hold it to lift it out with questions, or swipe it right to send it to the composer as context.
private struct AdvisorBar: ViewModifier {
    /// The pill is drawn at rest. A mutual fund's page has a bar of its own ("Ask advisor" and "Start SIP") and
    /// borrows only the composer, which then comes out of that bar's pill, and the hold.
    var restingPill = true
    /// How far above the foot of the screen the pill's top is: the pill is 53 tall and sits 13 above the home
    /// indicator's 34
    var pillRise: CGFloat = 100
    /// How far in from the screen's sides the pill and its mic rest, where they share their edges with the app's tabs
    var pillInset: CGFloat? = nil
    /// A tap on the pill at rest does this instead of bringing up the composer; it is told where the pill is on
    /// screen. The app's tabs open the chat window out of it
    var onPillTap: ((CGRect) -> Void)? = nil
    /// The foot is being carried from one page to another, a likeness of this pill with it, and this one is not
    /// drawn meanwhile: it goes and comes back at once, under the likeness
    var carried = false

    @State private var isComposing = false
    @State private var composeProgress: CGFloat = 0
    @State private var text = ""
    @State private var composerContext: FundContext?
    @FocusState private var focused: Bool
    @StateObject private var keyboard = KeyboardObserver()

    @State private var heldWidget: HeldWidget?
    @State private var holdProgress: CGFloat = 0
    @State private var holdChipsOut = false
    /// A layer of the page has taken over the screen (a plan's card), so the pill steps out of its way
    @State private var hidden = false
    /// The page's own button beside the pill, by its title ("View plans"), and how often it has been tapped
    @State private var actionTitle: String?
    @State private var actionTaps = 0
    /// The page has reached its end: the pill rises onto the button and both run the full width
    @State private var stacked = false
    @State private var appeared = Date()

    private static let transition = Animation.spring(response: 0.5, dampingFraction: 0.86)

    func body(content: Content) -> some View {
        content
            .environment(\.askAbout, AskAbout(held: heldWidget?.context, composing: isComposing, hold: hold, send: { open(with: $0) }, open: { open(with: nil) }))
            // A fund's page takes its own bar out of the way while the composer is up
            .transformPreference(FundFootCoveredKey.self) { $0 = $0 || (!restingPill && isComposing) }
            .environment(\.advisorBarActionTaps, actionTaps)
            .overlay {
                GeometryReader { geo in
                    ZStack {
                        ComposerLayer(
                            isFocused: $focused,
                            text: $text,
                            viewport: geo.size,
                            keyboardHeight: keyboard.height,
                            isComposing: isComposing,
                            context: composerContext,
                            pillTop: geo.size.height - pillRise,
                            restInset: pillInset,
                            action: actionTitle.map { title in (title, { Haptics.tap(); actionTaps += 1 }) },
                            stacked: stacked,
                            onOpen: {
                                guard let onPillTap else { return open(with: nil) }
                                Haptics.tap()
                                let inset = pillInset ?? 17
                                onPillTap(CGRect(x: inset, y: geo.size.height - pillRise, width: pillInset == nil ? 294 : geo.size.width - 2 * inset - 62, height: 53))
                            },
                            onClose: close
                        )
                        .opacity(restingPill ? 1 : min(1, composeProgress * 5))
                        .allowsHitTesting(restingPill || isComposing)
                        // Above everything: while a widget is held, a tap anywhere else puts it back
                        HeldWidgetLayer(
                            frame: heldWidget?.frame,
                            questions: heldWidget?.context.questions ?? [],
                            progress: holdProgress,
                            chipsOut: holdChipsOut,
                            onDismiss: release
                        ) { heldWidget?.context.widget }
                    }
                    .modifier(AnimatedComposeProgress(progress: composeProgress))
                }
                .ignoresSafeArea()
                .opacity(hidden ? 0 : 1)
                .allowsHitTesting(!hidden)
                .animation(.easeOut(duration: 0.2), value: hidden)
                .opacity(carried ? 0 : 1)
                .allowsHitTesting(!carried)
                .transaction(value: carried) { $0.animation = nil }
            }
            .onPreferenceChange(AdvisorBarHiddenKey.self) { hidden = $0 }
            .onPreferenceChange(AdvisorBarActionKey.self) { title in
                guard title != actionTitle else { return }
                // A page that opens with its button has it from the start; one that brings it in later springs it in
                if Date().timeIntervalSince(appeared) < 0.8 {
                    actionTitle = title
                } else {
                    Haptics.tap()
                    withAnimation(.spring(duration: 0.55, bounce: 0.28)) { actionTitle = title }
                }
            }
            .onPreferenceChange(AdvisorBarStackedKey.self) { atEnd in
                guard atEnd != stacked else { return }
                Haptics.tap()
                withAnimation(.spring(duration: 0.55, bounce: 0.28)) { stacked = atEnd }
            }
            .onChange(of: focused) { _, isFocused in
                // Keyboard put away some other way: fold the card back into the pill
                if !isFocused && isComposing { close() }
            }
    }

    private func open(with context: FundContext?) {
        guard !isComposing, heldWidget == nil else { return }
        Haptics.tap()
        composerContext = context
        isComposing = true
        focused = true
        withAnimation(Self.transition) { composeProgress = 1 }
    }

    private func close() {
        guard isComposing else { return }
        Haptics.settle()
        isComposing = false
        focused = false
        withAnimation(Self.transition) { composeProgress = 0 }
        // Drop the attached context once the card has folded back into the pill
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
            if !isComposing { composerContext = nil }
        }
    }

    private func hold(_ context: FundContext, frame: CGRect) {
        guard heldWidget == nil, !isComposing else { return }
        Haptics.lift()
        heldWidget = HeldWidget(context: context, frame: frame)
        holdProgress = 0
        holdChipsOut = false
        withAnimation(.spring(response: 0.45, dampingFraction: 0.78)) { holdProgress = 1 }
        DispatchQueue.main.async { holdChipsOut = true }
    }

    private func release() {
        guard heldWidget != nil else { return }
        Haptics.settle()
        holdChipsOut = false
        withAnimation(.spring(response: 0.35, dampingFraction: 0.9)) {
            holdProgress = 0
        } completion: {
            heldWidget = nil
        }
    }
}

/// What a page under an advisor bar can do with one of its widgets
struct AskAbout {
    /// The widget lifted out by a hold, if any
    var held: FundContext?
    /// The composer is up
    var composing = false
    var hold: (FundContext, CGRect) -> Void = { _, _ in }
    var send: (FundContext) -> Void = { _ in }
    /// Opens the composer with nothing attached
    var open: () -> Void = {}
}

/// Set by a page that wants its own button beside the advisor pill: the button's title
struct AdvisorBarActionKey: PreferenceKey {
    static let defaultValue: String? = nil
    static func reduce(value: inout String?, nextValue: () -> String?) { value = value ?? nextValue() }
}

/// Set by a page with its own button in the bar once it is scrolled to its end
struct AdvisorBarStackedKey: PreferenceKey {
    static let defaultValue = false
    static func reduce(value: inout Bool, nextValue: () -> Bool) { value = value || nextValue() }
}

private struct AdvisorBarActionTapsKey: EnvironmentKey {
    static let defaultValue = 0
}

extension EnvironmentValues {
    /// Counts taps on the page's button beside the advisor pill; a page watches it change
    var advisorBarActionTaps: Int {
        get { self[AdvisorBarActionTapsKey.self] }
        set { self[AdvisorBarActionTapsKey.self] = newValue }
    }
}

private struct AskAboutKey: EnvironmentKey {
    static let defaultValue = AskAbout()
}

extension EnvironmentValues {
    var askAbout: AskAbout {
        get { self[AskAboutKey.self] }
        set { self[AskAboutKey.self] = newValue }
    }
}

private struct Askable: ViewModifier {
    let context: FundContext
    var enabled = true
    @Environment(\.askAbout) private var ask

    func body(content: Content) -> some View {
        content
            .widgetHold(isHeld: ask.held == context, enabled: enabled) { ask.hold(context, $0) }
            .contextSwipe(enabled: enabled) { ask.send(context) }
    }
}

/// The layer behind the advisor's field at the foot of a page, which the owner asked for: a blur of what scrolls
/// under the field, none at its top and deepening to its foot. The system has no blur whose depth changes along
/// it, so it is three of its materials, each thicker than the last and each coming in lower down.
struct AdvisorFootBlur: View {
    var body: some View {
        ZStack {
            layer(.ultraThinMaterial, from: 0, to: 0.5)
            layer(.thinMaterial, from: 0.3, to: 0.8)
            layer(.regularMaterial, from: 0.6, to: 1)
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    /// A material that is not there down to `from` of the way and all there by `to`
    private func layer(_ material: Material, from: CGFloat, to: CGFloat) -> some View {
        Rectangle()
            .fill(material)
            .mask(LinearGradient(stops: [.init(color: .clear, location: from), .init(color: .black, location: to)], startPoint: .top, endPoint: .bottom))
    }
}

/// 839:7951: the advisor's field at the foot of a page (the chat's input as the agent's entrypoint, 176:10856),
/// as something to tap: it opens the advisor's composer, and is out of the way while that is up. Needs
/// `advisorBar()` or `advisorComposer(pillRise:)` above it.
struct AdvisorField: View {
    /// Her picture is before the words (176:10865). "Switch fund plan" has the field without it (900:4011)
    var photo = true
    @Environment(\.askAbout) private var ask

    var body: some View {
        ChatInputLayout(advisor: photo) {
            ChatInputParts.words("Ask your advisor", typed: false)
                .fixedSize()
                .padding(.vertical, 3) // Gap: 3 over and under the words, no spacing token
        } end: {
            ChatInputEnd(kind: .voice)
        }
        .contentShape(Capsule())
        .onTapGesture { ask.open() }
        .opacity(ask.composing ? 0 : 1)
        .animation(.easeOut(duration: 0.2), value: ask.composing)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Ask your advisor")
        .accessibilityAddTraits(.isButton)
    }
}

/// Sits inside a page under an advisor bar and reports taps on the page's button beside the pill
struct AdvisorBarActionListener: View {
    let onTap: () -> Void
    @Environment(\.advisorBarActionTaps) private var taps

    var body: some View {
        Color.clear
            .allowsHitTesting(false)
            .onChange(of: taps) { onTap() }
    }
}

extension View {
    /// Pins the "Ask your advisor" pill to the foot of the page
    func advisorBar() -> some View { modifier(AdvisorBar()) }

    /// The pill with its top `pillRise` above the foot of the screen and, with a `pillInset`, it and its mic that
    /// far in from the screen's sides: over a bar of tabs at the foot, and back in its own place without one
    func advisorBar(pillRise: CGFloat, pillInset: CGFloat?, carried: Bool = false) -> some View {
        modifier(AdvisorBar(pillRise: pillRise, pillInset: pillInset, carried: carried))
    }

    /// The same pill over something else at the foot of the page (the app's tabs), its top `pillRise` above the
    /// foot of the screen, and it and its mic `pillInset` in from the screen's sides. A tap on it does `onPillTap`,
    /// which is told where the pill is on screen, instead of bringing up the composer
    func advisorBar(pillRise: CGFloat, pillInset: CGFloat, carried: Bool = false, onPillTap: @escaping (CGRect) -> Void) -> some View {
        modifier(AdvisorBar(pillRise: pillRise, pillInset: pillInset, onPillTap: onPillTap, carried: carried))
    }

    /// The advisor's composer and the hold for a page that draws its own bar: nothing is drawn at rest, and the
    /// composer comes out of where that bar's pill is, `pillRise` above the foot of the screen
    func advisorComposer(pillRise: CGFloat) -> some View { modifier(AdvisorBar(restingPill: false, pillRise: pillRise)) }

    /// Hold to lift this widget out with questions; swipe it right to ask about it. Needs `advisorBar()` above it.
    func askable(_ context: FundContext) -> some View { modifier(Askable(context: context)) }

    /// The same, for a widget that something of its page's can be over (a sheet): it is held and swiped only
    /// while `enabled`
    func askable(_ context: FundContext, enabled: Bool) -> some View { modifier(Askable(context: context, enabled: enabled)) }
}
