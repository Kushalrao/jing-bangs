import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import {
  BackHandler, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, TextStyle, View, useWindowDimensions,
} from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  At, ColorScale, Edge, Fonts, GapText, Haptics, Img, Presence, PressScale, Swap, animate, easeIn, easeInOut, easeOut,
  hex, instant, shadow, sleep, spring,
} from '../../ds';
import { ChatBubble, ChatMessage, TypingBubble } from '../chat';
import { ConfirmButton } from '../v2/ConfirmButton';
import { DawnBackground } from '../v2/DawnBackground';
import { DoneTick, OpenFrame, WORDS } from '../v2/pieces';
import { OnboardingTermsSheet } from './OnboardingTermsSheet';
import { PAN_HEIGHT, PanLookup } from './PanLookup';
import { PlainButton, SLACK, useFocusOnArrival } from './parts';
import type { TextField } from './parts';

/** The frames, in the order they're gone through */
type Stage = 'welcome' | 'mobile' | 'otp' | 'kyc';

const HEADINGS: Record<Stage, string | null> = {
  welcome: null,
  mobile: 'Add your mobile number',
  otp: 'Enter one time password',
  kyc: 'Verify your KYC details',
};

const MOVE = spring(0.6, 0.84);
/** Gap: #C2C2C2 at 33%, unbound */
const LINE = hex(0xc2c2c2, 0.33);
const INK = 0x212121;
/** A card coming in under its heading, and going as the next one's comes */
const CARD: { enter: Edge; exit: Edge } = {
  enter: { y: 36, opacity: 0, motion: spring(0.6, 0.84, 0.2) },
  exit: { scale: 0.96, opacity: 0, motion: easeIn(0.22) },
};

export type OnboardingIntroV2Props = {
  onContinue: () => void;
  /**
   * Opens on this frame (iOS: -onboardingPhone / -onboardingOTP / -onboardingIdentity / -onboardingPAN). 'kyc'
   * opens on the KYC card while the PAN card is still being looked up, 'pan' with it already found.
   */
  start?: 'welcome' | 'mobile' | 'otp' | 'kyc' | 'pan';
};

/**
 * The second onboarding's way in, before its opening: four frames of 390 × 840 on the advisor's ground.
 *
 * - "Personal wealth advisor for life decisions" (1341:1275): the head of a phone with her picture on it and a
 *   conversation with her about money going on under that, and over its foot the Decade mark, the heading, a
 *   line about it, Agree & Continue and a link to the terms.
 * - "Add your mobile number" (1362:6812): under the status bar's rule, the heading, a card with the number
 *   being typed, and Continue; the number pad is up.
 * - "Enter one time password" (1362:6984): the same, the card with the number it was sent to (and a way back to
 *   change it) over the code being typed.
 * - "Verify your KYC details" (1362:7246): once the code's been confirmed this comes up over that, ground and
 *   all. In its card the PAN card is looked up with the first onboarding's reveal, made of lines: lines run down
 *   the box, slowing and spreading, then unfurl into a ruled field and resolve top to bottom into the card (in
 *   place of the frame's name, PAN and date of birth fields); Gender comes in under it and Continue wakes.
 *   Continue confirms them: a green tick stands where the heading was (1362:7450), and after a moment it goes on.
 *
 * The first onboarding's own intro (`OnboardingIntro`) is kept where it was.
 */
