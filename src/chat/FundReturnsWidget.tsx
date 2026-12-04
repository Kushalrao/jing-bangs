import { Canvas, LinearGradient as SkiaLinearGradient, Path, vec } from '@shopify/react-native-skia';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { ColorScale, GapText, Haptics, hex, SpacingScale, spring } from '../ds';
import { useGrowthCurve } from '../mutualfunds/MutualFundGrowthChart';
import { FundHouseLogo, gapStyle, RollingText } from '../mutualfunds/parts';
import { ArrowUpRightGlyph, useFollow } from './parts';
import { ChatWidgetSurface, useChatWidgetPlace } from './widgetSurface';

/**
 * The widget the advisor sends after an answer in the chat (Figma `JhfhiW0p34yxOi0tseCiNE` node 20:1425, "Widget /
 * Returns of one fund: line graph"), 299 × 415: a fund's logo, name and kind, what it has returned over the
 * stretch shown, its price over that stretch as a line with a wash under it and three prices at the trailing
 * edge, and the stretches (1M to 5Y) under it. A tap on a stretch shows it: the line changes over to it, the
 * figure and the prices follow, and the black pill goes to it.
 *
 * The fund is the frame's, Parag Parikh Flexi Cap Fund. Its line over a year is the frame's own (its 53 points),
 * with the frame's "0.5%" and prices; the other stretches are samples that end where the year does. The frame
 * sets its words in Inter; here they are in the app's own face, GT Walsheim, at the frame's sizes.
 * (iOS `FundReturnsWidget.swift`.)
 */
export type Stretch = '1M' | '6M' | '1Y' | '3Y' | '5Y';
export const STRETCHES: Stretch[] = ['1M', '6M', '1Y', '3Y', '5Y'];

/** A stretch's line and what is written about it */
type Reading = {
  /** The line's heights, 0 at the foot of the chart to 1 at its top, at 53 places */
  heights: number[];
  figure: string;
  /** The prices at the top, the middle and the foot of the line's range */
  prices: string[];
};

const rise = hex(0x3fd519); // Gap: utility-green/400 has no semantic token
const stretchInk = hex(0xaba6a6); // Gap: #ABA6A6, the stretch beside the figure, is unbound
const priceInk = hex(0x8d8888); // Gap: #8D8888 as a text colour is unbound (it is border/strong)
const base = hex(0xd2cecc); // Gap: #D2CECC, the chart's base line, is unbound
const CHANGE = spring(0.45, 0.86);

/** 20:1438: the frame's line over a year, as drawn: how far down its 197 pt each of its 53 points is */
const YEAR_DRAWN = [
  15.6, 20.5, 22.6, 16.8, 10.3, 13.6, 16, 0, 2.8, 2.4, 26.4, 35.5, 32.3, 27.5, 58.3, 42.8, 60.2, 99.2, 118.2,
  156, 172.3, 92.8, 69.3, 75.9, 72.1, 67.9, 83.6, 88.1, 100.9, 119.5, 94.4, 93.5, 98, 68, 79.7, 77.7, 88.4,
  35.2, 56.7, 86.2, 74, 81, 94.8, 105.1, 89.1, 115.9, 137, 84.3, 113.5, 108.8, 24.7, 15.1, 7.2,
];
/** Where the line's highest and lowest prices are written, down the chart's 197 pt (the middles of ₹95 and ₹86) */
const TOP = 8.4;
const FOOT = 189.4;

