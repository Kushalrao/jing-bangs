import { Canvas, Circle, DashPathEffect, Group, LinearGradient, Path, vec } from '@shopify/react-native-skia';
import React, { useMemo } from 'react';
import { View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle, useDerivedValue } from 'react-native-reanimated';

import { At, easeOut, hex, Swap } from '../../ds';
import { useElapsed } from './effects';
import { Phase, phaseCardHeight } from './phases';
import { SourceLogo } from './sources';
import { useStep } from './tasks';
import { T } from './type';

// MARK: Data
//
// Real figures, from public NAV and portfolio listings (5paisa, Coin by Zerodha, Sharpely, Dezerv, PolicyBazaar),
// for the direct growth plans, as dated beside each.

/** A fund's NAV over some real dates */
type NAVSeries = { fund: string; points: [date: string, nav: number][] };

const navSeries: NAVSeries[] = [
  // 5paisa daily NAV posts, Sep–Oct 2026
  {
    fund: 'SBI Contra',
    points: [
      ['3 Sep', 415.18], ['4 Sep', 415.17], ['9 Sep', 409.45], ['10 Sep', 409.21], ['11 Sep', 408.97],
      ['15 Sep', 403.77], ['18 Sep', 408.33], ['24 Sep', 411.70], ['25 Sep', 406.00], ['30 Sep', 397.65],
      ['9 Oct', 392.26], ['14 Oct', 391.08], ['23 Oct', 387.11], ['26 Oct', 389.60], ['28 Oct', 390.08],
    ],
  },
  // 5paisa and Coin by Zerodha, Oct–Nov 2026
  { fund: 'Nippon India Small Cap', points: [['23 Oct', 189.21], ['26 Oct', 190.99], ['3 Nov', 196.56]] },
  // PolicyBazaar and Sharpely, Sep–Oct 2026
  { fund: 'Axis Small Cap', points: [['4 Sep', 137.66], ['15 Sep', 134.20], ['1 Oct', 132.52]] },
];

/** NAV and trailing returns */
type FundReturns = { fund: string; asOf: string; nav: number; returns: number[] };

const fundReturns: FundReturns[] = [
  // Coin by Zerodha / Sharpely / 5paisa, 3 Nov 2026
  { fund: 'Nippon India Small Cap', asOf: '3 Nov', nav: 196.56, returns: [1.53, 13.07, 17.01] },
  // 5paisa, 28 Oct 2026
  { fund: 'SBI Contra', asOf: '28 Oct', nav: 390.08, returns: [-9.19, 10.09, 12.95] },
];

export const rupees = (value: number) => `₹${value.toFixed(2)}`;
export const percent = (value: number) => `${value.toFixed(2)}%`;

const GREEN = hex(0x38c314);
const ORANGE = hex(0xe3521b);

export type VisualProps = {
  /** When it began showing, in milliseconds since the epoch */
  started: number;
  /** How many times faster than written its own motion runs */
  pace: number;
};

function smoothstep(x: number) {
  'worklet';
  const c = Math.min(Math.max(x, 0), 1);
  return c * c * (3 - 2 * c);
}

// MARK: Capturing: a fund's NAV, drawn, then running (270:16266)

/** Each fund's line draws in, then a point keeps running along it, before the next */
const PER_FUND = 4.0 / navSeries.length;

export function FundChart({ started, pace }: VisualProps) {
  const t = useElapsed(started, pace);
  return (
    <View style={{ width: 340, height: phaseCardHeight.capturing }}>
      {navSeries.map((series, index) => <FundChartTurn key={series.fund} series={series} index={index} t={t} />)}
    </View>
  );
}

/**
 * One fund's turn on the chart. All of them are kept drawn, and which one shows is settled frame by frame with
 * the line's own progress, so a new fund never shows for a frame with the last one's line.
 */
