import React, { useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { animate, BorderTokens, ColorScale, DsText, instant, Img, ImageName, SpacingScale, spring } from '../ds';
import { dsShadow } from '../mutualfunds/parts';
import { BubbleLeftGlyph, ChartPieGlyph, GridGlyph, HouseGlyph, SparklesGlyph } from './TabGlyphs';

/**
 * A tab of a bar at the foot of a page (iOS `BarTab`): its name, and its icon, either one of the hand-drawn SF
 * Symbols (`TabGlyphs.tsx`) or a catalog image drawn in the name's colour
 */
export type BarTab<Key extends string> = {
  key: Key;
  title: string;
  icon: { glyph: TabGlyph } | { image: ImageName };
};

export type TabGlyph = 'house' | 'chart.pie' | 'bubble.left' | 'square.grid.2x2' | 'sparkles';

const GLYPHS: Record<TabGlyph, (props: { color: string }) => React.ReactElement> = {
  house: HouseGlyph, 'chart.pie': ChartPieGlyph, 'bubble.left': BubbleLeftGlyph, 'square.grid.2x2': GridGlyph, sparkles: SparklesGlyph,
};

export type FloatingTabBarProps<Key extends string> = {
  tabs: BarTab<Key>[];
  tab: Key;
  choose: (key: Key) => void;
};

/** The chosen tab's ground going from one tab to the next (iOS `FloatingTabBar.slide`) */
export const TAB_SLIDE = spring(0.36, 0.82);

/** The bar is 64 tall: its 54 tabs inside 5 of its own all round */
export const TAB_BAR_HEIGHT = 64;

/**
 * A bar of tabs after the one in Meta's Muse app, which the mutual funds homepage has for its own three tabs (the
 * app's tabs had it too, before `AppTabBar`): a pale capsule floating over the foot of the page, its tabs sharing its
 * width, and the chosen one on a capsule that slides to whichever is chosen next. Each has its name under its icon,
 * and the chosen one is in white on black. (iOS `FloatingTabBar` in `AppTabs.swift`.) Its width is its parent's;
 * place it with padding.
 */
export function FloatingTabBar<Key extends string>({ tabs, tab, choose }: FloatingTabBarProps<Key>) {
  /** Where each tab is in the row, once laid out */
  const [slots, setSlots] = useState<Record<string, { x: number; width: number }>>({});
  const left = useSharedValue(0);
  const width = useSharedValue(0);
  const placed = useRef(false);

  const chosen = slots[tab];
  useEffect(() => {
    if (!chosen) return;
    // The first place it takes is taken at once; after that it slides
    const motion = placed.current ? TAB_SLIDE : instant;
    placed.current = true;
    animate(left, chosen.x, motion);
    animate(width, chosen.width, motion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen?.x, chosen?.width]);

  const ground = useAnimatedStyle(() => ({ left: left.value, width: width.value }));

  const measure = (key: Key) => (event: LayoutChangeEvent) => {
    const { x, width: across } = event.nativeEvent.layout;
    setSlots((before) => (before[key]?.x === x && before[key]?.width === across ? before : { ...before, [key]: { x, width: across } }));
  };

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Tabs"
      style={[{ height: TAB_BAR_HEIGHT, borderRadius: TAB_BAR_HEIGHT / 2, backgroundColor: ColorScale.surfaceWidget }, dsShadow('shadow2')]}
    >
      <View style={{ flex: 1, flexDirection: 'row', padding: SpacingScale.spaceXs }}>
        {/* One ground, under every tab's icon and name, which takes the chosen tab's place */}
        {chosen && (
          <Animated.View
            pointerEvents="none"
            style={[{ position: 'absolute', top: SpacingScale.spaceXs, height: 54, borderRadius: 27, backgroundColor: ColorScale.surfaceInverse }, ground]}
          />
        )}
        {tabs.map((each) => {
          const on = each.key === tab;
          const ink = on ? ColorScale.contentOnColor : ColorScale.contentPrimary;
          return (
            <Pressable
              key={each.key}
              onLayout={measure(each.key)}
              onPress={() => choose(each.key)}
              accessibilityRole="tab"
              accessibilityLabel={each.title}
              accessibilityState={{ selected: on }}
              style={{ flex: 1, height: 54, alignItems: 'center', justifyContent: 'center' }}
            >
              <View style={{ width: 28, height: 26, alignItems: 'center', justifyContent: 'center' }}>
                {'glyph' in each.icon ? (
                  React.createElement(GLYPHS[each.icon.glyph], { color: ink })
                ) : (
                  <Img name={each.icon.image} style={{ tintColor: ink }} />
                )}
              </View>
              <DsText variant="lb2" color={on ? 'contentOnColor' : 'contentPrimary'} numberOfLines={1}>{each.title}</DsText>
            </Pressable>
          );
        })}
      </View>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: TAB_BAR_HEIGHT / 2, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]}
      />
    </View>
  );
}
