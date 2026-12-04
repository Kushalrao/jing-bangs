import { Canvas, RadialGradient, RoundedRect, vec } from '@shopify/react-native-skia';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { GestureDetector, useLongPressGesture, usePanGesture } from 'react-native-gesture-handler';
import Animated, { SharedValue, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { animate, At, easeIn, easeOut, Haptics, linear, shadow, spring, springConfig } from '../../ds';
import { Keyboard } from '../v2/pieces';
import { ComplexityCard } from './ComplexityCard';
import { AnimatedComposeProgress, ComposerLayer } from './Composer';
import { ConfettiBurst } from './ConfettiBurst';
import { HeldWidgetLayer, Rect } from './HeldWidget';
import { MSFTChartCard } from './MSFTChartCard';
import { useAfter, useTask } from './task';

// The second onboarding's two gestures, on the phone its opening draws (1249:2716, 1251:6920). They are the first
// onboarding's hold and swipe guides with the same hold, lift, questions, confetti, swipe, composer, ticks and
// demonstrations; here the widget sits on the phone's screen, with nothing said about it and no panel around it.
// Each fills the page, so what lifts out of the phone, or rises over it, has the whole screen.

/** The wait after each tick while the widget's held, each shorter than the last; together they fill the hold */
const BEAT_WAITS = [0.2, 0.17, 0.145, 0.12, 0.1, 0.085, 0.07, 0.06, 0.05];
const HOLD_TIME = 1;
const HOLD_SIZE = { width: 292, height: 269 };
const QUESTIONS = ['Explain me the terms', 'Why is the ratio so high?'];

export type OnboardingV2HoldWidgetProps = {
  /** Where the widget's top left sits on the screen */
  origin: { x: number; y: number };
  /** It's time to go on: lifted out, it's put back in its place first */
  leaving?: boolean;
  /** Told once it's back in its place after that (at once, if it was there already) */
  onSettled?: () => void;
  /** Told once the hold has been done */
  onDone: () => void;
};

/**
 * Tap and hold (1249:2716): the holding's card, 292 × 269 on the phone. Held for a second it lifts out and its
 * questions come out under it; a tap anywhere else puts it back.
 */
export function OnboardingV2HoldWidget({ origin, leaving = false, onSettled, onDone }: OnboardingV2HoldWidgetProps) {
  const [heldFrame, setHeldFrame] = useState<Rect | null>(null);
  const [chipsOut, setChipsOut] = useState(false);
  const [confettiBurst, setConfettiBurst] = useState(0);
  const [confettiOrigin, setConfettiOrigin] = useState({ x: 0, y: 0 });
  /** The demonstration, shown when the widget's been left alone for three seconds: a ripple from its middle, the
   *  widget pressing in and waiting there, then springing back out. Counted up at each touch, which starts the
   *  wait again */
  const [hintRun, setHintRun] = useState(0);

  const holdProgress = useSharedValue(0);
  /** How far it's pressed in, by a finger (further the longer it's held) or by the demonstration */
  const scale = useSharedValue(1);
  const rippleScale = useSharedValue(0.2);
  const rippleOpacity = useSharedValue(0);
  const hintDim = useSharedValue(0);

  const held = useRef(false);
  const pressing = useRef(false);
  const done = useRef(false);
  const beats = useRef<ReturnType<typeof setTimeout> | null>(null);
  const after = useAfter();

  // The widget's place on the screen, which is where the lifted one is drawn
  const cardFrame: Rect = { x: origin.x, y: origin.y, width: HOLD_SIZE.width, height: HOLD_SIZE.height };

  const stopBeats = () => {
    if (beats.current) clearTimeout(beats.current);
    beats.current = null;
  };
  useEffect(() => stopBeats, []);

  /** Ticks, with a shorter wait before each, until the hold lands */
  const startBeats = () => {
    stopBeats();
    let i = 0;
    const tick = () => {
      Haptics.beat(i / (BEAT_WAITS.length - 1));
      const wait = BEAT_WAITS[i];
      i += 1;
      beats.current = i < BEAT_WAITS.length ? setTimeout(tick, wait * 1000) : null;
    };
    tick();
  };

  const pressingChanged = (down: boolean) => {
    if (pressing.current === down) return;
    pressing.current = down;
    if (down) {
      Haptics.prepare();
      startBeats();
    } else {
      stopBeats();
    }
    // A touch ends the demonstration and starts its wait again. Pressed in further the longer it's held; let go
    // early, it springs back out. (The iOS sources ask for the demonstration's ripple and shade to go at once and
    // on a quicker spring, but the press's own animation is on the same view and is the one SwiftUI runs for all
    // of it.)
    setHintRun((run) => run + 1);
    const press = down ? linear(HOLD_TIME) : spring(0.4, 0.6);
    animate(rippleOpacity, 0, press);
    animate(scale, down ? 0.95 : 1, press);
    animate(hintDim, 0, press);
  };

  const hold = (frame: Rect) => {
    if (held.current) return;
    stopBeats();
    Haptics.landed();
    held.current = true;
    setHeldFrame(frame);
    setConfettiOrigin({ x: frame.x + 40, y: frame.y + frame.height + 20 });
    holdProgress.value = 0;
    animate(holdProgress, 1, spring(0.45, 0.78));
    // Its place is empty now, and it comes back to it at its own size
    scale.value = 1;
    after(0, () => setChipsOut(true));

    after(0.55, () => {
      if (done.current) return;
      setConfettiBurst((count) => count + 1);
      Haptics.tap();
      done.current = true;
      onDone();
    });
  };

  /** A tap outside the lifted widget puts it back */
  const release = (settled?: () => void) => {
    if (!held.current) return settled?.();
    Haptics.settle();
    setChipsOut(false);
    animate(holdProgress, 0, spring(0.35, 0.9), (finished) => {
      if (!finished) return;
      held.current = false;
      setHeldFrame(null);
    });
    // told as soon as it looks back in its place: the spring calls itself done a good while after that
    if (settled) after(0.32, settled);
  };

  const settledRef = useRef(onSettled);
  settledRef.current = onSettled;
  useEffect(() => {
    if (leaving) release(() => settledRef.current?.());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);

  // Shows how it's done, over and over, for as long as the widget is left alone
  useTask(async (sleep) => {
    await sleep(3);
    while (!done.current && !pressing.current && !held.current) {
      // The touch: a ripple out from the middle
      rippleScale.value = 0.2;
      rippleOpacity.value = 1;
      await sleep(0.03);
      animate(hintDim, 1, easeOut(0.25));
      animate(rippleScale, 4, easeOut(1));
      animate(rippleOpacity, 0, easeIn(1));
      await sleep(0.12);
      // pressing in, and held there
      animate(scale, 0.93, spring(0.5, 0.9));
      await sleep(1.3);
      // then let go: back out past its size and settling
      animate(scale, 1, spring(0.55, 0.42));
      animate(hintDim, 0, easeOut(0.3));
      await sleep(3);
    }
  }, [hintRun]);

  // The gesture is made once and reads what it calls from here, so a render while a finger is down leaves it be
  const latest = useRef({ pressingChanged, hold, cardFrame });
  latest.current = { pressingChanged, hold, cardFrame };
  const longPress = useLongPressGesture(
    useMemo(
      () => ({
        runOnJS: true,
        minDuration: HOLD_TIME * 1000,
        maxDistance: 12,
        onBegin: () => latest.current.pressingChanged(true),
        onActivate: () => {
          latest.current.hold(latest.current.cardFrame);
          latest.current.pressingChanged(false);
        },
        onFinalize: () => latest.current.pressingChanged(false),
      }),
      [],
    ),
  );

  const pressed = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  /** 1251:6862: the holding in plain words, as the reading-level card has it, at the phone's 292 */
  const widget = <ComplexityCard width={HOLD_SIZE.width} />;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={leaving ? 'none' : 'box-none'}>
      {/* The widget's place; empty while it's lifted out */}
      <At x={origin.x} y={origin.y}>
        <GestureDetector gesture={longPress}>
          <View style={HOLD_SIZE} accessible accessibilityHint="Touch and hold for questions to ask">
            {heldFrame === null && (
              <Animated.View style={[HOLD_SIZE, pressed]}>
                {widget}
                <PressShade size={HOLD_SIZE} dim={hintDim} rippleScale={rippleScale} rippleOpacity={rippleOpacity} />
              </Animated.View>
            )}
          </View>
        </GestureDetector>
      </At>

      <HeldWidgetLayer frame={heldFrame} questions={QUESTIONS} progress={holdProgress} chipsOut={chipsOut} onDismiss={() => release()}>
        {widget}
      </HeldWidgetLayer>

      <ConfettiBurst trigger={confettiBurst} origin={confettiOrigin} />
    </View>
  );
}

/**
 * It goes a shade darker as it's pressed, and the light spreading from the touch is where that shade is lifted
 * off again: 7% black over the widget's rounded 23, less a circle, 140 across before it spreads, that is whole at
 * its middle, four fifths at 0.6 of the way out and gone at its edge. Drawn as one gradient from the widget's
 * middle, which comes to the same.
 */
function PressShade({
  size, dim, rippleScale, rippleOpacity,
}: {
  size: { width: number; height: number };
  dim: SharedValue<number>;
  rippleScale: SharedValue<number>;
  rippleOpacity: SharedValue<number>;
}) {
  const radius = useDerivedValue(() => Math.max(0.01, 70 * rippleScale.value));
  const colors = useDerivedValue(() => {
    const shade = 0.07 * Math.max(0, Math.min(1, dim.value));
    const light = Math.max(0, Math.min(1, rippleOpacity.value));
    return [
      [0, 0, 0, shade * (1 - light)],
      [0, 0, 0, shade * (1 - 0.8 * light)],
      [0, 0, 0, shade],
    ];
  });

  return (
    <Canvas pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: size.width, height: size.height }}>
      <RoundedRect x={0} y={0} width={size.width} height={size.height} r={23}>
        <RadialGradient c={vec(size.width / 2, size.height / 2)} r={radius} colors={colors} positions={[0, 0.6, 1]} />
      </RoundedRect>
    </Canvas>
  );
}

