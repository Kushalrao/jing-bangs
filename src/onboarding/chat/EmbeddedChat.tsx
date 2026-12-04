import React, { useEffect, useRef } from 'react';
import { Pressable, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';

import { animate, At, Curves, DsText, easeOut, Haptics, hex, Img, Presence, shadow, spring, springConfig } from '../../ds';
import { AnalysisSheet, AnalysisSheetMetrics } from '../report';
import { ChatBubble, sentTime, TypingBubble } from './bubbles';
import { MorningstarMark, ReportPreparingCard, ReportPreparingCardSize } from './cards';

/** Built here: a spring config cannot be made inside a worklet */
const FLING = springConfig(0.5, 0.9);
import { Arriving } from './effects';
import { ResearchLive, researchLiveCardWidth } from './ResearchLive';
import {
  analysisDuration, cardShadow, cardShadowRadius, CountTile, researchCounts, researchDuration, ResearchSheet,
  ResearchSheetStyles,
} from './ResearchSheet';
import { SidewaysRail } from './SidewaysRail';
import { useModel, useSleep } from './tasks';
import { Topic } from './topics';
import { T } from './type';

/** The card, as the chat in the phone: 368 across */
const CARD = 368;

/** Where things sit in the chat, from its top (106pt down the card), as in 225:11778 and 141:3970 */
const ChatY = (() => {
  /** The opening question sits lower in the card, centred, with the topics under it (316:17768) */
  const open = 68;
  const heading = 113;
  /** Everything under the question sits this much higher than it did under the larger, four-line one */
  const lift = 51;
  /** The user's message goes in where the topics were, its time under it */
  const sent = 262 - lift + open;
  /** The reply's arrival scrolls the chat up by this much, leaving the reply just under the avatar */
  const scroll = 390 - lift;
  return {
    open, heading, lift, sent,
    replyDots: sent + 146,
    reply: sent + 150,
    lastDots: sent + 352,
    /** The chip takes the dots' place, 26pt under the reply's time, now the dots go as it lands */
    plan: sent + 352,
    scroll,
    /** and the research being done, this much, taking the reply up under it too */
    doneScroll: scroll + 281 - 65 + open,
  };
})();

/** The analysis's part sits this much lower than the results' own coordinates, right under the agent's message */
const ANALYSIS_LIFT = 106 - 129 + 82;
/**
 * "We have all its required to analyze it now", as the agent's message: a two-line bubble, its time under it
 * counted separately
 */
const RESULTS_HEADING_HEIGHT = 82;
/**
 * Once a topic's picked the avatar goes, and the chat rises into its place (269:3110); in the phone, 38 short of
 * it: the band the chat scrolls up under covers the phone's island
 */
const HEADER_LIFT = 48;
/** The research plan (141:3689) hangs 127pt below the status bar, which in the phone is counted 11 above the room */
const SHEET_TOP = 127 - 11;
/** How far up a finished report stands in the phone */
const REPORT_RISE = 60;
/** The plan's chip, 283 × 53 */
const PLAN_CHIP = { width: 283, height: 53 };
/** Where the results' and the analysis's parts of the chat sit down the card, before it scrolls */
const RESULTS_TOP = 44 + ChatY.doneScroll;
const ANALYSIS_TOP = ANALYSIS_LIFT + ChatY.doneScroll;
/** Where "Creating analysis" sits in its part of the chat (146:4893): it takes the dots' place, as the plan's chip does */
const ANALYSIS_CHIP_Y = 384;

/** Where the results' and the analysis's own coordinates sit in the chat's */
const inResults = (y: number) => y + 44 + ChatY.doneScroll - 106;
const inAnalysis = (y: number) => y + ANALYSIS_LIFT + ChatY.doneScroll - 106;

/** How far down the live research reaches: its status line and, when it's showing one, its card */
const researchFoot = (live: number) =>
  // its status line, then (when it's showing one) its card and the source line under that
  ChatY.plan + 65 + 21 + (live > 0 ? 13 + live + 8 + 15 : 0) + 16;

/** "Lets start with a topic you’re interested in?" (699:24520), each line set on its own */
const QUESTION_LINES = ['Lets start with a topic', 'you’re interested in?'];

type SheetKind = 'research' | 'analysis';

type Model = {
  sent: boolean;
  replyShown: boolean;
  /** Where the agent's dots are showing: over its reply, or over the plan it's putting together; null when it isn't typing */
  typing: 'reply' | 'last' | null;
  planShown: boolean;
  /** When the research began; its timer carries on through the plan's closing and reopening */
  researchStarted: number | null;
  /** The research is done (146:4575) */
  researchDone: boolean;
  /** How many of the results have come in: the three counts, then the heading */
  resultsShown: number;
  /** The agent has gone on to the analysis (146:4796) */
  insightsSent: boolean;
  analysisTyping: boolean;
  analysisChipShown: boolean;
  analysisStarted: number | null;
  /** The analysis's time is up: its sheet is the report (146:4908) */
  analysisDone: boolean;
  sheetUp: boolean;
  /** The sheet is folding back into its chip */
  sheetClosing: boolean;
  /** Which sheet opens over the chat, and folds back into its chip */
  activeSheet: SheetKind;
  /** The sheets that have been open once already, and come back without their parts arriving again */
  researchSeen: boolean;
  analysisSeen: boolean;
  /** The myth's answer, kept for when the analysis opens again */
  mythAnswer: boolean | null;
};

export type EmbeddedChatProps = {
  topic: Topic;
  /** The room it has, in its own points; the card is 368 across in the middle of it and as tall as it */
  size: { width: number; height: number };
  /** How many times faster it all goes: the waits between its messages, the research and the report's making */
  pace?: number;
  /** Told when its report has come up */
  onReport?: () => void;
};

/**
 * The first onboarding's chat on its own, in a given room, as the second onboarding runs it inside the phone it
 * draws (1251:12043): it opens already asked `topic`, with no welcome, no pinned pill and no sheet before it,
 * researches it `pace` times faster, and stops once its report is up (nothing is suggested from the report, so
 * nothing follows it).
 *
 * The agent types, replies to the topic, scrolls up and types once more over a "Mutual funds research plan" chip
 * (141:3970), and the research starts on it, what it's doing told under the chip; the plan, written for that
 * topic, opens from the chip over the chat (141:3447) as the card steps back.
 *
 * When the research's time is up (146:4575) the plan folds back into its chip if it's open, the chat moves on,
 * the chip rising to just under the heading, and what was found comes in under it: the counts, then "We have all
 * its required to analyze it now".
 *
 * The agent goes straight on (146:4796): it types over a report card that's being prepared, and when that's done
 * the analysis opens over the chat as the report (146:4908). The card behind folds either sheet back into its chip.
 */
export function EmbeddedChat({ topic, size, pace = 1, onReport }: EmbeddedChatProps) {
  // Already the chat, its ground and its question there; the card sits at the top of the room (it's hung 11
  // under the status bar, so the bar is counted as 11 above the room) and runs to its foot, 19 short as ever
  const chatHeight = size.height;
  const left = (size.width - CARD) / 2;
  /** How far down the card the chat shows, in its own coordinates, with the chat unscrolled: under the avatar's
   *  band to just short of the card's foot */
  const visibleDepth = chatHeight - (106 - HEADER_LIFT) - 24;
  /** Where the newest thing's foot is kept: a little below the middle, so what's just arrived reads at eye level
   *  rather than down at the card's foot */
  const readingDepth = visibleDepth * 0.66;
  /** In the phone the report has the room's height to fit in, from 56 under its top (clear of the phone's
   *  island) to 8 over its foot */
  const reportHeight = Math.min(AnalysisSheetMetrics.reportHeight, size.height - 64);

  const [m, now, set] = useModel<Model>({
    sent: false, replyShown: false, typing: null, planShown: false, researchStarted: null, researchDone: false,
    resultsShown: 0, insightsSent: false, analysisTyping: false, analysisChipShown: false, analysisStarted: null,
    analysisDone: false, sheetUp: false, sheetClosing: false, activeSheet: 'research', researchSeen: false,
    analysisSeen: false, mythAnswer: null,
  });
  /** The card is stepped back behind the open sheet */
  const steppedBack = m.sheetUp && !m.sheetClosing;

  const sleep = useSleep();
  /** What the things that happen over time read as it stands when they get to it */
  const live = useRef({ pace, onReport, visibleDepth, readingDepth });
  live.current = { pace, onReport, visibleDepth, readingDepth };
  /** When the messages went, as a time */
  const sentAt = useRef(sentTime()).current;
  /** The first report has been scrolled a little way */
  const read = useRef(false);

  // MARK: Scrolling

  /** How far the chat has scrolled up under the heading: where it's going, and where it has got to */
  const scrollGoal = useSharedValue(0);
  const scroll = useSharedValue(0);
  const goal = useRef(0);
  /** How far the chat has been pulled down by hand, to see what came before; it settles back to the latest as
   *  anything new arrives */
  const pulledBack = useSharedValue(0);
  const pulling = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  /** 0 while the research runs, 1 once it's done: the plan's chip rises to just under the avatar */
  const done = useSharedValue(0);
  /** The plan's chip arriving, 0 to 1 */
  const chipIn = useSharedValue(0);
  const chipFade = useSharedValue(1);
  /** The card stepping back behind a sheet, 0 to 1 */
  const stepped = useSharedValue(0);
  /** The sheet coming up from the foot of the page, 0 to 1, and fading in as it does */
  const sheetIn = useSharedValue(0);
  const sheetShown = useSharedValue(0);
  /** The sheet folding down into its chip, 0 to 1 */
  const closing = useSharedValue(0);
  /** The analysis's sheet as the finished report, 0 to 1: taller, and standing higher */
  const tall = useSharedValue(0);

  /** Anything new in the chat brings it back to the latest */
  function settleBack() {
    animate(pulledBack, 0, spring(0.55, 0.9));
  }

  /**
   * Scrolls only as far as needed for something ending at `bottom` (in the chat's coordinates) to be seen, and
   * never back down. `toFoot` lets something tall settle at the card's foot instead, so what heads it stays in view.
   */
  function keepInView(bottom: number, toFoot = false) {
    const needed = bottom - (toFoot ? live.current.visibleDepth : live.current.readingDepth);
    if (!(needed > goal.current)) return;
    goal.current = needed;
    scrollGoal.value = needed;
    animate(scroll, needed, spring(0.6, 0.88));
    settleBack();
  }

  useEffect(() => {
    settleBack();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.typing, m.resultsShown, m.analysisTyping, steppedBack]);

  // MARK: The conversation

  /**
   * A wait between one thing and the next in the conversation. In the second onboarding's phone they're all
   * shortened by its pace, as the research is.
   */
  const pause = (seconds: number) => sleep(seconds / live.current.pace);

  /** In the phone: asked straight away, as if its topic had been tapped. It goes in as the user's message, and
   *  the agent answers and plans the research around it */
  async function start() {
    Haptics.tap();
    await pause(0.3);
    set({ sent: true });
    await pause(0.45);
    keepInView(ChatY.replyDots + 40);
    set({ typing: 'reply' });
    await pause(1.8);
    set({ typing: null, replyShown: true });
    // the reply, 5 lines and its time, kept up where it reads
    keepInView(ChatY.reply + 175);
    Haptics.thresholdCrossed();
    // Then it types once more, over the research plan it's putting together, the chat moving up only as
    // far as it needs to
    await pause(0.9);
    // room for the dots only, then for the chip as it arrives
    keepInView(ChatY.lastDots + 40);
    await pause(0.25);
    set({ typing: 'last' });
    await pause(0.35);
    set({ planShown: true, typing: null });
    animate(chipIn, 1, spring(0.5, 0.82));
    keepInView(ChatY.plan + 53);
    Haptics.settle();
    // and the research starts on it, what it's doing told under the chip; the plan opens from the chip
    startResearch();
  }

  useEffect(() => {
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** A sheet comes up over the chat as the card steps back */
  function raise(kind: SheetKind) {
    tall.value = kind === 'analysis' && now.current.analysisDone ? 1 : 0;
    set({ activeSheet: kind, sheetUp: true });
    animate(sheetIn, 1, spring(0.6, 0.88));
    animate(sheetShown, 1, easeOut(0.2));
    animate(stepped, 1, spring(0.6, 0.88));
  }

  function openPlan() {
    if (now.current.sheetUp) return;
    Haptics.tap();
    startResearch();
    raise('research');
  }

  /** The research runs from the first time the plan opens, and when its time is up the chat moves on to the results */
  function startResearch() {
    if (now.current.researchStarted !== null) return;
    set({ researchStarted: Date.now() });
    (async () => {
      await sleep(researchDuration / live.current.pace);
      await finishResearch();
    })();
  }

  async function finishResearch() {
    if (now.current.sheetUp && !now.current.sheetClosing) {
      closeSheet();
      await sleep(0.7);
    }
    Haptics.thresholdCrossed();
    set({ researchDone: true, typing: null });
    animate(done, 1, spring(0.7, 0.88));
    // the results, under the chip, heading and time
    keepInView(inResults(271 + RESULTS_HEADING_HEIGHT + 29));
    await pause(0.35);
    for (let i = 0; i < 4; i += 1) {
      const shown = now.current.resultsShown + 1;
      set({ resultsShown: shown });
      Haptics.revealGrain(0.45);
      await pause(shown === 3 ? 0.3 : 0.12);
    }
    // and the agent goes straight on to the analysis, without asking
    await pause(1.2);
    startInsights();
  }

  /**
   * With the results in, the agent sets to work on the analysis by itself: it types under them, over a
   * "Creating analysis" chip, and the analysis opens a moment later
   */
  async function startInsights() {
    set({ insightsSent: true });
    await pause(0.2);
    keepInView(inAnalysis(ANALYSIS_CHIP_Y + 40));
    set({ analysisTyping: true });
    await pause(0.9);
    set({ analysisChipShown: true, analysisTyping: false });
    // the report on its way
    keepInView(inAnalysis(ANALYSIS_CHIP_Y + ReportPreparingCardSize.height + 16));
    Haptics.settle();
    // It works on it from here, the chip opening it; it comes up by itself once it's done
    startAnalysis();
  }

  function openAnalysis() {
    if (now.current.sheetUp) return;
    Haptics.tap();
    startAnalysis();
    raise('analysis');
  }

  /** The analysis has its own time, from the first time it opens */
  function startAnalysis() {
    if (now.current.analysisStarted !== null) return;
    set({ analysisStarted: Date.now() });
    if (now.current.analysisDone) return;
    (async () => {
      await pause(analysisDuration);
      Haptics.thresholdCrossed();
      set({ analysisDone: true, analysisTyping: false });
      // Open on the analysis, the sheet grows into the report where it stands
      if (now.current.sheetUp && now.current.activeSheet === 'analysis') animate(tall, 1, spring(0.7, 0.88));
      // Shown whether or not it was folded away; its close keeps it in the chat
      if (!now.current.sheetUp) openAnalysis();
      live.current.onReport?.();
    })();
  }

  /**
   * Tapping the card behind: the sheet folds back into the chip it came from, as the chat comes forward to its
   * own size, and once it's there the chip is the chat's own again
   */
  function closeSheet() {
    if (!(now.current.sheetUp && !now.current.sheetClosing)) return;
    Haptics.tap();
    set({ sheetClosing: true });
    animate(closing, 1, spring(0.55, 0.88));
    animate(stepped, 0, spring(0.55, 0.88));
    (async () => {
      await sleep(0.6);
      // Gone at once, with nothing animated: the chat's own chip is under it, in the same place
      sheetShown.value = 0;
      closing.value = 0;
      sheetIn.value = 0;
      set({
        sheetUp: false, sheetClosing: false,
        ...(now.current.activeSheet === 'research' ? { researchSeen: true } : { analysisSeen: true }),
      });
    })();
  }

  /** The first report is being read: a tick for it (in the app a suggestion comes out under the sheet; not here) */
  function reportRead() {
    if (read.current) return;
    read.current = true;
    Haptics.revealGrain(0.45);
  }

  // MARK: Where things stand

  /**
   * What every layer of the chat moves by: up by how far it has scrolled, down by the pull (held between the
   * latest and the first message, giving a little at either end), less the avatar's room now it's gone
   */
  const shift = useDerivedValue(() => {
    const raw = pulledBack.value + pulling.value;
    const auto = scrollGoal.value;
    const back = raw < 0 ? raw * 0.3 : raw > auto ? auto + (raw - auto) * 0.3 : raw;
    return -scroll.value + back - HEADER_LIFT;
  });
  /** The plan chip's top in the card: in the chat, then risen to just under the avatar once the research is done */
  const planChipY = useDerivedValue(
    () => 106 + ChatY.plan + (ChatY.doneScroll - ChatY.plan) * done.value + shift.value,
  );

  // It sits over the heading band, so it fades as the results scroll up past it
  useAnimatedReaction(
    () => planChipY.value < 100 - HEADER_LIFT,
    (hidden, was) => {
      if (hidden !== was) chipFade.value = withTiming(hidden ? 0 : 1, { duration: 200, easing: Curves.easeOut });
    },
  );

  /**
   * Pulled down to see what came before, while nothing's open over it. Only up and down; sideways drags belong
   * to the rows of cards. Measured in the card's own points (where the finger is on it), since the chat is drawn
   * scaled down on the phone.
   */
  const pan = usePanGesture({
    minDistance: 8,
    enabled: !steppedBack,
    onBegin: (event) => {
      'worklet';
      startX.value = event.x;
      startY.value = event.y;
    },
    onUpdate: (event) => {
      'worklet';
      const across = event.x - startX.value;
      const down = event.y - startY.value;
      if (Math.abs(down) > Math.abs(across)) pulling.value = down;
    },
    onDeactivate: (event) => {
      'worklet';
      const across = event.x - startX.value;
      const down = event.y - startY.value;
      if (Math.abs(down) <= Math.abs(across)) {
        pulling.value = 0;
        return;
      }
      // SwiftUI's predicted end is a quarter of a second's travel on; the speed comes in the screen's points
      const scale = Math.abs(event.translationY) > 1 ? down / event.translationY : 1;
      const flung = pulledBack.value + down + event.velocityY * scale * 0.25 * 0.5;
      pulledBack.value = pulledBack.value + pulling.value;
      pulling.value = 0;
      pulledBack.value = withSpring(Math.min(Math.max(flung, 0), scrollGoal.value), FLING);
    },
  });

  const layers = useAnimatedStyle(() => ({ transform: [{ translateY: shift.value }] }));

  // Steps back under the research plan (141:4031: 338 wide, from the top); tapping it there brings it forward
  const steppedStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + (338 / 364 - 1) * stepped.value }] }));

  // It comes in from a little below and smaller, about the leading edge of everything from the card's top down
  // to its own foot (which is where SwiftUI's transition takes its anchor, the chip being placed by padding)
  const chipStyle = useAnimatedStyle(() => {
    const y = planChipY.value;
    const there = chipIn.value;
    const scale = 0.9 + 0.1 * there;
    return {
      opacity: Math.max(0, Math.min(1, there)) * chipFade.value,
      transform: [
        { translateX: -(17 + PLAN_CHIP.width / 2) * (1 - scale) },
        { translateY: y - (y / 2) * (1 - scale) + 8 * (1 - there) },
        { scale },
      ],
    };
  });

  // MARK: The sheet

  /** The open sheet's chip: how big it is, and where it folds back to */
  const fold = m.activeSheet === 'research' ? PLAN_CHIP : ReportPreparingCardSize;
  const foldRadius = Math.min(29, fold.height / 2);
  const folding = m.activeSheet;
  const whiteHeight = AnalysisSheetMetrics.whiteHeight;

  /**
   * The open sheet (141:3689 or 146:5076), which can fold down into its chip: its outline shrinks to the chip's
   * and moves onto it while its contents give way to the chip's face. The finished report is a taller sheet,
   * standing higher.
   */
  const frameStyle = useAnimatedStyle(() => {
    const c = closing.value;
    const sheetHeight = whiteHeight + (reportHeight - whiteHeight) * tall.value;
    const foldY = folding === 'research' ? planChipY.value : ANALYSIS_TOP + ANALYSIS_CHIP_Y + shift.value;
    // Where the chip sits relative to the sheet's centre, once the card is back at its size
    const toChipX = 17 + fold.width / 2 - CARD / 2;
    const toChipY = foldY + fold.height / 2 - (SHEET_TOP + sheetHeight / 2);
    const risen = -REPORT_RISE * tall.value;
    return {
      height: sheetHeight,
      opacity: sheetShown.value,
      transform: [
        { translateX: toChipX * c },
        // Up from the foot of the page: its place there is 760 tall
        { translateY: risen + (toChipY - risen) * c + (1 - sheetIn.value) * 760 },
      ],
    };
  });
  const outline = useAnimatedStyle(() => {
    const c = closing.value;
    const sheetHeight = whiteHeight + (reportHeight - whiteHeight) * tall.value;
    const width = CARD + (fold.width - CARD) * c;
    const height = sheetHeight + (fold.height - sheetHeight) * c;
    return {
      left: (CARD - width) / 2, top: (sheetHeight - height) / 2, width, height,
      borderRadius: 27 + (foldRadius - 27) * c,
    };
  });
  const openShadow = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - closing.value) }));
  const foldedShadow = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, closing.value)) }));
  const contents = useAnimatedStyle(() => {
    const c = closing.value;
    const sheetHeight = whiteHeight + (reportHeight - whiteHeight) * tall.value;
    const width = CARD + (fold.width - CARD) * c;
    const height = sheetHeight + (fold.height - sheetHeight) * c;
    return {
      left: (width - CARD) / 2, top: (height - sheetHeight) / 2, height: sheetHeight,
      opacity: Math.max(0, 1 - c),
      transform: [{ scale: 1 - 0.15 * c }],
    };
  });
  const face = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, closing.value)) }));

  /** The analysis on its way, as the report's card */
  const analysisChipFace = <ReportPreparingCard title={topic.short ?? ''} subject={topic.plan} ready={m.analysisDone} />;

  return (
    <View pointerEvents="box-none" style={{ width: size.width, height: size.height }}>
      {/* The chat's card (699:24519). Shadow/1 (0 4 100 +12 at 5%), drawn without its spread, as on iOS */}
      <Animated.View
        style={[
          {
            position: 'absolute', left, top: 0, width: CARD, height: chatHeight, borderRadius: 23,
            backgroundColor: '#FFFFFF', transformOrigin: 'center top',
          },
          shadow(0.05, 100, 4),
          steppedStyle,
        ]}
      >
        <GestureDetector gesture={pan}>
          <View style={{ width: CARD, height: chatHeight, borderRadius: 23, overflow: 'hidden' }}>
            {/* (as tall as the whole conversation gets, so what's far down it is still within it to be touched) */}
            <Animated.View
              pointerEvents="box-none"
              style={[{ position: 'absolute', left: 0, top: 0, width: CARD, height: ANALYSIS_TOP + ANALYSIS_CHIP_Y + ReportPreparingCardSize.height + 400 }, layers]}
            >
              {/* The conversation, laid out from its top as in Figma */}
              <At x={0} y={106} style={{ width: CARD }}>
                {/* "Good evening" with its wave (802:6023), over the question */}
                <At
                  x={0}
                  y={ChatY.heading - 54}
                  style={{ width: CARD, height: 39, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }}
                >
                  <Img name="OnboardingWave" width={25.261} height={25.577} />
                  <DsText variant="h3">Good evening</DsText>
                </At>
                {/* 699:24520: Reckless Medium 35 on 43pt lines, tighter than the font's own, so each is set on its own.
                    Gap: Figma #33302D, unbound */}
                <At x={0} y={ChatY.heading} style={{ width: CARD }}>
                  {QUESTION_LINES.map((line) => (
                    <T key={line} face="reckless" size={35} line={43} color={hex(0x33302d)} align="center">{line}</T>
                  ))}
                </At>

                {/* While the research runs, what it's doing, and now and then the data it's going over (270:16266) */}
                <Presence
                  show={m.researchStarted !== null && !m.researchDone && m.planShown}
                  exit={{ opacity: 0, motion: spring(0.7, 0.88) }}
                  style={{ position: 'absolute', left: (CARD - researchLiveCardWidth) / 2, top: ChatY.plan + 65, width: researchLiveCardWidth }}
                >
                  {m.researchStarted !== null ? (
                    <ResearchLive
                      started={m.researchStarted}
                      equityYear
                      pace={pace}
                      onHeight={(height) => keepInView(researchFoot(height))}
                    />
                  ) : null}
                </Presence>

                <Presence
                  show={m.sent}
                  enter={{ opacity: 0, scale: 0.9, y: 12, motion: spring(0.42, 0.8) }}
                  style={{ position: 'absolute', left: 0, top: ChatY.sent, width: CARD, transformOrigin: 'right bottom' }}
                >
                  {/* 11pt in from the card's right edge, as in 141:3682 */}
                  <View style={{ transform: [{ translateX: 4 }] }}>
                    <ChatBubble message={{ text: topic.title, fromAgent: false }} timestamp={sentAt} width={CARD} />
                  </View>
                </Presence>

                <Presence
                  show={m.replyShown}
                  enter={{ opacity: 0, scale: 0.9, y: 12, motion: spring(0.42, 0.8) }}
                  style={{ position: 'absolute', left: 0, top: ChatY.reply, width: CARD, transformOrigin: 'left bottom' }}
                >
                  <View style={{ transform: [{ translateX: 2 }] }}>
                    <ChatBubble message={{ text: topic.reply, fromAgent: true }} timestamp={sentAt} width={CARD} />
                  </View>
                </Presence>

                {/* The agent's dots: over its reply, and again over the plan */}
                <Presence
                  show={m.typing === 'reply'}
                  enter={{ opacity: 0, scale: 0.8, motion: spring(0.35, 0.85) }}
                  exit={{ opacity: 0, scale: 0.8, motion: spring(0.42, 0.8) }}
                  style={{ position: 'absolute', left: 0, top: ChatY.replyDots, width: CARD, transformOrigin: 'left bottom' }}
                >
                  <TypingBubble width={CARD} />
                </Presence>
                <Presence
                  show={m.typing === 'last'}
                  enter={{ opacity: 0, scale: 0.8, motion: spring(0.35, 0.85) }}
                  exit={{ opacity: 0, scale: 0.8, motion: spring(0.5, 0.82) }}
                  style={{ position: 'absolute', left: 0, top: ChatY.lastDots, width: CARD, transformOrigin: 'left bottom' }}
                >
                  <TypingBubble width={CARD} />
                </Presence>
              </At>

              {/* What the research found (146:4615, 146:4794): the counts, sideways, then the heading. 44pt lower
                  than in Figma, for the avatar; and on with the insights chat as it moves on */}
              {m.researchDone ? (
                <At x={0} y={RESULTS_TOP} style={{ width: CARD }}>
                  <At x={0} y={126}>
                    {/* 104 tall, and the 14 under it that the counts come up through */}
                    <SidewaysRail width={CARD} height={104 + 14} contentWidth={21 * 2 + 113 * 3 + 7 * 2} simultaneousWith={pan}>
                      <View style={{ flexDirection: 'row', gap: 7, paddingHorizontal: 21 }}>
                        {researchCounts.map((count, index) => (
                          <Arriving key={count.label} arrived={m.resultsShown > index} scale={1}>
                            <CountTile count={count} />
                          </Arriving>
                        ))}
                      </View>
                    </SidewaysRail>
                  </At>
                  <At x={21} y={238}>
                    <Arriving arrived={m.resultsShown > 2} lift={0} scale={1}>
                      <MorningstarMark />
                    </Arriving>
                  </At>
                  <At x={0} y={271}>
                    <Arriving arrived={m.resultsShown > 3} lift={12} scale={0.9} origin="left bottom" style={{ width: CARD }}>
                      <View style={{ transform: [{ translateX: 2 }] }}>
                        <ChatBubble
                          message={{ text: 'We have all its required to analyze it now', fromAgent: true }}
                          timestamp={sentAt}
                          width={CARD}
                        />
                      </View>
                    </Arriving>
                  </At>
                </At>
              ) : null}

              {/* Going on to the analysis (146:4796): the agent typing, and the report it's preparing */}
              {m.insightsSent ? (
                <At x={0} y={ANALYSIS_TOP} style={{ width: CARD }}>
                  <Presence
                    show={m.analysisTyping}
                    enter={{ opacity: 0, scale: 0.8, motion: spring(0.35, 0.85) }}
                    exit={{ opacity: 0, scale: 0.8, motion: spring(0.5, 0.82) }}
                    style={{ position: 'absolute', left: 0, top: ANALYSIS_CHIP_Y, width: CARD, transformOrigin: 'left bottom' }}
                  >
                    <TypingBubble width={CARD} />
                  </Presence>
                  {/* The report (1027:11737): being prepared while the analysis is built, and after that the way
                      back into it. It opens by itself once done. (It arrives about its part of the chat's top
                      left corner, as it does on iOS, where it's placed by padding.) */}
                  <Presence
                    show={m.analysisChipShown}
                    enter={{ opacity: 0, scale: 0.94, y: 12, motion: spring(0.5, 0.82) }}
                    style={{
                      position: 'absolute', left: 0, top: 0, width: 17 + ReportPreparingCardSize.width,
                      height: ANALYSIS_CHIP_Y + ReportPreparingCardSize.height, transformOrigin: 'left top',
                    }}
                  >
                    <At x={17} y={ANALYSIS_CHIP_Y}>
                      <Pressable
                        onPress={openAnalysis}
                        accessibilityRole="button"
                        accessibilityLabel={m.analysisDone ? 'View analysis' : 'Preparing report'}
                      >
                        {analysisChipFace}
                      </Pressable>
                    </At>
                  </Presence>
                </At>
              ) : null}
            </Animated.View>

            {/* The heading's white band, which the chat scrolls up under (141:3980) */}
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: CARD, height: 105 - HEADER_LIFT, backgroundColor: '#FFFFFF' }} />

            {/* Over the heading band, so it can rise to just under the heading when the research is done */}
            {m.planShown ? (
              <Animated.View style={[{ position: 'absolute', left: 17, top: 0 }, chipStyle]}>
                {/* "Mutual funds research plan" (146:4320), 283 × 53: the plan the agent is preparing; opens it */}
                <Pressable onPress={openPlan} accessibilityRole="button" accessibilityLabel="Mutual funds research plan">
                  <PlanChipFace />
                </Pressable>
              </Animated.View>
            ) : null}

            {steppedBack ? (
              <Pressable
                onPress={closeSheet}
                accessibilityRole="button"
                accessibilityLabel="Back to chat"
                style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
              />
            ) : null}
          </View>
        </GestureDetector>
      </Animated.View>

      {/* The research plan (141:3689), 127pt below the status bar, over the card as it steps back; the report
          hangs from the same place whatever its height */}
      <Animated.View
        pointerEvents={steppedBack ? 'box-none' : 'none'}
        style={[{ position: 'absolute', left, top: SHEET_TOP, width: CARD }, frameStyle]}
      >
        <Animated.View pointerEvents="none" style={[{ position: 'absolute' }, shadow(cardShadow, cardShadowRadius * 2, 4), outline, openShadow]} />
        <Animated.View pointerEvents="none" style={[{ position: 'absolute' }, shadow(0.03, 60, 4), outline, foldedShadow]} />
        <Animated.View
          style={[{ position: 'absolute', backgroundColor: '#FFFFFF', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }, outline]}
        >
          <Animated.View style={[{ position: 'absolute', width: CARD }, contents]}>
            {!m.sheetUp ? null : m.activeSheet === 'research' ? (
              <ResearchSheet
                style={ResearchSheetStyles.welcome}
                researchStarted={m.researchStarted ?? undefined}
                duration={researchDuration / pace}
                heading={topic.plan}
                animatesIn={!m.researchSeen}
                researching={m.researchStarted !== null && !m.researchDone}
                onClose={closeSheet}
              />
            ) : (
              <AnalysisSheet
                started={m.analysisStarted ?? Date.now()}
                done={m.analysisDone}
                answer={m.mythAnswer}
                onAnswer={(value) => set({ mythAnswer: value })}
                animatesIn={!m.analysisSeen}
                // The close on the analysis: put away into its card, which opens it again
                onClose={closeSheet}
                portfolio={false}
                doneHeight={m.analysisDone ? reportHeight : whiteHeight}
                onRead={reportRead}
              />
            )}
          </Animated.View>
          <Animated.View pointerEvents="none" style={face}>
            {!m.sheetUp ? null : m.activeSheet === 'research' ? <PlanChipFace /> : analysisChipFace}
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

function PlanChipFace() {
  return (
    <View
      style={[
        {
          width: PLAN_CHIP.width, height: PLAN_CHIP.height, borderRadius: PLAN_CHIP.height / 2, backgroundColor: '#FFFFFF',
          flexDirection: 'row', alignItems: 'center',
        },
        shadow(0.03, 60, 3),
      ]}
    >
      <Img name="PlanDoc" width={17} height={17} style={{ marginLeft: 15 }} />
      <T size={17} color="#000000" style={{ marginLeft: 11 }}>Mutual funds research plan</T>
      <View style={{ flex: 1 }} />
      <Img name="PlanChevron" width={23} height={23} style={{ marginRight: 5 }} />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: PLAN_CHIP.height / 2,
          borderWidth: 2, borderColor: 'rgba(0,0,0,0.05)',
        }}
      />
    </View>
  );
}
