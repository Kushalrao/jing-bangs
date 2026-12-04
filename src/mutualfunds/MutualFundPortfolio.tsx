import { Canvas, Group, LinearGradient as SkiaLinearGradient, Path, Rect, Skia, vec } from '@shopify/react-native-skia';
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  At, BorderTokens, ColorScale, DsText, GapText, Haptics, hex, ImageName, Img, Presence, RadiusTokens, SpacingScale, spring,
  springConfig, Swap,
} from '../ds';
import { ListedFund, MutualFundCatalogue } from './catalogue';
import { useChartDrag, useGrowthCurve } from './MutualFundGrowthChart';
import { PortfolioHistory } from './MutualFundPortfolioHistory';
import { TONES, toneFor } from './MutualFundRow';
import { FundKindChip } from './MutualFundSearch';
import { dsShadow, FundHouseLogo } from './parts';

/**
 * Figma "iPhone 14 Plus - 561" (137:28193, file `sub7vIn6sMBlHb4SIWHyek`): the mutual funds page under its
 * "Portfolio" tab. "Mutual funds portfolio" over a card of what is held (what it is worth against what was put in,
 * as a chart; the stretches it can be over; its worth, what was put in and the gain), then "12 Funds": the kinds
 * of fund as chips, and the funds held in a card, each with what it is worth and how that has moved. (iOS
 * `MutualFundPortfolio.swift`.)
 *
 * It is the page only: the bar with the back button and the tabs, the wash at the foot and the advisor's pill are
 * the mutual funds page's own (`MutualFundsHomeV2`), and stay as the tab changes. So is the room for the status
 * bar: the page that holds this one starts it there, as it starts its own.
 *
 * The chart changes over with the stretch chosen and can be read with a finger (`PortfolioSummary`). A tap on a
 * fund opens what is held of it (232:18617, `MutualFundInvestment`). The chips and "RETURNS" do not respond yet.
 *
 * Every figure is the frame's own, as written: it says "12 Funds" over the eight it draws, and their worth does
 * not add up to the card's.
 */
export type MutualFundPortfolioProps = {
  /** A fund of the portfolio's was tapped */
  onOpen: (holding: PortfolioHolding) => void;  /**
   * How far under the top of its room the title starts: 90 under the mutual funds homepage's bar, as the frame has
   * it, and less where there is no bar over it (the iOS app's Portfolio tab)
   */
  titleTop?: number;
  /**
   * The page's ground: the base surface, as the frame has it, or the mutual funds' own where it is one of their
   * tabs (`MUTUAL_FUNDS_GROUND`)
   */
  ground?: string;
  /** More room at the foot for the last fund to scroll clear of, as of a bar of tabs under the advisor's pill */
  footRoom?: number;
};

/** A fund held, as the frame writes it (241:5646) */
export type PortfolioHolding = {
  /** Its name as the frame writes it, a line break where the frame's has one */
  written: string;
  /** The fund house as listed, for its logo: "Nippon India Mutual Fund" */
  house: string;
  /** "Direct • Equity • Large cap" */
  kind: string;
  /** What is held of it, as written: "Rs4,12,118" */
  worth: string;
  /** How that has moved, in percent, and whether it is up */
  moved: number;
  up: boolean;
  /** Its rating out of five */
  score: number;
  /** Its scheme code in the list of active funds, where the list has it */
  code?: number;

  /** The name on one line, which is also what tells one holding from another (Swift's `id`) */
  name: string;
  /** What is held of it, in rupees */
  rupees: number;
  /**
   * What was put into it: what is held, taken back by how it has moved. (A sample: the frames give a fund what it
   * is worth and how that has moved, not what was put in.)
   */
  invested: number;
  /** What it has gained, or lost */
  returns: number;
};

/** Swift's `.rounded()`: to the nearest whole number, a half going away from zero */
const rounded = (value: number) => Math.sign(value) * Math.round(Math.abs(value));

function held(
  written: string, house: string, kind: string, worth: string, moved: number, up: boolean, score: number, code?: number,
): PortfolioHolding {
  const amount = Number(worth.replace(/[^0-9]/g, '')) || 0;
  const invested = rounded(amount / (1 + (up ? moved : -moved) / 100));
  return {
    written, house, kind, worth, moved, up, score, code,
    name: written.split('\n').join(' '), rupees: amount, invested, returns: amount - invested,
  };
}

/** The holding's fund in the list of active funds, where the list has it (Swift's `Holding.listed`) */
export function listedOf(holding: PortfolioHolding): ListedFund | undefined {
  return holding.code === undefined ? undefined : MutualFundCatalogue.fund(holding.code);
}