function FundChartTurn({ series, index, t }: { series: NAVSeries; index: number; t: SharedValue<number> }) {
  const own = useDerivedValue(() => Math.max(0, t.value) % PER_FUND);
  const showing = useAnimatedStyle(() => ({
    opacity: Math.floor(Math.max(0, t.value) / PER_FUND) % navSeries.length === index ? 1 : 0,
  }));
  const p = series.points;
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, showing]}>
      <NAVLineChart
        title={series.fund}
        navs={p.map(([, nav]) => nav)}
        dates={[p[0][0], p[Math.floor(p.length / 2)][0], p[p.length - 1][0]]}
        t={own}
      />
    </Animated.View>
  );
}

type Point = { x: number; y: number };

/** The line through the points, each stretch easing out of one and into the next, as an SVG path */
function smooth(points: Point[]) {
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const dx = (b.x - a.x) / 2;
    d += ` C ${a.x + dx} ${a.y} ${b.x - dx} ${b.y} ${b.x} ${b.y}`;
  }
  return d;
}

/** The same line walked in short steps: how far along it each step is, and where, as `[length, x, y, ...]` */
function walk(points: Point[]) {
  const steps = 24;
  const table = [0, points[0].x, points[0].y];
  let length = 0;
  let last = points[0];
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    const dx = (b.x - a.x) / 2;
    for (let s = 1; s <= steps; s += 1) {
      const u = s / steps;
      const v = 1 - u;
      const x = v * v * v * a.x + 3 * v * v * u * (a.x + dx) + 3 * v * u * u * (b.x - dx) + u * u * u * b.x;
      const y = v * v * v * a.y + 3 * v * v * u * a.y + 3 * v * u * u * b.y + u * u * u * b.y;
      length += Math.hypot(x - last.x, y - last.y);
      table.push(length, x, y);
      last = { x, y };
    }
  }
  return table;
}

/** Where the line is, `along` of the way down its length (0 to 1) */
function pointAlong(table: number[], along: number) {
  'worklet';
  const count = table.length / 3;
  const target = Math.min(1, Math.max(0, along)) * table[(count - 1) * 3];
  let low = 0;
  let high = count - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (table[mid * 3] <= target) low = mid;
    else high = mid;
  }
  const span = table[high * 3] - table[low * 3];
  const k = span > 0 ? (target - table[low * 3]) / span : 0;
  return {
    x: table[low * 3 + 1] + (table[high * 3 + 1] - table[low * 3 + 1]) * k,
    y: table[low * 3 + 2] + (table[high * 3 + 2] - table[low * 3 + 2]) * k,
  };
}

export type NAVLineChartProps = {
  title: string;
  navs: number[];
  /** The first, middle and last dates */
  dates: string[];
  /** Beside the change, e.g. which period it covers */
  caption?: string;
  /** Another shape, 0…1 from its low to its high, laid over the line on the same scale */
  overlay?: number[];
  /** Seconds since it was shown */
  t: SharedValue<number>;
  width?: number;
  plotHeight?: number;
  /** The point runs along it once, over this long, and rests at the end; otherwise it keeps going round */
  runOnce?: number;
};

/** Room round the plot for the point's halo, which the line's ends carry past the plot's edge */
const HALO = 10;

/**
 * A fund's NAV as a line (270:16266): its name, the latest NAV and the change, the line drawn in and then a point
 * running along it, the high and low down the right, and dates along the foot. Optionally with another curve
 * dashed over it, scaled the same way, to set one shape against the other.
 */
