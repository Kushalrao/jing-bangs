import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { SharedValue, useAnimatedReaction, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { animate, easeOut, Img, shadow, spring, AgentFace } from '../../ds';
import { FigmaText } from './FigmaText';
import { Stagger } from './task';

export type Rect = { x: number; y: number; width: number; height: number };

const CHIP_GAP = 16; // 254 - 238
const CHIP_SPACING = 76; // 330 - 254

export type HeldWidgetLayerProps = {
  /** The lifted widget's frame on screen; null when nothing is held */
  frame: Rect | null;
  questions: string[];
  /** 0 = resting in the page, 1 = fully lifted */
  progress: SharedValue<number>;
  /** Chips animate out of the widget's corner when this turns true, one after another */
  chipsOut: boolean;
  onDismiss: () => void;
  /** Given where a tap on a question does something */
  onQuestion?: (question: string) => void;
  /** The widget */
  children: React.ReactNode;
};

/**
 * A widget lifted out of the page by a long press (753:12431): it floats with a large drop shadow
 * and question chips emerge from its bottom-left corner. Stays until the user taps outside.
 */
export function HeldWidgetLayer({ frame, questions, progress, chipsOut, onDismiss, onQuestion, children }: HeldWidgetLayerProps) {
  const window = useWindowDimensions();
  /** The screen's height: the layer's own, once it's been laid out over it */
  const [screenHeight, setScreenHeight] = useState(window.height);
  /** Past half way up, it takes touches */
  const [lifted, setLifted] = useState(false);
  useAnimatedReaction(
    () => progress.value > 0.5,
    (now, before) => {
      if (now !== before) scheduleOnRN(setLifted, now);
    },
  );

  if (!frame) return null;

  // A widget low on the page rises as it lifts so its chips stay on screen (above the floating bar)
  const maxY = frame.y + frame.height;
  const chipsBottom = maxY + CHIP_GAP + CHIP_SPACING * Math.max(0, questions.length - 1) + 63;
  const available = screenHeight - 190;
  const rise = Math.max(Math.min(0, available - chipsBottom), 60 - frame.y);

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents={lifted ? 'auto' : 'none'}
      onLayout={(event) => setScreenHeight(event.nativeEvent.layout.height)}
    >
      {/* Tap anywhere outside to put the widget back */}
      <Pressable style={StyleSheet.absoluteFill} onPress={onDismiss} />

      <Lifted frame={frame} rise={rise} progress={progress}>{children}</Lifted>

      {/* Question chips grow out of the widget's bottom-left corner one after the other,
          each one quicker than the last (see `Stagger`) */}
      {questions.map((question, index) => (
        <EmergingChip
          key={index}
          title={question}
          index={index}
          x={frame.x}
          widgetFoot={maxY}
          rise={rise}
          progress={progress}
          out={chipsOut}
          onPress={onQuestion ? () => onQuestion(question) : undefined}
        />
      ))}
    </View>
  );
}

/** The lifted widget (753:12109): rounded 23, hairline border, big soft shadow */
function Lifted({ frame, rise, progress, children }: { frame: Rect; rise: number; progress: SharedValue<number>; children: React.ReactNode }) {
  const lift = useAnimatedStyle(() => {
    const p = progress.value;
    const up = Math.max(0, p);
    return {
      borderRadius: 23 * up,
      transform: [{ translateY: rise * p }, { scale: 1 + 0.03 * p }],
      // (Android won't draw a shadow blurred by less than 1)
      boxShadow: [
        { offsetX: 0, offsetY: 3, blurRadius: Math.max(1, 120 * up), spreadDistance: 0, color: `rgba(97,98,95,${0.23 * up})` },
        { offsetX: 0, offsetY: 3, blurRadius: Math.max(1, 240 * up), spreadDistance: 0, color: `rgba(97,98,95,${0.12 * up})` },
      ],
    };
  });
  const clip = useAnimatedStyle(() => ({ borderRadius: 23 * Math.max(0, progress.value) }));
  const border = useAnimatedStyle(() => ({ borderRadius: 23 * Math.max(0, progress.value) + 0.5 }));

  return (
    <Animated.View
      // A tap on the widget itself isn't one outside it
      onStartShouldSetResponder={() => true}
      style={[{ position: 'absolute', left: frame.x, top: frame.y, width: frame.width, height: frame.height }, lift]}
    >
      <Animated.View style={[{ width: frame.width, height: frame.height, overflow: 'hidden' }, clip]}>{children}</Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[
          { position: 'absolute', left: -0.5, top: -0.5, right: -0.5, bottom: -0.5, borderWidth: 1, borderColor: 'rgba(0,0,0,0.04)' },
          border,
        ]}
      />
    </Animated.View>
  );
}