export function OnboardingIntroV2({ onContinue, start = 'welcome' }: OnboardingIntroV2Props): React.JSX.Element {
  const window = useWindowDimensions();
  /** The status bar's height; the frames' 44 of it is the device's own */
  const top = useSafeAreaInsets().top;
  /** The screen as this view was given it; kept at its tallest, so the number pad coming up changes nothing */
  const [tallest, setTallest] = useState(0);

  // Laid out on the frame's 390, centred on the screen
  const screen = window.width;
  const height = Math.max(window.height, tallest);
  const side = (screen - 390) / 2;
  /** A frame's y, on this screen */
  const fy = (y: number) => y - 44 + top;
  /** All of the screen, whatever the number pad has left of the window */
  const full = { position: 'absolute', left: 0, top: 0, width: screen, height } as const;

  const [stage, setStage] = useState<Stage>(start === 'pan' ? 'kyc' : start);
  const [number, setNumber] = useState(start === 'otp' || start === 'kyc' || start === 'pan' ? '9871167820' : '');
  const [code, setCode] = useState('');
  /** The code as its card had it when it was left, which is what the card shows while it goes */
  const [codeLeft, setCodeLeft] = useState('');
  const [gender, setGender] = useState('Male');
  const [genderOpen, setGenderOpen] = useState(false);
  const [showsTerms, setShowsTerms] = useState(false);
  /** The details have been confirmed: a tick stands where their heading was, and it goes on */
  const [verified, setVerified] = useState(false);
  /** The PAN card has been found: it's there in full, Gender is under it and Continue wakes */
  const [found, setFound] = useState(start === 'pan');
  /** When the KYC card came up; the lookup's reveal runs from here */
  const [lookupStart, setLookupStart] = useState(() => Date.now());

  const proceed = useRef(onContinue);
  useEffect(() => {
    proceed.current = onContinue;
  }, [onContinue]);
  const going = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(going.current), []);

  const next = () => {
    Haptics.tap();
    switch (stage) {
      case 'welcome':
        setStage('mobile');
        break;
      case 'mobile':
        setStage('otp');
        break;
      case 'otp':
        // The pad goes down as the details come up over it
        Keyboard.dismiss();
        setCodeLeft(code);
        setLookupStart(Date.now());
        setStage('kyc');
        break;
      case 'kyc':
        // 1362:7450: confirmed. The tick, a moment to see it, and on
        if (!found || going.current !== undefined) return;
        setVerified(true);
        going.current = setTimeout(() => proceed.current(), 1100);
        break;
    }
  };

  /** 1362:7242: back to the number */
  const changeNumber = () => {
    Haptics.tap();
    setCodeLeft(code);
    setCode('');
    setStage('mobile');
  };

  // The choices go away on the back button, as a menu's do
  useEffect(() => {
    if (!genderOpen) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setGenderOpen(false);
      return true;
    });
    return () => back.remove();
  }, [genderOpen]);

  const heading = stage === 'mobile' || stage === 'otp' ? HEADINGS[stage] : null;

  return (
    <View
      style={{ flex: 1 }}
      onLayout={(event) => {
        const laid = event.nativeEvent.layout.height;
        setTallest((was) => Math.max(was, laid));
      }}
    >
      <DawnBackground width={screen} height={height} />

      <Presence
        show={stage === 'welcome'}
        enter={{ opacity: 0, motion: MOVE }}
        exit={{ opacity: 0, motion: easeIn(0.3) }}
        style={full}
      >
        <Welcome
          side={side}
          screen={screen}
          height={height}
          fy={fy}
          onAgree={next}
          onTerms={() => {
            Haptics.tap();
            setShowsTerms(true);
          }}
        />
      </Presence>

      {/* 1362:6866 */}
      <Presence
        show={stage !== 'welcome'}
        enter={{ opacity: 0, motion: easeOut(0.4, 0.2) }}
        exit={{ opacity: 0, motion: easeOut(0.4, 0.2) }}
        style={full}
        pointerEvents="none"
      >
        <Rule x={side + 9} y={fy(48)} />
      </Presence>

      <Swap id={heading ? stage : null} {...WORDS} style={full} pointerEvents="none">
        {heading ? <Heading words={heading} x={side + 19} y={fy(80)} /> : null}
      </Swap>

      {/* (A transition takes in the room `.at` leaves up to the thing it places, so each goes about the middle of
          that: from the screen's corner to the card's far one) */}
      <Presence
        show={stage === 'mobile'}
        {...CARD}
        style={{ position: 'absolute', left: 0, top: 0, width: side + 17 + 356, height: fy(212) + 191 }}
      >
        <At x={side + 17} y={fy(212)}>
          <MobileCard number={number} onNumber={setNumber} />
        </At>
      </Presence>
      <Presence
        show={stage === 'otp'}
        {...CARD}
        style={{ position: 'absolute', left: 0, top: 0, width: side + 17 + 356, height: fy(204) + 199 }}
      >
        <At x={side + 17} y={fy(204)}>
          <OtpCard
            number={number}
            code={stage === 'otp' ? code : codeLeft}
            onCode={setCode}
            onChangeNumber={changeNumber}
          />
        </At>
      </Presence>

      {/* 1362:6822, 1362:6994 */}
      <Presence
        show={stage === 'mobile' || stage === 'otp'}
        enter={{ y: 20, opacity: 0, motion: spring(0.6, 0.84, 0.3) }}
        exit={{ opacity: 0, motion: easeIn(0.2) }}
        style={{ position: 'absolute', left: side + 23, top: fy(437) }}
      >
        <ConfirmButton enabled={stage === 'mobile' ? number.length === 10 : code.length === 6} onPress={next} />
      </Presence>

      {/* Over all of that, ground and all, from the foot of the screen */}
      <Presence
        show={stage === 'kyc'}
        enter={{ y: height, motion: spring(0.55, 0.9) }}
        exit={{ opacity: 0, motion: MOVE }}
        style={full}
        pointerEvents="auto"
      >
        <DawnBackground width={screen} height={height} />
        <Rule x={side + 9} y={fy(48)} />
        <Swap
          id={verified ? 'tick' : 'heading'}
          enter={verified ? { opacity: 0, motion: MOVE } : WORDS.enter}
          exit={WORDS.exit}
          style={full}
          pointerEvents="none"
        >
          {verified ? (
            // 1362:7536: in #3FD519, where the heading was
            <At x={side + 159} y={fy(83)}>
              <DoneTick tint="#3FD519" />
            </At>
          ) : (
            <Heading words="Verify your KYC details" x={side + 19} y={fy(80)} />
          )}
        </Swap>

        <At x={side + 17} y={fy(189)}>
          <KycCard
            start={lookupStart}
            found={found}
            onFound={() => setFound(true)}
            gender={gender}
            onOpenGender={() => setGenderOpen(true)}
          />
        </At>

        {/* 1362:7256: wakes once the card's been found */}
        <At x={side + 23} y={fy(730)}>
          <ConfirmButton enabled={found} onPress={next} />
        </At>

        {/* The choices, over the field that opens them; a tap anywhere else puts them away */}
        {genderOpen ? (
          <Pressable onPress={() => setGenderOpen(false)} accessibilityLabel="Close" style={full} />
        ) : null}
        <Presence
          show={genderOpen}
          enter={{ scale: 0.8, opacity: 0, motion: spring(0.4, 0.86) }}
          exit={{ scale: 0.8, opacity: 0, motion: spring(0.35, 0.9) }}
          style={{
            position: 'absolute',
            // The field's box is 330 × 55 at 13, GENDER_TOP + 36 on the card; the menu's right and foot are the box's
            left: side + 17 + 13 + 330 - MENU_WIDTH,
            top: fy(189) + GENDER_TOP + 36 + 55 - MENU_HEIGHT,
            width: MENU_WIDTH,
            height: MENU_HEIGHT,
            transformOrigin: 'right bottom',
          }}
        >
          <GenderMenu
            gender={gender}
            onPick={(option) => {
              setGender(option);
              setGenderOpen(false);
            }}
          />
        </Presence>
      </Presence>

      {/* The sheet's own two transitions (the page dimming, the card rising from the foot of the screen) are never
          run on iOS, where it is put in and taken out whole: all of it fades */}
      <Presence
        show={showsTerms}
        enter={{ opacity: 0, motion: spring(0.5, 0.82) }}
        exit={{ opacity: 0, motion: spring(0.45, 0.88) }}
        style={full}
      >
        <OnboardingTermsSheet top={top + 16} height={height} onClose={() => setShowsTerms(false)} />
      </Presence>
    </View>
  );
}

