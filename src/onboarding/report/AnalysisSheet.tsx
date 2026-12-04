import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { animate, At, easeOut, Haptics, ImageName, Img, Motion, Presence, shadow, sleep, spring } from '../../ds';
import { INK, Stroke } from './cards';
import { ReportContent } from './content';
import { AnalysisSheetMetrics } from './metrics';
import { ReportResults } from './ReportResults';
import { analysisDuration, ResearchTimer } from './ResearchTimer';
import { ArrivingUp } from './scope';
import { XMark } from './symbols';
import { TurningCube } from './TurningCube';
import { Line, Para } from './type';

/** While it works it asks a myth-busting question; for now it shows the turning cube instead */
const asksMyth: boolean = false;

type Myth = {
  fund: string;
  logo: ImageName;
  rating: string;
  question: string;
  /** What it says back, depending on the answer */
  yes: string;
  no: string;
};

/** The myths it busts while it works; one designed so far */
const questions: Myth[] = [
  {
    fund: 'Axis Bluechip Fund',
    logo: 'FundAxis',
    rating: 'Rated 5',
    question: 'Would you consider investing in a fund like this? It was 5 star for 3 years.',
    yes: 'Most people would. It was a top fund in 2019, but today it’s last in its class. The three stocks that made it famous stopped growing, and the fund kept holding them. Stars tell you what a fund did, not what it’s doing.',
    no: 'Good instinct. It was a top fund in 2019, and today it’s last in its class. The three stocks that made it famous stopped growing, and the fund kept holding them. Five stars didn’t warn anyone. That’s why we look at what a fund is doing now.',
  },
];

/** The white phase's parts come in on this, the finished report's on the other */
const WORKING: Motion = spring(0.5, 0.86);
const CHOSEN: Motion = spring(0.45, 0.86);

export type AnalysisSheetProps = {
  /** When the analysis began, ms since epoch; the timer counts down from here */
  started: number;
  /** The minute is up: the sheet is the finished report */
  done: boolean;
  /** The answer that was given, if any; kept by the chat, so it's still there when the sheet opens again */
  answer: boolean | null;
  onAnswer: (value: boolean) => void;
  /** Its parts come in one by one only the first time it opens; after that it's simply there */
  animatesIn?: boolean;
  /** The close at the header's right */
  onClose?: () => void;
  /** The second report, on the user's own funds, once they're in; the first is the report on the topic */
  portfolio?: boolean;
  /** "Understood", floating at the foot once the analysis is done */
  onUnderstood?: () => void;
  /** The finished sheet's height; the first report gives some up to the suggestion that comes out under it */
  doneHeight?: number;
  /** The first report is being read: it has been scrolled a little way */
  onRead?: () => void;
  /** How long the timer runs, seconds */
  duration?: number;
};

/**
 * The analysis the agent runs once the research is in. It opens over the chat like the research plan did, white,
 * with its own minute on the clock (146:5043); while it works it asks a question to bust a myth, a fund to weigh
 * up and a Yes or No, and answers whichever way it's taken (148:5339). When the minute is up the sheet turns black
 * and becomes the analysis itself (146:4908): what it found, section by section, all of it scrolling.
 */