export function NAVLineChart({ title, navs, dates, caption, overlay, t, width = 340, plotHeight = 100, runOnce }: NAVLineChartProps) {
  const first = navs[0];
  const latest = navs[navs.length - 1];
  const change = ((latest - first) / first) * 100;
  const low = Math.min(...navs);
  const high = Math.max(...navs);
  const span = Math.max(high - low, 0.01);
  // A little room above and below the line
  const floor = low - span * 0.15;
  const ceiling = high + span * 0.15;
  const plotWidth = width - 70;
  const w = plotWidth;
  const h = plotHeight;
  const tint = change >= 0 ? 0x3fd519 : 0xe3521b;

  const { line, area, theirs, table } = useMemo(() => {
    const y = (nav: number) => h * (1 - (nav - floor) / (ceiling - floor));
    const points = navs.map((nav, i) => ({ x: (w * i) / (navs.length - 1), y: y(nav) }));
    const path = smooth(points);
    return {
      line: path,
      area: `${path} L ${w} ${h} L 0 ${h} Z`,
      theirs: overlay && overlay.length > 1
        ? smooth(overlay.map((u, i) => ({ x: (w * i) / (overlay.length - 1), y: y(low + u * span) })))
        : null,
      table: walk(points),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navs, overlay, w, h]);

  const drawn = useDerivedValue(() => Math.min(1, Math.max(0, t.value / 0.6)));
  const uncovered = useDerivedValue(() => ({ x: 0, y: 0, width: w * drawn.value, height: h }));
  // Once drawn, a point runs along it, over and over
  const dot = useDerivedValue(() => {
    const along = drawn.value < 1
      ? drawn.value
      : runOnce !== undefined ? Math.min(1, (t.value - 0.6) / runOnce) : ((t.value - 0.6) / 0.9) % 1;
    return pointAlong(table, Math.max(0.001, along));
  });
  const dotX = useDerivedValue(() => dot.value.x);
  const dotY = useDerivedValue(() => dot.value.y);

  return (
    <View style={{ width, height: 62 + plotHeight + 14 + 17 + 12 }}>
      <At x={13} y={13} style={{ width: width - 26, height: 19 }}>
        <T size={15} line={19} color="rgba(0,0,0,0.57)" numberOfLines={1}>{title}</T>
      </At>
      <At x={13} y={35} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 21 }}>
        <T size={17} color="#000000">{rupees(latest)}</T>
        <T face="walsheimMedium" size={13} color={change >= 0 ? GREEN : ORANGE}>{(change >= 0 ? '+' : '') + percent(change)}</T>
        {caption ? <T size={13} color="rgba(0,0,0,0.4)">{caption}</T> : null}
      </At>
      <Canvas
        pointerEvents="none"
        style={{ position: 'absolute', left: 13 - HALO, top: 62 - HALO, width: w + HALO * 2, height: h + HALO * 2 }}
      >
        <Group transform={[{ translateX: HALO }, { translateY: HALO }]}>
          <Group clip={uncovered}>
            <Path path={area}>
              <LinearGradient start={vec(0, 0)} end={vec(0, h)} colors={[hex(tint, 0.25), hex(tint, 0)]} />
            </Path>
          </Group>
          {theirs ? (
            <Path path={theirs} style="stroke" strokeWidth={1.6} strokeCap="round" color="rgba(0,0,0,0.35)">
              <DashPathEffect intervals={[4, 4]} />
            </Path>
          ) : null}
          <Path path={line} style="stroke" strokeWidth={2.2} strokeCap="round" strokeJoin="round" color={hex(tint)} start={0} end={drawn} />
          <Circle cx={dotX} cy={dotY} r={9} color={hex(tint, 0.25)} />
          <Circle cx={dotX} cy={dotY} r={4} color={hex(tint)} />
        </Group>
      </Canvas>
      {[high, low].map((nav, i) => (
        <At key={i} x={width - 60 - 6} y={62 + plotHeight * (1 - (nav - floor) / (ceiling - floor)) - 8.5} style={{ width: 60, height: 17 }}>
          <T size={12} line={17} tracking={0.4} color="rgba(0,0,0,0.4)" align="right">{rupees(nav)}</T>
        </At>
      ))}
      <At x={13} y={62 + plotHeight + 14} style={{ flexDirection: 'row', justifyContent: 'space-between', width: plotWidth, height: 17 }}>
        {dates.map((date, i) => <T key={i} size={12} line={17} tracking={0.4} color="rgba(0,0,0,0.6)">{date}</T>)}
      </At>
      <At x={0} y={62 + plotHeight + 6} style={{ width, height: 0.7, backgroundColor: 'rgba(0,0,0,0.12)' }} />
    </View>
  );
}