/** The status bar's rule: black at 57%, 372 × 1 */
function Rule({ x, y }: { x: number; y: number }) {
  return (
    <At
      x={x}
      y={y}
      pointerEvents="none"
      importantForAccessibility="no"
      style={{ width: 372, height: 1, backgroundColor: 'rgba(0,0,0,0.57)' }}
    />
  );
}

/** 1362:6819: GT Walsheim Medium 35/39, centred on 352, broken where the frames break it (after its third word) */
function Heading({ words, x, y }: { words: string; x: number; y: number }) {
  const parts = words.split(' ');
  const lines = `${parts.slice(0, 3).join(' ')}\n${parts.slice(3).join(' ')}`;
  return (
    <At x={x} y={y}>
      {/* Gap: GT Walsheim Medium 35/39 has no text style; the colour is content/primary */}
      <GapText
        family="walsheim"
        medium
        size={35}
        lineHeight={39}
        color={ColorScale.contentPrimary}
        align="center"
        accessibilityRole="header"
        accessibilityLabel={words}
        style={{ width: 352 }}
      >
        {lines}
      </GapText>
    </At>
  );
}

// MARK: - Welcome (1341:1275)

const WELCOME_HEADING = 'Personal wealth advisor for life decisions';
const WELCOME_LINES = 'Personal wealth\nadvisor for\nlife decisions';