function EmergingChip({
  title, index, x, widgetFoot, rise, progress, out, onPress,
}: {
  title: string;
  index: number;
  x: number;
  /** The widget's foot before it rises */
  widgetFoot: number;
  rise: number;
  progress: SharedValue<number>;
  out: boolean;
  onPress?: () => void;
}) {
  /** 0: tucked into the widget's corner, 1: out at rest */
  const emerged = useSharedValue(0);
  const restingY = widgetFoot + CHIP_GAP + CHIP_SPACING * index;
  /** From where it rests up to 24 above the widget's foot */
  const tucked = widgetFoot - 24 - restingY;

  useEffect(() => {
    const timing = Stagger.arrival(index, 0.5);
    animate(emerged, out ? 1 : 0, out ? spring(timing.response, 0.78, timing.delay) : easeOut(0.12));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [out]);

  const emerging = useAnimatedStyle(() => {
    const e = emerged.value;
    return {
      opacity: Math.max(0, Math.min(1, e)),
      transform: [{ translateY: rise * progress.value + tucked * (1 - e) }, { scale: 0.3 + 0.7 * e }],
    };
  });

  return (
    <Animated.View
      pointerEvents={out ? 'auto' : 'none'}
      style={[{ position: 'absolute', left: x, top: restingY, transformOrigin: 'left top' }, emerging]}
    >
      <Pressable onPress={onPress} accessibilityRole={onPress ? 'button' : undefined}>
        <QuestionChip title={title} />
      </Pressable>
    </Animated.View>
  );
}

/** Suggested question chip (753:12225 / 753:12364), 63 tall, hugs its text */
export function QuestionChip({ title }: { title: string }) {
  return (
    <View
      style={[
        { height: 63, borderRadius: 100, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center' },
        shadow(0.03, 30, 3),
      ]}
    >
      {/* Avatar with a small HSBC badge (753:12299) */}
      <View style={{ width: 41, height: 41, marginLeft: 11 }}>
        <AgentFace picture="ChatAvatarSmall" width={38.54} height={38.54} />
        <View style={{ position: 'absolute', left: 26.24, top: 26.24, width: 14.386, height: 14.386 }}>
          <View style={{ width: 14.386, height: 14.386, borderRadius: 2.877, backgroundColor: '#FFFFFF', overflow: 'hidden' }}>
            <View style={{ position: 'absolute', left: -0.72, top: -0.72 }}>
              <HSBCLogoCrop slot={{ width: 15.105, height: 16.544 }} scaleW={2.9091} scaleH={1.9428} leftPct={-0.2963} topPct={-0.4714} />
            </View>
          </View>
          <View
            style={{
              position: 'absolute', left: -0.7195, top: -0.7195, right: -0.7195, bottom: -0.7195,
              borderRadius: 2.877 + 0.7195, borderWidth: 1.439, borderColor: '#FFFFFF',
            }}
          />
        </View>
      </View>

      <FigmaText face="walsheim" size={17} color="#000000" style={{ marginLeft: 15, marginRight: 23 }}>{title}</FigmaText>

      <View
        pointerEvents="none"
        style={{
          position: 'absolute', left: -1, top: -1, right: -1, bottom: -1,
          borderRadius: 100, borderWidth: 2, borderColor: 'rgba(0,0,0,0.05)',
        }}
      />
    </View>
  );
}

/** The HSBC logo, scaled and shifted inside a slot the way the frames crop it */
export function HSBCLogoCrop({
  slot, scaleW, scaleH, leftPct, topPct,
}: {
  slot: { width: number; height: number };
  scaleW: number;
  scaleH: number;
  leftPct: number;
  topPct: number;
}) {
  return (
    <View style={{ width: slot.width, height: slot.height, overflow: 'hidden' }}>
      <Img
        name="HSBCLogo"
        width={slot.width * scaleW}
        height={slot.height * scaleH}
        style={{ position: 'absolute', left: slot.width * leftPct, top: slot.height * topPct, resizeMode: 'stretch' }}
      />
    </View>
  );
}
