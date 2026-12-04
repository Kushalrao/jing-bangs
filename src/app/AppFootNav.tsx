import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BorderTokens, ColorScale, footLift, Haptics, SpacingScale } from '../ds';
import { dsShadow } from '../mutualfunds/parts';
import type { AppTab } from './AppShell';
import { AppFoot } from './AppTabs';
import { BarTab, FloatingTabBar, TAB_BAR_HEIGHT } from './FloatingTabBar';
import { HouseGlyph } from './TabGlyphs';

// iOS `AppFootNav.swift`: the mutual funds' row at the foot of their homepage, and the two bars while the app's
// give way to the mutual funds', or the other way.

/** The mutual funds homepage's tabs (iOS `MutualFundsHomeV2View.Tab`) */
export type FundsTab = 'all' | 'portfolio' | 'forYou';

/**
 * The frames have one grid before all three, in a row at the top. At the foot each has its own, an SF Symbol, as
 * the owner asked
 */
export const FUNDS_TABS: BarTab<FundsTab>[] = [
  { key: 'all', title: 'All', icon: { glyph: 'square.grid.2x2' } },
  { key: 'portfolio', title: 'Portfolio', icon: { glyph: 'chart.pie' } },
  { key: 'forYou', title: 'For you', icon: { glyph: 'sparkles' } },
];

/**
 * The mutual funds' row at the foot of their homepage: a round button as tall as the bar, with a house on it,
 * which goes to the app's homepage, and apart from it the bar of their three tabs, "All · Portfolio · For you"
 * (`FloatingTabBar`). Its width is its parent's; the homepage sets it 21 in from the screen's sides and foot.
 */
export function FundsFootNav({ tab, choose = () => {}, onHome = () => {} }: {
  tab: FundsTab;
  choose?: (tab: FundsTab) => void;
  onHome?: () => void;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceMd }}>
      <Pressable
        onPress={() => {
          Haptics.tap();
          onHome();
        }}
        accessibilityRole="button"
        accessibilityLabel="Home"
        style={[{ width: TAB_BAR_HEIGHT, height: TAB_BAR_HEIGHT, borderRadius: TAB_BAR_HEIGHT / 2, backgroundColor: ColorScale.surfaceWidget }, dsShadow('shadow2')]}
      >
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <HouseGlyph color={ColorScale.contentPrimary} />
        </View>
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: TAB_BAR_HEIGHT / 2, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]}
        />
      </Pressable>
      <View style={{ flex: 1 }}>
        <FloatingTabBar tabs={FUNDS_TABS} tab={tab} choose={choose} />
      </View>
    </View>
  );
}

/**
 * How small a bar is when it is all the way in, as a share of its size: only a little smaller, so that the
 * change is felt more than seen (the owner found it too evident at a third)
 */
const LEAST = 0.9;

/** A bar between in, 1, and minimised into its middle, 0: scaled about its middle from `LEAST` up, and faded */
function useMinimised(shown: SharedValue<number>) {
  return useAnimatedStyle(() => ({
    opacity: Math.min(Math.max(shown.value, 0), 1),
    transform: [{ scale: LEAST + (1 - LEAST) * shown.value }],
  }));
}

/**
 * The feet at the foot of the screen while the app's give way to the mutual funds', or the other way: one minimises
 * and the other comes in, where they are, while the page comes in over them. The app's foot is its bar and the
 * advisor's black field over it (`AppFoot`), which go and come together; the mutual funds' is their row of tabs.
 * `appShown` and `fundsShown` are how far each is in, 0 to 1, each on its own spring; the app's root moves them.
 */
export function AppFootNav({ appShown, fundsShown, appTab, fundsTab }: {
  appShown: SharedValue<number>;
  fundsShown: SharedValue<number>;
  appTab: AppTab;
  fundsTab: FundsTab;
}) {
  const insets = useSafeAreaInsets();
  const app = useMinimised(appShown);
  const funds = useMinimised(fundsShown);
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      {/* The app's foot lays itself out over the screen; it minimises about its own middle */}
      <Animated.View
        style={[
          { position: 'absolute', left: 0, right: 0, bottom: AppFoot.bottom(insets.bottom), height: AppFoot.tall },
          app,
        ]}
      >
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: -AppFoot.bottom(insets.bottom), height: 2000 }}>
          <AppFoot tab={appTab} />
        </View>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: SpacingScale.spaceXl, right: SpacingScale.spaceXl, bottom: tabBarBottom(insets.bottom) }, funds]}>
        <FundsFootNav tab={fundsTab} />
      </Animated.View>
    </View>
  );
}

/** Where the bars of tabs sit: 21 above the foot of the screen, lifted clear of a taller navigation bar */
export const tabBarBottom = (insetsBottom: number) => SpacingScale.spaceXl + footLift(insetsBottom);
