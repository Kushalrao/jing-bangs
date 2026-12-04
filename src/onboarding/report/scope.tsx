import React, { createContext, useContext, useEffect, useRef } from 'react';
import { StyleProp, StyleSheet, View, ViewProps, ViewStyle } from 'react-native';
import Animated, { SharedValue, useAnimatedReaction, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { animate, Motion, springConfig } from '../../ds';
import type { Scroll } from './scroll';

/** What a report's parts need to know of the page they're on */
export type ReportScope = {
  scroll: Scroll;
  /** Where this report starts on the page that's scrolled: the reel lays out two, one under the other */
  origin: SharedValue<number>;
  /** Where each section starts, down the report */
  tops: SharedValue<number[]>;
  /** Tells the report how tall a section has turned out */
  measure: (index: number, height: number) => void;
  /**
   * Brings an opened question's answer into view: the section it's in, where its foot will be down that section
   * once it has grown, and by how much it grows
   */
  reveal: (section: number, foot: number, grown: number) => void;
};

export const ScopeContext = createContext<ReportScope | null>(null);
/** Which section this is: the opening is 0 */
export const SectionContext = createContext(0);
/** The page a report is laid out on when it doesn't scroll by itself (`ReportReel`) */
export const ReelContext = createContext<Scroll | null>(null);

export type ArrivingUpProps = {
  arrived: boolean;
  /** The animation it comes in with (the `withAnimation` its state is changed in) */
  motion: Motion;
  /** Takes its place among what's around it; otherwise it's a layer over its parent, its contents placed in it */
  flow?: boolean;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: ViewProps['pointerEvents'];
  children: React.ReactNode;
};

/** Comes in from a little below, fading up */
export function ArrivingUp({ arrived, motion, flow = false, style, pointerEvents = 'box-none', children }: ArrivingUpProps) {
  const progress = useSharedValue(arrived ? 1 : 0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    animate(progress, arrived ? 1 : 0, motion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrived]);
  const animated = useAnimatedStyle(() => ({
    opacity: Math.min(Math.max(progress.value, 0), 1),
    transform: [{ translateY: (1 - progress.value) * 14 }],
  }));
  return (
    <Animated.View pointerEvents={pointerEvents} style={[flow ? null : StyleSheet.absoluteFill, style, animated]}>
      {children}
    </Animated.View>
  );
}

const SEEN = springConfig(0.9, 0.86);

export type SeenOnceProps = {
  /** Where it stands in its section, whose top left corner its parent must share: its place is read from this */
  style?: StyleProp<ViewStyle>;
  /** `seen` goes from 0 to 1, on a spring, once it has come into view */
  children: (seen: SharedValue<number>) => React.ReactNode;
};

/** Tells its content when it has scrolled into view, the first time only, so a graph can grow into place once */
export function SeenOnce({ style, children }: SeenOnceProps) {
  const scope = useContext(ScopeContext);
  const index = useContext(SectionContext);
  const seen = useSharedValue(0);
  const fired = useSharedValue(false);
  /** Where it is down its section, and how tall */
  const frame = useSharedValue({ y: 0, height: 0 });

  useAnimatedReaction(
    () => {
      if (fired.value || scope === null || frame.value.height <= 0) return false;
      const top = scope.origin.value + (scope.tops.value[index] ?? 0) + frame.value.y;
      const from = scope.scroll.offset.value;
      const showing = Math.min(top + frame.value.height, from + scope.scroll.viewport.value) - Math.max(top, from);
      // threshold: 0.6
      return showing >= frame.value.height * 0.6;
    },
    (visible) => {
      if (!visible || fired.value) return;
      fired.value = true;
      seen.value = withSpring(1, SEEN);
    },
  );

  return (
    <View
      style={style}
      onLayout={(event) => {
        const { y, height } = event.nativeEvent.layout;
        frame.value = { y, height };
      }}
    >
      {children(seen)}
    </View>
  );
}