const SWIPE_SCALE = 292.0 / 364;
const SWIPE_THRESHOLD = 70;
/**
 * Where along the swipe (in the widget's own measure) a tick is given: each gap shorter than the last, down
 * to 6, so they come quicker the further the widget's taken
 */
const BEAT_MARKS = (() => {
  const marks: number[] = [];
  let x = 8;
  let gap = 26;
  while (x < 320) {
    marks.push(x);
    x += gap;
    gap = Math.max(6, gap * 0.82);
  }
  return marks;
})();
/** A touch ends the demonstration */
/** The composer is laid out on the app's 390 and drawn at the phone screen's 312 */
const COMPOSER_SCALE = 312.0 / 390;
/** The keyboard's place on the phone's screen: where it is under the pill (11, 401 on what's 15 in; the screen is 12 in) */
const KEYBOARD_AT = { x: 14, y: 404 };
const KEYBOARD_TOP = KEYBOARD_AT.y / COMPOSER_SCALE;
const HINT_AWAY = springConfig(0.3, 0.8);
const DRAG_BACK = springConfig(0.4, 0.8);

export type OnboardingV2SwipeWidgetProps = {
  /** Where the widget's top left sits on the screen */
  origin: { x: number; y: number };
  /** The phone's screen on the page, as much of it as shows */
  screen: { x: number; y: number; width: number; height: number };
  /** How far below its place it starts from */
  rise?: number;
  /** Down the screen, where it's cut off */
  cutBelow?: number;
  /** Told once the swipe has been done */
  onDone: () => void;
};

