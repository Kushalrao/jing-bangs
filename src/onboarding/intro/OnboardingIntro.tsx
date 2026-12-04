import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Keyboard, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import Animated, { SharedValue, interpolateColor, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  At, ColorScale, DsText, Fonts, GapText, Haptics, Img, Presence, PressScale, animate, easeInOut, easeOut, hex,
  images, shadow, sleep, spring,
} from '../../ds';
import { prepareIdentityReveal } from './IdentityCard';
import { IntroBackground } from './IntroBackground';
import { GenderSheet, KycCard } from './KycCard';
import { OnboardingTermsSheet } from './OnboardingTermsSheet';
import { OtpCard } from './OtpCard';
import {
  PencilGlyph, PlainButton, SLACK, scaleAbout, useFocusOnArrival, walsheim, walsheimLine, walsheimMedium,
} from './parts';
import type { TextField } from './parts';
import { ENDS_AT } from './reveal';

const MORPH = spring(0.62, 0.86);

/**
 * Where the first onboarding surface is: the welcome card, the phone-number form it shrinks into, or the
 * one-time-password card that lands over it, then the identity sphere.
 */
type Stage = {
  /** false = welcome, true = phone number (and beyond) */
  phone: boolean;
  /** The welcome copy goes out quickly; the form comes in once the card has mostly settled */
  welcomeShown: boolean;
  formShown: boolean;
  /** The phone card has gone back and the OTP card is up */
  otp: boolean;
  /** The OTP card has become the heading and the sphere card is up */
  identity: boolean;
  /** The terms sheet is up over the welcome */
  showsTerms: boolean;
  /** The sphere card has turned into the PAN card */
  idCard: boolean;
  /** The whole code is in and shown as right; then it's being checked, the button a loader */
  codeCorrect: boolean;
  verifying: boolean;
  /** The gender picked on the KYC card, and whether its choices are up */
  gender: string | null;
  genderOpen: boolean;
  /** When the sphere card landed; its reveal runs from here */
  identityStart: number;
  number: string;
  code: string;
  /** When the code last went out; the resend waits 25s from here */
  otpSentAt: number;
};

export type OnboardingIntroProps = {
  onContinue: () => void;
  /**
   * Opens on a later stage, as the iOS launch arguments `-onboardingPhone`, `-onboardingOTP`, `-onboardingIdentity`
   * and `-onboardingPAN` do. Left out, it opens on the welcome.
   */
  start?: 'welcome' | 'phone' | 'otp' | 'identity' | 'pan';
  /** Opens with the terms sheet up, as `-onboardingTerms` does */
  terms?: boolean;
};

function firstStage(start: NonNullable<OnboardingIntroProps['start']>, terms: boolean): Stage {
  const startsAtIdentity = start === 'identity' || start === 'pan';
  const startsAtOTP = start === 'otp' || startsAtIdentity;
  const now = Date.now();
  return {
    phone: start === 'phone' || startsAtOTP,
    welcomeShown: !(start === 'phone' || startsAtOTP),
    formShown: start === 'phone',
    otp: startsAtOTP,
    identity: startsAtIdentity,
    showsTerms: terms,
    idCard: start === 'pan',
    codeCorrect: false,
    verifying: false,
    gender: null,
    genderOpen: false,
    identityStart: now,
    number: startsAtOTP ? '9871167820' : '',
    code: '',
    otpSentAt: now,
  };
}

const mix = (from: number, to: number, amount: number) => {
  'worklet';
  return from + (to - from) * amount;
};