/** 241:5645: the eight funds the frame draws */
export const PORTFOLIO_HOLDINGS: PortfolioHolding[] = [
  held('Nippon India Large Cap\nFund', 'Nippon India Mutual Fund', 'Direct • Equity • Large cap', 'Rs4,12,118', 24.2, true, 4.4, 118632),
  held('Motilal Oswal Midcap\nFund', 'Motilal Oswal Mutual Fund', 'Direct • Equity • Mid cap', 'Rs2,86,540', 31.6, true, 4.7),
  held('Kotak Nifty Midcap 150\nMomentum 50 Index Fund', 'Kotak Mahindra Mutual Fund', 'Direct • Equity • Mid cap', 'Rs1,42,300', 6.8, false, 4.5),
  held('quant Small Cap Fund', 'quant Mutual Fund', 'Direct • Equity • Small cap', 'Rs98,760', 11.3, false, 4.0, 120828),
  held('ICICI Prudential\nInfrastructure Fund', 'ICICI Prudential Mutual Fund', 'Direct • Equity • Sectoral', 'Rs75,430', 18.9, true, 3.6, 120621),
  held('Aditya Birla Sun Life Liquid\nFund', 'Aditya Birla Sun Life Mutual Fund', 'Direct • Debt • Liquid', 'Rs60,215', 6.9, true, 3.9, 119568),
  held('LIC MF Small Cap Fund', 'LIC Mutual Fund', 'Direct • Equity • Small cap', 'Rs44,890', 3.4, false, 2.8, 152004),
  held('Axis Large Cap Fund', 'Axis Mutual Fund', 'Direct • Equity • Large cap', 'Rs32,105', 9.4, true, 3.3, 120465),
];

/** An amount as the frames write one: "Rs3,42,300", its digits in threes and then twos */
export function rupees(amount: number): string {
  let digits = String(Math.trunc(rounded(Math.abs(amount))));
  const groups: string[] = [];
  if (digits.length > 3) {
    groups.push(digits.slice(-3));
    digits = digits.slice(0, -3);
    while (digits.length > 2) {
      groups.unshift(digits.slice(-2));
      digits = digits.slice(0, -2);
    }
  }
  groups.unshift(digits);
  return (amount < 0 ? '-Rs' : 'Rs') + groups.join(',');
}

/**
 * The kinds of fund, each with its orb (47:7331), as the mutual funds page has them (Swift:
 * `MutualFundsHomeV2View.kinds`). They are written out here as well, so that this page does not read them back
 * from the page that holds it.
 */
const KINDS: { title: string; orb: ImageName }[] = [
  { title: 'Equity', orb: 'MFHome2ChipEquity' }, { title: 'Banking', orb: 'MFHome2ChipBanking' },
  { title: 'Small cap', orb: 'MFHome2ChipSmallCap' }, { title: 'Debt', orb: 'MFHome2ChipDebt' },
  { title: 'Real estate', orb: 'MFHome2ChipRealEstate' }, { title: 'Mid cap', orb: 'MFHome2ChipMidCap' },
  { title: 'Liquid', orb: 'MFHome2ChipLiquid' }, { title: 'Large cap', orb: 'MFHome2ChipLargeCap' },
  { title: 'Technology', orb: 'MFHome2ChipTechnology' },
];

const columnInk = 'rgba(0,0,0,0.5)'; // Gap: black 50%, a list's column names, is unbound
const gainInk = hex(0x3fd519); // Gap: utility-green/400 has no semantic token
const lossInk = hex(0xf0453a); // Gap: utility-red/500 has no semantic token
const baseInk = 'rgba(0,0,0,0.33)'; // Gap: black 33%, the chart's base line, is unbound
const periodInk = 'rgba(0,0,0,0.6)'; // Gap: black 60%, the stretches not chosen, is unbound
const labelInk = hex(0x212121, 0.8); // Gap: #212121 80%, the figures' names, is unbound

/** How far a row's shadows are let reach past it: a sideways scroller clips what it holds on Android */
const REACH = 60;

/** "13.8%" */
const tenths = (value: number) => `${value.toFixed(1)}%`;