export function AnalysisSheet({
  started, done, answer, onAnswer, animatesIn = true, onClose, portfolio = false, onUnderstood,
  doneHeight = AnalysisSheetMetrics.blackHeight, onRead, duration = analysisDuration,
}: AnalysisSheetProps) {
  /**
   * The white phase's parts that have come in: title and timer, "While it happens", the fund, the question, the
   * buttons. Back again, it's all there from its first frame.
   */
  const [revealed, setRevealed] = useState(animatesIn ? 0 : 5);
  /** The black phase's parts that have come in, top down */
  const [resultsShown, setResultsShown] = useState(!animatesIn && done ? ReportResults.parts : 0);
  const shown = useRef(resultsShown);

  useEffect(() => {
    if (!animatesIn || done) return;
    let cancelled = false;
    (async () => {
      for (const beat of [0.15, 0.5, 0.45, 0.4, 0.45]) {
        await sleep(beat);
        if (cancelled) return;
        setRevealed((count) => count + 1);
        Haptics.revealGrain(0.45);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!done || shown.current !== 0) return;
    let cancelled = false;
    (async () => {
      await sleep(0.25);
      for (let part = 0; part < ReportResults.parts; part++) {
        if (cancelled) return;
        shown.current += 1;
        setResultsShown(shown.current);
        Haptics.revealGrain(0.4);
        await sleep(0.14);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [done]);

  return (
    <View style={{ width: AnalysisSheetMetrics.width, height: done ? doneHeight : AnalysisSheetMetrics.whiteHeight }}>
      <Presence
        show={!done}
        enter={{ opacity: 0, motion: easeOut(0.3) }}
        exit={{ opacity: 0, motion: easeOut(0.3) }}
        style={{ position: 'absolute', left: 0, top: 0 }}
      >
        <Working started={started} duration={duration} revealed={revealed} answer={answer} onAnswer={onAnswer} onClose={onClose} />
      </Presence>
      <Presence
        show={done}
        enter={{ opacity: 0, motion: easeOut(0.35, 0.15) }}
        exit={{ opacity: 0, motion: easeOut(0.35, 0.15) }}
        style={{ position: 'absolute', left: 0, top: 0 }}
      >
        {portfolio ? (
          <ReportResults
            key="portfolio"
            content={ReportContent.portfolio}
            shown={resultsShown}
            onUnderstood={onUnderstood}
            height={doneHeight}
            onClose={onClose}
          />
        ) : (
          <ReportResults key="equityYear" content={ReportContent.equityYear} shown={resultsShown} height={doneHeight} onClose={onClose} onRead={onRead} />
        )}
      </Presence>
    </View>
  );
}

// MARK: White: while it works (146:5043)

function Working({ started, duration, revealed, answer, onAnswer, onClose }: {
  started: number;
  duration: number;
  revealed: number;
  answer: boolean | null;
  onAnswer: (value: boolean) => void;
  onClose?: () => void;
}) {
  const myth = questions[0];
  /** 0 until it's answered, then 1: the question and the buttons give way to what it says back */
  const answered = useSharedValue(answer === null ? 0 : 1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    animate(answered, answer === null ? 0 : 1, CHOSEN);
  }, [answer, answered]);
  const asking = useAnimatedStyle(() => ({ opacity: Math.min(Math.max(1 - answered.value, 0), 1) }));
  const choosing = useAnimatedStyle(() => ({
    opacity: Math.min(Math.max(1 - answered.value, 0), 1),
    transform: [{ scale: 1 - 0.1 * answered.value }],
  }));

  return (
    <View style={{ width: AnalysisSheetMetrics.width, height: AnalysisSheetMetrics.whiteHeight }}>
      <ArrivingUp arrived={revealed > 0} motion={WORKING}>
        <Header title="Analyzing" dark={false} onClose={onClose} />
      </ArrivingUp>
      <ArrivingUp arrived={revealed > 0} motion={WORKING} pointerEvents="none">
        <At x={17} y={57}>
          <Para face="reckless" size={37} leading={43} color="rgba(0,0,0,0.93)" width={342}>Mutual funds analysis</Para>
        </At>
        <At x={17} y={153}>
          <ResearchTimer started={started} duration={duration} />
        </At>
      </ArrivingUp>

      {asksMyth ? (
        <>
          <ArrivingUp arrived={revealed > 1} motion={WORKING} pointerEvents="none">
            <At x={0.5} y={236}>
              <Line face="walsheim" size={27} height={33} width={AnalysisSheetMetrics.width} align="center" color={INK}>While it happens</Line>
            </At>
          </ArrivingUp>

          <ArrivingUp arrived={revealed > 2} motion={WORKING} pointerEvents="none">
            <At x={13} y={295}>
              <FundCard myth={myth} />
            </At>
          </ArrivingUp>

          {/* The question, then the answer in its place */}
          <ArrivingUp arrived={revealed > 3} motion={WORKING} pointerEvents="none">
            <Animated.View style={[{ position: 'absolute', left: 19, top: 411 }, asking]}>
              <Para face="walsheim" size={21} leading={29} color={INK} width={330} align="center">{myth.question}</Para>
            </Animated.View>
          </ArrivingUp>

          <Presence
            show={answer !== null}
            enter={{ opacity: 0, y: 10, motion: easeOut(0.4, 0.2) }}
            exit={{ opacity: 0, y: 10, motion: easeOut(0.4, 0.2) }}
            style={{ position: 'absolute', left: 13, top: 411 }}
            pointerEvents="none"
          >
            <Para face="walsheim" size={19} leading={25} color={INK} width={340}>{answer === false ? myth.no : myth.yes}</Para>
          </Presence>

          <ArrivingUp arrived={revealed > 4} motion={WORKING} pointerEvents={answer === null && revealed > 4 ? 'box-none' : 'none'}>
            <Animated.View style={[{ position: 'absolute', left: 89, top: 552, flexDirection: 'row', gap: 23 }, choosing]}>
              <Choice title="No" icon="AnswerCross" width={72} onPress={() => onAnswer(false)} />
              <Choice title="Yes" icon="AnswerCheck" width={75} onPress={() => onAnswer(true)} />
            </Animated.View>
          </ArrivingUp>
        </>
      ) : (
        // While it's prepared, only the cube (1182:17994), turning, without its arrow; it stands in the
        // middle of what's left of the sheet under the timer
        <ArrivingUp arrived={revealed > 1} motion={WORKING} pointerEvents="none">
          <At
            x={(AnalysisSheetMetrics.width - TurningCube.canvas) / 2}
            y={236 + (AnalysisSheetMetrics.whiteHeight - 236 - TurningCube.canvas) / 2}
          >
            <TurningCube arrow={false} />
          </At>
        </ArrivingUp>
      )}
    </View>
  );
}

/**
 * "Analyzing" or "Analyzed" (241:13403), Walsheim Medium 23, with a close level with it at the right. Placed in
 * the sheet itself, 17 in and 17 down, so the close's 44pt of touch stays inside it.
 */
function Header({ title, dark, onClose }: { title: string; dark: boolean; onClose?: () => void }) {
  return (
    <>
      <At x={17} y={17}>
        <Line face="walsheimMedium" size={23} height={29} color={dark ? '#FFFFFF' : '#000000'}>{title}</Line>
      </At>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close analysis"
        onPress={onClose}
        style={{
          position: 'absolute', left: AnalysisSheetMetrics.width - 17 + 7.5 - 44, top: 17 - 7.5, width: 44, height: 44,
          alignItems: 'center', justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: 29, height: 29, borderRadius: 14.5, alignItems: 'center', justifyContent: 'center',
            backgroundColor: dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)',
          }}
        >
          <XMark color={dark ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.6)'} />
        </View>
      </Pressable>
    </>
  );
}

/** The fund in question (148:5173), 342 × 98: a white strip in a wash of colour */
function FundCard({ myth }: { myth: Myth }) {
  return (
    <View style={{ width: 342, height: 98, alignItems: 'center', justifyContent: 'center' }}>
      <LinearGradient
        colors={['rgb(241,191,149)', 'rgb(200,185,198)']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={{ width: 318, height: 72, backgroundColor: '#FFFFFF' }}>
        <At x={12} y={16}>
          <Img name={myth.logo} width={37} height={37} style={{ resizeMode: 'contain' }} />
        </At>
        <At x={59} y={25}>
          <Line face="walsheim" size={16} height={23} color="rgba(0,0,0,0.7)">{myth.fund}</Line>
        </At>
        <At x={213} y={0}>
          <View style={{ width: 1, height: 72, backgroundColor: 'rgba(0,0,0,0.09)' }} />
        </At>
        {/* "Rated 5" (146:5159) */}
        <At x={227} y={16}>
          <Line face="walsheim" size={19} height={27} color="#000000">{myth.rating}</Line>
        </At>
        <Stroke radius={0} width={1} color="rgba(0,0,0,0.09)" />
      </View>
    </View>
  );
}

function Choice({ title, icon, width, onPress }: { title: string; icon: ImageName; width: number; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        Haptics.tap();
        onPress();
      }}
      style={[
        { width, height: 45, borderRadius: 22.5, backgroundColor: '#000000', flexDirection: 'row', alignItems: 'center', paddingLeft: 12 },
        shadow(0.03, 60, 3),
      ]}
    >
      <Line face="walsheimMedium" size={17} height={45} color="#FFFFFF">{title}</Line>
      <Img name={icon} style={{ marginLeft: 4.5 }} />
      <Stroke radius={22.5} width={2} color="rgba(0,0,0,0.05)" />
    </Pressable>
  );
}

AnalysisSheet.width = AnalysisSheetMetrics.width;
AnalysisSheet.whiteHeight = AnalysisSheetMetrics.whiteHeight;
AnalysisSheet.blackHeight = AnalysisSheetMetrics.blackHeight;
AnalysisSheet.reportHeight = AnalysisSheetMetrics.reportHeight;
AnalysisSheet.asksMyth = asksMyth;
AnalysisSheet.questions = questions;