function Welcome({ side, screen, height, fy, onAgree, onTerms }: {
  side: number; screen: number; height: number; fy: (y: number) => number; onAgree: () => void; onTerms: () => void;
}) {
  const plum = hex(0x33302d);
  return (
    <>
      {/* 1341:1672: the head of a phone, 302 across, cut off where the page comes over it */}
      <At
        x={side + 44}
        y={fy(63.8)}
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={{ width: 302, height: 390 - 63.8, overflow: 'hidden' }}
      >
        <Phone />
      </At>

      {/* 1341:1403: the page over its foot, white at 69% (the frame blurs what's behind it right out) */}
      <View
        pointerEvents="none"
        importantForAccessibility="no"
        style={{
          position: 'absolute', left: 0, top: fy(390), width: screen, height: Math.max(0, height - fy(390)),
          backgroundColor: 'rgba(255,255,255,0.69)',
        }}
      />

      {/* 1341:1761: the mark and "Decade". Gap: #33302D, unbound */}
      <At x={side + 138} y={fy(405.115)} pointerEvents="none">
        <Img name="DecadeMarkPlum" width={19.606} height={19.606} style={{ tintColor: plum }} />
      </At>
      {/* Gap: GT Super Text Medium 25.999/28.983, tracking -1%, drawn at 45 and scaled as the first onboarding's is */}
      <At x={side + 163.147} y={fy(401.2)} pointerEvents="none" style={{ width: 88, height: 29 }}>
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: 220,
            height: 46,
            fontFamily: Fonts.superMedium,
            fontSize: 45,
            letterSpacing: -0.45,
            lineHeight: 46,
            color: plum,
            includeFontPadding: false,
            transformOrigin: 'left top',
            transform: [{ scale: 25.999 / 45 }],
          }}
        >
          Decade
        </Text>
      </At>

      {/* Gap: Reckless Medium 45/51 in #33302D has no text style or content token. Its 352 takes "Personal
          wealth", "advisor for life" and leaves "decisions" by itself; iOS doesn't leave a last line one word
          (it evens them out, as the first onboarding's heading notes), so the lines are set as it sets them */}
      <At x={side + 19} y={fy(443)} pointerEvents="none">
        <GapText
          family="reckless"
          medium
          size={45}
          lineHeight={51}
          color={plum}
          align="center"
          accessibilityRole="header"
          accessibilityLabel={WELCOME_HEADING}
          style={{ width: 352 }}
        >
          {WELCOME_LINES}
        </GapText>
      </At>
      {/* Gap: GT Walsheim Regular 17/23 has no text style here; the colour is content/secondary. Centred on its
          347, with Android's slack shared between its two sides */}
      <At x={side + 21 - SLACK / 2} y={fy(613)} pointerEvents="none">
        <GapText
          family="walsheim"
          size={17}
          lineHeight={23}
          color={ColorScale.contentSecondary}
          align="center"
          style={{ width: 347 + SLACK }}
        >
          Thoughtful wealth management for people who’ve outgrown generic advice.
        </GapText>
      </At>

      {/* 1341:1285 */}
      <At x={side + 23} y={fy(690)}>
        <ConfirmButton title="Agree & Continue" onPress={onAgree} />
      </At>

      {/* 1341:1395: 229 × 21 */}
      <At x={side + 80} y={fy(766)}>
        <PlainButton
          onPress={onTerms}
          hitSlop={12}
          accessibilityLabel="Read the terms and conditions"
          style={{ width: 229, height: 21 }}
        >
          {/* Gap: Rg 15/21 in black 70% has no text style or content token */}
          <At x={0} y={0}>
            <GapText family="walsheim" size={15} lineHeight={21} color="rgba(0,0,0,0.7)" numberOfLines={1}>
              Read the terms and conditions
            </GapText>
          </At>
          <At x={208} y={0}>
            <Img name="OnboardingTermsChevron" width={21} height={21} />
          </At>
        </PlainButton>
      </At>
    </>
  );
}

/** Her picture on the phone is the portrait's drawing, 394 × 400, at its card's 53.34 for 186 */
const PORTRAIT = 53.34 / 186;

/**
 * 1341:1672, 302 × 529.399: the phone the opening draws, a little smaller: its outline, its screen 10.786 in,
 * and her picture at its head
 */
function Phone() {
  return (
    <View style={{ width: 302, height: 529.399 }}>
      <OpenFrame radius={53.03} line={1.798} fill="transparent" />
      <At x={10.786} y={10.786} style={{ width: 280.429, height: 518.613 }}>
        <OpenFrame radius={44.042} line={2.696} fill="#FFFFFF" />
      </At>
      {/* 1341:1676: surface/base on it */}
      <At
        x={13.482}
        y={13.482}
        style={{ width: 275.036, height: 513.22, borderRadius: 41.345, borderCurve: 'continuous', backgroundColor: SCREEN }}
      />
      {/* On its screen under her picture, a conversation with her going on (not in the frame, which has the
          screen bare): the app's own chat at the screen's 280.429 for the app's 390, down to where the page
          comes over the phone */}
      <At x={10.786} y={118}>
        <IntroChat />
      </At>
      {/* 1341:1698: 53.34 × 55.061 */}
      <At x={13.482 + 110.554} y={13.482 + 42.244} style={{ width: 53.34, height: 55.061 }}>
        <Img
          name="MeetAdvisorPortrait"
          width={394 * PORTRAIT}
          height={400 * PORTRAIT}
          style={{ position: 'absolute', left: (53.34 - 394 * PORTRAIT) / 2, top: (55.061 - 400 * PORTRAIT) / 2 }}
        />
      </At>
      {/* (1341:1759, its island, is no longer drawn: the phone has none anywhere in the onboarding) */}
    </View>
  );
}

// MARK: - The conversation on the welcome's phone

/** The phone's screen under the chat: surface/base as the frame has it */
const SCREEN = hex(0xfcfcfa);
/** The phone's screen for the app's 390 */
const CHAT_SCALE = 280.429 / 390;
/** What shows of the screen from where it starts, under her picture, to where the page comes over it */
const CHAT_SHOWING = 326.2 - 118 - 6;
/** That, in the chat's own points */
const CHAT_HEIGHT = CHAT_SHOWING / CHAT_SCALE;
/** Between one bubble and the next, and under the last */
const CHAT_GAP = 14;
/** How much of the way down the chat has faded in from nothing */
const CHAT_FADE = 0.28;
/** The typing bubble: its dots' 8 with 18 over and under them */
const TYPING_HEIGHT = 18 + 8 + 18;
const LANDING = spring(0.5, 0.82);