/**
 * The first onboarding screen and the one after it, as one surface.
 *
 * Welcome — Figma "iPhone 14 Plus - 439" (802:5409): the reader's picture across the top of the page under the Decade
 * mark, "Your Research Backed Personal Advisor" and a line about it under that, a dark Agree and Continue, and a
 * link to the terms.
 *
 * Phone — Figma "iPhone 14 Plus - 395" (679:22978): tapping Agree and Continue doesn't slide in a new page. The
 * page shrinks into a card that fits the phone-number form, the picture and copy fade away, the Decade wordmark
 * glides to the card's top-left, a full-width Verify comes in under the card, and the number pad comes up.
 *
 * One-time password — Figma "iPhone 14 Plus - 288" (31:1021): Verify sends the phone card back, smaller, keeping just
 * the number that was entered, while the OTP card drops in over it from 1.3× to its size. The number pad stays up.
 *
 * KYC — Figma "iPhone 14 Plus - 397" (679:23694): the second Verify puts the keyboard away and does it again. The
 * OTP card slips away behind with the phone card, and a white "Confirm kyc" card lands over them from 1.3× with a
 * slowly turning particle sphere in its box. 1.7 seconds later the sphere swells, flattens over the box and
 * resolves, top to bottom, into the PAN card that was found, with a live hologram. The card then grows into
 * "Confirm your details" (679:23796) with "Edit details" beside its heading and "Gender" under the PAN card, and Verify becomes Confirm.
 */
