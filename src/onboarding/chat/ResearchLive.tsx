import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';

import { animate, easeInOut, hex, Presence, spring } from '../../ds';
import { MorningstarMark } from './cards';
import {
  equityTimeline, Phase, phaseCardHeight, phaseSource, phaseStatus, portfolioTimeline, timeline,
} from './phases';
import { researchSources, SourceLogo } from './sources';
import { useSleep, useStep } from './tasks';
import { T } from './type';
import { PhaseVisual } from './visuals';

export const researchLiveCardWidth = 340;

/** The band takes a second to cross */
const SWEEP_TIME = 1.0;
/** Thickness of the band, which travels vertically */
const BAND = 170;
/** The tallest any visual gets, which the wipes cover */
const TALLEST = 281;

/** Eased in and out, as the slider's sweep is */
function smoothstep(x: number) {
  'worklet';
  return x * x * (3 - 2 * x);
}

export type ResearchLiveProps = {
  /** When the research began, in milliseconds since the epoch */
  started: number;
  /**
   * The first topic's research, step by step as it was done: category returns, what ₹10,000 became, whether
   * earlier winners stayed ahead, a fund review, and the week's market report
   */
  equityYear?: boolean;
  /**
   * Going through the user's own funds, once they're connected: each holding, then against its market, then
   * which of them made the difference
   */
  portfolio?: boolean;
  /** How many times faster than written it runs: its steps, the sweep between them, and each one's own motion */
  pace?: number;
  /** The card's height as it changes, so the chat can keep it in view */
  onHeight?: (height: number) => void;
};

/** A visual on the card: which, since when, and whether the band is sweeping it away for the next */
type Showing = { id: number; phase: Phase; started: number; leaving: boolean; first: boolean };

/**
 * What shows under the plan chip while the research runs (270:16266 onwards): a line saying what it's doing, and,
 * now and then, a card running quickly through the data it's going over. It reads sites (with their icons), then
 * captures fund reports as a chart per fund, compares returns fund by fund, scans holdings as a scrolling list of
 * bars, and maps sectors as blocks that build and settle, then goes back to reading.
 */