/** What's asked, and what she says to it */
const SCRIPT: { ask: string; answer: string }[] = [
  { ask: 'Should I keep my SIP going while the market is down?', answer: 'Yes. A dip is when your SIP buys more units for the same amount.' },
  { ask: 'How much should I keep as an emergency fund?', answer: 'About six months of expenses, somewhere you can reach it the same day.' },
  { ask: 'Am I too heavy on small caps?', answer: 'They’re 40% of your equity. I’d bring that nearer 20% over a few months.' },
  { ask: 'Index fund or active fund for large caps?', answer: 'For large caps a low-cost index fund has been hard to beat.' },
  { ask: 'Two of my funds look the same to me.', answer: 'They are: they hold 61% of the same stocks. One of them is enough.' },
  { ask: 'Can I still save tax this year?', answer: 'You have room left under 80C. An ELSS SIP would use it.' },
];

type Line = { id: number; message: ChatMessage };

const say = (id: number, text: string, fromAgent: boolean): Line => ({ id, message: { text, fromAgent } });

/**
 * A conversation about money, going on by itself on the welcome's phone: the app's own chat bubbles
 * (`ChatBubble`, `TypingBubble`) at the phone's scale. A question goes in, she's seen to be typing, her answer
 * comes, and on to the next; the earlier ones go up and fade out under her picture, and after the last it
 * starts again. With Reduce Motion the first question and its answer are simply there.
 *
 * SwiftUI stacks the bubbles and animates where each ends up. Here each is placed from the foot of the chat by
 * the heights of those under it, and goes to its place with the same spring as the one coming in under it.
 */
function IntroChat() {
  const reduceMotion = useReducedMotion();
  const [lines, setLines] = useState<Line[]>(() =>
    reduceMotion ? [say(0, SCRIPT[0].ask, false), say(1, SCRIPT[0].answer, true)] : []);
  const [typing, setTyping] = useState(false);
  /** How tall each bubble's row has been laid out, by its line */
  const [heights, setHeights] = useState<Record<number, number>>({});

  useEffect(() => {
    if (reduceMotion) return;
    let live = true;
    // The last five are kept. (The one dropped is always out of sight by then: the four under it and the
    // spaces between come to more than the chat's height. So it goes without its fade.)
    const add = (line: Line) => setLines((all) => [...all, line].slice(-5));
    void (async () => {
      let said = 0;
      await sleep(0.7);
      while (live) {
        const turn = SCRIPT[(said / 2) % SCRIPT.length];
        add(say(said, turn.ask, false));
        await sleep(0.9);
        if (!live) return;
        setTyping(true);
        await sleep(1.3);
        if (!live) return;
        setTyping(false);
        add(say(said + 1, turn.answer, true));
        said += 2;
        await sleep(2.4);
      }
    })();
    return () => {
      live = false;
    };
  }, [reduceMotion]);

  const measured = (id: number, laid: number) => setHeights((all) => {
    if (all[id] === laid) return all;
    // (only the last few lines are ever asked for)
    const kept: Record<number, number> = { [id]: laid };
    for (const key of Object.keys(all)) {
      const other = Number(key);
      if (other !== id && other > id - 12) kept[other] = all[other];
    }
    return kept;
  });

  // How far up from the foot each bubble stands: over the typing bubble if she's typing, and over every line
  // after it. A line just put in hasn't been measured yet; until it has, the others stay as they are
  const known = lines.every((line) => heights[line.id] !== undefined);
  const rises: (number | null)[] = lines.map(() => null);
  if (known) {
    let rise = typing ? TYPING_HEIGHT + CHAT_GAP : 0;
    for (let i = lines.length - 1; i >= 0; i--) {
      rises[i] = rise;
      rise += heights[lines[i].id] + CHAT_GAP;
    }
  }

  return (
    <View pointerEvents="none" style={{ width: 280.429, height: CHAT_SHOWING }}>
      <View
        style={{
          position: 'absolute', left: 0, top: 0, width: 390, height: CHAT_HEIGHT, overflow: 'hidden',
          transformOrigin: 'left top', transform: [{ scale: CHAT_SCALE }],
          // (with Reduce Motion nothing is seen until the two lines have been measured and placed)
          opacity: reduceMotion && !known ? 0 : 1,
        }}
      >
        {lines.map((line, index) => (
          <ChatRow key={line.id} line={line} rise={rises[index]} moves={!reduceMotion} onHeight={measured} />
        ))}
        <Presence
          show={typing}
          enter={{ scale: 0.8, opacity: 0, motion: LANDING }}
          exit={{ opacity: 0, motion: easeIn(0.12) }}
          style={{ position: 'absolute', left: 0, bottom: CHAT_GAP, width: 390, transformOrigin: 'left bottom' }}
        >
          <TypingBubble width={390} />
        </Presence>
      </View>
      {/* Fading out towards her picture. SwiftUI masks the chat with a gradient; the screen under it is one flat
          colour, so that colour laid over it, fading the other way, comes to the same thing. It keeps to the
          screen's face, clear of the outline either side */}
      <LinearGradient
        colors={[SCREEN, hex(0xfcfcfa, 0)]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{ position: 'absolute', left: 13.482 - 10.786, top: 0, width: 275.036, height: CHAT_SHOWING * CHAT_FADE }}
      />
    </View>
  );
}