export function OnboardingIntro({ onContinue, start = 'welcome', terms = false }: OnboardingIntroProps): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  /** The screen as this view was given it; kept at its tallest, so the number pad coming up changes nothing */
  const [tallest, setTallest] = useState(0);

  /** The app window's top inset */
  const statusBarHeight = insets.top;
  const screenWidth = window.width;
  const screenHeight = Math.max(window.height, tallest);
  /** The 390-wide layout sits in the middle of the screen; this is what's left on each side */
  const margin = (screenWidth - 390) / 2;
  /** How much taller the status bar is than the frame's 44 */
  const drop = statusBarHeight - 44;

  const [stage, setStage] = useState(() => firstStage(start, terms));
  /** The stage as of the last change, for what runs between renders: taps, and the waits in the code's checking */
  const live = useRef(stage);
  const update = (patch: Partial<Stage>) => {
    live.current = { ...live.current, ...patch };
    setStage(live.current);
  };
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const proceed = useRef(onContinue);
  proceed.current = onContinue;
  const phoneField = useRef<TextField>(null);

  // Each of these follows one part of the stage, 0 to 1, with the animation the change was made with
  const welcome = useSharedValue(stage.welcomeShown ? 1 : 0);
  const phone = useSharedValue(stage.phone ? 1 : 0);
  const form = useSharedValue(stage.formShown ? 1 : 0);
  const otp = useSharedValue(stage.otp ? 1 : 0);
  const identity = useSharedValue(stage.identity ? 1 : 0);
  const grown = useSharedValue(stage.idCard ? 1 : 0);
  const loader = useSharedValue(0);
  /** The welcome's and the phone card's surface/base, giving way to the blobs once the OTP card lands */
  const base = useSharedValue(stage.otp && !stage.identity ? 0 : 1);

  /** Under the phone and OTP forms and the KYC card */
  const verifyShown = stage.identity || stage.formShown || stage.otp;
  /** Full width under the phone card and the KYC card, small under the OTP card */
  const verifyWide = !stage.otp || stage.identity;
  const verifyShownAmount = useSharedValue(verifyShown ? 1 : 0);
  const verifyX = useSharedValue(verifyWide ? 23 : 280);
  const verifyY = useSharedValue(stage.identity ? 687 : stage.otp ? 358 : 356);
  const verifyWidth = useSharedValue(verifyWide ? 344 : 93);

  // MARK: Morph

  const agree = () => {
    Haptics.tap();
    update({ welcomeShown: false, phone: true, formShown: true });
    animate(welcome, 0, easeOut(0.18));
    animate(phone, 1, MORPH);
    animate(form, 1, easeOut(0.35, 0.28));
    animate(verifyShownAmount, 1, easeOut(0.35, 0.28));
  };

  /** Back from the OTP to the number: the OTP card goes, the phone card comes forward with its form and number pad */
  const changeNumber = () => {
    Haptics.tap();
    update({ code: '', otp: false, formShown: true });
    animate(otp, 0, MORPH);
    animate(base, 1, MORPH);
    animate(verifyX, 23, MORPH);
    animate(verifyY, 356, MORPH);
    animate(verifyWidth, 344, MORPH);
    animate(form, 1, easeOut(0.35, 0.28));
    phoneField.current?.focus();
  };

  const verify = () => {
    if (!live.current.otp) {
      // The phone card steps back with just its number; the OTP card lands over it
      Haptics.tap();
      update({ formShown: false, otpSentAt: Date.now(), otp: true });
      animate(form, 0, easeOut(0.18));
      animate(otp, 1, MORPH);
      animate(base, 0, MORPH);
      animate(verifyX, 280, MORPH);
      animate(verifyY, 358, MORPH);
      animate(verifyWidth, 93, MORPH);
      return;
    }
    if (!live.current.identity) {
      // The OTP card steps back into the heading; the sphere card lands over it
      Haptics.tap();
      Keyboard.dismiss();
      update({ identityStart: Date.now(), identity: true });
      animate(identity, 1, MORPH);
      animate(base, 1, MORPH);
      animate(loader, 0, MORPH);
      animate(verifyX, 23, MORPH);
      animate(verifyY, 687, MORPH);
      animate(verifyWidth, 344, MORPH);
      return;
    }
    proceed.current();
  };

  // The whole code in: it's shown as right, the button turns to a loader, and the flow moves on by itself
  const code = stage.code;
  useEffect(() => {
    if (code.length !== 6) {
      if (live.current.verifying) loader.value = 0;
      if (live.current.codeCorrect || live.current.verifying) update({ codeCorrect: false, verifying: false });
      return;
    }
    if (!live.current.otp || live.current.identity) return;
    if (live.current.codeCorrect) return;
    Haptics.thresholdCrossed();
    update({ codeCorrect: true });
    void (async () => {
      await sleep(0.7);
      if (!mounted.current || !live.current.codeCorrect || live.current.identity) return;
      update({ verifying: true });
      animate(loader, 1, spring(0.4, 0.86));
      await sleep(1.2);
      if (!mounted.current || !live.current.verifying) return;
      update({ verifying: false });
      if (!live.current.identity) verify();
    })();
    // Follows the code alone; everything else it reads is the live stage
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  // The particles are laid out while the code is being typed, so the sphere card lands with them ready
  useEffect(() => {
    if (stage.otp) prepareIdentityReveal();
  }, [stage.otp]);

  useEffect(() => {
    if (!stage.identity || live.current.idCard) return;
    const left = ENDS_AT - (Date.now() - live.current.identityStart) / 1000;
    const timer = setTimeout(() => {
      // The card is fully revealed by now; this brings in the rest of the KYC card around it
      update({ idCard: true });
      animate(grown, 1, easeInOut(0.45));
    }, Math.max(0, left) * 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage.identity]);

  const closeGender = () => update({ genderOpen: false });

  // MARK: Card — 364 × 640 (130:1924) shrinking to 364 × 339 (31:900), then back to 321 × 299 (31:1217)

  const cardFrame = useAnimatedStyle(() => {
    // The welcome fills the screen; the phone card is what it shrinks into
    const x = mix(mix(-margin, 13, phone.value), 35, otp.value);
    const y = mix(mix(-(statusBarHeight + 13), 4, phone.value), 0, otp.value);
    const width = mix(mix(screenWidth, 364, phone.value), 321, otp.value);
    const height = mix(mix(screenHeight, 339, phone.value), 298.95, otp.value);
    // Slips away behind once the OTP card has stepped back over it
    const scale = 1 - 0.1 * identity.value;
    return {
      left: x,
      top: y,
      width,
      height,
      opacity: Math.max(0, Math.min(1, 1 - identity.value)),
      transform: scaleAbout(scale, (x + width) / 2, 0, x + width / 2, y + height / 2),
    };
  });
  const cardCorner = useAnimatedStyle(() => ({
    borderRadius: Math.max(0, mix(mix(0, 27, phone.value), 23, otp.value)),
  }));
  const cardEdge = useAnimatedStyle(() => ({
    borderRadius: Math.max(0, mix(mix(0, 27, phone.value), 23, otp.value)) + 1.5,
  }));
  // Gap: Shadow/1 under the phone card is 0 4 100 +12 at 5%; iOS draws it without the spread, and so does this
  const cardLift = useAnimatedStyle(() => ({
    borderRadius: Math.max(0, mix(mix(0, 27, phone.value), 23, otp.value)),
    opacity: (0.08 - 0.03 * phone.value * (1 - otp.value)) / 0.08,
  }));

  const welcomeStyle = useAnimatedStyle(() => ({ opacity: welcome.value }));
  const formStyle = useAnimatedStyle(() => ({
    opacity: form.value,
    transform: [{ translateY: 14 * (1 - form.value) }],
  }));
  const numberStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, otp.value)),
    transform: [{ translateY: 8 * (1 - otp.value) }],
  }));
  const changeNumberStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, otp.value * (1 - identity.value))),
    transform: [{ translateY: 8 * (1 - otp.value) }],
  }));

  // The Decade wordmark with its mark: at the welcome's top-left (802:5413, 26pt at 15, 59), then a touch smaller at
  // the phone card's (679:23675, 24.2pt at 17, 13). It's drawn once at 45pt and scaled down, so it glides between the two.
  // Gap: Figma #33302D on the welcome's mark and wordmark, black on the phone card's; neither is a token
  const wordmarkStyle = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, 1 - otp.value)) }));
  const markStyle = useAnimatedStyle(() => {
    const size = mix(19.606, 18.254, phone.value);
    return {
      width: size,
      height: size,
      tintColor: interpolateColor(phone.value, [0, 1], ['#33302D', '#000000']),
      transform: [
        { translateX: mix(15 + margin, 17, phone.value) },
        { translateY: mix(64.1 + drop, 17.76, phone.value) },
      ],
    };
  });
  const wordStyle = useAnimatedStyle(() => ({
    color: interpolateColor(phone.value, [0, 1], ['#33302D', '#000000']),
    transform: [
      { translateX: mix(40.15 + margin, 40.42, phone.value) },
      { translateY: mix(60.2 + drop, 14.1, phone.value) },
      { scale: mix(25.999, 24.206, phone.value) / 45 },
    ],
  }));

  // MARK: Buttons

  const agreeStyle = useAnimatedStyle(() => ({
    opacity: welcome.value,
    transform: scaleAbout(mix(0.96, 1, welcome.value), (19 + 352) / 2, (558 + 51) / 2, 19 + 352 / 2, 558 + 51 / 2),
  }));

  /** While the code is being checked it's a round loader, at the pill's right end */
  const loading = stage.verifying && !verifyWide;
  const verifyFrame = useAnimatedStyle(() => {
    const x = verifyX.value;
    const y = verifyY.value;
    const frame = verifyWidth.value;
    const width = mix(frame, 45, loader.value);
    // keeps its right edge where the pill's was
    const left = x + frame - width;
    return {
      left,
      top: y,
      width,
      opacity: Math.max(0, Math.min(1, verifyShownAmount.value)),
      transform: scaleAbout(
        mix(0.9, 1, verifyShownAmount.value), (x + frame) / 2, (y + 45) / 2, left + width / 2, y + 45 / 2,
      ),
    };
  });
  const verifyLabel = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, (1 - loader.value) * (1 - grown.value))),
    transform: [{ translateX: mix(-9, -0.5, (verifyWidth.value - 93) / (344 - 93)) }],
  }));
  const confirmLabel = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, (1 - loader.value) * grown.value)),
    transform: [{ translateX: mix(-9, -0.5, (verifyWidth.value - 93) / (344 - 93)) }],
  }));
  const verifyChevron = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, 1 - loader.value)) }));

  const fit = screenWidth / 390;

  return (
    <View
      style={{ flex: 1 }}
      onLayout={(event) => {
        const { height } = event.nativeEvent.layout;
        setTallest((was) => Math.max(was, height));
      }}
    >
      <IntroBackground side={margin} base={base} />

      {/* Laid over the page rather than sizing it: when the number pad shrinks the space, content taller than what's
          left would otherwise be re-centred and pushed up under the status bar. The flow ignores the safe area: 13pt
          below the status bar, as in Figma */}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          left: margin,
          top: statusBarHeight + 13,
          width: 390,
          height: screenHeight - (statusBarHeight + 13),
        }}
      >
        <Animated.View
          pointerEvents={stage.identity ? 'none' : 'box-none'}
          style={[{ position: 'absolute' }, cardFrame]}
        >
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { borderCurve: 'continuous' }, shadow(0.08, 100, 4), cardLift]}
          />
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: '#FFFFFF', borderCurve: 'continuous', overflow: 'hidden' },
              cardCorner,
            ]}
          >
            {/* The welcome (802:5409): the reader's picture across the top under the Decade mark and its rule, then
                the heading and its line on surface/base */}
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { backgroundColor: ColorScale.surfaceBase }, welcomeStyle]}
            >
              {/* Gap: Figma #FDF6EE behind the picture, unbound */}
              <View
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: screenWidth,
                  height: 351 + drop,
                  backgroundColor: hex(0xfdf6ee),
                  overflow: 'hidden',
                }}
              >
                <Img
                  name="OnboardingReader"
                  width={481 * fit}
                  height={579 * fit}
                  style={{ position: 'absolute', left: -129 * fit, top: -52 * fit + drop }}
                />
              </View>

              {/* Gap: Figma black 57%, 1 pt, no token */}
              <At x={13 + margin} y={101 + drop}>
                <View style={{ width: 358, height: 1, backgroundColor: 'rgba(0,0,0,0.57)' }} />
              </At>

              {/* Gap: Reckless Medium 45/49 in #33302D; H1 is Regular and the colour is unbound */}
              <At x={18 + margin} y={380 + drop}>
                <GapText family="reckless" medium size={45} lineHeight={49} color={hex(0x33302d)} style={{ width: 355 + SLACK }}>
                  Your Research Backed Personal Advisor
                </GapText>
              </At>

              <At x={18 + margin} y={542 + drop}>
                <DsText variant="p3" color="contentSecondary" style={{ width: 312 + SLACK }}>
                  Thoughtful wealth management for people who’ve outgrown generic advice.
                </DsText>
              </At>
            </Animated.View>

            {/* Built once the card turns, so its number pad comes up as the form lands */}
            {stage.phone ? (
              <Animated.View
                pointerEvents={stage.formShown ? 'box-none' : 'none'}
                style={[{ position: 'absolute', left: 0, top: 0, width: 364, height: 339 }, formStyle]}
              >
                <PhoneForm field={phoneField} number={stage.number} onNumber={(number) => update({ number })} />
              </Animated.View>
            ) : null}

            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, wordmarkStyle]}>
              <Animated.Image
                source={images.DecadeMarkPlum.source}
                fadeDuration={0}
                style={[{ position: 'absolute', left: 0, top: 0 }, markStyle]}
              />
              <Animated.Text
                allowFontScaling={false}
                numberOfLines={1}
                style={[
                  {
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    fontFamily: Fonts.superMedium,
                    fontSize: 45,
                    letterSpacing: -0.45,
                    lineHeight: 46,
                    height: 46,
                    width: 220,
                    includeFontPadding: false,
                    transformOrigin: [0, 0, 0],
                  },
                  wordStyle,
                ]}
              >
                Decade
              </Animated.Text>
            </Animated.View>

            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 15.5, top: 13 }, numberStyle]}>
              <NumberRow number={stage.number} />
            </Animated.View>

            {/* 316:16628: back to the number, to change it */}
            <Animated.View
              pointerEvents={stage.otp && !stage.identity ? 'box-none' : 'none'}
              style={[{ position: 'absolute', left: 181, top: 10 }, changeNumberStyle]}
            >
              <ChangeNumberButton onPress={changeNumber} />
            </Animated.View>
          </Animated.View>
          {/* A 3pt line of white at 9% along the card's edge, half of it outside */}
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                left: -1.5,
                top: -1.5,
                right: -1.5,
                bottom: -1.5,
                borderWidth: 3,
                borderColor: 'rgba(255,255,255,0.09)',
                borderCurve: 'continuous',
              },
              cardEdge,
            ]}
          />
        </Animated.View>

        {/* Lands from 1.3× over the phone card as it steps back */}
        <Presence
          show={stage.otp}
          enter={{ scale: 1.3, opacity: 0, motion: MORPH }}
          exit={{ scale: 1.3, opacity: 0, motion: MORPH }}
          pointerEvents={stage.identity ? 'none' : 'box-none'}
          style={{ position: 'absolute', left: 0, top: 0, width: 13 + 364, height: 51 + 288 }}
        >
          {/* Slips away behind in turn once the KYC card has landed over it */}
          <SlipsAway amount={identity} width={13 + 364} height={51 + 288}>
            <At x={13} y={51}>
              <OtpCard
                code={stage.code}
                onCode={(next) => update({ code: next })}
                correct={stage.codeCorrect}
                sentAt={stage.otpSentAt}
                onResend={() => update({ code: '', otpSentAt: Date.now() })}
              />
            </At>
          </SlipsAway>
        </Presence>

        {/* Agree and Continue (802:5419), 352 × 51 */}
        <Animated.View
          pointerEvents={stage.phone ? 'none' : 'box-none'}
          style={[{ position: 'absolute', left: 19, top: 558 }, agreeStyle]}
        >
          <PressScale
            onPress={agree}
            // Gap: Figma #1F1513 fill, 2 pt black 5% border and 0 3 30 +8 3% shadow; none are tokens
            style={[
              {
                width: 352,
                height: 51,
                borderRadius: 25.5,
                backgroundColor: hex(0x1f1513),
                borderWidth: 2,
                borderColor: 'rgba(0,0,0,0.05)',
                alignItems: 'center',
                justifyContent: 'center',
              },
              shadow(0.03, 30, 3),
            ]}
          >
            <DsText variant="h6" color="contentOnColor">Agree and Continue</DsText>
          </PressScale>
        </Animated.View>

        {/* "Read the terms and conditions" with its chevron (802:5458), 229 × 21 */}
        <Animated.View
          pointerEvents={stage.phone ? 'none' : 'box-none'}
          style={[{ position: 'absolute', left: 81, top: 701 }, welcomeStyle]}
        >
          <PlainButton
            onPress={() => {
              Haptics.tap();
              update({ showsTerms: true });
            }}
            hitSlop={12}
            accessibilityLabel="Read the terms and conditions"
            style={{ width: 229, height: 21 }}
          >
            {/* Gap: Rg 15/21 in black 70% has no text style or content token */}
            <GapText family="walsheim" size={15} lineHeight={21} color="rgba(0,0,0,0.7)">
              Read the terms and conditions
            </GapText>
            <At x={208} y={0}>
              <Img name="OnboardingTermsChevron" />
            </At>
          </PlainButton>
        </Animated.View>

        {/* Verify: 344 × 45 under the phone card (679:23205) and at the foot of the KYC step (802:5552), where it
            turns into Confirm; 93 × 45 under the OTP card's right edge (31:906). Full width under the phone card,
            then small under the later cards' right edge. It waits for the PAN card while the sphere turns. */}
        <Animated.View
          pointerEvents={verifyShown && (!stage.identity || stage.idCard) && !loading ? 'box-none' : 'none'}
          style={[{ position: 'absolute', height: 45 }, verifyFrame]}
        >
          <PressScale
            onPress={verify}
            accessibilityLabel={loading ? 'Verifying' : stage.idCard ? 'Confirm' : 'Verify'}
            // Gap: Figma #1F1513 fill, 2 pt black 5% border and 0 3 30 +8 3% shadow; none are tokens
            style={[
              StyleSheet.absoluteFill,
              { borderRadius: 22.5, backgroundColor: hex(0x1f1513), alignItems: 'center', justifyContent: 'center' },
              shadow(0.03, 30, 3),
            ]}
          >
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: -1,
                top: -1,
                right: -1,
                bottom: -1,
                borderRadius: 23.5,
                borderWidth: 2,
                borderColor: 'rgba(0,0,0,0.05)',
              }}
            />
            <Animated.Text
              allowFontScaling={false}
              numberOfLines={1}
              style={[walsheimMedium(17, '#FFFFFF'), { position: 'absolute', width: 120, textAlign: 'center' }, verifyLabel]}
            >
              Verify
            </Animated.Text>
            <Animated.Text
              allowFontScaling={false}
              numberOfLines={1}
              style={[walsheimMedium(17, '#FFFFFF'), { position: 'absolute', width: 120, textAlign: 'center' }, confirmLabel]}
            >
              Confirm
            </Animated.Text>
            <Animated.View style={[{ position: 'absolute', right: 5, top: 11 }, verifyChevron]}>
              <Img name="VerifyChevron" />
            </Animated.View>
            <Presence
              show={loading}
              enter={{ opacity: 0, motion: spring(0.4, 0.86) }}
              exit={{ opacity: 0, motion: MORPH }}
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}
            >
              {/* iOS's ProgressView is its spokes; this is the platform's own ring, at the same 20pt */}
              <ActivityIndicator size={20} color="#FFFFFF" />
            </Presence>
          </PressScale>
        </Animated.View>

        {/* And again over the OTP card. Solid almost at once, so the cards behind never show through while it
            scales in. Over the Verify button as it fades */}
        <Presence
          show={stage.identity}
          enter={{ scale: 1.3, motion: MORPH }}
          style={{ position: 'absolute', left: 0, top: 0, width: 13 + 364, height: 4 + 612, transformOrigin: [(13 + 364) / 2, (4 + 512) / 2, 0] }}
        >
          <Presence show={stage.identity} enter={{ opacity: 0, motion: easeOut(0.12) }} style={StyleSheet.absoluteFill}>
            <At x={13} y={4}>
              <KycCard
                start={stage.identityStart}
                revealed={stage.idCard}
                grown={grown}
                gender={stage.gender}
                onOpenGender={() => update({ genderOpen: true })}
              />
            </At>
          </Presence>
        </Presence>

        {/* "Select your gender" (952:11175), over the foot of the KYC card; a tap anywhere else puts it away */}
        {stage.genderOpen ? (
          <Pressable
            onPress={closeGender}
            accessibilityLabel="Close"
            style={{ position: 'absolute', left: 0, top: -100, width: 390, height: 900 }}
          />
        ) : null}
        <Presence
          show={stage.genderOpen}
          enter={{ scale: 0.94, opacity: 0, motion: spring(0.4, 0.86) }}
          exit={{ scale: 0.94, opacity: 0, motion: spring(0.35, 0.9) }}
          style={{ position: 'absolute', left: 0, top: 0, width: 13 + 364, height: 4 + 476 + 237, transformOrigin: 'top' }}
        >
          <At x={13} y={4 + 476}>
            <GenderSheet
              gender={stage.gender}
              onPick={(option) => {
                update({ gender: option });
                closeGender();
              }}
            />
          </At>
        </Presence>
      </View>

      {/* The sheet's own two transitions (the page dimming, the card rising from the foot of the screen) are never
          run on iOS, where it is put in and taken out whole: all of it fades */}
      <Presence
        show={stage.showsTerms}
        enter={{ opacity: 0, motion: spring(0.5, 0.82) }}
        exit={{ opacity: 0, motion: spring(0.45, 0.88) }}
        style={StyleSheet.absoluteFill}
      >
        <OnboardingTermsSheet
          top={statusBarHeight + 16}
          height={screenHeight}
          onClose={() => update({ showsTerms: false })}
        />
      </Presence>
    </View>
  );
}