// MARK: The equity year's steps, each as the returns card is set (274:3300): what it's on, then its figures

/**
 * One showing of the card: what it's about, an aside, and up to three figures; a figure's tint is green for
 * true, orange for false, black for none
 */
type Fact = { title: string; aside: string; figures: [label: string, value: string, up: boolean | null][] };

/** Morningstar category performance, one year to 15 November 2026: lowest, average and highest fund */
const categoryFacts: Fact[] = ([
  ['Small company funds', '-7.92%', '9.66%', '26.58%'],
  ['Mid-sized company funds', '-2.58%', '4.68%', '17.55%'],
  ['Any size funds', '-16.35%', '3.73%', '24.12%'],
  ['Large company funds', '-4.46%', '0.31%', '25.42%'],
] as const).map(([title, lowest, average, highest]) => ({
  title, aside: '1 year', figures: [['Lowest', lowest, false], ['Average', average, true], ['Highest', highest, true]],
}));

/** Decade's comparison of two three-year periods, 24 August 2026 */
const winnerFacts: Fact[] = ([
  ['Large company funds', 'Told us little'],
  ['Mid-sized company funds', 'Told us little'],
  ['Small company funds', 'Tended to slip'],
  ['Any size funds', 'Some stayed ahead'],
] as const).map(([title, found]) => ({
  title, aside: '3 years on', figures: [['Earlier winners', found, null], ['', '', null], ['Funds studied', '12 to 32', null]],
}));

/**
 * The four funds the import brought in: an assumed ₹31 lakh portfolio, at their real one-year returns as on 16 Nov
 * 2026 (the same figures as the report that follows, `ReportContent.portfolio`)
 */
const holdingFacts: Fact[] = ([
  ['ICICI Pru Gold ETF FOF', 'Regular', '₹4,00,000', '₹4,23,080', '5.77%', true],
  ['Axis Ultra Short Term', 'Direct', '₹9,00,000', '₹9,60,300', '6.7%', true],
  ['HDFC Short Term', 'Regular', '₹6,00,000', '₹6,25,740', '4.29%', true],
  ['Kotak Large Cap', 'Direct', '₹11,00,000', '₹10,98,130', '0.17%', false],
] as const).map(([title, plan, invested, value, year, up]) => ({
  title, aside: plan, figures: [['Invested', invested, null], ['Value', value, null], ['1 year', year, up]],
}));

function factsFor(phase: Phase): Fact[] {
  switch (phase) {
    case 'holdings': return holdingFacts;
    case 'markets':
      return [{
        title: 'Your 4 funds', aside: '1 year',
        figures: [['Your funds', '₹1,07,250', true], ['Similar funds', '₹1,16,460', true], ['Behind by', '₹9,210', null]],
      }];
    case 'difference':
      return [{
        title: 'Kotak Large Cap', aside: 'Held you back',
        figures: [['Behind by', '₹12,430', false], ['Other three', '₹3,220', true], ['Most added', 'Axis', null]],
      }];
    case 'categories': return categoryFacts;
    case 'worth':
      return [{
        title: 'Small company funds', aside: '₹10,000',
        figures: [['Lowest', '₹9,208', false], ['Highest', '₹12,658', true], ['Between them', '₹3,450', null]],
      }];
    case 'winners': return winnerFacts;
    case 'review':
      return [{
        title: 'Tata Small Cap Fund', aside: 'Neutral',
        figures: [['Rating', '2.5 of 5', null], ['Largest fall', '30.9%', false], ['₹10,000 fell to', '₹6,910', null]],
      }];
    case 'news':
      return [{
        title: 'Indian shares', aside: 'This week',
        figures: [['Friday', 'Fell', false], ['The week', 'Higher', true], ['Concerns', 'Oil, inflation', null]],
      }];
    default: return [];
  }
}

/** One showing to the next as a whole, so no figure is ever half one and half the other */
const turnOver = { enter: { opacity: 0, motion: easeOut(0.25) }, exit: { opacity: 0, motion: easeOut(0.25) } };

