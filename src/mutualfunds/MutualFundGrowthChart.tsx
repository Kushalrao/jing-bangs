import { Canvas, Group, LinearGradient as SkiaLinearGradient, Path, rect, Skia, SkPath, vec } from '@shopify/react-native-skia';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture } from 'react-native-gesture-handler';
import Animated, { DerivedValue, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import {
  animate, At, BorderTokens, ColorScale, GapText, Haptics, hex, Img, Motion, RadiusTokens, SpacingScale, spring, Swap,
} from '../ds';
import { Chart, chartsFor, FundRanking, MutualFund, navOf, percent, Period, PERIODS, scale, SPOKEN } from './data';
import { dsShadow } from './parts';

/**
 * A mutual fund's NAV over a period, as its page draws it (`MutualFundDetail`): the curve over its wash, the
 * prices at the trailing edge with today's NAV beside the end of the curve, and the periods under it.
 * (iOS `MutualFundGrowthChart.swift`.)
 *
 * It is drawn three ways. On the sheet's page (Figma 101:15003) it stands on the page's ground. In the card
 * (541:11300, which took the place of 101:15916) it has the fund's return over it and, under that, what funds of
 * its kind have returned on average, with that average's own line beside the fund's; its curve runs the card's
 * whole width, with no prices beside it, and its chosen period is ringed. In the pop-up the card opens out into it
 * is the card as it was (101:15916), taller: a line across at each marked price, the prices at the trailing edge,
 * and its chosen period filled.
 *
 * It can be read with a finger: a drag across it puts a line through the curve where the finger is, with a dot on
 * the curve and, in a pill over the line, the fund's NAV on that day and the day. The wash under the curve then
 * reaches only as far as the finger, and the curve runs on from there without it. The pill rides along with the
 * line and goes when the finger lifts, and the wash comes back under the whole curve. A drag up or down is left
 * to the page. In the pop-up a touch held on it reads it too; on the page a hold lifts the whole widget out
 * instead.
 *
 * A tap on a period moves the ring to it, and the curve and its prices change over to it (`chartsFor`).
 */
export type FundGrowthChartProps = {
  fund: MutualFund;
  /** Which of the three ways it is drawn (Swift: `style`) */
  look: 'sheet' | 'card' | 'popUp';
  /** The period shown, which the page keeps so that the card and its pop-up show the same one */
  period: Period;
  onPeriod: (period: Period) => void;
  /** The chart has begun to be read, or is no longer */
  onReading?: (reading: boolean) => void;
};

const axisInk = 'rgba(0,0,0,0.4)'; // Gap: black 40%, the chart's prices, is unbound
const periodInk = 'rgba(0,0,0,0.6)'; // Gap: black 60%, the periods not chosen, is unbound
const chartLine = hex(0x3fd519); // Gap: utility-green/400, the curve, has no semantic token
// Gap: #85FF66, under the curve, is unbound
const chartFill = ['rgba(133,255,102,0.6)', 'rgba(133,255,102,0.04)'];
const gridInk = 'rgba(0,0,0,0.13)'; // Gap: black 13%, the chart's line at a marked price, is unbound
const baseInk = 'rgba(0,0,0,0.33)'; // Gap: black 33%, the chart's base line, is unbound
const averageLine = hex(0x00e1ff); // Gap: #00E1FF, the average's line and its mark, is unbound
const gainInk = hex(0x3fd519); // Gap: utility-green/400 has no semantic token
const lossInk = hex(0xf0453a); // Gap: utility-red/500 has no semantic token

/** How a chart is laid out in its 364 pt of width */
type Geometry = {
  size: { width: number; height: number };
  /** Where the curve is drawn: down to where its wash ends and its lowest marked price is written */
  plot: { x: number; y: number; width: number; height: number };
  /** Where the marked prices end */
  trailing: number;
  /** Where the row of periods starts */
  periods: { x: number; y: number };
  /** How far down the chart can be read from */
  reach: number;
};

/**
 * The sheet's chart is 364 × 277, with its curve 290 across from 14 in, between 34.73 and 221.5 down. The card's
 * is the top 310 of the card, with its curve 334 across from 20 in, between 56 and 254 down, under the return and
 * the average (541:11302 …), and its periods 17 in. The pop-up's is the card as it was, with its curve 296 across
 * between 47 and 322 down.
 */
const GEOMETRY: Record<FundGrowthChartProps['look'], Geometry> = {
  sheet: { size: { width: 364, height: 277 }, plot: { x: 14, y: 34.73, width: 290, height: 186.77 }, trailing: 350, periods: { x: 11, y: 235 }, reach: 229 },
  card: { size: { width: 364, height: 310 }, plot: { x: 20, y: 56, width: 334, height: 198 }, trailing: 356, periods: { x: 17, y: 267 }, reach: 262 },
  popUp: { size: { width: 364, height: 378 }, plot: { x: 20, y: 47, width: 296, height: 275 }, trailing: 356, periods: { x: 6, y: 335 }, reach: 330 },
};

/** The curve's last day */
const TODAY = new Date(2026, 10, 21);
const CHANGE = spring(0.5, 0.86);
/** The first touch brings the pill in; the finger lifting takes it away */
const READ_IN = spring(0.3, 0.86);
const READ_OUT = spring(0.4, 0.86);
/**
 * 101:15011, 101:15926: where the frames put each period's middle. The card's first is a ring 40 across from the
 * row's start (541:11309); elsewhere its word starts there
 */
const middlesOf = (look: FundGrowthChartProps['look']) => [look === 'card' ? 20 : 9.5, 71, 130.5, 188, 247, 306.5];
/**
 * Room round the plot for the curve's own thickness, for the little it overshoots as it changes, and for the
 * average's line, which may stand a twentieth over the plot
 */
const ROOM = 12;

/** A period's curve in rupees, and the prices its chart runs between */
type Reading = {
  /** The fund's NAV at each point of the curve: today's, taken back along the curve */
  prices: number[];
  /** The price at the foot of the plot, a round one at or just under the lowest */
  base: number;
  /** The price at the top of the plot, the highest */
  high: number;
  /** The round prices written beside the curve are this far apart, and written to this many decimals */
  step: number;
  decimals: number;
};

function readingOf(chart: Chart, nav: number): Reading {
  const last = chart.series[chart.series.length - 1] ?? 1;
  const prices = chart.series.map((value) => (nav * value) / last);
  const low = prices.length > 0 ? Math.min(...prices) : 0;
  const high = Math.max(prices.length > 0 ? Math.max(...prices) : 1, low + 0.01);
  const marked = scale(low, high);
  return { prices, base: marked.base, high, step: marked.step, decimals: marked.decimals };
}

/**
 * A price as the chart writes it, after the rupee sign the frame gives it (101:15009). GT Walsheim has no rupee
 * sign, so the sign itself falls to the system's font.
 */
const rupees = (price: number, decimals: number) => `₹${price.toFixed(decimals)}`;

// MARK: The curve

/**
 * The fund's growth as a line across a box, each point as far up as its height says (0 at the foot, 1 at the
 * top); closed, it takes in the ground under the line, for the wash. `inset` moves the box in from the canvas's
 * corner by that much each way. (Swift: `GrowthCurve`.)
 */
export function growthCurve(heights: number[], width: number, height: number, closed: boolean, inset = 0): SkPath {
  'worklet';
  const path = Skia.PathBuilder.Make();
  const count = heights.length;
  if (count < 2) return path.build();
  for (let index = 0; index < count; index += 1) {
    const x = inset + (width * index) / (count - 1);
    const y = inset + height * (1 - heights[index]);
    if (index === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  if (closed) {
    path.lineTo(inset + width, inset + height);
    path.lineTo(inset, inset + height);
    path.close();
  }
  return path.build();
}

/**
 * The curve and its closed wash as Skia paths that move, point by point, from one set of heights to the next
 * with `motion` (SwiftUI's `GrowthCurve` drawn from an `AnimatableSeries` under `withAnimation`). A change is told
 * by the array itself, so keep `heights` the same array from one render to the next while it has not changed
 * (`useMemo`). Sets of different lengths change over at once.
 */
export function useGrowthCurve(
  heights: number[],
  size: { width: number; height: number; inset?: number },
  motion: Motion | null,
): { line: DerivedValue<SkPath>; wash: DerivedValue<SkPath> } {
  const from = useSharedValue(heights);
  const to = useSharedValue(heights);
  const morph = useSharedValue(1);
  const before = useRef(heights);
  const { width, height } = size;
  const inset = size.inset ?? 0;

  useEffect(() => {
    if (before.current === heights) return;
    before.current = heights;
    const a = from.value;
    const b = to.value;
    const along = morph.value;
    if (motion === null || motion.kind === 'none' || b.length !== heights.length) {
      from.value = heights;
      to.value = heights;
      morph.value = 1;
      return;
    }
    // From wherever the curve has got to
    from.value = b.map((value, index) => (a[index] ?? value) + (value - (a[index] ?? value)) * along);
    to.value = heights;
    morph.value = 0;
    animate(morph, 1, motion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heights]);

  const line = useDerivedValue(() => {
    const a = from.value;
    const b = to.value;
    const p = morph.value;
    const now: number[] = [];
    for (let index = 0; index < b.length; index += 1) now.push((a[index] ?? b[index]) + (b[index] - (a[index] ?? b[index])) * p);
    return growthCurve(now, width, height, false, inset);
  });
  const wash = useDerivedValue(() => {
    const a = from.value;
    const b = to.value;
    const p = morph.value;
    const now: number[] = [];
    for (let index = 0; index < b.length; index += 1) now.push((a[index] ?? b[index]) + (b[index] - (a[index] ?? b[index])) * p);
    return growthCurve(now, width, height, true, inset);
  });
  return { line, wash };
}

// MARK: Reading with a finger

export type ChartDragOptions = {
  /** The finger is at this place in the detector's own view. Called on the JS thread. */
  onMove: (x: number, y: number) => void;
  /** The finger has lifted, or the touch was taken away */
  onEnd: () => void;
  /** A touch held for 0.15 s reads the chart too, where it is held and then wherever it moves (Swift: `ChartHold`) */
  hold?: boolean;
  /**
   * A worklet that names what is under a place, a point of the curve say: `onMove` is then called only when that
   * changes, which keeps a drag from crossing to the JS thread at every frame
   */
  under?: (x: number, y: number) => number;
};

/**
 * A drag across a chart reads it. It begins only when the finger sets off sideways, so a drag up or down is left
 * to the page. (Swift: `ChartDrag`, and `ChartHold` with `hold`.) The gesture is for a `GestureDetector`.
 */
export function useChartDrag({ onMove, onEnd, hold = false, under }: ChartDragOptions) {
  const last = useSharedValue<number | null>(null);
  const touching = useSharedValue(false);
  const move = (x: number, y: number) => {
    'worklet';
    touching.value = true;
    if (under) {
      const now = under(x, y);
      if (now === last.value) return;
      last.value = now;
    }
    scheduleOnRN(onMove, x, y);
  };
  const lift = () => {
    'worklet';
    if (!touching.value) return;
    touching.value = false;
    last.value = null;
    scheduleOnRN(onEnd);
  };
  const across = usePanGesture({
    activeOffsetX: [-10, 10],
    failOffsetY: [-10, 10],
    onActivate: (event) => {
      'worklet';
      move(event.x, event.y);
    },
    onUpdate: (event) => {
      'worklet';
      move(event.x, event.y);
    },
    onFinalize: lift,
  });
  const held = usePanGesture({
    enabled: hold,
    activateAfterLongPress: 150,
    onActivate: (event) => {
      'worklet';
      move(event.x, event.y);
    },
    onUpdate: (event) => {
      'worklet';
      move(event.x, event.y);
    },
    onFinalize: lift,
  });
  const either = useCompetingGestures(across, held);
  return hold ? either : across;
}

// MARK: The chart

export function FundGrowthChart({ fund, look, period, onPeriod, onReading }: FundGrowthChartProps) {
  const geometry = GEOMETRY[look];
  const { plot } = geometry;
  const plotFoot = plot.y + plot.height;

  /** Each period's curve, made once for the fund */
  const charts = useMemo(() => chartsFor(fund), [fund]);
  const shown = charts[period];
  const nav = navOf(fund);
  const reading = useMemo(() => readingOf(shown, nav), [shown, nav]);
  const rise = useMemo(
    () => reading.prices.map((price) => (price - reading.base) / (reading.high - reading.base)),
    [reading],
  );
  const count = reading.prices.length;
  // What funds of its kind have returned beside it: the fund's own curve, taken at the average's pace
  const peers = FundRanking.of(fund);
  const averageRise = useMemo(() => {
    const pace = Math.abs(fund.returned) > 0.01 ? peers.average / fund.returned : 1;
    const first = Math.max(reading.prices[0] ?? 1, 0.0001);
    return reading.prices.map((price) => {
      const at = first * Math.pow(Math.max(price / first, 0.0001), pace);
      return Math.min(Math.max((at - reading.base) / (reading.high - reading.base), -0.02), 1.05);
    });
  }, [reading, peers, fund.returned]);
  const middles = middlesOf(look);
  const riseOf = (price: number) => (price - reading.base) / (reading.high - reading.base);

  /** The point of the curve under the finger, while the chart is being read */
  const [read, setRead] = useState<number | null>(null);
  const readNow = useRef<number | null>(null);
  /** The last point read, which the line and the pill keep to as they go */
  const lastRead = useRef(count - 1);

  // 101:15005, 101:15006: the wash under the curve and the curve. Both are drawn from the period's own prices,
  // and move from one period's shape to the next's.
  const { line, wash } = useGrowthCurve(rise, { width: plot.width, height: plot.height, inset: ROOM }, CHANGE);
  // 541:11304: the average's line, under the fund's own
  const average = useGrowthCurve(averageRise, { width: plot.width, height: plot.height, inset: ROOM }, CHANGE).line;

  // How much the chart is being read, 0 to 1: the return gives way to the pill, the line and the dot
  const shownReading = useSharedValue(0);
  // Where the wash stops, as a share of the plot's width; and what is left of its way there, which runs on under
  // a finger that has moved since
  const washEnd = useSharedValue(1);
  const washLag = useSharedValue(0);
  // How far the pill has moved off the chart's middle to stand over the finger, kept inside the chart
  const shift = useSharedValue(0);
  const ring = useSharedValue(middles[PERIODS.indexOf(period)]);

  const placeOf = (index: number) => ({
    x: plot.x + (plot.width * index) / Math.max(count - 1, 1),
    y: plotFoot - plot.height * riseOf(reading.prices[index] ?? reading.base),
  });
  const day = (index: number) => {
    const backSeconds = (shown.years * 365.25 * 86_400 * (count - 1 - index)) / Math.max(count - 1, 1);
    return new Date(TODAY.getTime() - backSeconds * 1000)
      .toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const touch = (x: number) => {
    // The point of the curve nearest a place across the chart
    const along = (x - plot.x) / plot.width;
    const index = Math.min(Math.max(Math.round(along * (count - 1)), 0), count - 1);
    if (index === readNow.current) return;
    const first = readNow.current === null;
    readNow.current = index;
    lastRead.current = index;
    const end = index / Math.max(count - 1, 1);
    // A NAV makes the pill about 160 across
    shift.value = Math.min(Math.max(placeOf(index).x, 82), 364 - 82) - 182;
    if (first) {
      Haptics.tap();
      onReading?.(true);
      // The first touch brings the pill in; after that it keeps up with the finger
      animate(shownReading, 1, READ_IN);
      washLag.value = washEnd.value + washLag.value - end;
      animate(washLag, 0, READ_IN);
    }
    washEnd.value = end;
    setRead(index);
  };
  const touchOver = () => {
    if (readNow.current === null) return;
    readNow.current = null;
    onReading?.(false);
    animate(shownReading, 0, READ_OUT);
    washLag.value = washEnd.value + washLag.value - 1;
    washEnd.value = 1;
    animate(washLag, 0, READ_OUT);
    setRead(null);
  };

  const choose = (chosen: Period) => {
    if (chosen === period) return;
    Haptics.tap();
    if (readNow.current !== null) {
      readNow.current = null;
      onReading?.(false);
      setRead(null);
    }
    animate(shownReading, 0, CHANGE);
    washLag.value = washEnd.value + washLag.value - 1;
    washEnd.value = 1;
    animate(washLag, 0, CHANGE);
    onPeriod(chosen);
  };

  // The ring goes to the chosen period, whoever chose it: the card and its pop-up show the same one
  const ringBefore = useRef(period);
  useEffect(() => {
    if (ringBefore.current === period) return;
    ringBefore.current = period;
    animate(ring, middles[PERIODS.indexOf(period)], CHANGE);
    lastRead.current = count - 1;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  const plotX = plot.x;
  const plotWidth = plot.width;
  const reads = useChartDrag({
    onMove: touch,
    onEnd: touchOver,
    hold: look === 'popUp',
    under: (x) => {
      'worklet';
      return Math.min(Math.max(Math.round(((x - plotX) / plotWidth) * (count - 1)), 0), count - 1);
    },
  });

  const now = reading.prices[count - 1] ?? nav;
  const end = plotFoot - plot.height * riseOf(now);
  // The round prices, each at its own height: those above the chart are left out, as the frame's ₹43 is cut off,
  // and so is one that today's NAV would be written over
  const marks: { price: number; y: number }[] = [];
  for (let price = reading.base; price <= reading.high + reading.step + reading.step * 1e-9; price += reading.step) {
    const y = plotFoot - plot.height * riseOf(price);
    if (y >= 12 && Math.abs(y - end) >= 15) marks.push({ price, y });
  }
  // Today's NAV beside the end of the curve: to the paisa where that keeps clear of the curve, as the frame's
  // ₹40.48 does, and to the rupee where it would not. A figure of the chart's is about 7 across.
  const nowDecimals = rupees(now, 2).length * 7 <= geometry.trailing - (plot.x + plot.width) - 4 ? 2 : 0;

  const washClip = useDerivedValue(() =>
    rect(0, 0, ROOM + plotWidth * Math.min(Math.max(washEnd.value + washLag.value, 0), 1), plot.height + 2 * ROOM));
  const gain = useAnimatedStyle(() => ({ opacity: 1 - Math.min(Math.max(shownReading.value, 0), 1) }));
  const averageWords = useAnimatedStyle(() => ({ opacity: 1 - Math.min(Math.max(shownReading.value, 0), 1) }));
  const readOpacity = useAnimatedStyle(() => ({ opacity: Math.min(Math.max(shownReading.value, 0), 1) }));
  const pill = useAnimatedStyle(() => ({
    opacity: Math.min(Math.max(shownReading.value, 0), 1),
    transform: [{ translateX: 0.5 + shift.value }],
  }));
  const ringAt = useAnimatedStyle(() => ({ transform: [{ translateX: ring.value - 20 }] }));

  const at = placeOf(Math.min(read ?? lastRead.current, count - 1));
  const pillIndex = Math.min(read ?? lastRead.current, count - 1);

  return (
    <View
      accessible={false}
      accessibilityLabel={`NAV over ${SPOKEN[period]}, now ${now.toFixed(2)} rupees`}
      style={{ width: geometry.size.width, height: geometry.size.height }}
    >
      {look !== 'sheet' && (
        <>
          {look === 'popUp' && (
            // 101:15918: a line at each marked price the curve reaches. Gap: 1 pt lines, not the hairline
            <Swap
              id={period}
              enter={{ opacity: 0, motion: CHANGE }}
              exit={{ opacity: 0, motion: CHANGE }}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            >
              {marks.filter((mark) => mark.y >= plot.y && mark.y < plotFoot - 1).map((mark) => (
                <At key={mark.price} x={plot.x} y={mark.y - 0.5} style={{ width: 338, height: 1, backgroundColor: gridInk }} />
              ))}
            </Swap>
          )}
          {/* 101:15919, 541:11301: the base line. Gap: a 1 pt line, not the hairline */}
          <At x={plot.x} y={plotFoot - 0.5} style={{ width: look === 'card' ? 333 : 338, height: 1, backgroundColor: baseInk }} />
          {/* 101:16715, 541:11325: the return, which gives way to the price's pill while the chart is being read */}
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 17, top: look === 'card' ? 15 : 19 }, gain]}>
            <FundGain fund={fund} />
          </Animated.View>
          {look === 'card' && (
            // 541:11331: what funds of its kind have returned on average, after the mark of its line.
            // Gap: 10 from the mark to the words, no spacing token
            <Animated.View
              pointerEvents="none"
              accessible
              accessibilityLabel={`Against ${peers.noun} funds' average of ${percent(peers.average)}`}
              style={[{ position: 'absolute', left: 20, top: 46, height: 19, flexDirection: 'row', alignItems: 'center', gap: 10 }, averageWords]}
            >
              {/* Gap: radius 3 has no radius token */}
              <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: averageLine }} />
              {/* P5 on its 19 pt line, in the tertiary ink */}
              <GapText family="walsheim" size={13} lineHeight={19} color={ColorScale.contentTertiary} numberOfLines={1}>
                {`vs Avg ${peers.noun} ${percent(peers.average)}`}
              </GapText>
            </Animated.View>
          )}
        </>
      )}

      <Canvas
        pointerEvents="none"
        style={{ position: 'absolute', left: plot.x - ROOM, top: plot.y - ROOM, width: plot.width + 2 * ROOM, height: plot.height + 2 * ROOM }}
      >
        {/* While the chart is being read the wash stops at the finger: the NAV in the pill is that day's, so what
            is filled is the time up to that day, and after it the curve goes on alone */}
        <Group clip={washClip}>
          <Path path={wash}>
            <SkiaLinearGradient start={vec(0, ROOM)} end={vec(0, ROOM + plot.height)} colors={chartFill} />
          </Path>
        </Group>
        {look === 'card' && (
          // Gap: the average's line is 2 pt, not the hairline
          <Path path={average} style="stroke" strokeWidth={2} strokeJoin="round" color={averageLine} />
        )}
        {/* Gap: the curve is 2.5 pt, not the hairline */}
        <Path path={line} style="stroke" strokeWidth={2.5} strokeJoin="round" color={chartLine} />
      </Canvas>

      {/* 101:15008 …: the prices at the trailing edge, and today's NAV beside the end of the curve (101:15009).
          One period's prices give way to the next's. The card has none (541:11300) */}
      {look !== 'card' && (
        <Swap
          id={period}
          enter={{ opacity: 0, motion: CHANGE }}
          exit={{ opacity: 0, motion: CHANGE }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          {marks.map((mark) => <Price key={mark.price} text={rupees(mark.price, reading.decimals)} y={mark.y} trailing={geometry.trailing} />)}
          <Price text={rupees(now, nowDecimals)} y={end} trailing={geometry.trailing} />
        </Swap>
      )}

      {/* The chart is read from the curve's own ground, not from the periods under it */}
      <GestureDetector gesture={reads}>
        <View collapsable={false} style={{ position: 'absolute', left: 0, top: 0, width: geometry.size.width, height: geometry.reach }} />
      </GestureDetector>

      {/* 101:15011, 101:15926: the periods, each where the frames put it, with the ring round the chosen one */}
      <At x={geometry.periods.x} y={geometry.periods.y} style={{ width: 316, height: 31 }}>
        {/* A ring on the sheet and in the card (101:15015, 541:11309); in the pop-up it is filled (101:15930) */}
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute', left: 0, top: 0, width: 40, height: 31, borderRadius: 15.5,
              backgroundColor: look === 'popUp' ? ColorScale.surfaceInverse : undefined,
              borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderStrong,
            },
            ringAt,
          ]}
        />
        {PERIODS.map((each, index) => (
          // A period is 31 tall in the frame; its tap target is 60 by 44
          <Pressable
            key={each}
            onPress={() => choose(each)}
            accessibilityRole="button"
            accessibilityLabel={SPOKEN[each]}
            accessibilityState={{ selected: each === period }}
            style={{ position: 'absolute', left: middles[index] - 30, top: -6.5, width: 60, height: 44, alignItems: 'center', justifyContent: 'center' }}
          >
            {/* Gap: Rg 15/21 at 7% tracking has no text style */}
            <GapText
              family="walsheim"
              size={15}
              lineHeight={21}
              trackingPercent={7}
              color={each !== period ? periodInk : look === 'popUp' ? ColorScale.contentOnColor : ColorScale.contentPrimary}
              numberOfLines={1}
            >
              {each}
            </GapText>
          </Pressable>
        ))}
      </At>

      {/* The line through the curve where the finger is, from under the pill to the foot of the plot, and the dot
          on the curve */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, readOpacity]}>
        <View style={{ position: 'absolute', left: at.x, top: 56, width: BorderTokens.hairline, height: plotFoot - 56, backgroundColor: ColorScale.borderStrong }} />
        {/* Gap: a 2 pt white ring round the dot, no spacing token */}
        <View
          style={{
            position: 'absolute', left: at.x - 6.5, top: at.y - 6.5, width: 13, height: 13, borderRadius: 6.5,
            backgroundColor: ColorScale.surfaceWidget, alignItems: 'center', justifyContent: 'center',
          }}
        >
          <View style={{ width: 9, height: 9, borderRadius: 4.5, backgroundColor: chartLine }} />
        </View>
      </Animated.View>

      {/* The pill over the line while the chart is being read: the fund's NAV at the finger, to the paisa, and
          the day. It is the first version's pill (37:4271); the later frames draw the chart at rest, with none. */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: 364, alignItems: 'center' }, pill]}>
        <View
          style={[
            {
              alignItems: 'center', backgroundColor: ColorScale.surfaceWidget, borderRadius: RadiusTokens.radius35,
              // Gap: 19 inside the pill, no spacing token
              paddingHorizontal: 19, paddingTop: SpacingScale.spaceSm, paddingBottom: SpacingScale.spaceXs,
            },
            dsShadow('shadow1'),
          ]}
        >
          {/* Gap: Md 27/29 at 4% tracking; N2 is the same at 9%. The words change at once: fading from one price
              to the next blurred them under a moving finger */}
          <GapText family="walsheim" medium size={27} lineHeight={29} trackingPercent={4} color={ColorScale.contentPrimary} numberOfLines={1}>
            {rupees(reading.prices[pillIndex] ?? now, 2)}
          </GapText>
          {/* Gap: Rg 13/17, Lb1 on the line this file gives it; 1 between the figure and its line */}
          <GapText family="walsheim" size={13} lineHeight={17} color={ColorScale.contentTertiary} numberOfLines={1} style={{ marginTop: 1 }}>
            {day(pillIndex)}
          </GapText>
        </View>
      </Animated.View>
    </View>
  );
}

