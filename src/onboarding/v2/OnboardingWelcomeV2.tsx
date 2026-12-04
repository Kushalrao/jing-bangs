import {
  Blur, Canvas, Fill, Group, Image as SkiaImage, LinearGradient as SkiaLinearGradient, makeImageFromView, Mask, Rect,
  SkImage, vec,
} from '@shopify/react-native-skia';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  SharedValue, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  animate, AppUser, At, ColorScale, DsText, easeIn, easeInOut, easeOut, Edge, GapText, Haptics, Img, instant,
  Presence, PressScale, sleep, spring, Swap,
} from '../../ds';
import { Compare, CompareLayer, CompareTabs, REVEAL, SPLIT_REST, useFocusBlur } from './CompareLayer';
import { ConfirmButton } from './ConfirmButton';
import { DawnBackground } from './DawnBackground';
import { NoticingPhone } from './FindingsTurn';
import {
  advicePrompts, ComplexityCard, EmbeddedChat, MFCentralImportSheet, MSFTChartCard, OnboardingV2HoldWidget,
  OnboardingV2LevelsWidget, OnboardingV2SwipeWidget, Topic,
} from './parts';
import {
  AdvisorFlight, ARROWS, AskPill, DoneTick, DrawnArrow, FLIGHT, InputRing, Keyboard, OpenFrame, Portrait,
  PROMISE_SCALE, PromiseCard, PROMISES, PromptCard, ScreenFace, useSprung, WASHES, WORDS,
} from './pieces';
import { RESEARCH_RUN_DURATION, ResearchRun } from './ResearchRun';
import { TurningBook } from './TurningBook';
import { World, WorldBefore } from './WorldBefore';

/** The frames, in the order they're gone through (`access` is no longer gone through; it stays in the list) */
export enum Stage { welcome, simplest, research, meet, access, typing, topics, chat, simple, usage, hold, swipe, levels, connect }

/** Nothing over the keyboard frame */
const HEADINGS: Record<Stage, string | null> = {
  [Stage.welcome]: 'Welcome to new standard of wealth advisory',
  [Stage.simplest]: 'Proactive, so you don’t miss',
  [Stage.research]: 'Analysis backed by research',
  [Stage.meet]: 'Meet your personal advisor',
  [Stage.access]: 'Access your advisor anytime',
  [Stage.typing]: null,
  [Stage.topics]: 'Tell your advisor to research on a topic',
  [Stage.chat]: null,
  // 1519:11056 beside the report (iOS has "Wealth simplified for you" where the simple report is alone,
  // `-reportSimple`, which isn't part of this)
  [Stage.simple]: 'We do the work so you don’t have to',
  [Stage.usage]: 'Lets see how to use the app',
  [Stage.hold]: 'Hold any widget to get curious',
  [Stage.swipe]: 'Swipe and get specific',
  [Stage.levels]: 'Adjust to what feels comfortable',
  [Stage.connect]: 'All set! Connect your portfolio & get insights',
};

/** The heading as the frame breaks it, where that isn't where it would break by itself */
const HEADING_LINES: Partial<Record<Stage, string>> = {
  [Stage.access]: 'Access your advisor\nanytime',
  [Stage.hold]: 'Hold any widget\nto get curious',
  [Stage.levels]: 'Adjust to what\nfeels comfortable',
  [Stage.simple]: 'We do the work so\nyou don’t have to',
  [Stage.simplest]: 'Proactive, so you\ndon’t miss',
  [Stage.research]: 'Analysis backed\nby research',
  [Stage.usage]: 'Lets see how to use\nthe app',
};

/** Where the heading's top sits on the frame */
function headingTop(stage: Stage): number {
  switch (stage) {
    case Stage.welcome: case Stage.simplest: case Stage.research: return 120;
    // 1362:8052: in the middle of the page
    case Stage.usage: return 381;
    case Stage.meet: return 106;
    case Stage.simple: return 100;
    case Stage.connect: return 274;
    case Stage.topics: return 109;
    default: return 104;
  }
}

/** Where the advisor's phone stands (1249:6253, 1251:6731, 1277:16355, 1251:12128) */
function deviceTop(stage: Stage): number {
  switch (stage) {
    case Stage.typing: return 189;
    case Stage.topics: return 239;
    case Stage.chat: return 269;
    // 1519:10721: under the two tabs
    case Stage.simple: return 279;
    // (and where it's left from, on the last frame)
    case Stage.usage: case Stage.hold: case Stage.swipe: case Stage.levels: case Stage.connect: return 217;
    default: return 30;
  }
}

/** How far down the page's own colour is laid over the phone's head (1251:6329, 1251:6435, 1251:12073) */
function veilHeight(stage: Stage): number {
  switch (stage) {
    case Stage.access: return 476;
    case Stage.chat: return 325;
    default: return 377;
  }
}

/**
 * What every prompt on the phone asks (the frame's stand-in), as the chat's topic: what's sent, the agent's reply
 * to it, and what its research plan is called. The research and the report are the equity one's.
 */
const ASKED: Topic = {
  title: 'How mutual funds performed in the last 6 months?',
  reply: 'Good place to start. I’ll compare the last six months of returns across equity fund categories, see which held up and which slipped, and what that tells us.',
  plan: 'Mutual funds, the last 6 months',
  short: 'Mutual funds performance',
};
/** The chat on the phone is the app's own at this scale: its card, 368 across, is 283 there (1251:12227) */
const CHAT_SCALE = 283.0 / 368;
/** and it all goes this many times faster than in the first onboarding: the messages, the research, the report.
 *  It isn't seen until its report is up, which has to be within the time `ResearchRun` takes. */
const CHAT_PACE = 40;
/** Beside its simple version the report is a little larger: 294.4 across (1249:5010), its top 47.2 down the phone */
const REPORT_SCALE = 0.8;
/** How long the report is left on the phone, all of it, once it has landed, before the tabs change over */
const RESEARCH_REST = 0.9;
/** The heading once the line's been dragged all the way left */
const SIMPLIFIED_HEADING = 'Decades of research, simplified for you';
/** With a gesture done and what it brings up there to see, how long that's left before it goes on by itself */
const GESTURE_REST = 0.6;

const PHONE_TOP = 274;
/** From one card's top on the phone to the next's: a card's 269 and the 13 between */
const SHELF_PITCH = 282;
/** For the reading levels after the swipe: how far down the screen their card sits (higher than the widgets before
 *  it, so its slider is clear of Continue), and how far the swipe's chart goes up to make way for it */
const LEVELS_TOP = 138;
const LEVELS_PITCH = 340;
/** How long the ground takes to flow up over the screen before it (the first onboarding's own) */
export const FLOW_DURATION = 2.0;
/** How far the pill and the keyboard go down to leave the screen */
const TYPING_DROP = 330;
/** With none of the phone to see, only its pill and its keyboard, how much larger than on the phone they're drawn:
 *  the pill's 272 is 354.113 on the page */
const LONE_ZOOM = 354.113 / 272;

const MOVE = spring(0.6, 0.84);
const move = (delay: number) => spring(0.6, 0.84, delay);

