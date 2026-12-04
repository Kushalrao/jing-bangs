import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, SharedValue, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { animate, hex, linear } from '../../ds';

type Flake = {
  /** radians, mostly upward */
  angle: number;
  /** pt/s */
  speed: number;
  size: number;
  color: string;
  spin: number;
  drift: number;
};

const PALETTE = [0xd4ca12, 0xf28b82, 0x7cb342, 0x64b5f6, 0xffb300, 0xba68c8].map((colour) => hex(colour));
const DURATION = 2.2;

const between = (low: number, high: number) => low + Math.random() * (high - low);
const degrees = (value: number) => (value * Math.PI) / 180;

const makeFlakes = (): Flake[] =>
  Array.from({ length: 48 }, () => ({
    angle: between(degrees(-150), degrees(-30)),
    speed: between(260, 460),
    size: between(5, 9),
    color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
    spin: between(-6, 6),
    drift: between(-30, 30),
  }));

/**
 * A small, quiet burst: a couple of dozen tiny flakes drift up and out from `origin`, then settle and fade.
 * It fills what it's put in and takes no touches; a burst is let off each time `trigger` changes.
 */
export function ConfettiBurst({ trigger, origin }: { trigger: number; origin: { x: number; y: number } }) {
  const flakes = useMemo(makeFlakes, []);
  /** Seconds since the burst was let off */
  const elapsed = useSharedValue(0);
  const [bursting, setBursting] = useState(false);
  const seen = useRef(trigger);

  useEffect(() => {
    if (seen.current === trigger) return;
    seen.current = trigger;
    setBursting(true);
    elapsed.value = 0;
    animate(elapsed, DURATION, linear(DURATION), (finished) => {
      if (finished) setBursting(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trigger]);

  useEffect(() => () => cancelAnimation(elapsed), [elapsed]);

  if (!bursting) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" importantForAccessibility="no-hide-descendants">
      {flakes.map((flake, index) => (
        <FlakeView key={index} flake={flake} origin={origin} elapsed={elapsed} />
      ))}
    </View>
  );
}

function FlakeView({ flake, origin, elapsed }: { flake: Flake; origin: { x: number; y: number }; elapsed: SharedValue<number> }) {
  const { angle, speed, size, color, spin, drift } = flake;
  const width = size;
  const height = size * 0.6;
  const originX = origin.x;
  const originY = origin.y;

  const flying = useAnimatedStyle(() => {
    const t = elapsed.value;
    const fade = t < 1.5 ? 1 : Math.max(0, 1 - (t - 1.5) / (DURATION - 1.5));
    const x = originX + Math.cos(angle) * speed * t * 0.55 + drift * t;
    const y = originY + Math.sin(angle) * speed * t * 0.55 + 220 * t * t;
    return {
      opacity: fade,
      transform: [{ translateX: x - width / 2 }, { translateY: y - height / 2 }, { rotate: `${spin * t}rad` }],
    };
  });

  return (
    <Animated.View
      style={[{ position: 'absolute', left: 0, top: 0, width, height, borderRadius: 1, backgroundColor: color }, flying]}
    />
  );
}