export function ResearchFacts({ phase, started, pace }: VisualProps & { phase: Phase }) {
  const all = useMemo(() => factsFor(phase), [phase]);
  // Each showing gets about a second, the last one staying
  const index = useStep(started, 1.05, pace, Math.max(0, all.length - 1));
  const fact = all[index];
  if (!fact) return null;
  return (
    <Swap id={index} {...turnOver} style={{ position: 'absolute', left: 0, top: 0, width: 340, height: 118 }}>
      <At x={13} y={13} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 21 }}>
        <T size={17} color="#000000">{fact.title}</T>
        <T size={17} color="rgba(0,0,0,0.35)">{fact.aside}</T>
      </At>
      <At x={0} y={47} style={{ width: 340, height: 0.7, backgroundColor: 'rgba(0,0,0,0.12)' }} />
      {fact.figures.map(([label, value, up], i) => {
        const x = 13 + i * 108;
        return (
          <React.Fragment key={i}>
            <At x={x} y={56}>
              <T size={15} line={19} color="rgba(0,0,0,0.57)">{label}</T>
            </At>
            <At x={x} y={78} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, height: 21 }}>
              {up === null ? null : <Arrow up={up} />}
              <T face="walsheimMedium" size={15} tracking={0.4} color={up === null ? '#000000' : up ? GREEN : ORANGE}>{value}</T>
            </At>
          </React.Fragment>
        );
      })}
    </Swap>
  );
}

// MARK: Comparing: NAV and returns, fund by fund (274:3300)

export function ReturnsTable({ started, pace }: VisualProps) {
  const index = useStep(started, 1.5, pace) % fundReturns.length;
  const fund = fundReturns[index];
  return (
    // One fund to the next as a whole, so no figure is ever half one and half the other
    <Swap id={index} {...turnOver} style={{ position: 'absolute', left: 0, top: 0, width: 340, height: 118 }}>
      <At x={13} y={13} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 21 }}>
        <T size={17} color="#000000">{fund.fund}</T>
        <T size={17} color="rgba(0,0,0,0.35)">{fund.asOf}</T>
      </At>
      <At x={0} y={47} style={{ width: 340, height: 0.7, backgroundColor: 'rgba(0,0,0,0.12)' }} />
      {['NAV', '1 year', '3 years', '5 years'].map((period, i) => {
        const x = 13 + i * 85;
        const r = fund.returns[i - 1];
        return (
          <React.Fragment key={period}>
            <At x={x} y={56}>
              <T size={15} line={19} color="rgba(0,0,0,0.57)">{period}</T>
            </At>
            <At x={x} y={78} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, height: 21 }}>
              {i === 0 ? (
                <T face="walsheimMedium" size={15} tracking={0.4} color="#000000">{rupees(fund.nav)}</T>
              ) : (
                // With an arrow, green up or orange down
                <>
                  <Arrow up={r >= 0} />
                  <T face="walsheimMedium" size={15} tracking={0.75} color={r < 0 ? ORANGE : GREEN}>{percent(r)}</T>
                </>
              )}
            </At>
          </React.Fragment>
        );
      })}
    </Swap>
  );
}

/** A small triangle, 8.5 × 4.6 in a 15pt square: green pointing up or orange pointing down */
function Arrow({ up }: { up: boolean }) {
  return (
    <View style={{ width: 15, height: 15, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 0, height: 0, borderLeftWidth: 4.25, borderRightWidth: 4.25, borderBottomWidth: 4.6,
          borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: up ? GREEN : ORANGE,
          transform: [{ rotate: up ? '0deg' : '180deg' }],
        }}
      />
    </View>
  );
}

// MARK: Scanning: a fund's top holdings, rolling (274:3397)

