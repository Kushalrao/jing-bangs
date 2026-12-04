import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { animate, At, ColorScale, easeIn, easeOut, GapText, shadow, spring } from '../../ds';
import { OpenFrame, Wash, WASHES } from './pieces';

/** The first two are the frames' (1277:19458, 1277:19464); the rest are stand-ins in the same vein */
const FINDINGS = [
  'We found a regular fund in your portfolio',
  'Your FD is matured, we suggest re-investing',
  'Two of your funds hold the same stocks',
  'Your SIP is due tomorrow, balance is low',
  'A fund you hold has a new manager',
  'Small caps are now 40% of your money',
  'You can still save tax this year',
  'Your emergency fund covers only 2 months',
];

/** On the screen: the upper handle, the card, and the lower handle */
const UPPER = { x: 123.902, y: 16.402, width: 51, height: 9 };
const CARD = { x: 14.902, y: 38.402, width: 269, height: 119 };
const LOWER = { x: 123.902, y: 170.402, width: 51, height: 9 };
// Gap: #C1C1C1, unbound
const HANDLE = '#C1C1C1';
/** Seconds from one coming to the next */
const EVERY = 3.1;
/** Which of the prompts' washes each takes in turn, and whether its words are black on it */
const LOOKS: { wash: number; dark: boolean }[] = [{ wash: 0, dark: false }, { wash: 1, dark: false }, { wash: 3, dark: true }];

/**
 * 1341:2551, 327 × 573.223: the phone under "Proactive, so you don’t miss". Its outline, its screen 11.679 in on
 * surface/base with a sunken card low down on it, and what she has noticed, told one at a time (`FindingsTurn`)
 */
export function NoticingPhone() {
  return (
    // What's on it is a picture of the app
    <View style={{ width: 327, height: 573.223 }} pointerEvents="none" importantForAccessibility="no-hide-descendants">
      <OpenFrame radius={57.42} line={1.946} fill="transparent" />
      <At x={11.679} y={11.678} style={{ width: 303.643, height: 561.545 }}>
        <OpenFrame radius={47.688} line={2.92} fill="#FFFFFF" />
      </At>
      {/* 1341:2555 and the sunken card on it (1341:2556) */}
      <At
        x={14.598}
        y={14.598}
        style={{ width: 297.804, height: 555.705, borderRadius: 44.768, overflow: 'hidden', backgroundColor: ColorScale.surfaceBase }}
      >
        <At
          x={6.813}
          y={454.492}
          style={{
            width: 284.179, height: 261.795, borderRadius: 22.384, backgroundColor: ColorScale.surfaceSunken1,
            // Gap: black at 5%, 0.973 across, unbound
            borderWidth: 0.973, borderColor: 'rgba(0,0,0,0.05)',
          }}
        />
        <FindingsTurn />
      </At>
    </View>
  );
}

/**
 * What the advisor notices by itself, told one at a time between two handles on the phone's screen (1341:2557,
 * 1362:8363, 1362:8364; laid out on the screen's 297.804). One comes down out of the upper handle and opens into
 * its card, 269 × 119; it's left there to be read; then it closes down into the lower handle as the next comes out
 * of the upper one, the two at once. The cards take the prompts' washes in turn: the yellow to peach (1341:2557),
 * the mauve to lavender (1277:19369), and the pale green (1277:19375), on which the words are black. They come
 * round again after the last. With Reduce Motion the first is simply there.
 */
function FindingsTurn() {
  const reduceMotion = useReducedMotion();
  /** The one being told; the one before it is closing, or closed, in the lower handle */
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = setInterval(() => setIndex((now) => now + 1), EVERY * 1000);
    return () => clearInterval(timer);
  }, [reduceMotion]);

  const handle = (rect: typeof UPPER) => (
    <At x={rect.x} y={rect.y} style={{ width: rect.width, height: rect.height, borderRadius: rect.height / 2, backgroundColor: HANDLE }} />
  );

  return (
    <View style={{ width: 297.804, height: 555.705 }}>
      {handle(UPPER)}
      {handle(LOWER)}
      {/* The one before, going into the lower handle, under the one coming out of the upper */}
      {[index - 1, index].filter((each) => each >= 0).map((each) => (
        <Told key={each} index={each} closing={each < index} still={reduceMotion} />
      ))}
    </View>
  );
}

/**
 * One of them: in the upper handle, a handle's size and grey, until it's on the screen; then its card; then,
 * `closing`, the same in the lower handle
 */
function Told({ index, closing, still }: { index: number; closing: boolean; still: boolean }) {
  /** Out of the upper handle, 0 to 1; and down into the lower one, 0 to 1 */
  const out = useSharedValue(still ? 1 : 0);
  const closed = useSharedValue(0);
  const words = useSharedValue(still ? 1 : 0);
  const look = LOOKS[index % LOOKS.length];

  useEffect(() => {
    if (still) return;
    // The one going and the one coming, together and unhurried (the very first after a moment, once the phone is up)
    animate(out, 1, spring(0.75, 0.88, index === 0 ? 0.6 : 0));
    animate(words, 1, easeOut(0.4, 0.22));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!closing) return;
    animate(closed, 1, spring(0.75, 0.88));
    animate(words, 0, easeIn(0.22));
  }, [closed, closing, words]);

  const placed = useAnimatedStyle(() => {
    const o = out.value;
    const c = closed.value;
    const between = (key: 'x' | 'y' | 'width' | 'height') =>
      UPPER[key] + (CARD[key] - UPPER[key]) * o + (LOWER[key] - CARD[key]) * c;
    return { left: between('x'), top: between('y'), width: Math.max(0, between('width')), height: Math.max(0, between('height')) };
  });
  const corner = useAnimatedStyle(() => {
    const open = Math.max(0, Math.min(1, out.value - closed.value));
    return { borderRadius: 4.5 + (13.673 - 4.5) * open };
  });
  // Shadow/2 (0 4 97 +7 at 7%), only while it's a card; drawn without the spread, as SwiftUI draws it
  const cast = useAnimatedStyle(() => {
    const open = Math.max(0, Math.min(1, out.value - closed.value));
    return { opacity: open, borderRadius: 4.5 + (13.673 - 4.5) * open };
  });
  const grey = useAnimatedStyle(() => ({ opacity: 1 - Math.max(0, Math.min(1, out.value - closed.value)) }));
  const said = useAnimatedStyle(() => ({ opacity: words.value }));

  return (
    <Animated.View style={[{ position: 'absolute' }, placed]}>
      <Animated.View style={[StyleSheet.absoluteFill, shadow(0.07, 97, 4), cast]} />
      <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, corner]}>
        <Wash colors={WASHES[look.wash]} style={StyleSheet.absoluteFill} />
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: HANDLE }, grey]} />
        {/* Gap: GT Walsheim Medium 26.25/28.06 has no text style; content/on-color, or black on the pale wash */}
        <Animated.View style={[{ position: 'absolute', left: 14.173, top: 17, width: 243.297 }, said]}>
          <GapText family="walsheim" medium size={26.25} lineHeight={28.06} color={look.dark ? '#000000' : '#FFFFFF'} style={{ width: 243.297 }}>
            {FINDINGS[index % FINDINGS.length]}
          </GapText>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}
