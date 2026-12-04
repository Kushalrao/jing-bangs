import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, TextStyle, View } from 'react-native';

import { At, Fonts, Haptics, Img, Presence, Swap, easeOut, hex, shadow, spring } from '../../ds';
import { ClockwiseGlyph, PlainButton, SLACK, useFocusOnArrival, walsheim, walsheimLine } from './parts';
import type { TextField } from './parts';

/** SwiftUI's `.snappy(duration: 0.2)` */
const SNAPPY = spring(0.2, 0.85);

const CODE_TYPE: TextStyle = {
  fontFamily: Fonts.walsheimMedium,
  fontSize: 35,
  lineHeight: 48,
  letterSpacing: 8.05,
  includeFontPadding: false,
};

/** One character of the code: when it changes, the old one rolls up and out as the new one comes up into its place */
function CodeGlyph({ char, color }: { char: string; color: string }) {
  return (
    <View>
      <Text allowFontScaling={false} style={[CODE_TYPE, { opacity: 0 }]}>{char}</Text>
      <Swap
        id={char}
        style={{ position: 'absolute', left: 0, top: 0 }}
        pointerEvents="none"
        enter={{ opacity: 0, y: 14, motion: SNAPPY }}
        exit={{ opacity: 0, y: -14, motion: SNAPPY }}
      >
        <Text allowFontScaling={false} style={[CODE_TYPE, { color }]}>{char}</Text>
      </Swap>
    </View>
  );
}

/** "000-000" (31:1213): typed digits fill in from the left in ink, the rest stay as pale zeros */
function CodeText({ code, correct }: { code: string; correct: boolean }) {
  // 930:10007: all of it green once it's right
  const green = hex(0x00a800);
  const pale = hex(0x212121, 0.35);
  const glyphs: React.ReactNode[] = [];
  for (let i = 0; i < 6; i++) {
    if (i === 3) glyphs.push(<CodeGlyph key="dash" char="-" color={correct ? green : pale} />);
    const typed = i < code.length;
    glyphs.push(
      <CodeGlyph
        key={i}
        char={typed ? code[i] : '0'}
        color={correct ? green : hex(0x212121, typed ? 0.85 : 0.35)}
      />,
    );
  }
  return (
    <View
      pointerEvents="none"
      style={{
        width: 318,
        height: 48,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        // iOS puts all of a letter's tracking after it; Android splits it either side
        transform: [{ translateX: Platform.OS === 'android' ? -8.05 / 2 : 0 }],
      }}
    >
      {glyphs}
    </View>
  );
}

/**
 * Takes the one-time code from the number pad (or the "From Messages" suggestion): an invisible field, up to six
 * digits, drawn by the card's "000-000" instead
 */
function OneTimeCodeField({ code, onCode }: { code: string; onCode: (code: string) => void }) {
  const field = useRef<TextField>(null);
  useFocusOnArrival(field);
  return (
    <TextInput
      ref={field}
      value={code}
      onChangeText={(text) => onCode(text.replace(/[^0-9]/g, '').slice(0, 6))}
      keyboardType="number-pad"
      textContentType="oneTimeCode"
      autoComplete="sms-otp"
      importantForAutofill="yes"
      maxLength={6}
      autoFocus
      caretHidden
      contextMenuHidden
      selectionColor="transparent"
      underlineColorAndroid="transparent"
      allowFontScaling={false}
      accessibilityLabel="One-time password"
      // (Android draws the digits whatever their colour is set to, so the field itself is see-through)
      style={{ width: 318, height: 67, padding: 0, fontSize: 1, color: 'rgba(0,0,0,0)', backgroundColor: 'transparent', opacity: 0 }}
    />
  );
}

const WAIT = 25.0;
const CONFIRMING = 2.0;
const GREY = hex(0x212121, 0.47);

/**
 * Under the code (31:1215 → 316:16747 → 316:16950): "Confirmation OTP sent" in green for a moment, then a count
 * down to when it can be sent again, then "Did not receive code yet?" with Resend Code
 */