export function MutualFundPortfolio({ onOpen, titleTop = 90, ground = ColorScale.surfaceBase, footRoom = 0 }: MutualFundPortfolioProps) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      style={[styles.page, { backgroundColor: ground }]}
      // Room to scroll the card clear of the advisor's pill, or of the app's tabs
      contentContainerStyle={{ paddingBottom: SpacingScale.space10xl + footRoom + insets.bottom }}
    >
      {/* 237:5290. Gap: Md 35/39 has no text style (H2 is Regular 35/51), and its #212121 is unbound: here in the
          primary content colour. On the 39 pt line the frame gives it: set on the face's own line and held in the
          middle of 39, as the frame holds it.
          Gap: 17 from the screen's edges; the title starts 91 under the status bar, 21 under the top bar.
          It is one line whatever the screen's width, as on iOS, so it is given room past the trailing edge. */}
      <View style={{ height: 39, justifyContent: 'center', marginLeft: 17, marginRight: -80, marginTop: titleTop }}>
        <GapText family="walsheim" medium size={35} lineHeight={43} color={ColorScale.contentPrimary} numberOfLines={1} accessibilityRole="header">
          Mutual funds portfolio
        </GapText>
      </View>
      <View style={{ paddingHorizontal: SpacingScale.spaceMdLg, marginTop: SpacingScale.space5xl }}>
        <PortfolioSummary />
      </View>
      {/* 237:5287, 137:29016. Gap: 17 from the screen's edge and 46 under the card, no spacing tokens */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', paddingLeft: SpacingScale.spaceXl, paddingRight: 17, marginTop: 46 }}>
        {/* Gap: H4 on the 29 pt line this file gives it (the token's line is 35) */}
        <GapText family="walsheim" medium size={23} lineHeight={29} color={ColorScale.contentPrimary} numberOfLines={1} accessibilityRole="header" style={{ flex: 1 }}>
          12 Funds
        </GapText>
        {/* Gap: 6 from the word to the arrow, no spacing token */}
        <View accessible accessibilityLabel="RETURNS" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {/* Gap: Md 15/21 at 5% tracking, in capitals, has no text style */}
          <GapText family="walsheim" medium size={15} lineHeight={21} trackingPercent={5} color={columnInk} numberOfLines={1}>RETURNS</GapText>
          <Img name="MFExploreChevronDown" />
        </View>
      </View>
      {/* 237:5069: the kinds of fund, running off the trailing edge; the last is written as the frame writes it.
          Gap: 18 under the heading and 17 from the screen's edges, no spacing tokens */}
      <View style={{ marginTop: 18 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          // The chips' shadows reach past the row
          style={{ marginVertical: -REACH }}
          contentContainerStyle={{ paddingHorizontal: 17, paddingVertical: REACH, gap: SpacingScale.spaceMd }}
        >
          {KINDS.map((kind) => (
            <FundKindChip key={kind.title} title={kind.title === 'Technology' ? 'Technologi' : kind.title} orb={kind.orb} label={kind.title} />
          ))}
        </ScrollView>
      </View>
      {/* 241:5645. Gap: 18 under the chips, no spacing token */}
      <View style={{ paddingHorizontal: SpacingScale.spaceMdLg, marginTop: 18 }}>
        <View
          style={[
            {
              borderRadius: RadiusTokens.radius23, backgroundColor: ColorScale.surfaceWidget,
              // Gap: 17 inside the card, 19 over the first fund and under the last, and 33 between the funds
              paddingHorizontal: 17, paddingVertical: 19, gap: 33,
            },
            dsShadow('shadow1'),
          ]}
        >
          {PORTFOLIO_HOLDINGS.map((holding) => (
            <PortfolioHoldingRow key={holding.name} holding={holding} onTap={() => onOpen(holding)} />
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

// MARK: What is held

/** A stretch the chart can be over (237:5295) */
type Stretch = '1M' | '6M' | '1Y' | '3Y' | '5Y' | 'All';
const STRETCHES: Stretch[] = ['1M', '6M', '1Y', '3Y', '5Y', 'All'];

/** How long the history is, in years, and how many places across a chart is drawn at */
const SPAN = 6;
const PLACES = 199;

/** How long a stretch is, in years. The history is six years long. */
const YEARS: Record<Stretch, number> = { '1M': 1.0 / 12, '6M': 0.5, '1Y': 1, '3Y': 3, '5Y': 5, All: SPAN };
/** Where the frame has a stretch's middle in the row, 327 across */
const MIDDLE: Record<Stretch, number> = { '1M': 20.5, '6M': 71, '1Y': 130.5, '3Y': 188, '5Y': 247, All: 307 };
const SPOKEN: Record<Stretch, string> = {
  '1M': 'over a month', '6M': 'over six months', '1Y': 'over a year', '3Y': 'over three years', '5Y': 'over five years',
  All: 'since the start',
};

/** The history's last day, the day the card says its figures are of */
const TODAY = new Date(2025, 10, 23);
/** The months as the card writes them, which is as British English shortens them: "23 Nov 2025" */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const CHANGE = spring(0.5, 0.86);
const CHANGE_SPRING = springConfig(0.5, 0.86);

function wobble(step: number): number {
  // The step times 2,654,435,761 stays far inside what a number holds whole, so nothing wraps here that Swift's
  // 64 bits would not also keep
  return (Math.floor((step * 2_654_435_761) / 4096) % 1000) / 1000 - 0.5;
}

/**
 * What the portfolio was worth at a place along the history, as a height. Between two readings it is on the line
 * between them, with a small movement of its own from day to day, so that a short stretch isn't ruled straight;
 * the movement is the same every time for the same day. (A sample: the frame has no finer history.)
 */
function worthAt(place: number): number {
  const series = PortfolioHistory.worth;
  const index = Math.min(Math.max(Math.trunc(place), 0), series.length - 2);
  const between = Math.min(Math.max(place - index, 0), 1);
  /** The movement at `pace` steps to a reading, eased from one step to the next */
  const movement = (pace: number, salt: number) => {
    const fine = place * pace;
    const part = fine - Math.floor(fine);
    const eased = part * part * (3 - 2 * part);
    const step = Math.trunc(fine) + salt;
    return wobble(step) + (wobble(step + 1) - wobble(step)) * eased;
  };
  // A slow drift, about a step a week, and a small one from day to day
  const moved = movement(2, 0) * 1.1 + movement(11, 7919) * 0.35;
  // None at a reading itself, so "All" is the frame's line
  return series[index] + (series[index + 1] - series[index]) * between + moved * Math.sin(between * Math.PI);
}

/** What had been put in by then, as a height: it steps, as money put in does */
function investedAt(place: number): number {
  const series = PortfolioHistory.invested;
  return series[Math.min(Math.max(rounded(place), 0), series.length - 1)];
}

/** A height of the worth's line in rupees: the last is the card's Rs3,42,300 */
const rupeesWorth = (height: number) => (342_300 * height) / PortfolioHistory.worth[PortfolioHistory.worth.length - 1];

/** A height of the invested line in rupees: the last is the card's Rs2,00,000 */
const rupeesInvested = (height: number) => (200_000 * height) / PortfolioHistory.invested[PortfolioHistory.invested.length - 1];

/**
 * The stretch of the history a chart shows: both lines at 199 places across it, and how far up the chart each
 * place is
 */
type Reading = {
  /** Heights over the base line, as `PortfolioHistory` has them */
  worth: number[];
  invested: number[];
  /** 0 at the foot of the chart, 1 at its top */
  worthRise: number[];
  investedRise: number[];
  years: number;
  /**
   * How the portfolio has moved over the stretch, in percent: what it gained beyond what was put in, on what it
   * was worth at the start and what was put in since
   */
  moved: number;
};

function readingOf(stretch: Stretch): Reading {
  const last = PortfolioHistory.worth.length - 1;
  const first = last * (1 - YEARS[stretch] / SPAN);
  const places = Array.from({ length: PLACES }, (_, place) => first + ((last - first) * place) / (PLACES - 1));
  const worth = places.map(worthAt);
  const invested = places.map(investedAt);
  // The lowest of the two is as far over the base line as the frame's first reading is under "All", and the
  // highest is at the top: of the chart under "All", as the frame has it, where the highest is well along it;
  // under the other stretches no higher than clear of the figure written at the chart's top, which a line that
  // begins high would run through
  const low = Math.min(Math.min(...worth), Math.min(...invested));
  const high = Math.max(Math.max(Math.max(...worth), Math.max(...invested)), low + 0.01);
  const foot = PortfolioHistory.worth[0] / 198;
  const top = stretch === 'All' ? 1 : 0.8;
  const rise = (height: number) => foot + ((top - foot) * (height - low)) / (high - low);
  const put = rupeesInvested(invested[invested.length - 1]) - rupeesInvested(invested[0]);
  const start = rupeesWorth(worth[0]);
  return {
    worth, invested, worthRise: worth.map(rise), investedRise: invested.map(rise), years: YEARS[stretch],
    moved: ((rupeesWorth(worth[worth.length - 1]) - start - put) / (start + put)) * 100,
  };
}

/**
 * 237:5291: what is held, 472 tall. On the page's own ground, the chart: what the portfolio is worth, in green,
 * over what was put into it, in grey, with the gain between the two washed green, and how the portfolio has moved
 * over the chosen stretch written at its top. Under the chart the stretches, the chosen one ringed, then three
 * figures with a line between each, and the day they are of.
 *
 * The chart is drawn from the frame's own two lines (`PortfolioHistory`), so under "All" it is the frame's. A tap
 * on a stretch moves the ring to it and the chart over to the end of that history: the last month of it, the last
 * six, and so on. The frame draws "All" only: its figure at the top is the frame's, and the other stretches' are
 * worked out from the chart.
 *
 * It can be read with a finger, as a fund's chart can (`FundGrowthChart`): a drag across it puts a line through
 * the two lines where the finger is, with a dot on each and, in a pill over the line, what the portfolio was worth
 * that day and the day. The wash then reaches only as far as the finger. A drag up or down is the page's.
 */
function PortfolioSummary() {
  const window = useWindowDimensions();
  /** The card is as wide as the page less its two margins: 364 in the frame */
  const width = window.width - 2 * SpacingScale.spaceMdLg;

  const [stretch, setStretch] = useState<Stretch>('All');
  /** Each stretch's lines, made once when the chart appears */
  const readings = useMemo(() => {
    const made = {} as Record<Stretch, Reading>;
    for (const each of STRETCHES) made[each] = readingOf(each);
    return made;
  }, []);
  /** The place across the chart under the finger, while it is being read, and the last one that was */
  const [read, setRead] = useState<number | null>(null);
  const [lastRead, setLastRead] = useState(PLACES - 1);
  const reading = useRef<number | null>(null);
  const shown = readings[stretch];

  // 241:5878 and the chart over it, 223 tall. Its lines run from 20 in to 10 short of the card's trailing edge,
  // and from 25 down to the base line at 223, as the frame's do in a card 364 across.
  const plot = { x: 20, y: 25, width: width - 30, height: 198 };
  const plotFoot = plot.y + plot.height;
  const box = { width: plot.width, height: plot.height };
  const worthCurve = useGrowthCurve(shown.worthRise, box, CHANGE);
  const investedCurve = useGrowthCurve(shown.investedRise, box, CHANGE);

  // How far across the plot the wash reaches, 1 for all of it. While the chart is being read it stops at the
  // finger: the first touch brings it there, and after that it keeps up with the finger, whatever is left of its
  // coming over still running under it.
  const washTo = useSharedValue(1);
  const washBehind = useSharedValue(0);
  const ring = useSharedValue(MIDDLE.All);

  const washMoves = (to: number, config: ReturnType<typeof springConfig>) => {
    washBehind.value = washTo.value + washBehind.value - to;
    washTo.value = to;
    washBehind.value = withSpring(0, config);
  };

  const choose = (chosen: Stretch) => {
    if (chosen === stretch) return;
    Haptics.tap();
    reading.current = null;
    setRead(null);
    washMoves(1, CHANGE_SPRING);
    ring.value = withSpring(MIDDLE[chosen], CHANGE_SPRING);
    setStretch(chosen);
  };

  /** The place across the chart nearest a point of it */
  const nearest = (x: number) => Math.min(Math.max(rounded(((x - plot.x) / plot.width) * (PLACES - 1)), 0), PLACES - 1);

  const touch = (x: number) => {
    const index = nearest(x);
    if (index === reading.current) return;
    const to = index / (PLACES - 1);
    if (reading.current === null) {
      Haptics.tap();
      // The first touch brings the pill in; after that it keeps up with the finger
      washMoves(to, springConfig(0.3, 0.86));
    } else {
      washTo.value = to;
    }
    reading.current = index;
    setLastRead(index);
    setRead(index);
  };

  const touchOver = () => {
    if (reading.current === null) return;
    reading.current = null;
    washMoves(1, springConfig(0.4, 0.86));
    setRead(null);
  };

  const reads = useChartDrag({
    onMove: touch,
    onEnd: touchOver,
    // Told only when the finger comes over another place across the chart
    under: (at) => {
      'worklet';
      return Math.min(Math.max(Math.round(((at - plot.x) / plot.width) * (PLACES - 1)), 0), PLACES - 1);
    },
  });

  /** The day a place across the chart is of */
  const day = (index: number) => {
    const back = (shown.years * 365.25 * 86_400 * (PLACES - 1 - index)) / (PLACES - 1);
    const date = new Date(TODAY.getTime() - back * 1000);
    return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
  };

  const washClip = useDerivedValue(() => Skia.XYWHRect(0, -plot.y, Math.max(0, plot.width * (washTo.value + washBehind.value)), 223));
  /** The row of stretches is the card less 17 at its leading edge and 20 at its trailing one: 327 in the frame */
  const row = width - 37;
  const ringAt = useAnimatedStyle(() => ({ transform: [{ translateX: (ring.value * row) / 327 - 20 }] }));

  // What is under the finger, or was last: what is on its way out keeps where it was
  const at = read ?? lastRead;
  const x = plot.x + (plot.width * at) / (PLACES - 1);
  const worthY = plotFoot - plot.height * shown.worthRise[at];
  const investedY = plotFoot - plot.height * shown.investedRise[at];

  return (
    <View style={[{ borderRadius: RadiusTokens.radius23, backgroundColor: ColorScale.surfaceWidget }, dsShadow('shadow1')]}>
      <View style={{ borderRadius: RadiusTokens.radius23, overflow: 'hidden' }}>
        <View
          accessible
          accessibilityLabel={`The portfolio's worth against what was put in, ${SPOKEN[stretch]}`}
          style={{ height: 223, backgroundColor: ColorScale.surfaceBase }}
        >
          <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Group transform={[{ translateX: plot.x }, { translateY: plot.y }]}>
              {/* 237:5293: the wash under what it is worth. While the chart is being read it stops at the finger. */}
              <Group clip={washClip}>
                <Path path={worthCurve.wash}>
                  <SkiaLinearGradient
                    start={vec(0, 0)}
                    end={vec(0, plot.height)}
                    // Gap: #85FF66, under the curve, is unbound
                    colors={['rgba(133,255,102,0.6)', 'rgba(133,255,102,0.04)']}
                  />
                </Path>
              </Group>
              {/* 237:5489: white under what was put in, so the wash is left between the two lines only */}
              <Path path={investedCurve.wash} color={ColorScale.surfaceWidget} />
              {/* 237:5292 */}
              <Rect x={0} y={plot.height - 1} width={plot.width - 1} height={1} color={baseInk} />
              {/* 237:5481: what was put in. Gap: the line is 1.5 pt, not the hairline */}
              <Path path={investedCurve.line} style="stroke" strokeWidth={1.5} color={ColorScale.borderStrong} />
              {/* 237:5294: what it is worth. Gap: the curve is 2.5 pt, not the hairline */}
              <Path path={worthCurve.line} style="stroke" strokeWidth={2.5} strokeJoin="round" color={gainInk} />
            </Group>
          </Canvas>

          {/* The chart is read from all of its ground */}
          <GestureDetector gesture={reads}>
            <View collapsable={false} style={StyleSheet.absoluteFill} />
          </GestureDetector>

          {/* 241:5873: how the portfolio has moved, which gives way to the pill while the chart is being read */}
          <At x={17} y={19} style={{ width: 240, height: 28 }}>
            <Presence
              show={read === null}
              enter={{ opacity: 0, motion: spring(0.4, 0.86) }}
              exit={{ opacity: 0, motion: spring(0.3, 0.86) }}
              pointerEvents="none"
            >
              <View style={{ width: 240, height: 28 }}>
                {/* One stretch's figure gives way to the next's */}
                <Swap
                  id={stretch}
                  enter={{ opacity: 0, motion: CHANGE }}
                  exit={{ opacity: 0, motion: CHANGE }}
                  style={{ position: 'absolute', left: 0, top: 0 }}
                  pointerEvents="none"
                >
                  <Gain stretch={stretch} moved={stretch === 'All' ? -14.7 : shown.moved} />
                </Swap>
              </View>
            </Presence>
          </At>

          <Presence
            show={read !== null}
            enter={{ opacity: 0, motion: spring(0.3, 0.86) }}
            exit={{ opacity: 0, motion: spring(0.4, 0.86) }}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          >
            {/* The line through the chart where the finger is, from under the pill to the base line, and a dot on
                each of the two lines */}
            <View style={{ position: 'absolute', left: x, top: 58, width: BorderTokens.hairline, height: plotFoot - 58, backgroundColor: ColorScale.borderStrong }} />
            {/* Gap: a 2 pt white ring round each dot, no spacing token */}
            <View style={[styles.dot, { left: x - 5.5, top: investedY - 5.5, width: 11, height: 11, borderRadius: 5.5 }]}>
              <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: ColorScale.borderStrong }} />
            </View>
            <View style={[styles.dot, { left: x - 6.5, top: worthY - 6.5, width: 13, height: 13, borderRadius: 6.5 }]}>
              <View style={{ width: 9, height: 9, borderRadius: 4.5, backgroundColor: gainInk }} />
            </View>
            {/* The pill over the line while the chart is being read, as a fund's chart has it: what the portfolio
                was worth at the finger, and the day. It keeps inside the card. */}
            <View
              style={{
                position: 'absolute', left: 0, top: 2, width, alignItems: 'center',
                transform: [{ translateX: Math.min(Math.max(x, 88), width - 88) - width / 2 }],
              }}
            >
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
                {/* The words change at once: fading from one figure to the next blurs them under a moving finger.
                    Gap: Md 27/29 at 4% tracking; N2 is the same at 9% */}
                <GapText family="walsheim" medium size={27} lineHeight={29} trackingPercent={4} color={ColorScale.contentPrimary} numberOfLines={1}>
                  {rupees(rupeesWorth(shown.worth[at]))}
                </GapText>
                {/* Gap: Rg 13/17, Lb1 on the line this file gives it; 1 between the figure and its line */}
                <GapText family="walsheim" size={13} lineHeight={17} color={ColorScale.contentTertiary} numberOfLines={1} style={{ marginTop: 1 }}>
                  {day(at)}
                </GapText>
              </View>
            </View>
          </Presence>
        </View>

        {/* 237:5295: the stretches, each where the frame puts it across the row, with the ring round the chosen
            one. A tap moves the ring, and the chart changes over.
            Gap: 17 inside the card and 20 from its trailing edge, no spacing tokens */}
        <View style={{ height: 31, marginLeft: 17, marginRight: 20, marginTop: SpacingScale.spaceMdLg }}>
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute', left: 0, top: 0, width: 40, height: 31, borderRadius: 15.5,
                borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderStrong,
              },
              ringAt,
            ]}
          />
          {STRETCHES.map((each) => (
            // A stretch is 31 tall in the frame; its tap target is 52 by 44
            <Pressable
              key={each}
              onPress={() => choose(each)}
              accessibilityRole="button"
              accessibilityLabel={SPOKEN[each]}
              accessibilityState={{ selected: each === stretch }}
              style={{ position: 'absolute', left: (MIDDLE[each] * row) / 327 - 26, top: -6.5, width: 52, height: 44, alignItems: 'center', justifyContent: 'center' }}
            >
              {/* Gap: Rg 15/21 at 7% tracking has no text style */}
              <GapText family="walsheim" size={15} lineHeight={21} trackingPercent={7} color={each === stretch ? ColorScale.contentPrimary : periodInk} numberOfLines={1}>
                {each}
              </GapText>
            </Pressable>
          ))}
        </View>

        {/* 241:5858. Gap: 17 inside the card, 27 under the stretches, and 11 between a figure and a line */}
        <View style={{ paddingHorizontal: 17, marginTop: 27, gap: 11 }}>
          <PortfolioFigure name="Current value" moved={{ by: 13.8, up: true }}>
            <DsText variant="h5" numberOfLines={1}>Rs3,42,300</DsText>
          </PortfolioFigure>
          <PortfolioFigureLine />
          <PortfolioFigure name="Invested">
            <DsText variant="p3" numberOfLines={1}>Rs2,00,000</DsText>
          </PortfolioFigure>
          <PortfolioFigureLine />
          <PortfolioFigure name="Total returns">
            {/* Gap: P3 in utility-green/400, which has no content token */}
            <GapText family="walsheim" size={17} lineHeight={25} color={gainInk} numberOfLines={1}>Rs1,42,300</GapText>
          </PortfolioFigure>
        </View>
        {/* 237:5311. Gap: Lb2 on the 17 pt line this file gives it (the token's line is 19).
            Gap: 17 inside the card, 19 under the figures and 17 over the card's foot, no spacing tokens */}
        <GapText family="walsheim" size={12} lineHeight={17} color={ColorScale.contentTertiary} numberOfLines={1} style={{ marginLeft: 17, marginTop: 19, marginBottom: 17 }}>
          Details as of 23 Nov 2025
        </GapText>
      </View>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius23, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]}
      />
    </View>
  );
}

