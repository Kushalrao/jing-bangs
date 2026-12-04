import { BlurMask, Canvas, Rect } from '@shopify/react-native-skia';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useRef, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, ScrollView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { AppUser, DsText, GapText, hex, Haptics, Img, RadiusTokens, SpacingScale, springConfig } from '../ds';
import { CHAT_PREVIEWS, ChatRow } from '../home/parts';
import { QUICK_SEARCH_THRESHOLD, QuickSearchOverlay } from '../home/QuickSearch';
import { advisoryCard, Askable } from '../mutualfunds/AdvisorBar';
import { dsShadow, titleInk } from '../mutualfunds/parts';
import { useAppShell } from './AppShell';
import { APP_FIELD_RISE, footScrollOf } from './AppTabs';

// iOS `AppHome.swift`: `AppHomePage`, `PageTopRule`, `HomeInvestmentCard`, `HomeGround`.

/** The frame's status bar is 44 tall: what is under it is that far under the phone's own */
export const FRAME_TOP = 44;
const GROUND = hex(0xfcfcfc); // Gap: #FCFCFC, the page's ground, is unbound
const BEHIND = hex(0xe4e3df); // Gap: #E4E3DF, behind the page while search is up, is unbound
const HEAD_INK = hex(0x33302d); // Gap: #33302D, "You’re doing great", is unbound
const CHATS_INK = '#000000'; // Gap: #000000, "Recent chats", is unbound

const SETTLE_SCALE = 0.9;
const SETTLE_TOP = 96;
/** Opening and closing search: `.timingCurve(0.3, 0, 0.2, 1)` */
const SEARCH_CURVE = Easing.bezier(0.3, 0, 0.2, 1);
/** A short pull let go springs back (made here: a worklet cannot build it) */
const PULL_BACK = springConfig(0.45, 1);

/** How far the content eases back while being pulled */
const pullScale = (pull: number) => {
  'worklet';
  return 1 - 0.06 * Math.min(1, pull / QUICK_SEARCH_THRESHOLD);
};

/**
 * How far a scroll view's content follows a finger dragging it past its top: iOS's rubber band, which gives less
 * and less the further it goes, against the height of the view
 */
const rubberBand = (distance: number, dimension: number) => {
  'worklet';
  return (1 - 1 / ((distance * 0.55) / dimension + 1)) * dimension;
};

/**
 * The app's homepage, the first of its tabs (iOS `AppHomePage`; Figma `rN4tByoQwh7z7cbpkByZjC`, "App architecture",
 * node 42:2772): on a warm ground that pales down the page, "Hello" and who the app is talking to, with a chevron (a
 * tap on the two pushes the profile in); "You’re doing great"; two cards, "Your investment", each with a line and a
 * "Continue" pill; and "Recent chats", the chats as the Chats page has them (`ChatRow`).
 *
 * The frame's cards are the same card twice, with nothing drawn in the 105 before their words, and are built so.
 * "Continue" does nothing yet: no frame says what it opens. Each card can be held to lift it out with questions and
 * swiped right to send it to the advisor (`Askable`).
 *
 * A black rule runs across the top of the page, 15 under the status bar (`PageTopRule`, 42:2860), and goes up with
 * the page. Not taken from the frame: an empty white card 1421 down, far under the chats (42:2856).
 *
 * A pull down past the top opens search, as on the homepage before this one (`QuickSearchOverlay`). Scrolled down,
 * the foot over the page draws in to the chosen tab and the advisor's field beside it, and scrolled back up it opens
 * again (`AppFoot`), which the owner asked for.
 */