/** What points something out comes in last, once what it points at has settled: the words, */
const POINTER: { enter: Edge; exit: Edge } = {
  enter: { y: 8, opacity: 0, blur: 6, motion: easeOut(0.5, 0.6) },
  exit: { opacity: 0, motion: easeIn(0.2) },
};
/** and then the line from them, which draws itself (`DrawnArrow`) and only fades when it goes */
const DRAWN: { exit: Edge } = { exit: { opacity: 0, motion: easeIn(0.2) } };
/** A widget arriving on the phone once it's there, and going as the next frame's comes */
const WIDGET: { enter: Edge } = {
  enter: { scale: 0.94, opacity: 0, motion: spring(0.6, 0.84, 0.35) },
};
/** Continue, once a frame's own thing has been done: up from a little below */
const RISING: { enter: Edge; exit: Edge } = {
  enter: { y: 30, opacity: 0, motion: MOVE },
  exit: { y: 30, opacity: 0, motion: MOVE },
};

/** What can be asked once the funds are connected (1277:19218 onwards; the frame repeats one stand-in). These
 *  are the first onboarding's own prompts for personal advice. */
const PERSONAL = advicePrompts.slice(0, 3);

export type OnboardingWelcomeV2Props = {
  onContinue: () => void;
  /** Opens on this frame, 0 to 13 (the iOS prototype's `-onboardingV2Stage N`) */
  startStage?: Stage;
};

/**
 * The second onboarding's opening, right after its intro: frames of 390 × 840 on one ground.
 *
 * A Continue apart, three of welcome:
 * - "Welcome to new standard of wealth advisory" (1267:12910): under the status bar's rule, "Hello" and the name,
 *   the heading, what the advisory promises on four cards, two by two between the margins, and Continue.
 * - "Proactive, so you don’t miss" (1251:12475, its phone 1341:2551) and "Analysis backed by research"
 *   (1267:15806). On the first, the heading over a phone that stands up out of the foot of the screen, with what
 *   the advisor has noticed by itself told on it one at a time. On the second there's no phone: a book on the
 *   page, drawn as the report's cube is, its pages blank and turning.
 *
 * Then the advisor:
 * - First (1341:2567) what there is to ask about, fund houses' and companies' marks and questions about them,
 *   comes at the screen and goes away into it, one thing after another; she comes in over all of it, larger than
 *   the screen, and down to her size.
 * - "Meet your personal advisor" (1362:5808): her portrait, "Hello" and the name under it, and at the foot of the
 *   page the "Ask your advisor" pill, with "Tap to try!" pointing at it. (The pill is the phone's own, the phone
 *   drawn larger and none of it shown but the pill.)
 * - Tapped (1362:6195), a tick stands where the heading was, and the pill rides up over a keyboard, both still on
 *   the page; after a beat they go down, and it's the phone, at its size and in its place:
 * - "Tell your advisor to research on a topic" (1251:7096): the phone with prompts in two columns, and "Select
 *   any topic" pointing at them.
 * - Picked, a tick stands where the heading was, at once, and the phone shows what the advisor goes through
 *   (1354:3723): its plan, what it gathered, the counts and the sites it read, one under another, only the top one
 *   clear and the rest lost in a blur that deepens down the screen. Under it the first onboarding's chat itself,
 *   already asked that, has run to its report at many times its pace, unseen.
 * - When that has had its time, "We do the work so you don’t have to" (1519:10715; before it, "Wealth simplified
 *   for you", 1249:4944): two tabs come in under the heading, "Research" and "What you read", and the phone
 *   settles under them; as it does the report is there out of focus and comes clear from the top down. It's left
 *   like that, all of it, "Research" the chosen tab. Then the tabs change over, and a line comes in across its
 *   screen from the right by its handle (1519:11049), the report to its left and the same thing put simply to its
 *   right (1277:18139), and comes to rest with three quarters of the screen simple, what's left of the report out
 *   of focus. The line is dragged either way by its handle, and the tab that's chosen is whichever side has more
 *   of the screen; a tab tapped takes the line to its place. Dragged all the way left, the heading becomes
 *   "Decades of research, simplified for you".
 * - "Lets see how to use the app" (1362:7957): those words alone in the middle of the page, with no phone, for a
 *   couple of seconds, and on by itself.
 * - "Hold any widget to get curious" (1249:2716) and "Swipe and get specific" (1251:6920): a widget on the phone's
 *   screen, under her picture, for the first onboarding's hold and then its swipe. Neither has a Continue: done, a
 *   tick stands where the heading was, and a moment after what it brought up it goes on by itself.
 * - "Adjust to what feels comfortable": after the swipe and on the phone the same way, the first onboarding's
 *   reading-level card and its slider (792:13117), the chart gone up to the place above it. This one has a Continue.
 * - Last, "All set! Connect your portfolio & get insights" (1251:12800): her picture and the name again, the
 *   heading, three things that can be asked once the funds are in, and "Connect mutual funds", which brings up how
 *   they're brought in through MFCentral (the first onboarding's sheet for it). Going on from that ends the
 *   onboarding.
 *
 * It arrives as the first onboarding's welcome does: its ground flows up over the screen before it, what's on it
 * settles in, and Continue comes up once that's been read. Between frames the ground and the rule stay where they
 * are; the words change over, and what's under them goes and comes.
 */