/**
 * A price at the chart's trailing edge, centred on its own height. The prices end short of the chart's trailing
 * edge: 14 on the sheet, 8 in the card. Gap: Rg 12/17 at 7% tracking has no text style
 */
function Price({ text, y, trailing }: { text: string; y: number; trailing: number }) {
  return (
    <At x={0} y={y - 8.5} style={{ width: trailing, alignItems: 'flex-end' }}>
      <GapText family="walsheim" size={12} lineHeight={17} trackingPercent={7} color={axisInk} numberOfLines={1}>{text}</GapText>
    </At>
  );
}

/**
 * 101:15353, 101:16715: what a fund has returned a year, with an arrow before it and what it is over after it. A
 * loss is written in red after the arrow turned down.
 */
export function FundGain({ fund }: { fund: MutualFund }) {
  const up = fund.returned >= 0;
  const figure = percent(Math.abs(fund.returned));
  const over = fund.span === '3Y' ? 'a year over 3 years' : fund.span === '1Y' ? 'over 1 year' : 'a year since it began';
  return (
    // Gap: 5.5 between the arrow, the figure and the period, no spacing token
    <View
      accessible
      accessibilityLabel={`${up ? 'Up' : 'Down'} ${figure} ${over}`}
      style={{ height: 28, flexDirection: 'row', alignItems: 'center', gap: 5.5 }}
    >
      <Img name="MFDetailUp" style={{ tintColor: up ? gainInk : lossInk, transform: [{ scaleY: up ? 1 : -1 }] }} />
      {/* Gap: Md 21.6/28 has no text style */}
      <GapText family="walsheim" medium size={21.6} lineHeight={28} color={up ? gainInk : lossInk} numberOfLines={1}>{figure}</GapText>
      <GapText family="walsheim" medium size={21.6} lineHeight={28} color={ColorScale.contentDisabled} numberOfLines={1}>{fund.span}</GapText>
    </View>
  );
}