/** HDFC Mid Cap Fund's largest holdings, % of the fund, 30 Sep 2026 (Dezerv) */
type Holding = { ticker: string; name: string; domain: string; weight: number };
const holdings: Holding[] = [
  { ticker: 'FEDBNK', name: 'Federal Bank', domain: 'federalbank.co.in', weight: 4.0 },
  { ticker: 'AUBANK', name: 'AU Small Fin.', domain: 'aubank.in', weight: 3.9 },
  { ticker: 'MFSL', name: 'Max Financial', domain: 'maxfinancialservices.com', weight: 3.5 },
  { ticker: 'IPCA', name: 'Ipca Labs', domain: 'ipca.com', weight: 3.4 },
];
const HOLDING_ROW = 41;
/** The longest bar is this share of the fund */
const FULL_SCALE = 4.5;

export function HoldingBars({ started, pace }: VisualProps) {
  const t = useElapsed(started, pace);
  // Ticks up a row at a time, like a ticker: a quick step every 0.7s, then a hold. The list comes round every
  // four rows, so two rounds of it are laid out and moved up by how far into a round it is: each row is the same
  // row stepping up, not a slot redrawn.
  const rolled = useAnimatedStyle(() => {
    const at = Math.max(0, t.value);
    const first = Math.floor(at / 0.7);
    const into = Math.min(1, (at - first * 0.7) / 0.25);
    // one row above, leaving as the next comes in at the foot
    const through = first - 1 + smoothstep(into);
    const round = ((through % holdings.length) + holdings.length) % holdings.length;
    return { transform: [{ translateY: -round * HOLDING_ROW }] };
  });
  return (
    <View style={{ width: 340, height: phaseCardHeight.scanning, overflow: 'hidden' }}>
      <Animated.View style={rolled}>
        {Array.from({ length: holdings.length * 2 }, (_, i) => <HoldingRow key={i} holding={holdings[i % holdings.length]} />)}
      </Animated.View>
    </View>
  );
}

function HoldingRow({ holding }: { holding: Holding }) {
  return (
    <View style={{ width: 340, height: HOLDING_ROW }}>
      <At x={15} y={12} style={{ width: 52, height: 17 }}>
        <T size={13 * 0.8} line={17} color="#000000" numberOfLines={1}>{holding.ticker}</T>
      </At>
      <At x={69} y={13}>
        <SourceLogo domain={holding.domain} size={15} />
      </At>
      <At x={87} y={12} style={{ width: 90, height: 17 }}>
        <T size={13 * 0.8} line={17} tracking={0.48} color="rgba(0,0,0,0.4)" numberOfLines={1}>{holding.name}</T>
      </At>
      <At x={180} y={9} style={{ width: (145 * holding.weight) / FULL_SCALE, height: 23, backgroundColor: hex(0x75f455) }} />
      <At x={184} y={12}>
        <T size={12 * 0.8} line={17} tracking={0.67} color="rgba(0,0,0,0.55)">{`${holding.weight.toFixed(1)}%`}</T>
      </At>
      <At x={0} y={41} style={{ width: 340, height: 0.7, backgroundColor: 'rgba(0,0,0,0.08)' }} />
    </View>
  );
}

// MARK: Mapping: a fund's sectors, as blocks that build, then settle to their share (274:3577)

type Rect = { x: number; y: number; width: number; height: number };
/** HDFC Mid Cap Fund, % of the fund by sector, 30 Apr 2026 (aggregator data); the rest is everything else */
type Block = { sector: string; share: number; color: number; a: Rect; b: Rect };
/** Where each lands as it builds, then its place sized to its share */
const blocks: Block[] = [
  { sector: 'Financial', share: 27.2, color: 0xd4f2fa, a: { x: 9, y: 9, width: 147, height: 71 }, b: { x: 9, y: 9, width: 138, height: 162 } },
  { sector: 'Consumer', share: 16.4, color: 0xb0fa9d, a: { x: 9, y: 85, width: 147, height: 106 }, b: { x: 9, y: 176, width: 138, height: 96 } },
  { sector: 'Healthcare', share: 14.7, color: 0xfaf7d4, a: { x: 9, y: 196, width: 147, height: 76 }, b: { x: 152, y: 125, width: 80, height: 147 } },
  { sector: 'Industrials', share: 9.9, color: 0xd4f2fa, a: { x: 161, y: 9, width: 97, height: 93 }, b: { x: 237, y: 125, width: 52, height: 147 } },
  { sector: 'Tech', share: 7.8, color: 0xb0fa9d, a: { x: 263, y: 9, width: 68, height: 93 }, b: { x: 294, y: 125, width: 37, height: 147 } },
  { sector: 'Others', share: 24.0, color: 0xfaf7d4, a: { x: 161, y: 107, width: 170, height: 165 }, b: { x: 152, y: 9, width: 179, height: 111 } },
];