export function AppHomePage({ onOpenFund = () => {} }: { onOpenFund?: () => void }) {
  const { openProfile, footScrolled } = useAppShell();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [size, setSize] = useState({ width: window.width, height: window.height });
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };

  // Pull-down search: how far the page is pulled past the top, and whether search is open. Opening and closing
  // search is one eased move from wherever the page was let go: on release the content is held where it is and keeps
  // its pulled-back scale; the page then eases from there to its spot behind the search, and back again when search
  // closes. Android's scroll view stops at its top rather than giving past it, so the pull is followed by a drag
  // watching alongside the scroll (as `HomeV5` does).
  const pull = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const startScroll = useSharedValue(0);
  const pastThreshold = useSharedValue(false);
  const [searching, setSearching] = useState(false);
  const searchingNow = useSharedValue(false);
  const heldScale = useRef(1);
  const hold = useRef(0);
  const pageScale = useSharedValue(1);
  const pageShift = useSharedValue(0);
  const pageCorner = useSharedValue(0);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const openSearch = (pulled: number) => {
    if (searchingNow.value) return;
    Haptics.lift();
    // Freeze the page exactly where it was let go, so nothing springs back first
    heldScale.current = pullScale(pulled);
    hold.current = pulled;
    searchingNow.value = true;
    setSearching(true);
    // Then one eased move to its spot behind the search: content top at `SETTLE_TOP`, overall scale `SETTLE_SCALE`
    const scale = SETTLE_SCALE / heldScale.current;
    const timing = { duration: 600, easing: SEARCH_CURVE };
    pageScale.value = withTiming(scale, timing);
    pageShift.value = withTiming(SETTLE_TOP - hold.current * scale, timing);
    pageCorner.value = withTiming(44, timing);
  };

  const closeSearch = () => {
    // Ease back to exactly the resting layout (content at the top, full size)...
    const scale = 1 / heldScale.current;
    const timing = { duration: 500, easing: SEARCH_CURVE };
    const settled = () => {
      // ...then swap the held state for the real one, which looks identical
      pull.value = 0;
      pageScale.value = 1;
      pageShift.value = 0;
      hold.current = 0;
      heldScale.current = 1;
      scroller.current?.scrollTo({ y: 0, animated: false });
      searchingNow.value = false;
      setSearching(false);
    };
    pageScale.value = withTiming(scale, timing, (finished) => {
      'worklet';
      if (finished) scheduleOnRN(settled);
    });
    pageShift.value = withTiming(-hold.current * scale, timing);
    pageCorner.value = withTiming(0, timing);
  };

  const crossed = () => Haptics.thresholdCrossed();
  const viewport = size.height;
  const drag = usePanGesture({
    enabled: !searching,
    activeOffsetY: 6,
    failOffsetX: [-24, 24],
    onBegin: () => {
      'worklet';
      startScroll.value = scrollY.value;
    },
    onUpdate: (event) => {
      'worklet';
      if (searchingNow.value) return;
      const past = Math.max(0, event.translationY - startScroll.value);
      pull.value = scrollY.value <= 0.5 ? rubberBand(past, viewport) : 0;
      const beyond = pull.value > QUICK_SEARCH_THRESHOLD;
      if (beyond !== pastThreshold.value) {
        pastThreshold.value = beyond;
        if (beyond) scheduleOnRN(crossed);
      }
    },
    onFinalize: () => {
      'worklet';
      if (searchingNow.value) return;
      if (pastThreshold.value) {
        pastThreshold.value = false;
        scheduleOnRN(openSearch, pull.value);
      } else {
        pull.value = withSpring(0, PULL_BACK);
      }
    },
  });

  // While pulling, the content eases back a touch, scaled about its top
  const content = useAnimatedStyle(() => ({
    transform: [{ translateY: pull.value }, { scale: pullScale(pull.value) }],
  }));
  // Once search is open the page sits lower and further back
  const page = useAnimatedStyle(() => ({
    borderRadius: pageCorner.value,
    transform: [{ translateY: pageShift.value }, { scale: pageScale.value }],
  }));

  const greeting = `Hello ${AppUser.name}`;

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: BEHIND }]} onLayout={onLayout}>
      <Animated.View
        pointerEvents={searching ? 'none' : 'auto'}
        style={[StyleSheet.absoluteFill, { backgroundColor: GROUND, overflow: 'hidden', transformOrigin: ['50%', 0, 0] }, page]}
      >
        <GestureDetector gesture={drag}>
          <View style={StyleSheet.absoluteFill}>
            <ScrollView
              ref={scroller}
              simultaneousWith={drag}
              showsVerticalScrollIndicator={false}
              overScrollMode="never"
              scrollEventThrottle={16}
              onScroll={(event) => {
                scrollY.value = event.nativeEvent.contentOffset.y;
                if (!searching) footScrolled(footScrollOf(event));
              }}
            >
              <Animated.View
                style={[
                  {
                    width: size.width, transformOrigin: ['50%', 0, 0],
                    // 44:5048 is 81 down the frame, 37 under its status bar. Gap: 37 under the status bar, no spacing token
                    paddingTop: insets.top + 37,
                    // Room under the last chat for the advisor's field and the bar of tabs. Gap: clear of the foot
                    paddingBottom: APP_FIELD_RISE + 40,
                  },
                  content,
                ]}
              >
                <HomeGround shift={insets.top - FRAME_TOP} />

                {/* 44:5048: "Hello Arindam" in the frame, H3, and a chevron 7 after it, 8.9 under its top. Here it is
                    who the app is talking to (`AppUser`). The two are the way to the profile */}
                <Pressable
                  onPress={() => {
                    Haptics.tap();
                    openProfile();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={greeting}
                  accessibilityHint="Opens your profile"
                  // The tap target is 44 tall, around the 35
                  hitSlop={{ top: 4.5, bottom: 4.5 }}
                  style={{ alignSelf: 'flex-start', marginLeft: SpacingScale.spaceXl, flexDirection: 'row', alignItems: 'flex-start', gap: 7.133 }}
                >
                  {/* H3 is on a 39 pt line; the frame's is 35 */}
                  <View style={{ height: 35, justifyContent: 'center' }}>
                    <DsText variant="h3" numberOfLines={1}>{greeting}</DsText>
                  </View>
                  {/* Gap: the chevron is 8.9 under the words' top, no spacing token */}
                  <Img name="HomeGreetingChevron" style={{ marginTop: 8.851 }} />
                </Pressable>

                {/* 44:5051: H1, in the unbound #33302D. The frame's Merriweather breaks after "doing" in its 352; the
                    app's Reckless is narrower, and is broken there too */}
                <GapText
                  family="reckless"
                  size={45}
                  lineHeight={49}
                  color={HEAD_INK}
                  accessibilityRole="header"
                  accessibilityLabel="You’re doing great"
                  style={{ marginLeft: SpacingScale.spaceXl, marginTop: SpacingScale.spaceMdLg }}
                >
                  {'You’re doing\ngreat'}
                </GapText>

                {/* 42:2864: the two cards, 13 apart, 36 under the words. Gap: 36, no spacing token */}
                <View style={{ gap: SpacingScale.spaceMdLg, paddingHorizontal: SpacingScale.spaceLg, marginTop: 36 }}>
                  {[0, 1].map((place) => (
                    <Askable key={place} context={advisoryCard({ homeInvestment: place }, () => <HomeInvestmentCard />)}>
                      <HomeInvestmentCard />
                    </Askable>
                  ))}
                </View>

                {/* 42:2876. Gap: GT Walsheim Md 23/29 (H4's size on a 29 pt line) has no text style */}
                <GapText
                  family="walsheim"
                  medium
                  size={23}
                  lineHeight={29}
                  color={CHATS_INK}
                  numberOfLines={1}
                  accessibilityRole="header"
                  style={{ marginLeft: SpacingScale.spaceLg, marginTop: SpacingScale.spaceXl }}
                >
                  Recent chats
                </GapText>
                {/* 42:2877: the chats, 5 apart, 17 under their heading. Gap: 5 and 17, no spacing tokens */}
                <View style={{ gap: 5, paddingHorizontal: SpacingScale.spaceLg, marginTop: 17 }}>
                  {CHAT_PREVIEWS.map((chat) => <ChatRow key={chat.id} chat={chat} width={null} onPress={onOpenFund} />)}
                </View>

                <PageTopRule />
              </Animated.View>
            </ScrollView>
          </View>
        </GestureDetector>
      </Animated.View>

      {searching && <QuickSearchOverlay onClose={closeSearch} />}
    </View>
  );
}