/**
 * Swipe (1251:6920): the price chart's card, 292 × 264.725 on the phone (the chart card at 292 of its 364). Swiped
 * right it's attached to the composer, which opens on the phone's own screen, at the phone's scale, over the
 * phone's keyboard (the one under the pill earlier), which comes up with it. Nothing is typed there; its cross, or
 * a tap above it, closes it. The widget comes up to its place from `rise` below it, and on the way isn't drawn
 * below `cutBelow`, the phone's foot.
 */
export function OnboardingV2SwipeWidget({ origin, screen, rise = 0, cutBelow, onDone }: OnboardingV2SwipeWidgetProps) {
  const [isComposing, setIsComposing] = useState(false);
  const [text, setText] = useState('');
  /** The demonstration, shown when the widget's been left alone for three seconds: it slides right as if
   *  swiped, waits, and springs back. Counted up at each touch, which starts the wait again */
  const [hintRun, setHintRun] = useState(0);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);

  /** It has come up to its place, or is on its way */
  const arrived = useSharedValue(0);
  const composeProgress = useSharedValue(0);
  const dragX = useSharedValue(0);
  const hintX = useSharedValue(0);
  const dragStart = useSharedValue(0);
  const dragging = useSharedValue(false);
  const pastThreshold = useSharedValue(false);
  /** How many of the ticks' marks the finger is past */
  const beatsPassed = useSharedValue(0);

  const done = useRef(false);
  const composing = useRef(false);
  const isDragging = useRef(false);

  // as the page moves (the second onboarding's own spring)
  useEffect(() => {
    animate(arrived, 1, spring(0.6, 0.84));
  }, [arrived]);

  // Shows how it's done, over and over, for as long as the widget is left alone
  useTask(async (sleep) => {
    await sleep(3);
    while (!done.current && !isDragging.current && !composing.current) {
      // Out to the right, as a finger would take it
      animate(hintX, 56, spring(0.55, 0.8));
      await sleep(1.1);
      // and let go: back past its place and settling
      animate(hintX, 0, spring(0.55, 0.42));
      await sleep(3);
    }
  }, [hintRun]);

  const swiped = () => {
    if (composing.current) return;
    Haptics.landed();
    composing.current = true;
    setIsComposing(true);
    animate(composeProgress, 1, spring(0.5, 0.86));
    if (!done.current) {
      done.current = true;
      onDone();
    }
  };

  const close = () => {
    if (!composing.current) return;
    Haptics.settle();
    composing.current = false;
    setIsComposing(false);
    animate(composeProgress, 0, spring(0.5, 0.86));
  };

  const dragBegan = () => {
    isDragging.current = true;
    Haptics.prepare();
    // A touch ends the demonstration
    setHintRun((run) => run + 1);
  };

  const dragEnded = (send: boolean) => {
    isDragging.current = false;
    // and its wait starts again from here
    setHintRun((run) => run + 1);
    if (send) swiped();
  };

  // What the drag tells this side of. The gesture is made once, so it's handed these and they call what's current.
  const latest = useRef({ dragBegan, dragEnded });
  latest.current = { dragBegan, dragEnded };
  const tell = useMemo(
    () => ({
      began: () => latest.current.dragBegan(),
      ended: (send: boolean) => latest.current.dragEnded(send),
      beat: (strength: number) => Haptics.beat(strength),
      thresholdCrossed: () => Haptics.thresholdCrossed(),
    }),
    [],
  );

  const { began, ended, beat, thresholdCrossed } = tell;

  const drag = usePanGesture(
    useMemo(
      () => ({
        minDistance: 8,
        onBegin: (event: { absoluteX: number }) => {
          'worklet';
          dragStart.value = event.absoluteX;
        },
        onUpdate: (event: { absoluteX: number }) => {
          'worklet';
          if (!dragging.value) {
            dragging.value = true;
            beatsPassed.value = 0;
            hintX.value = withSpring(0, HINT_AWAY);
            scheduleOnRN(began);
          }
          // Follows the finger up to the threshold, then eases off; the widget's drawn smaller, so the finger's
          // travel (from where it came down) is put back into its own measure
          const x = Math.max(0, event.absoluteX - dragStart.value) / SWIPE_SCALE;
          const over = x - SWIPE_THRESHOLD;
          dragX.value = x <= SWIPE_THRESHOLD ? x : SWIPE_THRESHOLD + (1 - 1 / ((over * 0.55) / 90 + 1)) * 90;
          // A tick at each mark the finger passes going out; coming back gives none, and re-arms them
          let passed = 0;
          while (passed < BEAT_MARKS.length && BEAT_MARKS[passed] <= x) passed += 1;
          if (passed > beatsPassed.value) scheduleOnRN(beat, passed / BEAT_MARKS.length);
          beatsPassed.value = passed;
          const past = x > SWIPE_THRESHOLD;
          if (past !== pastThreshold.value) {
            pastThreshold.value = past;
            scheduleOnRN(thresholdCrossed);
          }
        },
        onDeactivate: () => {
          'worklet';
          const send = pastThreshold.value;
          pastThreshold.value = false;
          dragging.value = false;
          dragX.value = withSpring(0, DRAG_BACK);
          scheduleOnRN(ended, send);
        },
      }),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [],
    ),
  );

  const shadeBehind = useAnimatedStyle(() => ({ opacity: 0.18 * Math.max(0, Math.min(1, composeProgress.value)) }));
  const keyboardUp = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - composeProgress.value) * 240 }] }));
  const rising = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - arrived.value) * rise }] }));
  const carried = useAnimatedStyle(() => {
    const x = dragX.value + hintX.value;
    const lift = Math.min(1, x / SWIPE_THRESHOLD);
    return { transform: [{ scale: 1 + 0.02 * lift }, { translateX: x }] };
  });
  const lifted = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, (dragX.value + hintX.value) / SWIPE_THRESHOLD)),
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <AnimatedComposeProgress progress={composeProgress}>
        <View
          pointerEvents="box-none"
          style={
            cutBelow == null
              ? StyleSheet.absoluteFill
              : { position: 'absolute', left: 0, top: 0, right: 0, height: cutBelow, overflow: 'hidden' }
          }
        >
          <At x={origin.x} y={origin.y}>
            <Animated.View style={rising}>
              <GestureDetector gesture={drag}>
                <View style={{ width: 292, height: 264.725 }} accessible accessibilityHint="Swipe right to ask about it">
                  <View style={{ width: 364, height: 330, transformOrigin: 'left top', transform: [{ scale: SWIPE_SCALE }] }}>
                    <Animated.View style={[{ width: 364, height: 330, transformOrigin: 'left center' }, carried]}>
                      <Animated.View
                        pointerEvents="none"
                        style={[StyleSheet.absoluteFill, { borderRadius: 23 / SWIPE_SCALE }, shadow(0.12, 36, 8), lifted]}
                      />
                      {/* 1251:7050: rounded 23 on the phone, so 23 at its scale */}
                      <View style={{ width: 364, height: 330, borderRadius: 23 / SWIPE_SCALE, overflow: 'hidden' }}>
                        <MSFTChartCard />
                      </View>
                    </Animated.View>
                  </View>
                </View>
              </GestureDetector>
            </Animated.View>
          </At>
        </View>

        {/* The composer on the phone's screen, in the screen's own measure: the app's, with its shade, drawn at the
            phone's scale so that its card rests the app's 17 above the phone's keyboard; and that keyboard, which
            comes up from the foot as the composer opens. Cut by the screen's own corners, and the phone's foot */}
        <At
          x={screen.x}
          y={screen.y}
          style={{ width: screen.width, height: screen.height, overflow: 'hidden', borderTopLeftRadius: 49, borderTopRightRadius: 49 }}
        >
          <View
            pointerEvents="box-none"
            style={{
              position: 'absolute', left: 0, top: 0, width: 390, height: screen.height / COMPOSER_SCALE,
              transformOrigin: 'left top', transform: [{ scale: COMPOSER_SCALE }],
            }}
          >
            <ComposerLayer
              inputRef={input}
              text={text}
              onChangeText={setText}
              viewport={{ width: 390, height: screen.height / COMPOSER_SCALE }}
              keyboardHeight={0}
              isComposing={isComposing}
              context="msftChart"
              bottomAligned
              // (the composer sits 14 above what it's told to float over, and the keyboard's top is 3 below that)
              floatAbove={KEYBOARD_TOP - 3}
              onOpen={() => {}}
              onClose={close}
            />
          </View>

          {/* It's a picture of typing: the field isn't typed in, and the device's keyboard stays down. The card from
              under its cross to its foot (368 × 323, 11 across, its foot 17 above the keyboard) */}
          <Pressable
            pointerEvents={isComposing ? 'auto' : 'none'}
            importantForAccessibility="no"
            style={{
              position: 'absolute', left: 11 * COMPOSER_SCALE, top: (KEYBOARD_TOP - 17 - 323 + 60) * COMPOSER_SCALE,
              width: 368 * COMPOSER_SCALE, height: (323 - 60) * COMPOSER_SCALE,
            }}
          />

          {/* The app's keyboard covers the page from the shade's foot down; the phone's is narrower and round at the
              corners, so the shade goes on behind it, as deep as it is at its foot, to the phone's own. A tap on it
              closes the composer. (Here it only takes touches while the composer is open; on iOS it also covers
              the foot of the widget before that.) */}
          <Animated.View
            pointerEvents={isComposing ? 'auto' : 'none'}
            style={[
              { position: 'absolute', left: 0, top: KEYBOARD_AT.y, width: screen.width, height: Math.max(0, screen.height - KEYBOARD_AT.y), backgroundColor: '#000000' },
              shadeBehind,
            ]}
          >
            <Pressable style={StyleSheet.absoluteFill} onPress={close} importantForAccessibility="no" />
          </Animated.View>

          <Animated.View
            pointerEvents={isComposing ? 'auto' : 'none'}
            style={[{ position: 'absolute', left: KEYBOARD_AT.x, top: KEYBOARD_AT.y }, keyboardUp]}
          >
            {/* (and a tap on it isn't one on the shade behind) */}
            <Pressable importantForAccessibility="no">
              <Keyboard />
            </Pressable>
          </Animated.View>
        </At>
      </AnimatedComposeProgress>
    </View>
  );
}