/** One of the earlier cards going back behind the one that has landed over it: smaller from its top, and gone */
function SlipsAway({ amount, width, height, children }: {
  amount: SharedValue<number>; width: number; height: number; children: React.ReactNode;
}) {
  const style = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, 1 - amount.value)),
    transform: [{ scale: 1 - 0.1 * amount.value }],
  }));
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[{ position: 'absolute', left: 0, top: 0, width, height, transformOrigin: 'top' }, style]}
    >
      {children}
    </Animated.View>
  );
}

/** "Change number" (316:16628), 123 × 31: a grey capsule with a pencil */
function ChangeNumberButton({ onPress }: { onPress: () => void }) {
  return (
    <PlainButton
      onPress={onPress}
      style={{
        width: 123,
        height: 31,
        borderRadius: 15.5,
        backgroundColor: hex(0xf5f5f5),
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
      }}
    >
      <Text allowFontScaling={false} style={walsheim(13, hex(0x212121, 0.93))}>Change number</Text>
      <PencilGlyph size={10} color={hex(0x212121, 0.93)} />
    </PlainButton>
  );
}

/** What the phone card keeps once it has stepped back: the number that was entered (31:1231) */
function NumberRow({ number }: { number: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3.5 }}>
      <Img name="PhoneGlyph" />
      <Text allowFontScaling={false} style={[walsheim(17, hex(0x212121, 0.93)), { letterSpacing: 0.51 }]}>
        {number.length === 0 ? '9871156837' : number}
      </Text>
    </View>
  );
}

