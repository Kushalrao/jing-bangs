import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle, useFrameCallback, useSharedValue } from 'react-native-reanimated';

import { animate, easeInOut, Motion, spring } from '../../ds';

/**
 * The time, in seconds, as a value that's kept up frame by frame where the drawing is done (SwiftUI's
 * `TimelineView(.animation)`). It stands still while `active` is false.
 */
export function useNow(active = true): SharedValue<number> {
  const now = useSharedValue(Date.now() / 1000);
  const frame = useFrameCallback(() => {
    'worklet';
    now.value = Date.now() / 1000;
  }, false);
  useEffect(() => {
    frame.setActive(active);
    return () => frame.setActive(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  return now;
}

/**
 * Seconds since `started` (milliseconds since the epoch), `pace` times as fast as the clock, kept up frame by
 * frame: the `t` the research's visuals draw themselves from
 */
export function useElapsed(started: number, pace = 1): SharedValue<number> {
  const elapsed = useSharedValue(((Date.now() - started) / 1000) * pace);
  useFrameCallback(() => {
    'worklet';
    elapsed.value = ((Date.now() - started) / 1000) * pace;
  });
  return elapsed;
}

/**
 * A soft band of light that sweeps across text every couple of seconds, for something still at work.
 *
 * In SwiftUI the band is masked to the text's own shapes. Here it's laid over the text's box: on the white it's
 * always set on, white light shows only where the letters are either way.
 */
export function Shimmering({ active, style, children }: { active: boolean; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const [width, setWidth] = useState(0);
  const now = useNow(active);
  const band = width * 0.6;

  const sweep = useAnimatedStyle(() => {
    // A 1.1s sweep, then a 0.9s rest
    const t = now.value % 2;
    const phase = Math.min(t / 1.1, 1);
    return { transform: [{ translateX: -band + (width + band) * phase }] };
  });

  return (
    <View style={style} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {children}
      {active && width > 0 ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, width: band }, sweep]}>
            <LinearGradient
              colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.6)', 'rgba(255,255,255,0)']}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={{ flex: 1 }}
            />
          </Animated.View>
        </View>
      ) : null}
    </View>
  );
}

/** A soft, slow pulse in opacity, for something still being worked on */
export function Pulsing({ active, style, children }: { active: boolean; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const now = useNow(active);
  /** 0 while it pulses, 1 once it's done; it comes to rest as its words change over */
  const settled = useSharedValue(active ? 0 : 1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    animate(settled, active ? 0 : 1, easeInOut(0.3));
  }, [active, settled]);

  const animated = useAnimatedStyle(() => {
    const pulse = 0.8 + 0.2 * Math.cos((now.value * Math.PI) / 0.7);
    return { opacity: pulse + (1 - pulse) * settled.value };
  });
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

export type ArrivingProps = {
  arrived: boolean;
  /** How it comes: the spring its part of the sheet or the chat lands with */
  motion?: Motion;
  /** How far below it starts */
  lift?: number;
  /** and how much smaller, about `origin` */
  scale?: number;
  origin?: string;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only';
  children: React.ReactNode;
};

/** Comes in from a little below, fading up (the iOS sources' `.arriving`, and the parts of the chat that do the same) */
export function Arriving({
  arrived, motion = spring(0.5, 0.86), lift = 14, scale = 0.98, origin = 'center top', style, pointerEvents, children,
}: ArrivingProps) {
  const there = useSharedValue(arrived ? 1 : 0);
  const first = useRef(true);
  const latest = useRef(motion);
  latest.current = motion;
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    animate(there, arrived ? 1 : 0, latest.current);
  }, [arrived, there]);

  const animated = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, there.value)),
    transform: [{ translateY: lift * (1 - there.value) }, { scale: scale + (1 - scale) * there.value }],
  }));
  return (
    <Animated.View pointerEvents={pointerEvents} style={[{ transformOrigin: origin }, style, animated]}>
      {children}
    </Animated.View>
  );
}

/**
 * Words that change over by fading, one lot out as the other comes in (SwiftUI's `.contentTransition(.opacity)`
 * under an ease in and out of 0.3s), in a line `width` across.
 */
export function Crossfade({ changed, width, before, after }: { changed: boolean; width: number; before: React.ReactNode; after: React.ReactNode }) {
  const over = useSharedValue(changed ? 1 : 0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    animate(over, changed ? 1 : 0, easeInOut(0.3));
  }, [changed, over]);

  const going = useAnimatedStyle(() => ({ opacity: 1 - over.value }));
  const coming = useAnimatedStyle(() => ({ opacity: over.value }));
  return (
    <View style={{ width }}>
      <Animated.View style={[{ width, alignItems: 'flex-start' }, going]}>{before}</Animated.View>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width, alignItems: 'flex-start' }, coming]}>{after}</Animated.View>
    </View>
  );
}
