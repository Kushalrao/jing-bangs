import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { animate, At, Haptics, spring } from '../../ds';
import { ComplexityCard, ComplexityLevel } from './ComplexityCard';
import { ComplexitySlider } from './ComplexitySlider';

/** The slider's 325 at the card's 292 */
const SLIDER_SCALE = 292.0 / 325;
/** The card is laid out at its own 326, which every level's words are set for, and drawn at 292 */
const CARD_SCALE = 292.0 / 326;

export type OnboardingV2LevelsWidgetProps = {
  /** Where the card's top left sits on the screen */
  origin: { x: number; y: number };
  /** How far below its place it starts from */
  rise?: number;
  /** Down the screen, where it's cut off */
  cutBelow?: number;
};

/**
 * After the swipe: the reading-level card and its slider, as the first onboarding has them (792:13117), at the
 * phone's 292. The slider is moved from BEGINNER through FAMILIAR to PRO and the card is rewritten for each as it
 * is there, the heat going across it. It comes up to its place from `rise` below it, and on the way isn't drawn
 * below `cutBelow`, the phone's foot. Nothing has to be done with it: the frame has its own Continue.
 */
export function OnboardingV2LevelsWidget({ origin, rise = 0, cutBelow }: OnboardingV2LevelsWidgetProps) {
  const [level, setLevel] = useState<ComplexityLevel>('simply');
  const position = useSharedValue(0);
  /** It has come up to its place, or is on its way */
  const arrived = useSharedValue(0);

  // as the page moves (the second onboarding's own spring)
  useEffect(() => {
    animate(arrived, 1, spring(0.6, 0.84));
  }, [arrived]);

  const current = useRef(level);
  const changed = (next: ComplexityLevel) => {
    if (next === current.current) return;
    Haptics.tap();
    current.current = next;
    setLevel(next);
  };

  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - arrived.value) * rise }] }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <View
        pointerEvents="box-none"
        style={
          cutBelow == null
            ? StyleSheet.absoluteFill
            : { position: 'absolute', left: 0, top: 0, right: 0, height: cutBelow, overflow: 'hidden' }
        }
      >
        <At x={origin.x} y={origin.y}>
          <Animated.View
            pointerEvents="box-none"
            style={[{ width: 292, height: 269 * CARD_SCALE + 22 + 61 * SLIDER_SCALE }, rising]}
          >
            <View
              style={{
                position: 'absolute', left: 0, top: 0, width: 326, height: 269,
                transformOrigin: 'left top', transform: [{ scale: CARD_SCALE }],
              }}
            >
              <ComplexityCard level={level} quick />
            </View>
            {/* Under the card at its tallest; it stays there as the card shortens */}
            <At x={0} y={269 * CARD_SCALE + 22}>
              <View style={{ width: 325, height: 61, transformOrigin: 'left top', transform: [{ scale: SLIDER_SCALE }] }}>
                <ComplexitySlider position={position} onLevel={changed} soft />
              </View>
            </At>
          </Animated.View>
        </At>
      </View>
    </View>
  );
}
