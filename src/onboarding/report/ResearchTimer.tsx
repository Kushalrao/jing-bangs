import React, { useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Fonts, hex } from '../../ds';

/** How long the analysis takes: the first report is ready in three seconds (`ResearchSheet.analysisDuration`) */
export const analysisDuration = 3;

const TRACK = 277;

/** The research's progress (148:6544), 334 × 21: a 277pt track that fills as the time left counts down beside it */
export function ResearchTimer({ started, duration }: {
  /** When it began, ms since epoch */
  started: number;
  /** Seconds */
  duration: number;
}) {
  const passed = (now: number) => {
    'worklet';
    return Math.min(Math.max((now - started) / 1000, 0), duration);
  };
  const elapsed = useSharedValue(passed(Date.now()));
  const [left, setLeft] = useState(() => Math.ceil(duration - passed(Date.now())));

  useFrameCallback(() => {
    'worklet';
    elapsed.value = passed(Date.now());
  });
  useAnimatedReaction(
    () => Math.ceil(duration - elapsed.value),
    (now, previous) => {
      if (now !== previous) scheduleOnRN(setLeft, now);
    },
  );

  // The filled length is a full track slid in from the left behind a rounded window, so nothing is laid out
  // again as it grows
  const filled = useAnimatedStyle(() => ({
    transform: [{ translateX: Math.max(7, (TRACK * elapsed.value) / duration) - TRACK }],
  }));

  const pad = (value: number) => String(value).padStart(2, '0');

  return (
    <View style={{ width: 334, height: 21, justifyContent: 'center' }}>
      <View style={{ width: TRACK, height: 7, borderRadius: 3.5, backgroundColor: hex(0x262626, 0.11), overflow: 'hidden' }}>
        <Animated.View style={[{ width: TRACK, height: 7, borderRadius: 3.5, backgroundColor: hex(0x262626) }, filled]} />
      </View>
      <Text
        allowFontScaling={false}
        style={{
          position: 'absolute', left: 0, top: 0, width: 334, lineHeight: 21, textAlign: 'right',
          fontFamily: Fonts.walsheimRegular, fontSize: 13, letterSpacing: 1.43, fontVariant: ['tabular-nums'],
          color: '#000000', includeFontPadding: false,
        }}
      >
        {`${pad(Math.floor(left / 60))}:${pad(left % 60)}`}
      </Text>
    </View>
  );
}