/**
 * 241:5873: how the portfolio has moved over the chosen stretch, as a fund's page writes a fund's. Under "All" it
 * is the frame's figure, as written; the others are the chart's own (`Reading.moved`).
 */
function Gain({ stretch, moved }: { stretch: Stretch; moved: number }) {
  const up = moved >= 0;
  const ink = up ? gainInk : lossInk;
  return (
    // Gap: 5.5 between the arrow, the figure and the stretch, no spacing token
    <View style={{ height: 28, flexDirection: 'row', alignItems: 'center', gap: 5.5 }}>
      <Img name="MFDetailUp" style={{ tintColor: ink, transform: [{ scaleY: up ? 1 : -1 }] }} />
      {/* Gap: Md 21.6/28 has no text style */}
      <GapText family="walsheim" medium size={21.6} lineHeight={28} color={ink} numberOfLines={1}>{tenths(Math.abs(moved))}</GapText>
      <GapText family="walsheim" medium size={21.6} lineHeight={28} color={ColorScale.contentDisabled} numberOfLines={1}>{stretch}</GapText>
    </View>
  );
}

// MARK: Figures

export type PortfolioFigureProps = {
  name: string;
  /** How it has moved, in percent, and whether that is up */
  moved?: { by: number; up: boolean };
  /** The figure itself, at the trailing edge */
  children: React.ReactNode;
};