/**
 * One line of the chat, a row across its 390: it comes in from its bubble's own corner of the row, a little
 * small and 16 low, and goes up as others come in under it
 */
function ChatRow({ line, rise, moves, onHeight }: {
  line: Line;
  /** How far up from the foot of the chat it stands; `null` while that isn't known, and it stays where it is */
  rise: number | null;
  /** false with Reduce Motion: it's simply there, and in its place */
  moves: boolean;
  onHeight: (id: number, height: number) => void;
}) {
  const up = useSharedValue(0);
  useEffect(() => {
    if (rise === null) return;
    animate(up, rise, moves ? LANDING : instant);
  }, [moves, rise, up]);
  const raised = useAnimatedStyle(() => ({ transform: [{ translateY: -up.value }] }));

  return (
    <Animated.View
      onLayout={(event) => onHeight(line.id, event.nativeEvent.layout.height)}
      style={[{ position: 'absolute', left: 0, bottom: CHAT_GAP, width: 390 }, raised]}
    >
      <Presence
        show
        animateOnMount={moves}
        enter={{ scale: 0.86, opacity: 0, y: 16, motion: LANDING }}
        style={{ transformOrigin: line.message.fromAgent ? 'left bottom' : 'right bottom' }}
      >
        <ChatBubble message={line.message} width={390} />
      </Presence>
    </Animated.View>
  );
}

// MARK: - Cards

/** A card: #FEFEFE, radius/27, Shadow/1 (0 4 100 +12 at 5%; drawn without its spread, as on iOS) */
function Carded({ width, height, children }: { width: number; height: number; children: React.ReactNode }) {
  return (
    <View style={[{ width, height, borderRadius: 27, borderCurve: 'continuous' }, shadow(0.05, 100, 4)]}>
      <View
        style={[
          StyleSheet.absoluteFill,
          // Gap: #FEFEFE, unbound
          { backgroundColor: '#FEFEFE', borderRadius: 27, borderCurve: 'continuous', overflow: 'hidden' },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

/** A 1pt line round a box, inside its edge */
function Outline({ radius, color = LINE }: { radius: number; color?: string }) {
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: radius, borderCurve: 'continuous', borderWidth: 1, borderColor: color }]}
    />
  );
}

// MARK: - Mobile number (1362:6825), 356 × 191

/**
 * The big mobile-number entry (679:23200): digits only, at most 10, with the number pad up as soon as it
 * appears (the first onboarding's `PhoneNumberField`)
 */
function PhoneNumberField({ number, onNumber }: { number: string; onNumber: (number: string) => void }) {
  const field = useRef<TextField>(null);
  // Takes focus as soon as it's on screen, retrying through the card's arrival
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

function MobileCard({ number, onNumber }: { number: string; onNumber: (number: string) => void }) {
  return (
    <Carded width={356} height={191}>
      {/* Gap: GT Walsheim Medium 17/23 on content/primary */}
      <At x={17} y={17} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <GapText family="walsheim" medium size={17} lineHeight={23} color={ColorScale.contentPrimary} numberOfLines={1}>
          Add your mobile number
        </GapText>
      </At>

      {/* 1362:6924 */}
      <At x={13} y={57} style={{ width: 330, height: 117 }}>
        {/* Gap: GT Walsheim Regular 35/48, tracking 7%, has no text style; the colour is content/tertiary */}
        <At x={12} y={11} pointerEvents="none">
          <GapText
            family="walsheim"
            size={35}
            lineHeight={48}
            trackingPercent={7}
            color={ColorScale.contentTertiary}
            numberOfLines={1}
          >
            +91
          </GapText>
        </At>
        <At x={77} y={11}>
          <PhoneNumberField number={number} onNumber={onNumber} />
        </At>
        <At x={0} y={67} pointerEvents="none" style={{ width: 329, height: 1, backgroundColor: LINE }} />
        {/* Gap: Rg 13/17 in #212121 at 47% */}
        <At x={13} y={74} pointerEvents="none">
          <GapText family="walsheim" size={13} lineHeight={17} color={hex(INK, 0.47)} style={{ width: 286 + SLACK }}>
            We will send the confirmation on your mobile to confirm it.
          </GapText>
        </At>
        <Outline radius={17} />
      </At>
    </Carded>
  );
}

// MARK: - One-time password (1362:6996), 356 × 199

/** Gap: GT Walsheim Medium 35/48, tracking 23%, has no text style */
const CODE_TYPE: TextStyle = {
  fontFamily: Fonts.walsheimMedium,
  fontSize: 35,
  lineHeight: 48,
  letterSpacing: 8.05,
  includeFontPadding: false,
};

/**
 * The code as far as it's been typed, three and three: what's in is content/primary, the noughts standing in
 * for the rest are content/disabled, as the frame has all six
 */
function CodeText({ code }: { code: string }) {
  const ink = (typed: boolean) => (typed ? ColorScale.contentPrimary : ColorScale.contentDisabled);
  const part = (from: number) => [from, from + 1, from + 2].map((i) => (
    <Text key={i} style={{ color: ink(i < code.length) }}>{i < code.length ? code[i] : '0'}</Text>
  ));
  return (
    <Text
      allowFontScaling={false}
      numberOfLines={1}
      style={[
        CODE_TYPE,
        {
          width: 330,
          height: 48,
          textAlign: 'center',
          // iOS puts all of a letter's tracking after it, so what it centres has 8.05 of nothing at its end;
          // Android's is the same either side
          transform: [{ translateX: Platform.OS === 'android' ? -8.05 / 2 : 0 }],
        },
      ]}
    >
      {[...part(0), <Text key="dash" style={{ color: ink(code.length > 3) }}>-</Text>, ...part(3)]}
    </Text>
  );
}

/**
 * Takes the one-time code from the number pad (or the "From Messages" suggestion): an invisible field, up to six
 * digits, drawn by the card's "000-000" instead (the first onboarding's `OneTimeCodeField`)
 */
function OneTimeCodeField({ code, onCode }: { code: string; onCode: (code: string) => void }) {
  const field = useRef<TextField>(null);
  // Straight over from the number's field, so the number pad never drops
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
      accessibilityLabel="One time password"
      // (Android draws the digits whatever their colour is set to, so the field itself is see-through)
      style={{ width: 330, height: 67, padding: 0, fontSize: 1, color: 'rgba(0,0,0,0)', backgroundColor: 'transparent', opacity: 0 }}
    />
  );
}

