import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { animate, easeIn, ImageName, Img, spring } from '../ds';
import { FigmaFont, T } from '../onboarding/chat/type';
import {
  BubbleGlyph, CalendarGlyph, ChartUptrendGlyph, MagnifierGlyph, ShieldGlyph, XMarkCircleFillGlyph,
} from './Glyphs';

// iOS `QuickSearch.swift`.

type Icon = 'magnifyingglass' | 'chart.line.uptrend.xyaxis' | 'bubble.left' | 'calendar' | 'shield';

/** One thing search can find: an SF Symbol or an asset for its mark, and words beyond its title to match on */
export type QuickSearchItem = { icon?: Icon; image?: ImageName; title: string; detail: string; keywords?: string };

/** How far the page has to be pulled before letting go opens search */
export const QUICK_SEARCH_THRESHOLD = 70;

const SUGGESTIONS: QuickSearchItem[] = [
  { icon: 'chart.line.uptrend.xyaxis', title: 'HSBC Midcap Direct Growth', detail: 'Fund' },
  { icon: 'bubble.left', title: 'SBI Mutual fund discussion', detail: 'Chat' },
  { icon: 'calendar', title: 'Next SIP on 1 Dec', detail: 'Reminder' },
  { icon: 'shield', title: 'Term insurance', detail: 'Chat' },
];

function Symbol({ icon, size, color }: { icon: Icon; size: number; color: string }) {
  switch (icon) {
    case 'chart.line.uptrend.xyaxis': return <ChartUptrendGlyph size={size} color={color} />;
    case 'bubble.left': return <BubbleGlyph size={size} color={color} />;
    case 'calendar': return <CalendarGlyph size={size} color={color} />;
    case 'shield': return <ShieldGlyph size={size} color={color} />;
    default: return <MagnifierGlyph size={size} color={color} />;
  }
}

/**
 * Gap: SwiftUI's `.regularMaterial` blurs what is behind it; Android has no backdrop blur without a native
 * module, so the search's panels are a frosted white of about the same lightness, not blurred
 */
const MATERIAL = 'rgba(250,250,249,0.9)';

export type QuickSearchOverlayProps = {
  placeholder?: string;
  /** What to search; the home page's own suggestions when left out */
  items?: QuickSearchItem[];
  onPick?: (item: QuickSearchItem) => void;
  onClose: () => void;
};

/**
 * Pull-down global search, like Spotlight on the Mac. Pulling the home page down past `QUICK_SEARCH_THRESHOLD`
 * and letting go opens it: the page sinks a little and recedes, and the search bar drops in from 1.3× to its size
 * with the keyboard already up. Tapping outside, Cancel, or a result closes it.
 */
export function QuickSearchOverlay({ placeholder = 'Search funds, chats, anything', items, onPick, onClose }: QuickSearchOverlayProps) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const field = useRef<React.ComponentRef<typeof TextInput>>(null);
  const shown = useSharedValue(0);
  const closing = useRef(false);

  useEffect(() => {
    animate(shown, 1, spring(0.42, 0.82));
    // Keyboard comes up as the bar lands
    const timer = setTimeout(() => field.current?.focus(), 80);
    return () => clearTimeout(timer);
  }, [shown]);

  /** With nothing typed, the first few; otherwise whatever the words match, by title, kind or keyword */
  const all = items ?? SUGGESTIONS;
  const q = query.trim().toLowerCase();
  const results = q === ''
    ? all.slice(0, items === undefined ? all.length : 7)
    : all.filter((item) => `${item.title} ${item.detail} ${item.keywords ?? ''}`.toLowerCase().includes(q)).slice(0, 7);

  const close = (then: () => void = () => {}) => {
    if (closing.current) return;
    closing.current = true;
    field.current?.blur();
    Keyboard.dismiss();
    animate(shown, 0, easeIn(0.18));
    setTimeout(() => {
      onClose();
      then();
    }, 180);
  };

  const dim = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, shown.value)) }));
  // Drops in from 1.3× to its size
  const dropped = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, shown.value)),
    transform: [{ scale: 1.3 - 0.3 * shown.value }],
    filter: [{ blur: Math.max(0, 6 * (1 - shown.value)) }],
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Tap anywhere outside to close */}
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.08)' }, dim]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityLabel="Close search" />
      </Animated.View>

      <Animated.View
        pointerEvents="box-none"
        style={[{ position: 'absolute', left: 15, right: 15, top: 62 - 44 + insets.top, gap: 10, transformOrigin: ['50%', 0, 0] }, dropped]}
      >
        <View style={[styles.bar, styles.panel, { boxShadow: '0px 14px 60px 0px rgba(0,0,0,0.14)' }]}>
          <MagnifierGlyph size={19} color="rgba(0,0,0,0.55)" />
          <TextInput
            ref={field}
            value={query}
            onChangeText={setQuery}
            placeholder={placeholder}
            placeholderTextColor="rgba(0,0,0,0.4)"
            returnKeyType="search"
            autoCorrect={false}
            autoComplete="off"
            allowFontScaling={false}
            style={{ flex: 1, fontFamily: FigmaFont.walsheim, fontSize: 18, color: 'black', padding: 0, includeFontPadding: false }}
          />
          {query !== '' && (
            <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel="Clear" hitSlop={10}>
              <XMarkCircleFillGlyph size={17} color="rgba(0,0,0,0.3)" />
            </Pressable>
          )}
        </View>

        {results.length > 0 && (
          <View style={[styles.panel, { paddingVertical: 4, boxShadow: '0px 10px 48px 0px rgba(0,0,0,0.1)' }]}>
            {results.map((item, index) => (
              <View key={index}>
                <Pressable
                  onPress={() => close(() => onPick?.(item))}
                  accessibilityRole="button"
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, height: 50 }}
                >
                  {item.image !== undefined ? (
                    <View style={{ width: 32, height: 32, borderRadius: 8, overflow: 'hidden' }}>
                      <Img name={item.image} width={32} height={32} style={{ resizeMode: 'cover' }} />
                    </View>
                  ) : (
                    <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.05)', alignItems: 'center', justifyContent: 'center' }}>
                      <Symbol icon={item.icon ?? 'magnifyingglass'} size={15} color="rgba(0,0,0,0.7)" />
                    </View>
                  )}
                  <T size={16} color="black" numberOfLines={1} style={{ flexShrink: 1 }}>{item.title}</T>
                  <View style={{ flex: 1, minWidth: 8 }} />
                  <T size={13} color="rgba(0,0,0,0.4)">{item.detail}</T>
                </Pressable>
                {index < results.length - 1 && (
                  <View style={{ height: 0.5, marginLeft: 58, backgroundColor: 'rgba(0,0,0,0.06)' }} />
                )}
              </View>
            ))}
          </View>
        )}

        <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 6 }}>
          <Pressable onPress={() => close()} accessibilityRole="button" hitSlop={8}>
            <T face="walsheimMedium" size={15} color="rgba(0,0,0,0.6)">Cancel</T>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: MATERIAL, borderRadius: 22 },
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, height: 58,
    borderWidth: 0.8, borderColor: 'rgba(255,255,255,0.7)',
  },
});