export function OnboardingWelcomeV2({ onContinue, startStage = Stage.welcome }: OnboardingWelcomeV2Props) {
  const window = useWindowDimensions();
  const [size, setSize] = useState({ width: window.width, height: window.height });
  /** The status bar's height; the frames' 44 of it is the device's own */
  const top = useSafeAreaInsets().top;
  const reduceMotion = useReducedMotion();

  // Laid out on the frame's 390, centred on the screen
  const screen = size.width;
  const side = (screen - 390) / 2;
  /** A frame's y, on this screen */
  const fy = (y: number) => y - 44 + top;

  /** How far up the ground has flowed, 0 to 1 */
  const flow = useSharedValue(0);
  const shown = useSharedValue(0);
  const buttonShown = useSharedValue(0);
  const [buttonLive, setButtonLive] = useState(false);
  const [stage, setStage] = useState(startStage);
  const stageRef = useRef(stage);
  stageRef.current = stage;

  /** The line between the report and its simple version. Where it stands is a shared value, so dragging the line
   *  redraws the line and what it uncovers and nothing else */
  const split = useSharedValue(1);
  const leads = useSharedValue(1);
  const compareShown = useSharedValue(0);
  const focusing = useSharedValue(0);
  const compare = useMemo<Compare>(
    () => ({ split, leads, shown: compareShown, focusing }),
    [split, leads, compareShown, focusing],
  );
  /** A finger has been on the line: it's no longer shown how it moves */
  const touched = useRef(false);
  /** The line's been dragged all the way left, to nothing but the simple version: the heading says so */
  const [simplifiedLeft, setSimplifiedLeft] = useState(false);
  /** Continue has come up */
  const [controlsShown, setControlsShown] = useState(false);
  /** The frame's gesture, the hold or the swipe, has been done */
  const [gestureDone, setGestureDone] = useState(false);
  /** The hold's been done and seen: its widget is going back to its place, and the next frame follows */
  const [holdLeaving, setHoldLeaving] = useState(false);
  /** The chat on the phone, unseen, has its report up */
  const chatReported = useRef(false);
  /** and what she went through for it has been shown: the report is what's on the phone now */
  const [reportShown, setReportShown] = useState(startStage > Stage.chat);
  /** How far down the phone's screen the report is clear, as it's shown: it comes out of a blur from the top, as
   *  what she went through did, and much faster */
  const reportFront = useSharedValue(0);
  /** and it's clear all the way down: the blurred one over it is done with */
  const [reportCleared, setReportCleared] = useState(startStage > Stage.chat);
  /** The report as it stood when it came up, to be drawn out of focus over itself */
  const [haze, setHaze] = useState<SkImage | null>(null);
  const chatShot = useRef<React.ComponentRef<typeof View>>(null);
  /** Before she's met: she has come in over what was going away (`WorldBefore`), down to her size */
  const [advisorIn, setAdvisorIn] = useState(false);
  /** What was going away has been taken in under her */
  const [worldGone, setWorldGone] = useState(false);
  /** and she's there to be met: the heading, her name and her pill */
  const [met, setMet] = useState(false);
  /** "We will import mutual funds via MFCentral" is up, from the last frame's button */
  const [mfCentralUp, setMfCentralUp] = useState(false);

  /** On to the next frame, tapped for or not; and after the last, on with the onboarding */
  const advance = useCallback(() => {
    // (from meeting her it's straight to her pill tried: the frame between, with the pill on a phone, is no
    // longer part of it)
    const following = stageRef.current + (stageRef.current === Stage.meet ? 2 : 1);
    if (following > Stage.connect) return onContinue();
    stageRef.current = following;
    setStage(following);
    setGestureDone(false);
    setHoldLeaving(false);
  }, [onContinue]);

  /** Continue, the pill, or a prompt has been tapped */
  const next = useCallback(() => {
    Haptics.tap();
    advance();
  }, [advance]);

  // MARK: Arrival

  // As the first welcome arrives: the ground flows up, what's on it comes in, and after a beat to read, Continue
  useEffect(() => {
    let live = true;
    (async () => {
      animate(flow, 1, easeInOut(FLOW_DURATION));
      await sleep(FLOW_DURATION * 0.7);
      if (!live) return;
      animate(shown, 1, spring(0.62, 0.86));
      await sleep(1.3);
      if (!live) return;
      Haptics.settle();
      setButtonLive(true);
      animate(buttonShown, 1, spring(0.5, 0.82));
    })();
    return () => { live = false; };
  }, [buttonShown, flow, shown]);

  useEffect(() => {
    let live = true;
    (async () => {
      if (stage === Stage.usage) {
        // 1362:7957: said on a page of its own, between what the advisor does and how the app is used: it comes,
        // is read, and goes
        await sleep(1.9);
        if (live) advance();
      } else if (stage === Stage.typing) {
        // The keyboard frame is only passed through: long enough for the line to close round the pill and be
        // seen there, and on to the prompts
        await sleep(1.9);
        if (live) next();
      } else if (stage === Stage.simple) {
        // The report lands with the phone, under the tabs: all of it and clear, "Research" the tab that's
        // chosen, and no line. It's left to be seen like that. Then the tabs change over to "What you read" and
        // the line comes in from the right by its handle, the simple version following it in, to rest with three
        // quarters of the screen simple; what's left of the report goes out of focus as it does. A finger on a
        // tab or the line before then and it's the finger's. Then Continue
        await sleep(0.9);
        if (!live) return;
        await sleep(RESEARCH_REST);
        if (!live) return;
        if (!touched.current) {
          Haptics.settle();
          animate(compareShown, 1, easeOut(0.2));
          animate(split, SPLIT_REST, REVEAL);
          // (once the simple version leads: it's the report that goes out of focus, never the other first)
          leads.value = 0;
          focusing.value = 1;
          await sleep(0.6);
          if (!live) return;
        }
        focusing.value = 1;
        setControlsShown(true);
      } else if (stage === Stage.chat) {
        // What she goes through is shown, going up the phone a part at a time; then the report, which the chat
        // under it has had up for a while by then (it's waited for if not), shown as the phone comes up for its
        // simple version
        await sleep(RESEARCH_RUN_DURATION);
        while (!chatReported.current && live) await sleep(0.05);
        if (!live) return;
        if (reduceMotion) {
          setReportCleared(true);
          setReportShown(true);
        } else {
          // It's there out of focus as she gives way to it, and comes clear from the top down, fast: as the
          // phone comes up with it for the next frame, not before. (On its own, since going on to that frame
          // ends this.)
          setReportShown(true);
          setTimeout(() => {
            animate(reportFront, 760, easeIn(0.5));
            setTimeout(() => setReportCleared(true), 560);
          }, 140);
        }
        if (stageRef.current === Stage.chat) next();
      } else if (stage === Stage.meet) {
        // Before she's met, what there is to ask about comes at the screen and goes away into it, one thing
        // after another; she comes in over all of it, larger than the screen, and down to her size with it under
        // her. Then she's met.
        if (reduceMotion) {
          setAdvisorIn(true);
          setMet(true);
          return;
        }
        const began = Date.now();
        const until = (seconds: number) => sleep(Math.max(0, seconds - (Date.now() - began) / 1000));
        Haptics.prepare();
        // a light tick as each comes onto the screen, the frame's seven a little firmer than the many
        for (const appearance of World.appearances) {
          await until(appearance.at);
          if (!live) return;
          Haptics.beat(appearance.small ? 0.15 : 0.7);
        }
        await until(World.leadIn + World.covered);
        if (!live) return;
        // and two strong knocks as she does
        Haptics.landed();
        setAdvisorIn(true);
        setWorldGone(true);
        await sleep(World.advisorSettles);
        if (!live) return;
        setMet(true);
      }
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  /** The chat's report is up on the phone, under what she's shown going through: once it has settled there, it's
   *  taken as it stands, to be drawn out of focus over itself as it's shown */
  const reportUp = useCallback(() => {
    setTimeout(async () => {
      if (stageRef.current === Stage.chat && !reduceMotion) {
        try {
          setHaze(await makeImageFromView(chatShot as unknown as React.RefObject<React.Component<unknown, unknown> | null>));
        } catch {
          // without it the report is simply shown
        }
      }
      chatReported.current = true;
    }, 500);
  }, [reduceMotion]);

  const closeMFCentral = useCallback(() => {
    Haptics.tap();
    setMfCentralUp(false);
  }, []);

  const simplified = stage === Stage.simple && simplifiedLeft;

  // What's on the ground settles in from a little large
  const settled = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, shown.value)),
    transform: [{ scale: 1.1 - 0.1 * shown.value }],
  }));
  const button = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, buttonShown.value)),
    transform: [{ scale: 0.96 + 0.04 * buttonShown.value }],
  }));

  // MARK: The advisor's phone, as it goes down the page

  /** 1249:6253: the advisor's phone is there: under her once she's met, and from then to the last frame, but for
   *  the page that only says how the app is used */
  const deviceShown = (stage === Stage.meet && met) || (stage >= Stage.access && stage < Stage.connect && stage !== Stage.usage);
  /** What the phone shows. While it's leaving it stays as it was when it left */
  const deviceStage = stage === Stage.usage ? Stage.simple : stage === Stage.connect ? Stage.levels : stage;
  /** There's none of the phone to see, only its pill and its keyboard, on the page at the page's size (1362:5896,
   *  1362:6270: the pill 354.113 across for the phone's 272): under her when she's met, and while the keyboard is up.
   *  Then it's the phone, back at its size and in its place. */
  const lone = deviceStage === Stage.meet || deviceStage === Stage.typing;
  /** Where those frames have the pill, down the page, and where it is down the phone's screen then */
  const pill = deviceStage === Stage.meet ? { page: 714, screen: 568 } : { page: 463, screen: 337 };
  const devicePlace = {
    x: lone ? 18.943 - 32 * LONE_ZOOM - 27 : 0,
    y: lone ? pill.page - (15 + pill.screen) * LONE_ZOOM : deviceTop(deviceStage),
    zoom: lone ? LONE_ZOOM : 1,
  };
  const veil = useSprung(veilHeight(stage));
  /** (lifted while there's none of the phone to see) */
  const veiled = useSprung(stage < Stage.access || stage === Stage.typing ? 0 : 1);

  const veilCut = useAnimatedStyle(() => ({ height: Math.max(0, veil.value - 44 + top), opacity: Math.max(0, Math.min(1, veiled.value)) }));

  /** The chat is laid out in its own points, in the room the screen has down to the foot of the real one */
  const showing = Math.min(641, size.height - fy(deviceTop(Stage.chat)) - 12);
  const room = useMemo(() => ({ width: 312 / CHAT_SCALE, height: showing / CHAT_SCALE }), [showing]);

  // MARK: - The advisor

  /** She comes up from the foot of the screen, larger than it, over everything on it, and down to this: her size
   *  and her place on the one spring, which takes her a little smaller and higher than she ends, and back */
  const arrived = useSharedValue(0);
  const arrivedFade = useSharedValue(0);
  useEffect(() => {
    animate(arrived, advisorIn ? 1 : 0, advisorIn && !reduceMotion ? World.advisorSpring : instant);
    animate(arrivedFade, advisorIn ? 1 : 0, advisorIn && !reduceMotion ? easeOut(World.advisorFade) : instant);
  }, [advisorIn, arrived, arrivedFade, reduceMotion]);
  const arriving = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, arrivedFade.value)),
    transform: [
      { translateY: World.advisorBelow * (1 - arrived.value) },
      { scale: World.advisorFrom + (1 - World.advisorFrom) * arrived.value },
    ],
  }));

  /** 1245:2411: her portrait, 186 × 192, and "Hello" with the name on a pill over its foot */
  const meeting = (
    <>
      <Animated.View
        style={[{ position: 'absolute', left: side + 102, top: fy(248) }, arriving]}
        importantForAccessibility={advisorIn ? 'auto' : 'no-hide-descendants'}
      >
        <Portrait />
      </Animated.View>
      {/* 1245:2473: 178 × 42 */}
      <Presence
        show={met}
        enter={{ scale: 0.9, opacity: 0, motion: MOVE }}
        style={{ position: 'absolute', left: side + 106, top: fy(425), width: 178, height: 42 }}
      >
        <View
          style={{
            width: 178, height: 42, borderRadius: 21, backgroundColor: '#FFFFFF', borderWidth: 0.7, borderColor: ColorScale.borderSubtle,
            flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
          }}
        >
          <Img name="OnboardingWave" width={18.198} height={18.426} />
          {/* Gap: GT Walsheim Medium 19.45/28.095 has no text style */}
          <GapText family="walsheim" medium size={19.45} lineHeight={28.095} color="#000000" numberOfLines={1}>
            {`Hello ${AppUser.name}`}
          </GapText>
        </View>
      </Presence>
    </>
  );

  /** The last frame under its heading and over its button (1251:12800): her picture, smaller than when she was
   *  met, "Hello" and the name on its foot, and the three questions */
  const connecting = (
    <>
      {/* The portrait and its pill are the meeting's at 144.384 of its 186 */}
      <At x={side + 123} y={fy(80)}>
        <Portrait scale={144.384 / 186} />
      </At>
      {/* 1277:19332: 138.174 × 32.603 */}
      <At
        x={side + 126}
        y={fy(217.4)}
        style={{
          width: 138.174, height: 32.603, borderRadius: 16.3, backgroundColor: '#FFFFFF', borderWidth: 0.543, borderColor: ColorScale.borderSubtle,
          flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6.2,
        }}
      >
        <Img name="OnboardingWave" width={14.126} height={14.303} />
        {/* Gap: GT Walsheim Medium 15.099/21.809 has no text style */}
        <GapText family="walsheim" medium size={15.099} lineHeight={21.809} color="#000000" numberOfLines={1}>
          {`Hello ${AppUser.name}`}
        </GapText>
      </At>
      {/* 1277:19218, 1277:19252, 1277:19261: 356 × 76, 3 apart */}
      <At x={side + 17} y={fy(476)} style={{ gap: 3 }}>
        {PERSONAL.map((question) => (
          <View
            key={question}
            style={{ width: 356, height: 76, borderRadius: 21, backgroundColor: '#FEFEFE', paddingLeft: 19, flexDirection: 'row', alignItems: 'center', gap: 15 }}
          >
            {/* 1277:19220: the green cube, 39 across */}
            <Img name="TopicCubeGreen" width={39.153} height={37.818} />
            {/* Gap: GT Walsheim Regular 19/23 has no text style */}
            <GapText family="walsheim" size={19} lineHeight={23} color="#000000" style={{ width: 243 }}>
              {question}
            </GapText>
          </View>
        ))}
      </At>
    </>
  );

  const heading = simplified ? SIMPLIFIED_HEADING : HEADINGS[stage];
  const lines = simplified ? 'Decades of research,\nsimplified for you' : HEADING_LINES[stage] ?? HEADINGS[stage];
  // 1251:6831: the hold's been done, or the swipe, or a topic's been picked, and the tick stands where the heading
  // was. So it does once her pill's been tried (1362:6363, a little lower)
  const ticked = stage === Stage.typing || stage === Stage.chat || ((stage === Stage.hold || stage === Stage.swipe) && gestureDone);
  const worded = !ticked && (stage !== Stage.meet || met) && !!heading;
  const serif = stage <= Stage.meet || stage === Stage.connect;

  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={(event) => setSize({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}
    >
      <DawnBackground width={size.width} height={size.height} flow={flow} />

      <Animated.View style={[StyleSheet.absoluteFill, settled]} pointerEvents="box-none">
        {/* 1267:15779: 19 in from the frame's edge. The frame's two cards and the 17 between them come to 389, more
            than the 352 there is, so all four are drawn smaller by that much and stay put. */}
        <Presence
          show={stage === Stage.welcome}
          exit={{ opacity: 0, scale: 0.96, motion: easeIn(0.3) }}
          style={{ position: 'absolute', left: side + 19, top: fy(295), width: 352, height: 401 * PROMISE_SCALE }}
        >
          <View style={{ gap: 17 * PROMISE_SCALE }}>
            {PROMISES.map((row, index) => (
              <View key={index} style={{ flexDirection: 'row', gap: 17 * PROMISE_SCALE }}>
                {row.map((card) => <PromiseCard key={card.promise} card={card} />)}
              </View>
            ))}
          </View>
        </Presence>

        {/* Under "Analysis backed by research", for now: a book on the page, its pages turning, and no phone */}
        <Presence
          show={stage === Stage.research}
          enter={{ scale: 0.94, opacity: 0, motion: move(0.25) }}
          exit={{ scale: 0.94, opacity: 0, motion: easeIn(0.3) }}
          style={{ position: 'absolute', left: side, top: fy(268), width: 390, height: 440 }}
          pointerEvents="none"
        >
          <TurningBook />
        </Presence>

        {/* 1341:2551: the phone with what she has noticed told on it one at a time, 327 across, up out of the foot
            of the screen, which cuts it off */}
        <Presence
          show={stage === Stage.simplest}
          enter={{ y: 160, opacity: 0, motion: move(0.2) }}
          exit={{ y: 220, opacity: 0, motion: easeIn(0.35) }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          <At x={side + 31.5} y={fy(PHONE_TOP)} style={{ width: 327, height: Math.max(0, size.height - fy(PHONE_TOP)), overflow: 'hidden' }}>
            <NoticingPhone />
          </At>
        </Presence>

        {/* 1341:2567: what there is to ask about, going away, until she comes in over it */}
        {stage === Stage.meet && !met ? (
          <At x={side} y={fy(0)} pointerEvents="none">
            <WorldBefore gone={worldGone} />
          </At>
        ) : null}
        <Presence
          show={stage === Stage.meet}
          exit={{ scale: 0.9, opacity: 0, motion: easeIn(0.3) }}
          style={{ position: 'absolute', left: 0, top: 0, width: screen, height: fy(344) * 2 }}
          pointerEvents="none"
        >
          {meeting}
        </Presence>

        {/* 1249:6253: the advisor's phone, which moves down the page as it goes, and leaves by its foot */}
        <Presence
          show={deviceShown}
          enter={{ y: 260, opacity: 0, motion: move(0.15) }}
          exit={{ y: 320, opacity: 0, motion: easeIn(0.35) }}
          style={StyleSheet.absoluteFill}
        >
          {/* (the phone that comes back for the gestures, after the page that only says how the app is used, is a
              new one: it's simply there as that frame has it, and where that frame has it, which is higher than
              the report's frame left it) */}
          <DevicePlace key={deviceStage >= Stage.hold ? 'gestures' : 'advisor'} left={side + 27} top={top} place={devicePlace}>
            <AdvisorDevice
              stage={deviceStage}
              onNext={next}
              compare={compare}
              simplified={simplifiedLeft}
              onTouched={() => { touched.current = true; }}
              onSimplified={() => setSimplifiedLeft(true)}
              reportShown={reportShown}
              reportCleared={reportCleared}
              reportFront={reportFront}
              haze={haze}
              chatShot={chatShot}
              showing={showing}
              room={room}
              onReport={reportUp}
            />
          </DevicePlace>
        </Presence>

        <Presence
          show={stage === Stage.connect}
          enter={{ scale: 0.94, opacity: 0, motion: move(0.3) }}
          exit={{ opacity: 0, motion: easeIn(0.3) }}
          style={{ position: 'absolute', left: 0, top: 0, width: side + 373, height: fy(476) + 234 }}
        >
          {connecting}
        </Presence>

        {/* 1251:6329: the page's own colour over the phone's head, thinning out to nothing at its foot. It's there
            before the phone has come up under it; and it lifts as the phone rises clear of it */}
        <Presence
          show={stage >= Stage.access && stage < Stage.simple}
          enter={{ opacity: 0, motion: easeOut(0.15) }}
          exit={{ opacity: 0, motion: easeInOut(0.5) }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: screen }, veilCut]} importantForAccessibility="no-hide-descendants">
            <LinearGradient
              colors={['rgba(243,244,242,1)', 'rgba(243,244,242,1)', 'rgba(243,244,242,0)']}
              locations={[0, 0.70786, 1]}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        </Presence>

        {/* 1267:13004 and 1267:13005: said over the phone, and the line from it round and down to the prompts */}
        <Presence show={stage === Stage.topics} {...POINTER} style={StyleSheet.absoluteFill} pointerEvents="none">
          <At x={side + 133} y={fy(203)}>
            <GapText family="walsheim" medium size={17} lineHeight={23} color="rgba(0,0,0,0.67)" numberOfLines={1}>
              Select any topic
            </GapText>
          </At>
        </Presence>
        <Presence show={stage === Stage.topics} {...DRAWN} style={StyleSheet.absoluteFill} pointerEvents="none">
          <At x={side + 193} y={fy(232)}>
            <DrawnArrow arrow={ARROWS.topic} />
          </At>
        </Presence>

        {/* 1267:15956 */}
        <At x={side + 9} y={fy(48)} style={{ width: 372, height: 1, backgroundColor: 'rgba(0,0,0,0.57)' }} importantForAccessibility="no" />

        {/* 1267:15960: the wave and "Hello" with the name, centred */}
        <Presence show={stage === Stage.welcome} {...WORDS} style={StyleSheet.absoluteFill} pointerEvents="none">
          <At x={side} y={fy(70)} style={{ width: 390, height: 39, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9.5 }}>
            <Img name="OnboardingWave" width={25.261} height={25.577} />
            <DsText variant="h3" numberOfLines={1}>{`Hello ${AppUser.name}`}</DsText>
          </At>
        </Presence>

        {/* The tick, once the heading it stands in for has gone; how it forms is its own (`DoneTick`), and it goes
            as the words do. Otherwise the heading */}
        <Swap
          id={ticked ? `tick-${stage}` : worded ? (simplified ? 'simplified' : `stage-${stage}`) : null}
          enter={ticked ? undefined : WORDS.enter}
          exit={WORDS.exit}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          {ticked ? (
            <At x={side + 159} y={fy(stage === Stage.typing ? 113 : 95)}>
              <DoneTick />
            </At>
          ) : serif ? (
            // Gap: Reckless Medium 45/51 (45/43 over the portrait) in #33302D has no text style or content token
            <At x={side + 19} y={fy(headingTop(stage))}>
              <GapText
                family="reckless" medium size={45} lineHeight={stage === Stage.meet ? 43 : 51} color="#33302D" align="center"
                accessibilityRole="header" accessibilityLabel={heading ?? undefined} style={{ width: 352 }}
              >
                {lines}
              </GapText>
            </At>
          ) : (
            // Gap: GT Walsheim Medium 35/39 has no text style; the colour is content/primary
            <At x={side + 28} y={fy(headingTop(stage))}>
              <GapText
                family="walsheim" medium size={35} lineHeight={39} color={ColorScale.contentPrimary} align="center"
                accessibilityRole="header" accessibilityLabel={heading ?? undefined} style={{ width: 335 }}
              >
                {lines}
              </GapText>
            </At>
          )}
        </Swap>

        {/* 1519:11060: over the phone, which of the two it has more of */}
        <Presence
          show={stage === Stage.simple}
          enter={{ y: 12, opacity: 0, motion: move(0.15) }}
          exit={{ opacity: 0, motion: easeIn(0.25) }}
          style={{ position: 'absolute', left: side + 32, top: fy(207), width: 327, height: 47 }}
        >
          <CompareTabs compare={compare} onTouched={() => { touched.current = true; }} />
        </Presence>
      </Animated.View>

      {/* 1267:12998 */}
      <Presence
        show={stage <= Stage.research}
        exit={{ opacity: 0, scale: 0.96, motion: easeIn(0.25) }}
        style={{ position: 'absolute', left: 0, top: 0, width: side + 23 + 344, height: fy(738) + 49 }}
      >
        <Animated.View
          style={[{ position: 'absolute', left: side + 23, top: fy(738) }, button]}
          pointerEvents={buttonLive ? 'auto' : 'none'}
          importantForAccessibility={buttonLive ? 'auto' : 'no-hide-descendants'}
        >
          <ConfirmButton onPress={next} />
        </Animated.View>
      </Presence>

      {/* 1251:7090 */}
      <Presence show={stage === Stage.simple && controlsShown} {...RISING} style={StyleSheet.absoluteFill}>
        <At x={side + 23} y={fy(738)}>
          <ConfirmButton onPress={next} />
        </At>
      </Presence>

      {/* The widget on the phone (1251:6862, 1251:7050), 10 in from its screen's edge and 188 down it; what lifts
          out of it, or rises over the page for it, has the whole screen. Its questions are out once it's done. A
          moment to see them, and it goes on by itself: it's put back in its place if it's lifted out, and only then
          goes on. No Continue here. Back in its place, it's gone at once: the same card on the phone (`shelf`) is
          there under it, and is the one that moves up */}
      <Presence show={stage === Stage.hold} enter={WIDGET.enter} style={StyleSheet.absoluteFill}>
        <OnboardingV2HoldWidget
          origin={{ x: side + 49, y: fy(217 + 12 + 188) }}
          leaving={holdLeaving}
          onSettled={advance}
          onDone={() => {
            setGestureDone(true);
            setTimeout(() => {
              if (stageRef.current === Stage.hold) setHoldLeaving(true);
            }, GESTURE_REST * 1000);
          }}
        />
      </Presence>
      {/* It comes up the phone from the place below, as the hold's widget goes up to the one above; the phone's foot
          cuts it off on the way. The composer takes half a second to open once it's done; the same moment once it
          has, and on */}
      <Presence show={stage === Stage.swipe} exit={{ opacity: 0, motion: easeIn(0.25) }} style={StyleSheet.absoluteFill}>
        <OnboardingV2SwipeWidget
          origin={{ x: side + 49, y: fy(217 + 12 + 188.812) }}
          screen={{ x: side + 27 + 12, y: fy(217 + 12), width: 312, height: 577 }}
          rise={SHELF_PITCH}
          cutBelow={fy(217 + 589)}
          onDone={() => {
            setGestureDone(true);
            setTimeout(() => {
              if (stageRef.current === Stage.swipe) advance();
            }, (0.5 + GESTURE_REST) * 1000);
          }}
        />
      </Presence>
      {/* After the swipe, the reading-level card and its slider, as the first onboarding has them (792:13117): it
          comes up the phone as the swipe's widget did, the chart going up to the place above */}
      <Presence show={stage === Stage.levels} exit={{ opacity: 0, motion: easeIn(0.25) }} style={StyleSheet.absoluteFill}>
        <OnboardingV2LevelsWidget
          origin={{ x: side + 49, y: fy(217 + 12 + LEVELS_TOP) }}
          rise={LEVELS_PITCH}
          cutBelow={fy(217 + 589)}
        />
      </Presence>
      {/* and this one is gone on from with Continue */}
      <Presence
        show={stage === Stage.levels}
        enter={{ y: 30, opacity: 0, motion: move(0.5) }}
        exit={{ opacity: 0, motion: easeIn(0.2) }}
        style={StyleSheet.absoluteFill}
      >
        <At x={side + 23} y={fy(738)}>
          <ConfirmButton onPress={next} />
        </At>
      </Presence>

      {/* 1277:19189 */}
      <Presence show={stage === Stage.connect} enter={{ y: 30, opacity: 0, motion: move(0.6) }} style={StyleSheet.absoluteFill}>
        <At x={side + 23} y={fy(738)}>
          <ConfirmButton
            title="Connect mutual funds"
            onPress={() => {
              Haptics.tap();
              setMfCentralUp(true);
            }}
          />
        </At>
      </Presence>
      {/* Behind it, a tap puts it away */}
      {stage === Stage.connect && mfCentralUp && (
        <Pressable style={StyleSheet.absoluteFill} onPress={closeMFCentral} importantForAccessibility="no" />
      )}
      {/* 952:13599, the first onboarding's: 13 under the status bar, up from the foot of the page */}
      <Presence
        show={stage === Stage.connect && mfCentralUp}
        enter={{ y: size.height, motion: spring(0.6, 0.88) }}
        exit={{ y: size.height, motion: spring(0.55, 0.88) }}
        style={StyleSheet.absoluteFill}
      >
        <Presence show animateOnMount enter={{ opacity: 0, motion: easeOut(0.2) }} style={[StyleSheet.absoluteFill, { paddingTop: top + 13, alignItems: 'center' }]}>
          <MFCentralImportSheet onContinue={onContinue} onUpload={() => {}} onClose={closeMFCentral} />
        </Presence>
      </Presence>

      {/* 1362:5961 and 1362:5962: said over her pill at the foot of the page, and the line down to it */}
      <Presence show={stage === Stage.meet && met} {...POINTER} style={StyleSheet.absoluteFill} pointerEvents="none">
        <At x={side + 131} y={fy(570)}>
          <GapText family="walsheim" medium size={17} lineHeight={23} color="rgba(0,0,0,0.67)" numberOfLines={1}>
            Tap to try!
          </GapText>
        </At>
      </Presence>
      <Presence show={stage === Stage.meet && met} {...DRAWN} style={StyleSheet.absoluteFill} pointerEvents="none">
        <At x={side + 76.954} y={fy(603)}>
          <DrawnArrow arrow={ARROWS.tryIt} />
        </At>
      </Presence>
    </View>
  );
}

