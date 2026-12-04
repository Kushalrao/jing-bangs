import React, { useMemo } from 'react';
import { PixelRatio, StyleProp, View, ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation, ReduceMotion, SharedValue, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDecay, withSpring,
} from 'react-native-reanimated';

import { springConfig } from '../../ds';

/**
 * A page that scrolls up and down, kept as shared values so everything that follows it (where it settles, what
 * has come into view, the reel that moves it by itself) is worked out on the UI thread.
 *
 * It stands in for SwiftUI's `ScrollView`. React Native's own can't be told where a flick should come to rest
 * from where it began and where it was heading, which is what `SectionSnap` decides, so the page is moved by a
 * pan here: dragged with the finger, giving a little past either end, and carried on from a flick as an iOS
 * scroll view carries it.
 */
export type Scroll = {
  /** How far up the page has gone */
  offset: SharedValue<number>;
  /** The page's height */
  length: SharedValue<number>;
  /** How much of it shows */
  viewport: SharedValue<number>;
  /** A finger is down on it, before anything's been dragged */
  touching: SharedValue<boolean>;
  /** It's running on from a drag */
  coasting: SharedValue<boolean>;
};

export function useScroll(): Scroll {
  const offset = useSharedValue(0);
  const length = useSharedValue(0);
  const viewport = useSharedValue(0);
  const touching = useSharedValue(false);
  const coasting = useSharedValue(false);
  return useMemo(() => ({ offset, length, viewport, touching, coasting }), [offset, length, viewport, touching, coasting]);
}

/**
 * Where a flick is to come to rest: `from` is where the page was let go, `natural` where it would coast to by
 * itself, `velocity` its speed in points a second (up the page is positive), `limit` the furthest it can go.
 * A worklet.
 */
export type Snap = (from: number, natural: number, velocity: number, limit: number) => number;

/** How far a flick carries for each point a second it was let go at: an iOS scroll view's, which loses 0.2% of its speed each millisecond */
const COAST = 0.499;
/** Onto a stop it has been sent to, and back from past either end */
const SETTLE = springConfig(0.5, 1);
const DENSITY = PixelRatio.get();

/** A drag past either end moves the page less the further it goes, as iOS gives */
function banded(raw: number, limit: number, span: number): number {
  'worklet';
  const give = (over: number) => (1 - 1 / ((over * 0.55) / Math.max(span, 1) + 1)) * Math.max(span, 1);
  if (raw < 0) return -give(-raw);
  if (raw > limit) return limit + give(raw - limit);
  return raw;
}

