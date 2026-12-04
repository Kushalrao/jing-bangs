import {
  Canvas, createPicture, PaintStyle, Path, Picture, Shadow, Skia, SkCanvas,
} from '@shopify/react-native-skia';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { animate, easeIn, easeOut, fade, Haptics, PressScale, spring, Swap } from '../ds';
import { T } from '../onboarding/chat/type';

// iOS `MoodDial.swift`.

type Mood = 'Scary' | 'Confused' | 'In control';

const moodOf = (feeling: number): Mood => {
  'worklet';
  return feeling < 1 / 3 ? 'Scary' : feeling < 2 / 3 ? 'Confused' : 'In control';
};
const MOOD_INDEX: Mood[] = ['Scary', 'Confused', 'In control'];

const DOTS = 84;

/** Rim dots, each tied by a thread to the knob, plus faint ripples inside; it all sways gently */
function drawThreads(
  canvas: SkCanvas, t: number, open: number, feeling: number,
  hubX: number, hubY: number, radius: number, knobRadius: number,
) {
  'worklet';
  const knobAngle = Math.PI + feeling * Math.PI;
  const knobX = hubX + knobRadius * Math.cos(knobAngle);
  const knobY = hubY + knobRadius * Math.sin(knobAngle);
  const rimRadius = radius - 12;

  const stroke = Skia.Paint();
  stroke.setAntiAlias(true);
  stroke.setStyle(PaintStyle.Stroke);
  stroke.setColor(Skia.Color('white'));

  // Ripples inside the dome, like the sound-wave sphere
  stroke.setStrokeWidth(0.6);
  stroke.setAlphaf(0.07);
  const steps = 90;
  for (let ring = 0; ring < 5; ring += 1) {
    const r = radius * (0.32 + 0.11 * ring);
    const arc = Skia.PathBuilder.Make();
    const last = Math.floor(steps * open);
    for (let k = 0; k <= last; k += 1) {
      const a = Math.PI + (Math.PI * k) / steps;
      const wobble = 2.2 * Math.sin(a * 5 + t * 1.3 + ring) * Math.sin(a);
      const x = hubX + (r + wobble) * Math.cos(a);
      const y = hubY + (r + wobble) * Math.sin(a);
      if (k === 0) arc.moveTo(x, y);
      else arc.lineTo(x, y);
    }
    if (last > 0) canvas.drawPath(arc.build(), stroke);
  }

  const near = Skia.PathBuilder.Make();
  const far = Skia.PathBuilder.Make();
  const rimDots = Skia.PathBuilder.Make();
  const shown = Math.floor(DOTS * open);
  for (let i = 0; i < shown; i += 1) {
    const a = Math.PI + (Math.PI * i) / (DOTS - 1);
    const dx = hubX + rimRadius * Math.cos(a);
    const dy = hubY + rimRadius * Math.sin(a);
    rimDots.addCircle(dx, dy, 1.1);
    // Threads bow in towards the hub, swaying a little, and gather at the knob
    const sway = 0.18 * Math.sin(t * 0.8 + i * 0.37);
    const midX = (dx + knobX) / 2;
    const midY = (dy + knobY) / 2;
    const pull = 0.42 + sway * 0.3;
    const cx = midX + (hubX - midX) * pull;
    const cy = midY + (hubY - midY) * pull;
    // Threads from dots close to the knob read brighter
    const into = Math.abs(a - knobAngle) < 0.6 ? near : far;
    into.moveTo(dx, dy);
    into.quadTo(cx, cy, knobX, knobY);
  }
  stroke.setStrokeWidth(0.4);
  stroke.setAlphaf(0.22);
  canvas.drawPath(far.build(), stroke);
  stroke.setStrokeWidth(0.5);
  stroke.setAlphaf(0.55);
  canvas.drawPath(near.build(), stroke);
  const fill = Skia.Paint();
  fill.setAntiAlias(true);
  fill.setColor(Skia.Color('white'));
  fill.setAlphaf(0.9);
  canvas.drawPath(rimDots.build(), fill);
}

/**
 * The + button's question: how do you feel about the market right now? A black half-circle rises from the bottom
 * and fans open from left to right, drawn like the home widgets: a ring of fine dots on its rim, every dot tied by
 * a thread to a glowing knob, and faint ripples inside. Drag the knob round the arc from Scary, through Confused,
 * to In control; the threads re-fan after it as it goes, and a tick lands each time the feeling changes.
 */