function OtpCard({ number, code, onCode, onChangeNumber }: {
  number: string; code: string; onCode: (code: string) => void; onChangeNumber: () => void;
}) {
  return (
    <Carded width={356} height={199}>
      {/* 1362:7237: the number it went to */}
      <At x={17} y={22} pointerEvents="none">
        <Img name="PhoneGlyph" width={21} height={21} />
      </At>
      {/* Gap: Rg 17/25, tracking 3%, in #212121 at 93% */}
      <At x={41.5} y={20} pointerEvents="none">
        <GapText family="walsheim" size={17} lineHeight={25} trackingPercent={3} color={hex(INK, 0.93)} numberOfLines={1}>
          {number.length === 0 ? '9871167820' : number}
        </GapText>
      </At>

      {/* 1362:7242: 123 × 31, back to the number */}
      <At x={215.5} y={17}>
        <PressScale
          onPress={onChangeNumber}
          accessibilityLabel="Change number"
          style={{ width: 123, height: 31, borderRadius: 15.5, backgroundColor: hex(0xf5f5f5) }}
        >
          {/* Gap: Rg 13/21 in #212121 at 93%, on #F5F5F5 */}
          <At x={7} y={5}>
            <GapText family="walsheim" size={13} lineHeight={21} color={hex(INK, 0.93)} numberOfLines={1}>
              Change number
            </GapText>
          </At>
          <At x={107} y={11}>
            <Img name="EditPencil" width={9} height={9} />
          </At>
        </PressScale>
      </At>

      {/* 1362:7227 */}
      <At x={13} y={75} style={{ width: 330, height: 107 }}>
        <OneTimeCodeField code={code} onCode={onCode} />
        <At x={0} y={11} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <CodeText code={code} />
        </At>
        <At x={1} y={68} pointerEvents="none" style={{ width: 316, height: 1, backgroundColor: LINE }} />
        <At x={89} y={79} pointerEvents="none" style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          {/* Gap: Rg 13/17 in #1DB124 */}
          <GapText family="walsheim" size={13} lineHeight={17} color={hex(0x1db124)} numberOfLines={1}>
            Confirmation OTP sent
          </GapText>
          <Img name="V2OtpSentCheck" width={17} height={17} />
        </At>
        <Outline radius={17} />
      </At>
    </Carded>
  );
}

// MARK: - KYC (1362:7246)

/** One of the details: what it is, 23 high, and its box 36 down, 330 across */
function Field({ name, height, border, combined = true, children }: {
  name: string;
  height: number;
  border?: string;
  /** Read out as one thing. Left off where it's the label of something that is one already. */
  combined?: boolean;
  children: React.ReactNode;
}) {
  return (
    <View accessible={combined} style={{ width: 330, height: 36 + height }}>
      {/* Gap: GT Walsheim Medium 17/23 on content/primary */}
      <At x={0} y={0}>
        <GapText family="walsheim" medium size={17} lineHeight={23} color={ColorScale.contentPrimary} numberOfLines={1}>
          {name}
        </GapText>
      </At>
      <At x={0} y={36} style={{ width: 330, height }}>
        {children}
        <Outline radius={15} color={border} />
      </At>
    </View>
  );
}