export type ScrollPortProps = {
  scroll: Scroll;
  snap?: Snap;
  /** The window onto the page: its size */
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

/** The window a `Scroll`'s page is seen through and dragged in */
export function ScrollPort({ scroll, snap, style, children }: ScrollPortProps) {
  const { offset, length, viewport, touching, coasting } = scroll;
  /** Where the finger took hold, in the window's own measure, and how far it had travelled on the screen by then */
  const grabY = useSharedValue(0);
  const grabTravel = useSharedValue(0);
  const grabOffset = useSharedValue(0);
  /** Points of the window's own to a point of the screen's: it may be drawn smaller than it is, on the drawn phone */
  const measure = useSharedValue(1);
  /** Counts the times it has been sent somewhere, so an earlier arrival doesn't speak for a later one */
  const run = useSharedValue(0);

  const pan = usePanGesture({
    activeOffsetY: [-10, 10],
    onBegin: () => {
      'worklet';
      cancelAnimation(offset);
      touching.value = true;
      coasting.value = false;
    },
    onActivate: (event) => {
      'worklet';
      grabY.value = event.y;
      grabTravel.value = event.translationY;
      grabOffset.value = offset.value;
      measure.value = 1;
    },
    onUpdate: (event) => {
      'worklet';
      // `y` is in the window's own measure whatever it's scaled by; the travel and the speed are the screen's
      const moved = event.y - grabY.value;
      const travelled = event.translationY - grabTravel.value;
      if (Math.abs(travelled) > 4) measure.value = moved / travelled;
      const limit = Math.max(0, length.value - viewport.value);
      offset.value = banded(grabOffset.value - moved, limit, viewport.value);
    },
    onDeactivate: (event) => {
      'worklet';
      const velocity = event.canceled ? 0 : -event.velocityY * measure.value;
      const limit = Math.max(0, length.value - viewport.value);
      const from = offset.value;
      run.value += 1;
      const id = run.value;
      const arrived = () => {
        'worklet';
        if (run.value === id) coasting.value = false;
      };
      // Let go past either end, it comes back to it
      if (from < 0 || from > limit) {
        coasting.value = true;
        offset.value = withSpring(Math.min(Math.max(from, 0), limit), { ...SETTLE, reduceMotion: ReduceMotion.Never }, arrived);
        return;
      }
      const natural = from + velocity * COAST;
      const to = Math.min(Math.max(snap ? snap(from, natural, velocity, limit) : natural, 0), limit);
      if (Math.abs(to - natural) < 0.5) {
        // Left to itself: it coasts to where it was heading
        if (Math.abs(velocity) < 20) return;
        coasting.value = true;
        offset.value = withDecay({ velocity, deceleration: 0.998, clamp: [0, limit], reduceMotion: ReduceMotion.Never }, arrived);
      } else {
        // Sent to a stop: it's carried there at the speed it was let go with
        coasting.value = true;
        offset.value = withSpring(to, { ...SETTLE, velocity, reduceMotion: ReduceMotion.Never }, arrived);
      }
    },
    onFinalize: () => {
      'worklet';
      touching.value = false;
      // Caught past an end and let go without a drag
      const limit = Math.max(0, length.value - viewport.value);
      if (!coasting.value && (offset.value < 0 || offset.value > limit)) {
        offset.value = withSpring(Math.min(Math.max(offset.value, 0), limit), { ...SETTLE, reduceMotion: ReduceMotion.Never });
      }
    },
  });

  // When the page gets shorter under it (an answer closing at its foot), it isn't left past the end
  useAnimatedReaction(
    () => Math.max(0, length.value - viewport.value),
    (limit, previous) => {
      if (previous === null || limit >= previous) return;
      if (!touching.value && !coasting.value && offset.value > limit) offset.value = limit;
    },
  );

  const moved = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.round(offset.value * DENSITY) / DENSITY }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <View
        collapsable={false}
        style={[{ overflow: 'hidden' }, style]}
        onLayout={(event) => {
          viewport.value = event.nativeEvent.layout.height;
        }}
      >
        <Animated.View
          style={[{ position: 'absolute', left: 0, top: 0, right: 0 }, moved]}
          onLayout={(event) => {
            length.value = event.nativeEvent.layout.height;
          }}
        >
          {children}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

/** How little a flick has to move it to be taken on to the next stop, and how far from a stop it can be left and still be drawn onto it */
const NUDGE = 14;
const REACH = 230;

/**
 * Settles the report on its sections, firmly. The slightest flick takes you to the next section's head when
 * the one you're on has been seen to its foot, and to its foot first when it's taller than the sheet; inside a
 * section too long for that, it scrolls freely and only stops at the section's end.
 *
 * `tops` is where each section starts, `feet` where each section's contents end, `sheet` how much of the report
 * shows under its header.
 */
export function sectionSnap(
  tops: number[], feet: number[], sheet: number, from: number, natural: number, velocity: number, limit: number,
): number {
  'worklet';
  const quick = Math.abs(velocity) >= 80;
  let to = natural;

  const index = tops.findIndex((top) => top > from + 1);
  let previous: number | undefined;
  for (let i = tops.length - 1; i >= 0; i--) {
    if (tops[i] < from - 1) {
      previous = tops[i];
      break;
    }
  }

  if (natural - from > NUDGE && index > 0) {
    const next = tops[index];
    // its foot first, if what's in it runs on below the sheet
    const foot = Math.min(feet[index - 1], next) - sheet;
    const stop = foot - from > 24 ? foot : next;
    if (quick || natural <= next + REACH) {
      // Straight to the next section when this one has been seen to its end (whatever's left is empty);
      // to its foot when that's within a sheet's height; otherwise freely, as far as the foot
      to = stop === next || stop - from <= sheet || stop - natural < REACH ? stop : Math.min(natural, stop);
    }
  } else if (from - natural > NUDGE && previous !== undefined) {
    if (quick || natural >= previous - REACH) {
      to = from - previous <= sheet * 1.25 || natural - previous < REACH ? previous : Math.max(natural, previous);
    }
  }
  // Left to rest near a section's head, or where a tall one's foot comes into view, it settles there, but
  // never back onto the stop it was flicked away from (the last section has no next to go to, and has to
  // scroll freely)
  if (to === natural) {
    const stops = tops.slice();
    for (let i = 0; i < tops.length && i < feet.length; i++) {
      const stop = feet[i] - sheet;
      if (stop - tops[i] > 24) stops.push(stop);
    }
    let nearest: number | undefined;
    for (const stop of stops) {
      if (nearest === undefined || Math.abs(stop - to) < Math.abs(nearest - to)) nearest = stop;
    }
    if (nearest !== undefined && Math.abs(nearest - to) < REACH) {
      const leftBehind = (natural - from > NUDGE && nearest <= from + 1) || (from - natural > NUDGE && nearest >= from - 1);
      if (!leftBehind) to = nearest;
    }
  }
  return Math.min(Math.max(to, 0), Math.max(0, limit));
}