/**
 * The big mobile-number entry (679:23200): digits only, at most 10, with the number pad up as soon as
 * it appears.
 */
function PhoneNumberField({ field, number, onNumber }: {
  field: React.RefObject<TextField | null>; number: string; onNumber: (number: string) => void;
}) {
  // Takes focus as soon as it's on screen, retrying through the morph
  useFocusOnArrival(field);
  return (
    <TextInput
      ref={field}
      value={number}
      onChangeText={(text) => onNumber(text.replace(/[^0-9]/g, '').slice(0, 10))}
      keyboardType="number-pad"
      textContentType="telephoneNumber"
      autoComplete="tel"
      maxLength={10}
      autoFocus
      placeholder="9871156837"
      placeholderTextColor="rgba(100,95,95,0.25)"
      selectionColor={ColorScale.contentSecondary}
      cursorColor={ColorScale.contentSecondary}
      underlineColorAndroid="transparent"
      allowFontScaling={false}
      accessibilityLabel="Mobile number"
      style={{
        width: 245,
        height: 48,
        padding: 0,
        fontFamily: Fonts.walsheimRegular,
        fontSize: 35,
        letterSpacing: 2.45,
        // content/secondary
        color: ColorScale.contentSecondary,
        includeFontPadding: false,
        textAlignVertical: 'center',
      }}
    />
  );
}