/** The rule's thickness, and how far under the status bar its middle is */
const RULE_THICK = 1.071;
const RULE_DOWN = 59.286 - FRAME_TOP;

/**
 * 55:5222 (and the homepage's 42:2860): the rule across the top of a page under the app's tabs (iOS `PageTopRule`):
 * black, 1.07 thick, 11.8 in from the screen's sides, its middle 59.3 down the frame, which is 15.3 under the frame's
 * status bar. The owner asked for it to be kept: it had been left out as the rule of the card the frames' top was
 * made from. It is part of the page, and goes up with it: put it in the page's content, whose top is the screen's.
 */
export function PageTopRule() {
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={{
        // Gap: #000000, the rule, is unbound; 11.8 in from the screen's sides, no spacing token
        position: 'absolute', left: 11.786, right: 11.786, top: insets.top + RULE_DOWN - RULE_THICK / 2,
        height: RULE_THICK, backgroundColor: '#000000',
      }}
    />
  );
}

/** The card's line, which the Portfolio tab's cards have too */
export const HOME_INVESTMENT_LINE = 'Your accounts look in control this morning. Savings are on track, your investments are doing their job quietly.';
const LINE_INK = 'rgba(0,0,0,0.71)'; // Gap: black 71%, the card's line, is unbound
/** The pill, in the switch card's #1F1513 (iOS `FundSwitchAdvice.pill`) */
const PILL = hex(0x1f1513); // Gap: #1F1513, the pill, is unbound