function OTPResendStatus({ sentAt, onResend }: { sentAt: number; onResend: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [sentAt]);

  const elapsed = Math.max(0, (now - sentAt) / 1000);
  const phase = elapsed < CONFIRMING ? 'sent' : elapsed < WAIT ? 'wait' : 'resend';
  const type = walsheim(13, GREY);
  const fade = easeOut(0.3);

  return (
    <View style={{ width: 318, height: 40 }}>
      <Swap
        id={phase}
        style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center' }]}
        enter={{ opacity: 0, motion: fade }}
        exit={{ opacity: 0, motion: fade }}
      >
        {phase === 'sent' ? (
          <Text allowFontScaling={false} style={[type, { color: hex(0x1db124) }]}>Confirmation OTP sent</Text>
        ) : phase === 'wait' ? (
          <Text allowFontScaling={false} style={type}>{`Resend pin in ${Math.ceil(WAIT - elapsed)} secs`}</Text>
        ) : (
          <View style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 17 }}>
            <Text allowFontScaling={false} style={type}>Did not receive code yet?</Text>
            <View style={{ flex: 1 }} />
            <PlainButton
              onPress={onResend}
              style={{ height: 30, flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <Text allowFontScaling={false} style={[type, { color: hex(0x212121, 0.93) }]}>Resend Code</Text>
              <ClockwiseGlyph size={10} color={hex(0x212121, 0.93)} />
            </PlainButton>
          </View>
        )}
      </Swap>
    </View>
  );
}

export type OtpCardProps = {
  code: string;
  onCode: (code: string) => void;
  /** The whole code is in and shown as right */
  correct: boolean;
  /** When the code last went out; the resend waits 25s from here */
  sentAt: number;
  onResend: () => void;
};

/** OTP card (31:1120), 364 × 288 */
export function OtpCard({ code, onCode, correct, sentAt, onResend }: OtpCardProps) {
  return (
    <View style={[{ width: 364, height: 288, borderRadius: 27, borderCurve: 'continuous' }, shadow(0.08, 100, 4)]}>
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: '#FFFFFF', borderRadius: 27, borderCurve: 'continuous', overflow: 'hidden' },
        ]}
      >
        {/* A bare Text on iOS is spaced between its lines only; here half of the 2 falls above the first */}
        <At x={52 - SLACK / 2} y={37 - 1}>
          <Text
            allowFontScaling={false}
            style={[
              walsheim(19, hex(0x212121, 0.85), walsheimLine(19) + 2),
              { width: 260 + SLACK, textAlign: 'center' },
            ]}
          >
            Enter the one-time password sent to your mobile
          </Text>
        </At>

        <At x={23} y={104} style={{ width: 318, height: 107 }}>
          <OneTimeCodeField code={code} onCode={onCode} />
          <At x={0} y={11} pointerEvents="none">
            <CodeText code={code} correct={correct} />
          </At>
          {/* 930:10095: the code's right */}
          <At x={277} y={19.5} pointerEvents="none">
            <Presence show={correct} enter={{ scale: 0.4, opacity: 0, motion: spring(0.35, 0.7) }}>
              <Img name="OtpCheck" label="Code is correct" />
            </Presence>
          </At>
          <At x={0} y={67} pointerEvents="none">
            <View style={{ width: 316, height: 1, backgroundColor: hex(0xebebeb) }} />
          </At>
          <At x={0} y={67}>
            <OTPResendStatus
              sentAt={sentAt}
              onResend={() => {
                Haptics.tap();
                onResend();
              }}
            />
          </At>
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: -0.5,
              top: -0.5,
              right: -0.5,
              bottom: -0.5,
              borderRadius: 17.5,
              borderCurve: 'continuous',
              borderWidth: 1,
              borderColor: hex(0xc2c2c2, 0.33),
            }}
          />
        </At>
      </View>
    </View>
  );
}
