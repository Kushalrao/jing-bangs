import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { Fonts, Haptics, hex, Img, shadow } from '../../ds';
import { ChartBar } from './symbols';

/** As tall as it stands in the chat */
const HEIGHT = 53;

/** What's suggested, and what goes in as the user's message when it's taken */
const QUESTION = 'How did my equity funds do this year?';

/**
 * "How did my equity funds do this year?" (the chip of 1114:15906, 53 tall), dark: what's suggested next from the first report. It
 * comes out under the sheet as the report is read, and waits in the chat once the report is closed.
 */
export function PortfolioAskChip({ room = 0, action, style }: {
  /** More room inside the pill, on every side: under the report it's given a little more than in the chat */
  room?: number;
  action: () => void;
  /** Where it stands; it's as wide as what's in it, up to 352 and the room at its sides */
  style?: StyleProp<ViewStyle>;
}) {
  const height = HEIGHT + room * 2;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={QUESTION}
      onPress={() => {
        Haptics.tap();
        action();
      }}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 17 + room,
          // Wider by what's added at its sides, so the question is set no smaller for it
          maxWidth: 352 + room * 2,
          height,
          borderRadius: height / 2,
          backgroundColor: hex(0x2c2825),
        },
        shadow(0.03, 60, 3),
        style,
      ]}
    >
      <View style={{ width: 25, height: 23, alignItems: 'center', justifyContent: 'center' }}>
        <ChartBar color="#FFFFFF" />
      </View>
      <Text
        allowFontScaling={false}
        // The question is longer than the frame's; it's set a touch smaller if it must, to stay on a line
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.85}
        style={{
          flexShrink: 1, marginLeft: 7, marginRight: 8,
          fontFamily: Fonts.walsheimRegular, fontSize: 17, color: '#FFFFFF', includeFontPadding: false,
        }}
      >
        {QUESTION}
      </Text>
      <Img name="OnboardingTopicArrowWhite" />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: height / 2, borderWidth: 2, borderColor: 'rgba(0,0,0,0.05)' }]} />
    </Pressable>
  );
}

PortfolioAskChip.height = HEIGHT;
PortfolioAskChip.question = QUESTION;