export function MoodDialSheet({ onClose }: { onClose: () => void }) {
  const window = useWindowDimensions();
  const [size, setSize] = useState({ width: window.width, height: window.height });
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };

  const radius = Math.min(size.width / 2 - 10, 200);
  const hubX = size.width / 2;
  const hubY = size.height - 120;
  const knobRadius = radius - 30;

  /** 0 = down out of sight, 1 = risen */
  const risen = useSharedValue(0);
  /** How much of the arc has fanned open, left to right */
  const reveal = useSharedValue(0);
  /** Where the knob sits: 0 = Scary (left end), 0.5 = Confused (top), 1 = In control (right end) */
  const feeling = useSharedValue(0.5);
  const lastTick = useSharedValue(12);
  const [mood, setMood] = useState<Mood>('Confused');
  const closing = useRef(false);

  useEffect(() => {
    Haptics.lift();
    animate(risen, 1, spring(0.5, 0.84));
    animate(reveal, 1, easeOut(0.9, 0.15));
  }, [risen, reveal]);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    Haptics.tap();
    animate(reveal, 0, easeIn(0.22));
    animate(risen, 0, spring(0.42, 0.9));
    setTimeout(onClose, 450);
  };

  const clock = useSharedValue(0);
  useFrameCallback((frame) => {
    'worklet';
    clock.value = (frame.timestamp / 1000) % 3600;
  });

  const picture = useDerivedValue(() =>
    createPicture(
      (canvas) => {
        'worklet';
        drawThreads(canvas, clock.value, reveal.value, feeling.value, hubX, hubY, radius, knobRadius);
      },
      { width: size.width, height: size.height },
    ),
  );

  const dome = useMemo(() => {
    const path = Skia.PathBuilder.Make();
    path.moveTo(hubX - radius, size.height + 40);
    path.lineTo(hubX - radius, hubY);
    path.arcToOval(Skia.XYWHRect(hubX - radius, hubY - radius, 2 * radius, 2 * radius), 180, 180, false);
    path.lineTo(hubX + radius, size.height + 40);
    path.close();
    return path.build();
  }, [hubX, hubY, radius, size.height]);

  const tick = (changed: boolean, value: number) => {
    if (changed) {
      setMood(moodOf(value));
      Haptics.thresholdCrossed();
    } else {
      Haptics.meterTick(0.35);
    }
  };

  /** Moves the knob to the point on the arc nearest the finger; below the arc it pins to the closer end */
  const steer = (x: number, y: number) => {
    'worklet';
    const angle = Math.atan2(y - hubY, x - hubX); // −π…0 across the top
    const value = angle <= 0 ? (angle + Math.PI) / Math.PI : x < hubX ? 0 : 1;
    const previous = moodOf(feeling.value);
    feeling.value = Math.min(1, Math.max(0, value));
    // Light ticks along the scale, a firmer one when the feeling changes
    const step = Math.round(feeling.value * 24);
    const changed = moodOf(feeling.value) !== previous;
    if (changed || step !== lastTick.value) scheduleOnRN(tick, changed, feeling.value);
    lastTick.value = step;
  };

  /** Whether a point is on the dome (its half circle, or the band under it) */
  const onDome = (x: number, y: number) => {
    'worklet';
    const dx = x - hubX;
    if (Math.abs(dx) > radius) return false;
    return y >= hubY || (y - hubY) * (y - hubY) + dx * dx <= radius * radius;
  };

  // The drag steers the knob from wherever it starts on the dome; a tap off the dome closes the sheet, as the
  // shade behind it does on iOS
  const startedOff = useSharedValue(false);
  /** How far the finger has gone from where it came down */
  const travelled = useSharedValue(0);
  const downAt = useSharedValue({ x: 0, y: 0 });
  const drag = usePanGesture({
    minDistance: 0,
    onBegin: (event) => {
      'worklet';
      downAt.value = { x: event.x, y: event.y };
      travelled.value = 0;
      startedOff.value = !onDome(event.x, event.y);
      if (!startedOff.value) steer(event.x, event.y);
    },
    onUpdate: (event) => {
      'worklet';
      travelled.value = Math.max(travelled.value, Math.hypot(event.x - downAt.value.x, event.y - downAt.value.y));
      if (!startedOff.value) steer(event.x, event.y);
    },
    onFinalize: () => {
      'worklet';
      if (startedOff.value && travelled.value < 10) scheduleOnRN(close);
    },
  });

  const shade = useAnimatedStyle(() => ({ opacity: 0.32 * risen.value }));
  const lifted = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - risen.value) * (radius + 220) }] }));
  const knob = useAnimatedStyle(() => {
    const a = Math.PI + feeling.value * Math.PI;
    return {
      opacity: Math.min(1, Math.max(0, (reveal.value - 0.6) / 0.4)),
      transform: [
        { translateX: hubX + knobRadius * Math.cos(a) - 13 },
        { translateY: hubY + knobRadius * Math.sin(a) - 13 },
      ],
    };
  });

  const label = (text: Mood, style: object, align: 'left' | 'right' | 'center') => {
    const active = mood === text;
    return (
      <View style={[{ position: 'absolute', width: 120 }, style]} pointerEvents="none">
        <T face="walsheimMedium" size={11} tracking={1.2} align={align} color={`rgba(255,255,255,${active ? 0.95 : 0.4})`} numberOfLines={1}>
          {text.toUpperCase()}
        </T>
      </View>
    );
  };

  const [questionHeight, setQuestionHeight] = useState(0);
  const questionWidth = radius * 1.1;

  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'black' }, shade]} pointerEvents="none" />
      <GestureDetector gesture={drag}>
        <Animated.View style={[StyleSheet.absoluteFill, lifted]}>
          <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
            <Path path={dome} color="black">
              <Shadow dx={0} dy={-6} blur={30} color="rgba(0,0,0,0.35)" />
            </Path>
            <Picture picture={picture} />
          </Canvas>

          {/* Ends of the scale sit just under the arc's ends, inside the dome; the middle sits under the knob's
              track so the knob never covers it */}
          {label('Scary', { left: hubX - radius + 18, top: hubY + 22 - 6.3 }, 'left')}
          {label('Confused', { left: hubX - 60, top: hubY - knobRadius + 34 - 6.3 }, 'center')}
          {label('In control', { left: hubX + radius - 18 - 120, top: hubY + 22 - 6.3 }, 'right')}

          <View
            pointerEvents="none"
            onLayout={(event) => setQuestionHeight(event.nativeEvent.layout.height)}
            style={{
              position: 'absolute', left: hubX - 150, width: 300, top: hubY - radius * 0.3 - questionHeight / 2,
              alignItems: 'center', gap: 6,
            }}
          >
            <T size={14} color="rgba(255,255,255,0.55)" align="center" style={{ width: questionWidth }}>
              How do you feel about the market right now?
            </T>
            <View style={{ height: 30 * 1.145, alignSelf: 'stretch' }}>
              <Swap id={MOOD_INDEX.indexOf(mood)} {...fade(0.25)} style={[StyleSheet.absoluteFill, { alignItems: 'center' }]}>
                <T face="walsheimMedium" size={30} color="white" numberOfLines={1}>{mood}</T>
              </Swap>
            </View>
          </View>

          <Animated.View pointerEvents="none" style={[styles.knob, knob]}>
            <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: 'black' }} />
          </Animated.View>

        </Animated.View>
      </GestureDetector>
      {/* Outside the drag, which would otherwise take the touch from it */}
      <Animated.View style={[StyleSheet.absoluteFill, lifted]} pointerEvents="box-none">
        <View style={{ position: 'absolute', left: hubX - 56, top: hubY + 66 - 21 }}>
          <PressScale onPress={close} style={styles.done}>
            <T face="walsheimMedium" size={16} color="black">Done</T>
          </PressScale>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  knob: {
    position: 'absolute', left: 0, top: 0, width: 26, height: 26, borderRadius: 13, backgroundColor: 'white',
    alignItems: 'center', justifyContent: 'center',
    boxShadow: '0px 0px 20px 0px rgba(255,255,255,0.55), 0px 0px 44px 0px rgba(255,255,255,0.25)',
  },
  done: { width: 112, height: 42, borderRadius: 21, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center' },
});