const READINGS: Record<Stretch, Reading> = (() => {
  const all = {} as Record<Stretch, Reading>;
  all['1Y'] = { heights: YEAR_DRAWN.map((down) => 1 - down / 197), figure: '0.5%', prices: ['₹95', '₹91', '₹86'] };
  // Samples: from where each starts to where the year ends, ₹95.06, moving on the way
  const samples: [Stretch, number, number, number][] = [
    ['1M', 93.2, 1.1, 1], ['6M', 89.4, 2.8, 2], ['3Y', 60.8, 6.5, 3], ['5Y', 41.3, 8, 4],
  ];
  for (const [each, start, sway, seed] of samples) {
    // A price's own jolt from one place to the next, the same every time: the frame's year is jagged, and the
    // other stretches are drawn the same way
    const jolt = (place: number) => {
      const x = Math.sin(place * 12.9898 + seed * 78.233) * 43758.5453;
      return x - Math.floor(x) - 0.5;
    };
    const prices: number[] = [];
    for (let place = 0; place < 53; place += 1) {
      const along = place / 52;
      const wobble = Math.sin(along * 9.1 + seed) * 0.55 + Math.sin(along * 23.7 + seed * 2.3) * 0.3 + jolt(place) * 0.9;
      const ends = place === 0 || place === 52 ? 0 : 1;
      prices.push(start + (95.06 - start) * along + sway * wobble * Math.max(Math.sin(along * Math.PI), 0.25) * ends);
    }
    const high = Math.max(...prices);
    const low = Math.min(...prices);
    const heights = prices.map((price) => 1 - (TOP + ((high - price) / Math.max(high - low, 0.01)) * (FOOT - TOP)) / 197);
    const moved = (95.06 / start - 1) * 100;
    all[each] = {
      heights,
      figure: `${moved.toFixed(1)}%`,
      prices: [high, (high + low) / 2, low].map((price) => `₹${Math.round(price)}`),
    };
  }
  return all;
})();

/** Room round the line's 235 × 197 for its own thickness, which SwiftUI draws past its frame */
const ROOM = 4;

export function FundReturnsWidget() {
  const [stretch, setStretch] = useState<Stretch>('1Y');
  // In the chat it is the frame's 299 across; opened out of the header's squares it is as wide as it is given,
  // and its chart and stretches spread to that
  const place = useChatWidgetPlace();
  /** The room inside the widget's sides: the frame's 265 */
  const inner = place.width - 34;
  /** How wide the line is: the frame's 235, with 30 kept for the prices beside it */
  const across = inner - 30;
  const reading = READINGS[stretch];

  return (
    <ChatWidgetSurface place={place} style={{ width: place.width }}>
      {/* Gap: 17 inside the widget, 17.7 over the name, 17 under the stretches, no spacing tokens */}
      <View style={{ paddingHorizontal: 17, paddingTop: 17.7, paddingBottom: 17 }}>
        <Header />
        <View style={{ marginTop: 22 /* Gap: 22 under the kind, no spacing token */ }}>
          <Figure reading={reading} stretch={stretch} />
        </View>
        <View style={{ marginTop: 18 /* Gap: 18 under the figure, no spacing token */ }}>
          <Chart reading={reading} inner={inner} across={across} />
        </View>
        <View style={{ marginTop: 18 /* Gap: 18 under the chart, no spacing token */ }}>
          <Stretches
            inner={inner}
            chosen={stretch}
            onChoose={(each) => {
              Haptics.tabInner();
              setStretch(each);
            }}
          />
        </View>
      </View>
    </ChatWidgetSurface>
  );
}

/** 20:1427 to 20:1431: the logo on its tile, 51 across, and the name over two lines with the kind under it */
function Header() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: SpacingScale.spaceLg }}>
      <View style={{ paddingTop: 7.8 /* Gap: the tile is 7.8 lower than the name, no spacing token */ }}>
        <FundHouseLogo name="MFHomePPFAS" side={51} house="PPFAS Mutual Fund" />
      </View>
      <View>
        {/* Gap: Inter 17 in the frame; GT Walsheim Rg 17/23 here, which has no text style */}
        <GapText
          family="walsheim"
          size={17}
          lineHeight={23}
          color={ColorScale.contentPrimary}
          accessibilityRole="header"
          accessibilityLabel="Parag Parikh Flexi Cap Fund"
        >
          {'Parag Parikh Flexi Cap\nFund'}
        </GapText>
        {/* Gap: Inter 13 in the frame; P5 on the 19 pt line this file gives it */}
        <GapText family="walsheim" size={13} lineHeight={19} color={ColorScale.contentTertiary} numberOfLines={1} style={{ marginTop: 1 }}>
          Direct • Equity • Flexi Cap
        </GapText>
      </View>
    </View>
  );
}

