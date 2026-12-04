import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { At, Fonts, GapText, Haptics, Img, PressScale, hex, shadow } from '../../ds';
import { SLACK, walsheimMedium } from './parts';

/** Placeholder terms, written for the prototype */
const SECTIONS: { title: string; body: string }[] = [
  { title: '1. About these terms', body: 'These terms govern your use of the Decade app and the advisory services offered through it. By tapping Agree and Continue you confirm that you have read and accepted them.' },
  { title: '2. Eligibility', body: 'You must be a resident of India, at least 18 years old, and hold a valid PAN to open an account. We may ask for further documents to complete your KYC.' },
  { title: '3. Advisory services', body: 'Decade provides research-backed recommendations based on the details you share. Recommendations are not guarantees. You decide whether to act on any advice, and every transaction needs your confirmation.' },
  { title: '4. Your information', body: 'You agree to give accurate information about your income, goals and existing investments, and to keep it up to date. Advice built on incomplete details may not suit you.' },
  { title: '5. Connecting your investments', body: 'With your consent we fetch your mutual fund and deposit holdings from registrars and account aggregators. You can withdraw this consent at any time in Settings.' },
  { title: '6. Fees', body: 'Advisory fees, where they apply, are shown to you before you subscribe. We do not earn commissions from the products we recommend.' },
  { title: '7. Market risk', body: 'Investments are subject to market risks. Past performance does not indicate future returns, and the value of your investments can go down as well as up.' },
  { title: '8. Privacy', body: 'We collect and process your data as set out in our privacy policy. We do not sell your personal information to third parties.' },
  { title: '9. Ending your account', body: 'You may close your account at any time. We may suspend an account that breaches these terms or where the law requires us to.' },
  { title: '10. Changes', body: 'We may update these terms from time to time. We will let you know in the app before any change takes effect.' },
  { title: '11. Contact', body: 'For questions or complaints, write to our support team from the Help section of the app. We aim to reply within two working days.' },
];

export type OnboardingTermsSheetProps = {
  /** Where the card's top sits, below the status bar */
  top: number;
  /** The screen's height, which the card is cut to */
  height: number;
  onClose: () => void;
};

/**
 * The terms and conditions sheet (832:13925), up from the welcome's "Read the terms and conditions": a white card
 * with the Decade mark over a rule, the heading and its line, the terms scrolling under them, and Understood at its foot.
 */
export function OnboardingTermsSheet({ top, height, onClose }: OnboardingTermsSheetProps) {
  const cardHeight = height - top - 65;
  return (
    <View style={[StyleSheet.absoluteFill, { alignItems: 'center' }]}>
      {/* Gap: the page behind dims a little; the frame shows it, no token */}
      <Pressable
        onPress={onClose}
        accessibilityLabel="Close"
        style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.05)' }]}
      />

      {/* Gap: 0 4 130 +15 at 9% in Figma; iOS draws it without the spread, and so does this */}
      <View
        style={[
          { marginTop: top, width: 368, height: cardHeight, borderRadius: 27, borderCurve: 'continuous' },
          shadow(0.09, 130, 4),
        ]}
      >
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: '#FFFFFF', borderRadius: 27, borderCurve: 'continuous', overflow: 'hidden' },
          ]}
        >
          <ScrollView
            style={{ position: 'absolute', left: 0, right: 0, top: 60, bottom: 0 }}
            contentContainerStyle={{ width: 23 + 322 + SLACK, paddingLeft: 23, paddingTop: 22, paddingBottom: 110 }}
            showsVerticalScrollIndicator={false}
          >
            {/* Gap: Md 33/39 in black 93% has no text style or content token */}
            <GapText family="walsheim" medium size={33} lineHeight={39} color="rgba(0,0,0,0.93)">
              Terms & Conditions
            </GapText>
            {/* Gap: Rg 17/23 in black 61% */}
            <GapText family="walsheim" size={17} lineHeight={23} color="rgba(0,0,0,0.61)" style={{ marginTop: 9 }}>
              Connect your Mutual funds to use wealth intelligence
            </GapText>
            {SECTIONS.map((section) => (
              <React.Fragment key={section.title}>
                <GapText family="walsheim" medium size={17} lineHeight={23} color="rgba(0,0,0,0.93)" style={{ marginTop: 27 }}>
                  {section.title}
                </GapText>
                <GapText family="walsheim" size={17} lineHeight={23} color="rgba(0,0,0,0.61)" style={{ marginTop: 5 }}>
                  {section.body}
                </GapText>
              </React.Fragment>
            ))}
          </ScrollView>

          {/* The terms fade out behind Understood */}
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(255,255,255,0)', '#FFFFFF']}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 0.3 }}
            style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 120 }}
          />

          {/* 832:13973: the mark and wordmark, 26pt at 23, 15 */}
          <At x={23} y={20.1}>
            <Img name="DecadeMarkPlum" width={19.606} height={19.606} style={{ tintColor: hex(0x33302d) }} />
          </At>
          <At x={48.15} y={15}>
            <Text
              allowFontScaling={false}
              style={{
                fontFamily: Fonts.superMedium,
                fontSize: 25.999,
                letterSpacing: -0.26,
                lineHeight: 29,
                height: 29,
                color: hex(0x33302d),
                includeFontPadding: false,
              }}
            >
              Decade
            </Text>
          </At>

          {/* Gap: Figma black 57%, 1 pt, no token */}
          <View
            pointerEvents="none"
            style={{ position: 'absolute', left: 0, right: 0, top: 58, height: 1, backgroundColor: 'rgba(0,0,0,0.57)' }}
          />

          {/* Understood (832:13970), 334 × 45, 27 above the card's foot */}
          <PressScale
            onPress={() => {
              Haptics.tap();
              onClose();
            }}
            style={[
              {
                position: 'absolute',
                left: 15,
                bottom: 27,
                width: 334,
                height: 45,
                borderRadius: 22.5,
                backgroundColor: '#000000',
                borderWidth: 2,
                borderColor: 'rgba(0,0,0,0.05)',
                alignItems: 'center',
                justifyContent: 'center',
              },
              shadow(0.03, 30, 3),
            ]}
          >
            <Text allowFontScaling={false} style={walsheimMedium(17, '#FFFFFF')}>Understood</Text>
          </PressScale>
        </View>
      </View>
    </View>
  );
}
