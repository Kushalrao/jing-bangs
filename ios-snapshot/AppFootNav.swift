import SwiftUI

/// The mutual funds' row at the foot of their homepage: a round button as tall as the bar, with a house on it,
/// which goes to the app's homepage, and apart from it the bar of their three tabs, "All · Portfolio · For you"
/// (`FloatingTabBar`)
struct FundsFootNav: View {
    let tab: MutualFundsHomeV2View.Tab
    var choose: (MutualFundsHomeV2View.Tab) -> Void = { _ in }
    var onHome: () -> Void = {}

    var body: some View {
        Stack(direction: .horizontal, gap: .spaceMd, alignment: .center) {
            Button {
                Haptics.tap()
                onHome()
            } label: {
                Surface(surface: .surfaceWidget, shape: .capsule, border: .borderSubtle, shadow: .token(.shadow2)) {
                    Image(systemName: "house")
                        .font(.system(size: 20)) // ds-lint-ignore: no_hand_set_type (an SF Symbol's size)
                        .foregroundStyle(ColorScale.contentPrimary)
                        .frame(width: 64, height: 64)
                }
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Home")
            FloatingTabBar(tabs: MutualFundsHomeV2View.Tab.allCases, tab: tab, choose: choose)
        }
    }
}

/// The bars of tabs at the foot of the screen while the app's give way to the mutual funds', or the other way:
/// one bar minimises and the other comes in, where they are, while the page comes in over them.
///
/// The bar going draws in a little towards its middle and fades as it does. The bar coming starts from its middle,
/// a little small, and scales up to its size with only a slight give. The change is meant to be quiet: the owner
/// found it too evident when the bars drew in to a third of their size. `appShown` and `fundsShown` are how far each bar is in, 0 to 1, each on its own
/// spring; `AppRoot` moves them.
struct AppFootNav: View, Animatable {
    /// How far the app's bar is in: 1 at its size, 0 drawn in to its middle and gone
    var appShown: CGFloat
    /// How far the mutual funds' row is in, the same way
    var fundsShown: CGFloat
    /// The tab chosen on each
    let appTab: AppTab
    let fundsTab: MutualFundsHomeV2View.Tab

    var animatableData: AnimatablePair<CGFloat, CGFloat> {
        get { AnimatablePair(appShown, fundsShown) }
        set {
            appShown = newValue.first
            fundsShown = newValue.second
        }
    }

    /// How small a bar is when it is all the way in, as a share of its size: only a little smaller, so that the
    /// change is felt more than seen (the owner found it too evident at a third)
    private static let least: CGFloat = 0.9

    var body: some View {
        VStack(spacing: 0) {
            Spacer(minLength: 0)
            ZStack(alignment: .bottom) {
                // The app's foot is its bar and the advisor's black field over it, which go and come together
                AppFoot(tab: appTab)
                    .modifier(Minimised(shown: appShown, least: Self.least))
                FundsFootNav(tab: fundsTab)
                    .padding(.horizontal, SpacingScale.spaceXl)
                    .padding(.bottom, SpacingScale.spaceXl)
                    .modifier(Minimised(shown: fundsShown, least: Self.least))
            }
        }
        .ignoresSafeArea(edges: .bottom)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// A bar between in, 1, and minimised into its middle, 0: scaled about its middle from `least` up, and faded over
/// the first part of the way in, so that it is seen to grow out of its middle rather than appear
private struct Minimised: ViewModifier {
    let shown: CGFloat
    let least: CGFloat

    func body(content: Content) -> some View {
        content
            .scaleEffect(least + (1 - least) * shown, anchor: .center)
            .opacity(Double(min(max(shown, 0), 1)))
    }
}

private struct FootCarriedKey: EnvironmentKey {
    static let defaultValue = false
}

extension EnvironmentValues {
    /// The foot's bars of tabs are changing between the app's and the mutual funds' (`AppFootNav`), and the
    /// pages' own bars, and the mutual funds' own pill, are not drawn meanwhile
    var footCarried: Bool {
        get { self[FootCarriedKey.self] }
        set { self[FootCarriedKey.self] = newValue }
    }
}

/// The tab that is up on the mutual funds' homepage, for the bar drawn while it comes in or goes
struct FundsTabKey: PreferenceKey {
    static let defaultValue: MutualFundsHomeV2View.Tab? = nil
    static func reduce(value: inout MutualFundsHomeV2View.Tab?, nextValue: () -> MutualFundsHomeV2View.Tab?) { value = nextValue() ?? value }
}

/// The app's tab that is up, for the bar drawn while it comes in or goes
struct AppTabKey: PreferenceKey {
    static let defaultValue: AppTab? = nil
    static func reduce(value: inout AppTab?, nextValue: () -> AppTab?) { value = nextValue() ?? value }
}