/** Phone form (31:901, 31:904) */
function PhoneForm({ field, number, onNumber }: {
  field: React.RefObject<TextField | null>; number: string; onNumber: (number: string) => void;
}) {
  return (
    <>
      {/* Gap: Figma black 57%, 1 pt, no token */}
      <At x={18} y={52}>
        <View style={{ width: 328, height: 1, backgroundColor: 'rgba(0,0,0,0.57)' }} />
      </At>

      <At x={17} y={149}>
        <DsText variant="h4">Add your mobile number</DsText>
      </At>

      <At x={17} y={195} style={{ width: 330, height: 117 }}>
        {/* Gap: Rg 35/48 at 7% tracking has no text style */}
        <At x={12} y={11}>
          <GapText family="walsheim" size={35} lineHeight={48} trackingPercent={7} color={ColorScale.contentTertiary}>
            +91
          </GapText>
        </At>
        <At x={77} y={11}>
          <PhoneNumberField field={field} number={number} onNumber={onNumber} />
        </At>
        <At x={0} y={67}>
          <View style={{ width: 329, height: 1, backgroundColor: hex(0xebebeb) }} />
        </At>
        {/* A bare Text on iOS is spaced between its lines only; here half of the 1 falls above the first */}
        <At x={13} y={74 - 0.5}>
          <Text
            allowFontScaling={false}
            style={[walsheim(13, hex(0x212121, 0.47), walsheimLine(13) + 1), { width: 286 + SLACK }]}
          >
            We will send the confirmation on your mobile to confirm it.
          </Text>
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
    </>
  );
}