/** 20:1432 to 20:1436: an arrow going up, what was returned in green, and the stretch in grey */
function Figure({ reading, stretch }: { reading: Reading; stretch: Stretch }) {
  return (
    <View
      accessible
      accessibilityLabel={`Up ${reading.figure} over ${stretch}`}
      style={{ flexDirection: 'row', alignItems: 'center' }}
    >
      <View style={{ width: 19, height: 19, alignItems: 'center', justifyContent: 'center' }}>
        <ArrowUpRightGlyph pointSize={13} color={rise} />
      </View>
      {/* Gap: Inter Md 23 in the frame; GT Walsheim Md 23/28 here, which has no text style */}
      <View style={{ marginLeft: 7 /* Gap: 7 after the arrow, no spacing token */ }}>
        <RollingText text={reading.figure} value={parseFloat(reading.figure)} motion={CHANGE} style={gapStyle('walsheim', true, 23, 28, rise)} />
      </View>
      <View style={{ marginLeft: 10.6 /* Gap: 10.6 after the figure, no spacing token */ }}>
        <RollingText text={stretch} value={STRETCHES.indexOf(stretch)} motion={CHANGE} style={gapStyle('walsheim', true, 23, 28, stretchInk)} />
      </View>
    </View>
  );
}

/**
 * 20:1437, 20:1438, 20:1441 to 20:1443: the line and its wash in 235 × 197, its base line, and the prices at the
 * trailing edge level with the top, the middle and the foot of its range
 */
function Chart({ reading, inner, across }: { reading: Reading; inner: number; across: number }) {
  const { line, wash } = useGrowthCurve(reading.heights, { width: across, height: 197, inset: ROOM }, CHANGE);
  return (
    <View importantForAccessibility="no-hide-descendants" style={{ width: inner, height: 198 }}>
      <Canvas
        pointerEvents="none"
        style={{ position: 'absolute', left: -ROOM, top: -ROOM, width: across + 2 * ROOM, height: 197 + 2 * ROOM }}
      >
        <Path path={wash}>
          <SkiaLinearGradient start={vec(0, ROOM)} end={vec(0, ROOM + 197)} colors={['rgba(63,213,25,0.35)', 'rgba(63,213,25,0.02)']} />
        </Path>
        {/* Gap: the line is 2 thick, not the hairline */}
        <Path path={line} style="stroke" strokeWidth={2} strokeJoin="round" strokeCap="round" color={rise} />
      </Canvas>
      <View style={{ position: 'absolute', left: 0, top: 197, width: across - 0.4, height: 1, backgroundColor: base }} />
      {reading.prices.map((price, place) => (
        <View
          key={place}
          style={{ position: 'absolute', left: across, top: TOP + ((FOOT - TOP) * place) / 2 - 7.5, width: 30, alignItems: 'flex-end' }}
        >
          {/* Gap: Inter 12 in the frame; GT Walsheim Rg 12/15 here, which has no text style */}
          <RollingText text={price} value={parseFloat(price.slice(1))} motion={CHANGE} style={gapStyle('walsheim', false, 12, 15, priceInk)} />
        </View>
      ))}
    </View>
  );
}

/**
 * 20:1444 to 20:1449: the stretches, each on its own place across the 265; the chosen one in white on a black
 * pill 38 × 31, which goes to the next one chosen
 */
function Stretches({ inner, chosen, onChoose }: { inner: number; chosen: Stretch; onChoose: (stretch: Stretch) => void }) {
  // The frame's places across its 265; across more, the first and last keep their 19 from the sides and the rest
  // spread between them
  const middles = [19, 76.5, 134, 189.9, 246.1].map((middle) => 19 + ((middle - 19) * (inner - 37.9)) / 227.1);
  const pillAt = useFollow(middles[STRETCHES.indexOf(chosen)], CHANGE);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: pillAt.value - 19 }] }));
  // The tap targets are 44 tall about the row's 31, so the row is laid out 44 tall and drawn 31
  return (
    <View style={{ width: inner, height: 44, marginVertical: -6.5 }}>
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', left: 0, top: 6.5, width: 38, height: 31, borderRadius: 15.5, backgroundColor: ColorScale.surfaceInverse }, pill]}
      />
      {STRETCHES.map((each, place) => {
        const isChosen = each === chosen;
        return (
          <Pressable
            key={each}
            accessibilityRole="button"
            accessibilityLabel={each}
            accessibilityState={{ selected: isChosen }}
            onPress={() => {
              if (!isChosen) onChoose(each);
            }}
            style={{ position: 'absolute', left: middles[place] - 22, top: 0, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
          >
            {/* Gap: Inter 15 in the frame; GT Walsheim Rg 15/18 here, which has no text style */}
            <Text
              allowFontScaling={false}
              numberOfLines={1}
              style={gapStyle('walsheim', false, 15, 18, isChosen ? ColorScale.contentOnColor : ColorScale.contentSecondary)}
            >
              {each}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