/** What's in a box: GT Walsheim Regular 15/21 on content/primary, 15 in and 17 down */
function Value({ children }: { children: string }) {
  return (
    <At x={15} y={17}>
      {/* Gap: GT Walsheim Regular 15/21 has no text style here */}
      <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentPrimary} numberOfLines={1}>
        {children}
      </GapText>
    </At>
  );
}

// MARK: - PAN lookup (the first onboarding's, 44:3351 and 930:10749, in this card)

/** Where the PAN card's box sits in the KYC card (it is `PAN_HEIGHT` tall at the card's 330 across) */
const PAN_TOP = 53;
const GENDER_TOP = PAN_TOP + PAN_HEIGHT + 22;

/**
 * The frame's card (1362:7379), with the PAN card being looked up where its name, PAN and date of birth were;
 * once it's found, Gender comes in under it and the card grows to hold it
 */
function KycCard({ start, found, onFound, gender, onOpenGender }: {
  /** When the KYC card came up (milliseconds, as `Date.now()`) */
  start: number;
  found: boolean;
  onFound: () => void;
  gender: string;
  onOpenGender: () => void;
}) {
  const height = found ? GENDER_TOP + 91 + 17 : PAN_TOP + PAN_HEIGHT + 17;
  const tall = useSharedValue(height);
  useEffect(() => {
    animate(tall, height, easeInOut(0.45));
  }, [height, tall]);
  const grown = useAnimatedStyle(() => ({ height: tall.value }));

  return (
    // A card: #FEFEFE, radius/27, Shadow/1 (0 4 100 +12 at 5%; drawn without its spread, as on iOS)
    <Animated.View style={[{ width: 356, borderRadius: 27, borderCurve: 'continuous' }, shadow(0.05, 100, 4), grown]}>
      <View
        style={[
          StyleSheet.absoluteFill,
          // Gap: #FEFEFE, unbound
          { backgroundColor: '#FEFEFE', borderRadius: 27, borderCurve: 'continuous', overflow: 'hidden' },
        ]}
      >
        {/* Gap: GT Walsheim Medium 17/23 on content/primary, as the frame's field names */}
        <At x={13} y={17} pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <GapText family="walsheim" medium size={17} lineHeight={23} color={ColorScale.contentPrimary} numberOfLines={1}>
            Your PAN card
          </GapText>
        </At>
        <At x={13} y={PAN_TOP}>
          <PanLookup start={start} found={found} onFound={onFound} />
        </At>
        {/* 1362:7429: outlined in border/default, and it opens */}
        <Presence
          show={found}
          enter={{ y: 14, opacity: 0, motion: spring(0.6, 0.84, 0.15) }}
          style={{ position: 'absolute', left: 13, top: GENDER_TOP }}
        >
          <PlainButton onPress={onOpenGender} accessibilityLabel="Gender" accessibilityValue={{ text: gender }}>
            <Field name="Gender" height={55} border={ColorScale.borderDefault} combined={false}>
              <Value>{gender}</Value>
              <At x={292} y={15}>
                <Img name="GenderChevron" width={25} height={25} />
              </At>
            </Field>
          </PlainButton>
        </Presence>
      </View>
    </Animated.View>
  );
}

const GENDERS = ['Female', 'Male', 'Other'];
const MENU_WIDTH = 200;
const MENU_ROW = 48;
const MENU_PAD = 8;
const MENU_HEIGHT = MENU_PAD * 2 + MENU_ROW * GENDERS.length;

/**
 * The gender's choices. On iOS they're the system's own pop-up menu from the field; Android has none to hand
 * a view, so this is one drawn as Android's are: a small sheet of rows over the field that opened it, each
 * with its ripple, in the page's own type
 */
function GenderMenu({ gender, onPick }: { gender: string; onPick: (option: string) => void }) {
  return (
    <View
      accessibilityRole="menu"
      style={[{ width: MENU_WIDTH, height: MENU_HEIGHT, borderRadius: 15, borderCurve: 'continuous' }, shadow(0.11, 84, 2)]}
    >
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: '#FFFFFF', borderRadius: 15, borderCurve: 'continuous', overflow: 'hidden', paddingVertical: MENU_PAD },
        ]}
      >
        {GENDERS.map((option) => (
          <Pressable
            key={option}
            onPress={() => onPick(option)}
            android_ripple={{ color: 'rgba(0,0,0,0.08)' }}
            accessibilityRole="menuitem"
            accessibilityState={{ selected: gender === option }}
            style={{ height: MENU_ROW, justifyContent: 'center', paddingHorizontal: 15 }}
          >
            <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentPrimary} numberOfLines={1}>
              {option}
            </GapText>
          </Pressable>
        ))}
      </View>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: 15, borderCurve: 'continuous', borderWidth: 0.7, borderColor: ColorScale.borderSubtle },
        ]}
      />
    </View>
  );
}
