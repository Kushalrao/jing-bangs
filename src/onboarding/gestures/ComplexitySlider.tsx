import { LinearGradient } from 'expo-linear-gradient';
import React, { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, SharedValue, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { At, Haptics, hex, shadow, springConfig } from '../../ds';
import { COMPLEXITY_LEVELS, ComplexityLevel, nearestLevelIndex } from './ComplexityCard';
import { FigmaText } from './FigmaText';

// Knob centre travels between the track ends (knob 25pt, track x 2…324)
const MIN_X = 21.5;
const MAX_X = 304.5;

type Stops = readonly (readonly [number, number])[];
const STOPS: Stops = [[0, 0x7f00ed], [0.34615, 0xd8b000], [0.65385, 0x00e1a9], [1, 0x0063d4]];
const SOFT_STOPS: Stops = [[0, 0xb9d1bf], [0.39335, 0xd8b000], [0.65385, 0xd1bbb3], [1, 0xb4bad0]];

const NAMES = ['SIMPLY', 'ANY', 'TERMS'];
const SOFT_NAMES = ['BEGINNER', 'FAMILIAR', 'PRO'];

const SNAP = springConfig(0.35, 0.8);

/** Track gradient colour at `t` (0…1) */
function trackColor(stops: Stops, at: number) {
  'worklet';
  const t = Math.min(1, Math.max(0, at));
  let lower = stops[0];
  let upper = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i += 1) {
    if (t >= stops[i][0] && t <= stops[i + 1][0]) {
      lower = stops[i];
      upper = stops[i + 1];
    }
  }
  const f = (t - lower[0]) / Math.max(0.0001, upper[0] - lower[0]);
  const mix = (shift: number) => {
    const from = (lower[1] >> shift) & 0xff;
    const to = (upper[1] >> shift) & 0xff;
    return Math.round(from + (to - from) * f);
  };
  return `rgb(${mix(16)},${mix(8)},${mix(0)})`;
}

export type ComplexitySliderProps = {
  /** 0…1 along the track. It's moved on the UI thread, so it's a shared value; left out, the slider keeps its own,
   *  starting at 0 */
  position?: SharedValue<number>;
  /** Told the level nearest the knob as it's dragged past each, and again when it's let go */
  onLevel: (level: ComplexityLevel) => void;
  /** The newer look (973:17229): BEGINNER · FAMILIAR · PRO over a quieter track */
  soft?: boolean;
};

/**
 * Slider (792:13228), 325 × 61: the knob goes to the finger wherever it comes down along it and follows it, and
 * let go, springs to the nearest of its three stops.
 */
export function ComplexitySlider({ position: given, onLevel, soft = false }: ComplexitySliderProps) {
  const own = useSharedValue(0);
  const position = given ?? own;
  /** A finger is on it */
  const down = useSharedValue(false);
  /** The level last told of in this drag (its place in `COMPLEXITY_LEVELS`); none yet, -1 */
  const told = useSharedValue(-1);
  /** The level it was last left at or dragged past, once there's been one: read out as its value */
  const [level, setLevel] = useState<number | null>(null);

  const stops = soft ? SOFT_STOPS : STOPS;
  const names = soft ? SOFT_NAMES : NAMES;

  // What the drag tells this side of. The gesture is made once, so it's handed these and they call what's current.
  const latest = useRef({ onLevel });
  latest.current = { onLevel };
  const tell = useMemo(
    () => ({
      began: () => Haptics.prepare(),
      level: (index: number) => {
        setLevel(index);
        latest.current.onLevel(COMPLEXITY_LEVELS[index]);
      },
    }),
    [],
  );
  const { began, level: tellLevel } = tell;

  const drag = usePanGesture(
    useMemo(() => {
      /** The knob to where the finger is along the slider, and the level nearest it told when that changes */
      const follow = (x: number) => {
        'worklet';
        position.value = Math.min(1, Math.max(0, (x - MIN_X) / (MAX_X - MIN_X)));
        const nearest = nearestLevelIndex(position.value);
        if (nearest !== told.value) {
          told.value = nearest;
          scheduleOnRN(tellLevel, nearest);
        }
      };
      return {
        minDistance: 0,
        onBegin: (event: { x: number }) => {
          'worklet';
          // straight to where the finger is, whatever is still settling
          cancelAnimation(position);
          down.value = true;
          told.value = -1;
          scheduleOnRN(began);
          follow(event.x);
        },
        onUpdate: (event: { x: number }) => {
          'worklet';
          follow(event.x);
        },
        onFinalize: () => {
          'worklet';
          if (!down.value) return;
          down.value = false;
          const nearest = nearestLevelIndex(position.value);
          position.value = withSpring(nearest / 2, SNAP);
          scheduleOnRN(tellLevel, nearest);
        },
      };
    }, [position, down, told, began, tellLevel]),
  );

  // Knob: 25pt ring in the track colour under it, white 19pt centre
  const knob = useAnimatedStyle(() => {
    const knobX = MIN_X + (MAX_X - MIN_X) * position.value;
    return { backgroundColor: trackColor(stops, (knobX - 2) / 322), transform: [{ translateX: knobX - 12.5 }] };
  });

  /** A screen reader's step, to the stop before or after */
  const step = (by: number) => {
    const next = Math.min(2, Math.max(0, nearestLevelIndex(position.value) + by));
    position.value = withSpring(next / 2, SNAP);
    tellLevel(next);
  };

  return (
    <GestureDetector gesture={drag}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Reading level"
        accessibilityValue={level === null ? undefined : { text: names[level] }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => step(event.nativeEvent.actionName === 'increment' ? 1 : -1)}
        style={{ width: 325, height: 61 }}
      >
        <At x={0} y={0}><Name>{names[0]}</Name></At>
        <At x={0} y={0} style={{ width: 325, alignItems: 'center' }}><Name>{names[1]}</Name></At>
        <At x={0} y={0} style={{ width: 325, alignItems: 'flex-end' }}><Name>{names[2]}</Name></At>

        <At x={2} y={46}>
          <LinearGradient
            colors={stops.map(([, colour]) => hex(colour)) as [string, string, ...string[]]}
            locations={stops.map(([t]) => t) as [number, number, ...number[]]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={{ width: 322, height: 5 }}
          />
        </At>

        <Animated.View
          style={[
            {
              position: 'absolute', left: 0, top: 36, width: 25, height: 25, borderRadius: 12.5,
              alignItems: 'center', justifyContent: 'center',
            },
            shadow(0.12, 8, 2),
            knob,
          ]}
        >
          <View style={{ width: 19, height: 19, borderRadius: 9.5, backgroundColor: '#FFFFFF' }} />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

function Name({ children }: { children: string }) {
  return <FigmaText face="walsheim" size={14} tracking={1.26} color="rgba(0,0,0,0.7)" numberOfLines={1}>{children}</FigmaText>;
}