export function SectorBlocks({ started, pace }: VisualProps) {
  const t = useElapsed(started, pace);
  return (
    <View style={{ width: 340, height: 281 }}>
      {blocks.map((block, index) => <SectorBlock key={block.sector} block={block} index={index} t={t} />)}
    </View>
  );
}

function SectorBlock({ block, index, t }: { block: Block; index: number; t: SharedValue<number> }) {
  const { a, b } = block;
  // Each lands 0.25s after the last; 0.5s after they're all in, they settle to their shares
  const placed = useAnimatedStyle(() => {
    const settle = smoothstep((t.value - (0.25 * blocks.length + 0.5)) / 0.8);
    const landed = smoothstep((t.value - 0.25 * index) / 0.35);
    return {
      left: a.x + (b.x - a.x) * settle,
      top: a.y + (b.y - a.y) * settle,
      width: Math.max(0, a.width + (b.width - a.width) * settle),
      height: Math.max(0, a.height + (b.height - a.height) * settle),
      opacity: landed,
      transform: [{ scale: 0.6 + 0.4 * landed }],
    };
  });
  const labelled = useAnimatedStyle(() => {
    const settle = smoothstep((t.value - (0.25 * blocks.length + 0.5)) / 0.8);
    const width = a.width + (b.width - a.width) * settle;
    const height = a.height + (b.height - a.height) * settle;
    return { opacity: width > 34 && height > 40 ? 1 : 0 };
  });
  const large = useAnimatedStyle(() => {
    const settle = smoothstep((t.value - (0.25 * blocks.length + 0.5)) / 0.8);
    return { opacity: a.width + (b.width - a.width) * settle > 70 ? 1 : 0 };
  });
  const small = useAnimatedStyle(() => {
    const settle = smoothstep((t.value - (0.25 * blocks.length + 0.5)) / 0.8);
    return { opacity: a.width + (b.width - a.width) * settle > 70 ? 0 : 1 };
  });
  const share = `${block.share.toFixed(1)}%`;
  return (
    <Animated.View
      style={[
        { position: 'absolute', borderRadius: 11, backgroundColor: hex(block.color), overflow: 'hidden', transformOrigin: 'left top' },
        placed,
      ]}
    >
      <Animated.View style={[{ paddingHorizontal: 7, paddingTop: 7, gap: 1 }, labelled]}>
        <T size={13} color="rgba(0,0,0,0.6)" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{block.sector}</T>
        <View>
          <Animated.View style={large}>
            <T face="walsheimMedium" size={17} color="rgba(0,0,0,0.85)" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{share}</T>
          </Animated.View>
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0, right: 0 }, small]}>
            <T face="walsheimMedium" size={13} color="rgba(0,0,0,0.85)" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{share}</T>
          </Animated.View>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

/** What a phase shows on the card */
export function PhaseVisual({ phase, started, pace }: VisualProps & { phase: Phase }) {
  switch (phase) {
    case 'capturing': return <FundChart started={started} pace={pace} />;
    case 'comparing': return <ReturnsTable started={started} pace={pace} />;
    case 'scanning': return <HoldingBars started={started} pace={pace} />;
    case 'mapping': return <SectorBlocks started={started} pace={pace} />;
    case 'reading': return null;
    default: return <ResearchFacts phase={phase} started={started} pace={pace} />;
  }
}