export function ResearchLive({ started, equityYear = false, portfolio = false, pace = 1, onHeight }: ResearchLiveProps) {
  const [phase, setPhase] = useState<Phase>('reading');
  /** The visuals on the card: the one showing and, while the glass band crosses to it, the one being swept away
   *  (the heat sweep from "Adjust to what feels comfortable") */
  const [showing, setShowing] = useState<Showing[]>([]);
  /** The card's height, eased between visuals */
  const cardHeight = useSharedValue(0);
  const now = useRef<{ phase: Phase; next: number }>({ phase: 'reading', next: 0 });
  const told = useRef(onHeight);
  told.current = onHeight;
  const sleep = useSleep();

  useEffect(() => {
    (async () => {
      for (const { at, phase: next } of portfolio ? portfolioTimeline : equityYear ? equityTimeline : timeline) {
        const wait = at / pace - (Date.now() - started) / 1000;
        if (wait > 0) await sleep(wait);
        const from = now.current.phase;
        if (next === from && at !== 0) continue;
        now.current.phase = next;
        if (from !== 'reading' && next !== 'reading') {
          // One visual to the next: the glass band sweeps across, the card resizing with it
          const id = (now.current.next += 1);
          setShowing((all) => [
            ...all.filter((one) => !one.leaving).map((one) => ({ ...one, leaving: true })),
            { id, phase: next, started: Date.now(), leaving: false, first: false },
          ]);
          setPhase(next);
          animate(cardHeight, phaseCardHeight[next], easeInOut(SWEEP_TIME / pace));
          sleep(SWEEP_TIME / pace).then(() => setShowing((all) => all.filter((one) => one.id >= id)));
        } else {
          if (next !== 'reading') {
            const id = (now.current.next += 1);
            setShowing([{ id, phase: next, started: Date.now(), leaving: false, first: true }]);
          }
          setPhase(next);
          animate(cardHeight, phaseCardHeight[next], spring(0.5, 0.88));
        }
        told.current?.(phaseCardHeight[next]);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = showing[showing.length - 1];
  const source = current ? phaseSource[current.phase] : undefined;
  const sized = useAnimatedStyle(() => ({ height: Math.max(0, cardHeight.value) }));
  const arrival = { opacity: 0, scale: 0.96, motion: spring(0.5, 0.88) };

  return (
    <View style={{ width: researchLiveCardWidth, gap: 13, alignItems: 'flex-start' }}>
      <StatusLine started={started} phase={phase} />
      <Presence
        show={phase !== 'reading'}
        enter={arrival}
        exit={arrival}
        onGone={() => setShowing([])}
        style={{ gap: 8, alignItems: 'flex-start', transformOrigin: 'center top' }}
      >
        {/* The card */}
        <Animated.View
          style={[{ width: researchLiveCardWidth, borderRadius: 23, backgroundColor: hex(0xfefefe), overflow: 'hidden' }, sized]}
        >
          {showing.map((one) => (
            <SweptVisual key={one.id} leaving={one.leaving} first={one.first} duration={SWEEP_TIME / pace} cardHeight={cardHeight}>
              <PhaseVisual phase={one.phase} started={one.started} pace={pace} />
            </SweptVisual>
          ))}
          {showing.length > 1 && current ? <GlassBand key={current.id} duration={SWEEP_TIME / pace} cardHeight={cardHeight} /> : null}
          {/* 274:3198: a soft shadow on the inside */}
          <View
            pointerEvents="none"
            style={{
              position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: 23,
              boxShadow: 'inset 0px 0px 20px 3px rgba(0,0,0,0.03)',
            }}
          />
        </Animated.View>
        {/* Where the data comes from (286:16524) */}
        <View style={{ paddingLeft: 11 }}>
          {source ? <T size={13} line={15} color="rgba(0,0,0,0.35)">{source}</T> : <MorningstarMark />}
        </View>
      </Presence>
    </View>
  );
}

ResearchLive.cardWidth = researchLiveCardWidth;

// MARK: The line

/**
 * "Capturing Fund reports" (274:3222): the verb in black, its object greyed; reading names each site with its
 * icon, a new one every 0.6s
 */
function StatusLine({ started, phase }: { started: number; phase: Phase }) {
  const step = useStep(started, 0.6);
  const reading = phase === 'reading';
  /** What it was last doing other than reading, kept while its words fade for the site's */
  const last = useRef<Phase>(phase);
  if (!reading) last.current = phase;
  const source = researchSources[(step * 3 + 5) % researchSources.length];
  const status = phaseStatus[last.current];
  const change = { opacity: 0, motion: spring(0.5, 0.88) };
  const row = { position: 'absolute', left: 11, top: 0, height: 21, flexDirection: 'row', alignItems: 'center', gap: 6 } as const;

  return (
    <View style={{ width: researchLiveCardWidth, height: 21 }}>
      <Presence show={reading} enter={change} exit={change} style={[row, { maxWidth: researchLiveCardWidth - 11 }]}>
        <SourceLogo domain={source.domain} size={15} />
        <T size={15} color="#000000">Reading</T>
        <T size={15} color="rgba(0,0,0,0.35)" numberOfLines={1} style={{ flexShrink: 1 }}>{source.domain}</T>
      </Presence>
      <Presence show={!reading} enter={change} exit={change} style={[row, { width: researchLiveCardWidth - 11 }]}>
        <T size={15} color="#000000">{status.verb}</T>
        <T size={15} color="rgba(0,0,0,0.35)" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ flexShrink: 1 }}>
          {status.object}
        </T>
      </Presence>
    </View>
  );
}

// MARK: The card

/** Where the middle of the band is, `sweep` of the way down a card `height` tall: from above it to below it */
function bandAt(sweep: number, height: number) {
  'worklet';
  return -BAND + (height + BAND * 2) * sweep;
}

/**
 * A visual on the card as the heat sweep has it: the band crosses the card from its top to its foot; behind the
 * band the new visual is revealed, ahead of it the old one remains. A visual is wiped in from the top as the band
 * that brings it passes, and wiped out from the top by the next one's.
 *
 * On iOS everything near the band is also warped (a distortion shader over the card's layer). There's no such
 * thing over React Native's views, so here the band only wipes and lights.
 */
function SweptVisual({ leaving, first, duration, cardHeight, children }: {
  leaving: boolean;
  /** The first on the card is simply there; the card itself arrives */
  first: boolean;
  duration: number;
  cardHeight: SharedValue<number>;
  children: React.ReactNode;
}) {
  const revealed = useSharedValue(first ? 1 : 0);
  const wiped = useSharedValue(0);
  useEffect(() => {
    if (!first) revealed.value = withTiming(1, { duration: duration * 1000, easing: smoothstep });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (leaving) wiped.value = withTiming(1, { duration: duration * 1000, easing: smoothstep });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving]);

  /** How far down its window stands: from the band down while it's leaving, down to the band while it's coming */
  const offset = useDerivedValue(() =>
    leaving
      ? Math.max(0, bandAt(wiped.value, cardHeight.value))
      : Math.min(TALLEST, bandAt(revealed.value, cardHeight.value)) - TALLEST,
  );
  const window = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  const held = useAnimatedStyle(() => ({ transform: [{ translateY: -offset.value }] }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: 0, top: 0, width: researchLiveCardWidth, height: TALLEST, overflow: 'hidden' }, window]}
    >
      <Animated.View style={[{ width: researchLiveCardWidth, height: TALLEST }, held]}>{children}</Animated.View>
    </Animated.View>
  );
}

/**
 * Glass light band, feathered smoothly above and below: heat colours spread through its thickness, warm on top,
 * cool below, lightening what's under them, and a faint light at its core. (Drawn as gradients that already carry
 * the feathering; iOS blurs and masks them.)
 */
function GlassBand({ duration, cardHeight }: { duration: number; cardHeight: SharedValue<number> }) {
  const sweep = useSharedValue(0);
  useEffect(() => {
    sweep.value = withTiming(1, { duration: duration * 1000, easing: smoothstep });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const placed = useAnimatedStyle(() => ({
    opacity: sweep.value > 0 && sweep.value < 1 ? 1 : 0,
    transform: [{ translateY: bandAt(sweep.value, cardHeight.value) - BAND / 2 }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: -20, top: 0, width: researchLiveCardWidth + 40, height: BAND }, placed]}
    >
      <LinearGradient
        colors={[
          hex(0xff8a65, 0), hex(0xffb05a, 0.024), hex(0xffd54f, 0.08), hex(0xc3e075, 0.136), hex(0x9be78e, 0.16),
          hex(0x73eea8, 0.136), hex(0x68e1c0, 0.08), hex(0x66cbdb, 0.024), hex(0x64b5f6, 0),
        ]}
        locations={[0, 0.15, 0.3, 0.42, 0.5, 0.58, 0.7, 0.85, 1]}
        style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, mixBlendMode: 'plus-lighter' }}
      />
      <LinearGradient
        colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.18)', 'rgba(255,255,255,0)']}
        style={{ position: 'absolute', left: 0, right: 0, top: BAND / 2 - 45, height: 90 }}
      />
    </Animated.View>
  );
}