/**
 * 241:5859, 237:3748: a figure of a card's, 27 tall: its name at the leading edge and the figure at the trailing
 * one, and after the name, where it is given, how the figure has moved (241:5862)
 */
export function PortfolioFigure({ name, moved, children }: PortfolioFigureProps) {
  const written = moved ? tenths(moved.by) : '';
  const ink = moved?.up ? gainInk : lossInk;
  return (
    <View accessible style={{ height: 27, flexDirection: 'row', alignItems: 'center' }}>
      {/* Gap: P4 on the 21 pt line the frame gives it (the token's line is 23), in an unbound ink.
          Gap: the name sits 5 down in the row, and 1 off its foot, no spacing tokens */}
      <GapText family="walsheim" size={15} lineHeight={21} color={labelInk} numberOfLines={1} style={{ marginTop: 5, marginBottom: 1 }}>
        {name}
      </GapText>
      {moved && (
        // Gap: 6 after the name, and it sits 2 under the name's middle; 3.5 from the arrow to the figure
        <View
          accessible
          accessibilityLabel={`${moved.up ? 'up' : 'down'} ${written}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 3.5, marginLeft: 6, marginTop: 4 }}
        >
          <Img name="MFDetailUp" width={9.62} height={9.88} style={{ tintColor: ink, transform: [{ scaleY: moved.up ? 1 : -1 }] }} />
          {/* Gap: Md 12.97/16.8 has no text style */}
          <GapText family="walsheim" medium size={12.966} lineHeight={16.807} color={ink} numberOfLines={1}>{written}</GapText>
        </View>
      )}
      <View style={{ flex: 1 }} />
      {children}
    </View>
  );
}

/** 241:5865, 237:3749: a line between two figures. It takes no room of its own, as in the frames. */
export function PortfolioFigureLine() {
  return (
    <View style={{ height: 0 }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: BorderTokens.hairline, backgroundColor: ColorScale.borderSubtle }} />
    </View>
  );
}

// MARK: A fund held

/**
 * 241:5646: a fund held, as a row: its house's logo, its name over what kind it is and its rating (the figure and
 * one dot), and at the trailing edge what is held of it over how that has moved. 65 tall with a name of one line
 * and 86 with one of two.
 */
function PortfolioHoldingRow({ holding, onTap }: { holding: PortfolioHolding; onTap: () => void }) {
  const tone = TONES[toneFor(holding.score)];
  const rating = holding.score.toFixed(1);
  const moved = tenths(holding.moved);
  const ink = holding.up ? gainInk : lossInk;
  return (
    <Pressable
      onPress={() => {
        Haptics.tap();
        onTap();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${holding.name}, ${holding.worth}, ${holding.up ? 'up' : 'down'} ${moved}, rated ${rating} of 5, ${holding.kind}`}
      style={{ flexDirection: 'row', alignItems: 'flex-start', gap: SpacingScale.spaceLg }}
    >
      {/* Gap: the logo sits 3 down, no spacing token */}
      <View style={{ marginTop: 3 }}>
        <FundHouseLogo name={MutualFundCatalogue.logos[holding.house]} side={39} />
      </View>
      {/* All the room up to what it is worth, so a name's lines are set in that room and not in their own width */}
      <View style={{ flex: 1, alignItems: 'flex-start' }}>
        {/* Gap: P4 on the 21 pt line the frame gives it (the token's line is 23) */}
        <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentPrimary}>{holding.written}</GapText>
        {/* Gap: Lb2 on the 17 pt line this file gives it (the token's line is 19); 1 under the name */}
        <GapText family="walsheim" size={12} lineHeight={17} color={ColorScale.contentTertiary} numberOfLines={1} style={{ marginTop: 1 }}>
          {holding.kind}
        </GapText>
        {/* The figure's line is 21, as the frame has it */}
        <View style={{ height: 21, flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceXs, marginTop: SpacingScale.spaceXs }}>
          {/* Gap: Md 17/21 at 4% tracking has no text style */}
          <GapText family="walsheim" medium size={17} lineHeight={21} trackingPercent={4} color={tone.ink} numberOfLines={1}>{rating}</GapText>
          <View style={{ width: 15, height: 15, borderRadius: 7.5, backgroundColor: tone.dot }} />
        </View>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <DsText variant="h6" numberOfLines={1}>{holding.worth}</DsText>
        {/* Gap: 4 from the arrow to the figure, no spacing token */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          <Img name="MFDetailUp" width={7} height={7} style={{ tintColor: ink, transform: [{ scaleY: holding.up ? 1 : -1 }] }} />
          {/* Gap: Lb2 on its 17 pt line, in a utility colour with no content token */}
          <GapText family="walsheim" size={12} lineHeight={17} color={ink} numberOfLines={1}>{moved}</GapText>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: ColorScale.surfaceBase },
  dot: { position: 'absolute', backgroundColor: ColorScale.surfaceWidget, alignItems: 'center', justifyContent: 'center' },
});
