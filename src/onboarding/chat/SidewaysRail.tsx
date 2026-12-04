import React from 'react';
import { View } from 'react-native';
import { GestureDetector, PanGesture, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { springConfig } from '../../ds';

/** Built here: a spring config cannot be made inside a worklet */
const FLING = springConfig(0.5, 0.9);

export type SidewaysRailProps = {
  width: number;
  /** The room it takes down the page, what's in it at its top. On Android nothing in it is drawn outside this. */
  height?: number;
  /** How far across what's in it runs (SwiftUI measures it; here it's told) */
  contentWidth: number;
  /** The chat's own drag, which goes on being read while this one is */
  simultaneousWith?: PanGesture;
  children: React.ReactNode;
};

/**
 * A row of cards that slides sideways under a horizontal drag, and lets vertical ones through to the chat it sits
 * in, which a horizontal scroll view wouldn't.
 *
 * The drag is measured in the rail's own points (where the finger is on it, not how far it has gone across the
 * screen), since the chat is drawn scaled down on the second onboarding's phone.
 */
export function SidewaysRail({ width, height, contentWidth, simultaneousWith, children }: SidewaysRailProps) {
  const reach = Math.max(0, contentWidth - width);
  const offset = useSharedValue(0);
  const drag = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);

  const pan = usePanGesture({
    minDistance: 8,
    simultaneousWith,
    onBegin: (event) => {
      'worklet';
      startX.value = event.x;
      startY.value = event.y;
    },
    onUpdate: (event) => {
      'worklet';
      const across = event.x - startX.value;
      const down = event.y - startY.value;
      if (Math.abs(across) > Math.abs(down)) drag.value = across;
    },
    onDeactivate: (event) => {
      'worklet';
      const across = event.x - startX.value;
      const down = event.y - startY.value;
      drag.value = 0;
      if (Math.abs(across) <= Math.abs(down)) return;
      // SwiftUI's predicted end is a quarter of a second's travel on; the speed comes in the screen's points
      const scale = Math.abs(event.translationX) > 1 ? across / event.translationX : 1;
      const flung = offset.value + across + event.velocityX * scale * 0.25 * 0.6;
      offset.value = offset.value + across;
      offset.value = withSpring(Math.min(0, Math.max(-reach, flung)), FLING);
    },
  });

  const slid = useAnimatedStyle(() => {
    const raw = offset.value + drag.value;
    // Gives a little past either end
    const shown = raw > 0 ? raw * 0.3 : raw < -reach ? -reach + (raw + reach) * 0.3 : raw;
    return { transform: [{ translateX: shown }] };
  });

  return (
    <GestureDetector gesture={pan}>
      <View style={{ width, height }}>
        <Animated.View style={[{ width: contentWidth, flexDirection: 'row' }, slid]}>{children}</Animated.View>
      </View>
    </GestureDetector>
  );
}