/**
 * Where the advisor's phone stands on the page, and at what size: it goes from one frame's place to the next's on
 * the page's spring
 */
function DevicePlace({ left, top, place, children }: {
  left: number;
  /** The status bar's height */
  top: number;
  place: { x: number; y: number; zoom: number };
  children: React.ReactNode;
}) {
  const deviceX = useSprung(place.x);
  const deviceY = useSprung(place.y);
  const zoom = useSprung(place.zoom);
  const devicePlaced = useAnimatedStyle(() => ({
    transform: [{ translateX: deviceX.value }, { translateY: deviceY.value - 44 + top }, { scale: zoom.value }],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', left, top: 0, transformOrigin: 'left top' }, devicePlaced]} pointerEvents="box-none">
      {children}
    </Animated.View>
  );
}

type AdvisorDeviceProps = {
  /** The frame it's drawn for */
  stage: Stage;
  /** Its pill, or one of its prompts, has been tapped */
  onNext: () => void;
  compare: Compare;
  simplified: boolean;
  onTouched: () => void;
  onSimplified: () => void;
  reportShown: boolean;
  reportCleared: boolean;
  reportFront: SharedValue<number>;
  haze: SkImage | null;
  /** What's taken of the chat, as it stands, for `haze` */
  chatShot: React.RefObject<React.ComponentRef<typeof View> | null>;
  /** How much of the screen shows, down to the foot of the real one, and the room the chat is laid out in */
  showing: number;
  room: { width: number; height: number };
  onReport: () => void;
};

/**
 * The advisor's phone (1249:6253), 336 × 668: its body, and on it the pill (and the keyboard, once that's tapped),
 * then her picture over the prompts, then what she goes through and her report beside its simple version, and
 * then the gestures' cards under her picture.
 */
function AdvisorDevice({
  stage, onNext, compare, simplified, onTouched, onSimplified, reportShown, reportCleared, reportFront, haze, chatShot,
  showing, room, onReport,
}: AdvisorDeviceProps) {
  const reduceMotion = useReducedMotion();
  /** The frame it was first drawn for: what's on it then is simply there, and only what follows arrives */
  const [first] = useState(stage);
  const lone = stage === Stage.meet || stage === Stage.typing;

  // 1249:4951: from the report's simple version on, the phone is cut off square, 589 down
  const deviceHeight = useSprung(stage >= Stage.simple ? 589 : 668);
  /** With none of it to see but its pill, its outline isn't there */
  const outlined = useSprung(lone ? 0 : 1);
  /** nor its screen, which is only seen with the pill on a phone */
  const faced = useSprung(stage === Stage.access ? 1 : 0);
  /** The pill rides up over the keyboard */
  const pillY = useSprung(stage <= Stage.access ? 568 : 337);
  /** Her picture's way from the pill to the head of the phone, 0 to 1 */
  // (it stays up as it goes, with the prompts)
  const flight = useSprung(stage >= Stage.topics ? 1 : 0);
  /** Beside its simple version the chat's report is drawn a little larger and higher */
  const beside = useSprung(stage === Stage.simple ? 1 : 0);
  /** The chat is unseen until its report is what's to be shown */
  const reported = useSharedValue(reportShown ? 1 : 0);
  useEffect(() => {
    animate(reported, reportShown ? 1 : 0, easeInOut(reduceMotion ? 0.45 : 0.22));
  }, [reduceMotion, reportShown, reported]);

  const deviceCut = useAnimatedStyle(() => ({ height: deviceHeight.value }));
  const outline = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, outlined.value)) }));
  const face = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, faced.value)) }));
  const pillPlaced = useAnimatedStyle(() => ({ transform: [{ translateY: pillY.value }] }));
  const flightPlaced = useAnimatedStyle(() => ({
    transform: [
      { translateX: FLIGHT.pill.x + (FLIGHT.head.x - FLIGHT.pill.x) * flight.value },
      { translateY: FLIGHT.pill.y + (pillY.value - 337) * (1 - flight.value) + (FLIGHT.head.y - FLIGHT.pill.y) * flight.value },
    ],
  }));
  // the report hangs 56 down its room; 47.2 down the phone is 35.2 down the screen
  const chatDrawn = useAnimatedStyle(() => ({
    transform: [
      { translateY: (35.2 - 56 * REPORT_SCALE) * beside.value },
      { scale: CHAT_SCALE + (REPORT_SCALE - CHAT_SCALE) * beside.value },
    ],
  }));
  const reportSeen = useAnimatedStyle(() => ({ opacity: reported.value }));
  // Beside its simple version, whichever of the two has less of the screen is out of focus; they change over
  // slowly as the line is taken across the middle
  const reportFocus = useFocusBlur(compare, 'report');

  /** 1251:6901: a card with nothing on it yet */
  const blankCard = (
    <View style={{ width: 292, height: 269, borderRadius: 23, backgroundColor: ColorScale.surfaceSunken1, borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)' }} />
  );

  /** What's on the phone behind the gestures' widget (1249:2755): the page's colour, a blank card above the
   *  widget's place and one below (1251:6901, 1251:6882), and her picture, small, on the upper one (1277:18770).
   *
   *  From the hold to the swipe (its widget back in its place first, if it was lifted out) it all moves up a
   *  place, as a page of cards would: the upper blank card goes out of the top, the hold's widget goes up to where
   *  that was and is left there, faint; the lower blank card comes up to the middle and gives way to the swipe's
   *  widget, which comes with it (`OnboardingV2SwipeWidget`); and a new blank card comes up into the place below.
   *  From the swipe to the reading levels it moves up again, further: the swipe's chart to the place above. */
  const shelf = (
    <At
      x={12}
      y={12}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={{ width: 312, height: 577, overflow: 'hidden', borderTopLeftRadius: 49, borderTopRightRadius: 49, backgroundColor: ColorScale.surfaceBase }}
    >
      <Presence show={stage === Stage.hold} exit={{ y: -SHELF_PITCH, motion: MOVE }} style={StyleSheet.absoluteFill}>
        <At x={10} y={-94}>{blankCard}</At>
      </Presence>
      <Presence show={stage === Stage.hold} exit={{ y: -SHELF_PITCH, opacity: 0, motion: MOVE }} style={StyleSheet.absoluteFill}>
        <At x={10} y={470}>{blankCard}</At>
      </Presence>
      {/* 1251:6862, as the hold had it, done with: from where the hold left it, as it was, up and fainter */}
      <Presence show={stage === Stage.swipe} exit={{ y: -LEVELS_PITCH, opacity: 0, motion: MOVE }} style={StyleSheet.absoluteFill}>
        <At x={10} y={-94}>
          <Shelved pitch={SHELF_PITCH} arrives={first !== Stage.swipe}>
            <ComplexityCard width={292} />
          </Shelved>
        </At>
      </Presence>
      <Presence
        show={stage === Stage.swipe}
        enter={{ y: SHELF_PITCH, motion: MOVE }}
        exit={{ y: -LEVELS_PITCH, opacity: 0, motion: MOVE }}
        style={StyleSheet.absoluteFill}
      >
        <At x={10} y={467}>{blankCard}</At>
      </Presence>
      {/* The swipe's chart, done with in its turn: from where the swipe left it, up and fainter */}
      {stage >= Stage.levels && (
        <At x={10} y={188.812 - LEVELS_PITCH}>
          <Shelved pitch={LEVELS_PITCH} arrives={first !== Stage.levels}>
            <View style={{ width: 292, height: 264.725 }}>
              <View
                style={{
                  width: 364, height: 330, borderRadius: (23 * 364) / 292, overflow: 'hidden',
                  transformOrigin: 'left top', transform: [{ scale: 292.0 / 364 }],
                }}
              >
                <MSFTChartCard />
              </View>
            </View>
          </Shelved>
        </At>
      )}
      <At x={126} y={50}>
        <Img
          name="MeetAdvisorPortrait"
          width={(394 * 59.346) / 186}
          height={(400 * 59.346) / 186}
          style={{ marginLeft: (59.346 - (394 * 59.346) / 186) / 2, marginTop: (61.26 - (400 * 59.346) / 186) / 2 }}
        />
      </At>
      {/* inside the screen's outline */}
      <View style={{ position: 'absolute', left: 0, top: 0, width: 312, height: 641 }}>
        <OpenFrame radius={49} line={3} fill="transparent" />
      </View>
    </At>
  );

  return (
    <Animated.View style={[{ width: 336, overflow: 'hidden' }, deviceCut]}>
      <Animated.View style={[StyleSheet.absoluteFill, outline]} pointerEvents="none">
        <OpenFrame radius={59} line={2} fill="rgba(255,255,255,0.5)" />
      </Animated.View>

      {/* 1249:6255: the screen, 12 in */}
      <Presence show={stage < Stage.topics} exit={{ opacity: 0, motion: easeIn(0.3) }} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Animated.View style={[StyleSheet.absoluteFill, face]}>
          <ScreenFace />
        </Animated.View>
      </Presence>

      {/* 1277:16357: two columns, 9 between them and 10 between the rows; a tap on any picks it */}
      <Presence
        show={stage === Stage.topics}
        enter={{ y: 60, opacity: 0, motion: move(0.15) }}
        exit={{ opacity: 0, motion: easeIn(0.25) }}
        style={StyleSheet.absoluteFill}
      >
        <At x={11} y={168} style={{ gap: 10 }}>
          {[0, 1, 2].map((row) => (
            <View key={row} style={{ flexDirection: 'row', gap: 9 }}>
              {[0, 1].map((column) => (
                <PressScale key={column} onPress={onNext} disabled={stage !== Stage.topics} accessibilityLabel="How mutual funds performed in the last 6 months?">
                  <PromptCard wash={WASHES[row * 2 + column]} width={152.5} height={157.739} />
                </PressScale>
              ))}
            </View>
          ))}
        </At>
      </Presence>

      {/* 1249:6256: what's on it, 15 in. It's kept for the prompts' frame, where the pill and the keyboard go down
          out of it */}
      <Presence show={stage <= Stage.topics} style={StyleSheet.absoluteFill}>
        <At x={15} y={15} style={{ width: 306, height: 638, borderRadius: 46, overflow: 'hidden' }}>
          {/* 1267:13003 and 1267:13002: said over the pill, and the line from it down to it */}
          <Presence show={stage === Stage.access} animateOnMount {...POINTER} style={StyleSheet.absoluteFill}>
            <At x={115} y={433}>
              <GapText family="walsheim" medium size={17} lineHeight={23} color="rgba(0,0,0,0.67)" numberOfLines={1}>
                Tap to try!
              </GapText>
            </At>
          </Presence>
          <Presence show={stage === Stage.access} {...DRAWN} style={StyleSheet.absoluteFill}>
            <At x={60.954} y={466}>
              <DrawnArrow arrow={ARROWS.tryIt} />
            </At>
          </Presence>

          {/* 1249:6260: the pill, which rides up over the keyboard. Her picture is in it until it's tapped; from
              then it's the one over the phone (`AdvisorFlight`), in the same place. It goes back down with the
              keyboard, the two as one */}
          <Presence show={stage < Stage.topics} exit={{ y: TYPING_DROP, motion: MOVE }} style={StyleSheet.absoluteFill}>
            <Animated.View style={[{ position: 'absolute', left: 17, top: 0 }, pillPlaced]}>
              <PressScale onPress={onNext} disabled={stage > Stage.access} accessibilityLabel="Ask your advisor">
                <AskPill pictured={stage <= Stage.access} />
              </PressScale>
              {/* Tapped, the line that pointed at it runs round it instead, as it rides up */}
              <Presence show={stage === Stage.typing} exit={{ opacity: 0, motion: MOVE }} style={StyleSheet.absoluteFill} pointerEvents="none">
                <InputRing />
              </Presence>
            </Animated.View>
          </Presence>

          {/* (1362:6365 has it 362 across at 14, 549 on the page, a little smaller than the pill's size makes it,
              so it's drawn that much smaller and where that puts it) */}
          <Presence
            show={stage === Stage.typing}
            enter={{ y: 240, motion: MOVE }}
            exit={{ y: TYPING_DROP, motion: MOVE }}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          >
            <At
              x={(14 - 18.943) / LONE_ZOOM + 17}
              y={(549 - 463) / LONE_ZOOM + 337}
              style={{ transformOrigin: 'left top', transform: [{ scale: 362 / (284 * LONE_ZOOM) }] }}
            >
              <Keyboard />
            </At>
          </Presence>
        </At>
      </Presence>

      {/* 1277:16379: her picture, small, at the head of the phone (the page's colour lies over it). It's the
          pill's own, which leaves the pill as that goes down, and grows on its way up */}
      <Presence show={stage <= Stage.topics} exit={{ opacity: 0, motion: easeIn(0.25) }} style={StyleSheet.absoluteFill} pointerEvents="none">
        {/* in the pill, the pill's own is the one seen */}
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0, opacity: stage <= Stage.access ? 0 : 1 }, flightPlaced]}>
          <AdvisorFlight up={flight} />
        </Animated.View>
      </Presence>

      <Presence
        show={stage >= Stage.hold}
        enter={{ opacity: 0, motion: easeOut(0.35) }}
        exit={{ opacity: 0, motion: easeOut(0.35) }}
        style={StyleSheet.absoluteFill}
      >
        <ScreenFace />
        {shelf}
      </Presence>

      <Presence
        show={stage >= Stage.chat && stage <= Stage.simple}
        enter={{ opacity: 0, motion: easeOut(0.4, 0.2) }}
        exit={{ opacity: 0, motion: easeIn(0.3) }}
        style={StyleSheet.absoluteFill}
      >
        <ScreenFace />
        {/* 1251:12227: the first onboarding's chat, run on the phone's screen: laid out in its own points, in the
            room the screen has down to the foot of the real one, and drawn at the phone's scale. Beside its simple
            version it's drawn a little larger and higher, so the report's top is where the frame has it
            (1249:5010). It's unseen until its report is what's to be shown */}
        <Animated.View
          style={[StyleSheet.absoluteFill, reportSeen]}
          pointerEvents={reportShown ? 'box-none' : 'none'}
          importantForAccessibility={reportShown ? 'auto' : 'no-hide-descendants'}
        >
          <At x={12} y={12} style={{ width: 312, height: showing, overflow: 'hidden', borderTopLeftRadius: 49, borderTopRightRadius: 49 }}>
            <Animated.View style={[{ width: 312, height: showing }, reportFocus]}>
              <View ref={chatShot} collapsable={false} style={{ width: 312, height: showing, overflow: 'hidden' }}>
                <Animated.View
                  style={[
                    { position: 'absolute', left: (312 - room.width) / 2, top: 0, width: room.width, height: room.height, transformOrigin: 'center top' },
                    chatDrawn,
                  ]}
                >
                  <EmbeddedChat topic={ASKED} size={room} pace={CHAT_PACE} onReport={onReport} />
                </Animated.View>
              </View>
            </Animated.View>
          </At>
          {/* The same report again, out of focus, over the first from `reportFront` down: what it comes clear out of */}
          {haze && !reportCleared ? <ReportHaze image={haze} height={showing} front={reportFront} /> : null}
        </Animated.View>
        {/* 1354:3726: what she goes through to get there, over it */}
        <Presence show={!reportShown} exit={{ opacity: 0, motion: easeInOut(0.22) }} style={StyleSheet.absoluteFill} pointerEvents="none">
          <At x={16} y={15}>
            <ResearchRun />
          </At>
        </Presence>
        {stage === Stage.simple && (
          <CompareLayer compare={compare} simplified={simplified} onTouched={onTouched} onSimplified={onSimplified} />
        )}
      </Presence>
    </Animated.View>
  );
}