/**
 * 42:2865: a card of the homepage's (iOS `HomeInvestmentCard`), 222 tall, white with Shadow/1 and no edge. Its words
 * start 105 in, with nothing drawn before them: "Your investment" (H5 in the unbound #212121), a line 232 across, and
 * a "Continue" pill, 117 × 49, 20 under the line's four rows
 */
export function HomeInvestmentCard() {
  return (
    <View style={[{ height: 222, borderRadius: RadiusTokens.radius23, backgroundColor: '#FFFFFF' }, dsShadow('shadow1')]}>
      {/* Gap: the words start 105 in, 17 over the title, no spacing tokens */}
      <View style={{ paddingLeft: 105, paddingTop: 17, alignItems: 'flex-start' }}>
        {/* Gap: H5's type in the unbound #212121 */}
        <GapText family="walsheim" medium size={19} lineHeight={27} color={titleInk} numberOfLines={1} accessibilityRole="header">
          Your investment
        </GapText>
        {/* Gap: Outfit Regular 15/21 in the frame (P4 on a 21 pt line); GT Walsheim here. 5 under the title. The
            block is 2 wider than the frame's 232, for Android's slightly wider setting */}
        <View style={{ height: 84, marginTop: 5 }}>
          <GapText family="walsheim" size={15} lineHeight={21} color={LINE_INK} style={{ width: 234 }}>
            {HOME_INVESTMENT_LINE}
          </GapText>
        </View>
        {/* 42:2868: the pill, in the switch card's #1F1513, with Shadow/1. Gap: 20 under the line */}
        <Pressable
          onPress={() => Haptics.tap()}
          accessibilityRole="button"
          accessibilityLabel="Continue"
          style={[{ marginTop: 20, width: 117, height: 49, borderRadius: 24.5, backgroundColor: PILL, alignItems: 'center', justifyContent: 'center' }, dsShadow('shadow1')]}
        >
          <DsText variant="h6" color="contentOnColor" numberOfLines={1}>Continue</DsText>
        </Pressable>
      </View>
    </View>
  );
}

/** How far down the frame the ground reaches the page's own #FCFCFC */
const GROUND_TALL = 1130;
/** The colour down the frame's side, by how far down. Gap: the ground's colours are unbound */
const GROUND_STOPS: [number, number][] = [
  [0, 0xfcf0e5], [200, 0xfcf0e5], [300, 0xf7ebdd], [420, 0xf5efe5], [520, 0xf4f2ee], [600, 0xeeefec],
  [700, 0xededec], [900, 0xf8f8f8], [1130, 0xfcfcfc],
];
const GROUND_TOP = hex(0xfcf0e5); // Gap: #FCF0E5, the top's ground, is unbound
const GROUND_LIGHT = hex(0xfdf4d7); // Gap: #FDF4D7, the light on it, is unbound
/** 42:2859: 330 × 240, 93 down, blurred by 152 (SwiftUI's 75.9) */
const LIGHT = { width: 330, height: 240, down: 93.214, blur: 75.9 };

/**
 * The homepage's ground, which scrolls with the page (iOS `HomeGround`): the frame's top (42:2858, #FCF0E5 with a
 * soft #FDF4D7 light in its middle), which a blurred wash (42:2862) carries into the page's pale ground, itself faint
 * blurs of colour under white (42:2850 … 42:2854). The frame builds it from blurs of what is behind them, which
 * cannot be drawn here as they are: these are the colours the frame's picture has down its side, at the frame's
 * heights. `shift` is how much lower the page starts than the frame's does, for a taller status bar.
 */
function HomeGround({ shift }: { shift: number }) {
  const width = useWindowDimensions().width;
  const whole = GROUND_TALL + shift;
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0, top: 0, width }}>
      {/* Pulled down, the page has the top's colour over it */}
      <View style={{ position: 'absolute', left: 0, top: -799, width, height: 800, backgroundColor: GROUND_TOP }} />
      <View style={{ width, height: whole, overflow: 'hidden' }}>
        <LinearGradient
          colors={GROUND_STOPS.map(([, hue]) => hex(hue)) as [string, string, ...string[]]}
          locations={GROUND_STOPS.map(([down]) => (down + shift) / whole) as [number, number, ...number[]]}
          style={StyleSheet.absoluteFill}
        />
        <Canvas style={StyleSheet.absoluteFill}>
          <Rect
            x={(width - LIGHT.width) / 2}
            y={LIGHT.down + shift}
            width={LIGHT.width}
            height={LIGHT.height}
            color={GROUND_LIGHT}
          >
            <BlurMask blur={LIGHT.blur} style="normal" />
          </Rect>
        </Canvas>
      </View>
    </View>
  );
}
