import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import type { ChatSource } from './AppShell';

/** The display's corner radius, so the page lands flush with the screen's own corners */
const SCREEN_CORNER = 55;

/**
 * iOS zoom transition (`ZoomFromSource` in `ChatZoomTransition.swift`): at 0 the page is shrunk into the source
 * icon (clipped to its shape, under a cover of the icon's colour); at 1 it fills the screen. The page is scaled to
 * the icon's width and centred on it, so it reads as the icon itself opening up into the page.
 *
 * Where it is (`move`) and how big it is (`grow`) run on separate springs, so the size trails the travel a touch
 * and overshoots before settling, like the system's own zoom.
 *
 * Here the clip is a view placed at the growing frame, rounded and clipping, and the page inside it is drawn at
 * the screen's size and scaled about its middle onto the frame's middle.
 */
export function ChatZoom({ move, grow, source, screen, children }: {
  move: SharedValue<number>;
  grow: SharedValue<number>;
  source: ChatSource;
  /** Full screen size, status and navigation bars included */
  screen: { width: number; height: number };
  children: React.ReactNode;
}) {
  const from = source.frame;
  const fromMidX = from.x + from.width / 2;
  const fromMidY = from.y + from.height / 2;
  const { width, height } = screen;

  const frame = useAnimatedStyle(() => {
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const w = lerp(from.width, width, grow.value);
    const h = lerp(from.height, height, grow.value);
    const midX = lerp(fromMidX, width / 2, move.value);
    const midY = lerp(fromMidY, height / 2, move.value);
    const corner = lerp(from.height / 2, SCREEN_CORNER, grow.value);
    return {
      left: midX - w / 2,
      top: midY - h / 2,
      width: Math.max(w, 0),
      height: Math.max(h, 0),
      borderRadius: Math.max(0, Math.min(corner, h / 2, w / 2)),
    };
  });

  const page = useAnimatedStyle(() => {
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const w = lerp(from.width, width, grow.value);
    const h = lerp(from.height, height, grow.value);
    const scale = lerp(from.width / width, 1, grow.value);
    return {
      left: w / 2 - width / 2,
      top: h / 2 - height / 2,
      transform: [{ scale }],
    };
  });

  // The icon's colour covers the page at first and fades as it opens
  const cover = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, Math.max(0, grow.value) / 0.3) }));

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[{ position: 'absolute', overflow: 'hidden' }, frame]}>
        <Animated.View style={[{ position: 'absolute', width, height }, page]}>{children}</Animated.View>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: source.fill }, cover]} />
      </Animated.View>
    </View>
  );
}