/**
 * The report as it stood when it came up, drawn out of focus over the phone's screen from `front` down, thinning
 * out over the 110 above that: as `front` goes down the screen the report under it comes clear from the top
 */
function ReportHaze({ image, height, front }: { image: SkImage; height: number; front: SharedValue<number> }) {
  const edge = useDerivedValue(() => [{ translateY: Math.max(0, front.value) }]);
  return (
    <At
      x={12}
      y={12}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={{ width: 312, height, overflow: 'hidden', borderTopLeftRadius: 49, borderTopRightRadius: 49 }}
    >
      <Canvas style={{ width: 312, height }}>
        <Mask
          mask={
            <Group transform={edge}>
              <Rect x={0} y={0} width={312} height={110}>
                <SkiaLinearGradient start={vec(0, 0)} end={vec(0, 110)} colors={['rgba(0,0,0,0)', 'rgba(0,0,0,1)']} />
              </Rect>
              <Rect x={0} y={110} width={312} height={height} color="black" />
            </Group>
          }
        >
          <Group>
            <Fill color="white" />
            <SkiaImage image={image} x={0} y={0} width={312} height={height} fit="fill">
              <Blur blur={14} mode="clamp" />
            </SkiaImage>
          </Group>
        </Mask>
      </Canvas>
    </At>
  );
}

/**
 * A widget that's been done with, in the place above its own, faint. It comes there from a place `pitch` below
 * that, as it was (unless it's what the phone is first drawn with: then it's simply there)
 */
function Shelved({ pitch, arrives, children }: { pitch: number; arrives: boolean; children: React.ReactNode }) {
  const up = useSharedValue(arrives ? 0 : 1);
  useEffect(() => {
    if (arrives) animate(up, 1, MOVE);
  }, [arrives, up]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - 0.75 * Math.max(0, Math.min(1, up.value)),
    transform: [{ translateY: pitch * (1 - up.value) }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
}
