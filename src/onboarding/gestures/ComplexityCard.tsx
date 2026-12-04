import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';

import { At, ColorScale, Curves, hex, Img, shadow } from '../../ds';
import { FigmaText } from './FigmaText';

const INK = 0x212121;
const GAIN = 0x139100;

/** How the card is written: in plain words (BEGINNER), in the usual ones (FAMILIAR), or in shorthand (PRO) */
export type ComplexityLevel = 'simply' | 'any' | 'terms';

/** In the order the slider has them; each one's stop along it is 0, 0.5 and 1 */
export const COMPLEXITY_LEVELS: readonly ComplexityLevel[] = ['simply', 'any', 'terms'];

/** Which of them (its place in `COMPLEXITY_LEVELS`) has the stop nearest `position`; the earlier, when between two */
export function nearestLevelIndex(position: number) {
  'worklet';
  return position <= 0.25 ? 0 : position <= 0.75 ? 1 : 2;
}

/** How tall the card is at each level */
const HEIGHTS = [269, 234, 134];
/** The tallest the content gets, which the band travels and the masks cover */
const CONTENT_HEIGHT = 269;
/** Thickness of the band, which travels vertically */
const BAND_HEIGHT = 170;

/**
 * The reading-level card (792:13117's, where a slider rewrites it from plain language to shorthand) in the newer
 * look (973:17210): the page's own colour, rounded 23, a wider shadow. A change of level goes across it as a band
 * of light: behind the band the new words, ahead of it the old ones, and the card taking its new height as it goes.
 */
export function ComplexityCard({
  width = 326,
  level = 'simply',
  quick = false,
}: {
  /** 326 across as the frames have it; narrower where it's shown on something smaller (its plain words fit in 292) */
  width?: number;
  level?: ComplexityLevel;
  /** The second onboarding's: a change of level is across the card in half a second, not three, and the glass
   *  band that takes it across is fainter */
  quick?: boolean;
}) {
  const index = COMPLEXITY_LEVELS.indexOf(level);

  /** What the card shows on each side of the sweeping band */
  const from = useSharedValue(index);
  const to = useSharedValue(index);
  const sweep = useSharedValue(1);
  const cardHeight = useSharedValue(HEIGHTS[index]);

  // Only the levels it has been at are drawn: one, where it's never taken to another
  const [seen, setSeen] = useState<readonly ComplexityLevel[]>([level]);
  if (!seen.includes(level)) setSeen([...seen, level]);

  const swept = useRef(index);
  useEffect(() => {
    if (swept.current === index) return;
    swept.current = index;
    // (quick: off at once and slowing, so it answers the slider as it's moved)
    const across = { duration: quick ? 500 : 3000, easing: quick ? Curves.easeOut : Curves.easeInOut };
    const height = HEIGHTS[index];
    scheduleOnUI(() => {
      'worklet';
      // Reset the sweep instantly, so the new content is only revealed by the band
      from.value = to.value;
      to.value = index;
      sweep.value = 0;
      sweep.value = withTiming(1, across);
      // The card resizes along with the sweep
      cardHeight.value = withTiming(height, across);
    });
  }, [index, quick, from, to, sweep, cardHeight]);

  /** The middle of the band, down the card. Forward (towards PRO) sweeps top → bottom, backward bottom → top */
  const band = useDerivedValue(() => {
    const travel = cardHeight.value + BAND_HEIGHT * 2;
    const p = to.value >= from.value ? sweep.value : 1 - sweep.value;
    return -BAND_HEIGHT + travel * p;
  });

  const tall = useAnimatedStyle(() => ({ height: cardHeight.value }));

  return (
    <Animated.View
      style={[
        { width, borderRadius: 23, backgroundColor: ColorScale.surfaceBase },
        // Shadow/2 (0 4 97 +7 at 7%) on the newer card; drawn without the spread, as SwiftUI draws it
        shadow(0.07, 97, 4),
        tall,
      ]}
    >
      <View style={[StyleSheet.absoluteFill, { borderRadius: 23, overflow: 'hidden' }]}>
        {COMPLEXITY_LEVELS.map((each, i) => seen.includes(each) && (
          <LevelLayer key={each} index={i} width={width} current={each === level} from={from} to={to} band={band} />
        ))}
        {seen.length > 1 && <HeatBand width={width} glass={quick ? 0.45 : 1} sweep={sweep} band={band} />}
      </View>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute', left: -0.5, top: -0.5, right: -0.5, bottom: -0.5,
          borderRadius: 23.5, borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)',
        }}
      />
    </Animated.View>
  );
}

/**
 * One level's words, as much of them as the band has left or brought: old content ahead of the band, new content
 * behind it, cut along the band's middle. A window that moves with the band, with the words held in their place
 * under it.
 */
function LevelLayer({
  index, width, current, from, to, band,
}: {
  index: number;
  width: number;
  /** It's the level the card is at, or on its way to */
  current: boolean;
  from: SharedValue<number>;
  to: SharedValue<number>;
  band: SharedValue<number>;
}) {
  /** How far down its window is: from the band down, or up to the band */
  const offset = useDerivedValue(() => {
    const forward = to.value >= from.value;
    const y = Math.min(CONTENT_HEIGHT, Math.max(0, band.value));
    if (index === to.value) return forward ? y - CONTENT_HEIGHT : y;
    if (index === from.value) return forward ? y : y - CONTENT_HEIGHT;
    // neither: nothing of it shows
    return CONTENT_HEIGHT;
  });
  const window = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  const held = useAnimatedStyle(() => ({ transform: [{ translateY: -offset.value }] }));

  return (
    <Animated.View
      accessibilityElementsHidden={!current}
      importantForAccessibility={current ? 'auto' : 'no-hide-descendants'}
      style={[{ position: 'absolute', left: 0, top: 0, width, height: CONTENT_HEIGHT, overflow: 'hidden' }, window]}
    >
      <Animated.View style={[{ width, height: CONTENT_HEIGHT }, held]}>
        <At x={13} y={17}>
          <Img name="FundPPFAS" width={37} height={37} style={{ borderRadius: 18.5 }} />
        </At>
        {index === 0 ? <Simply /> : index === 1 ? <Any /> : <Terms width={width} />}
      </Animated.View>
    </Animated.View>
  );
}

// MARK: - Heat sweep

type Stops = readonly (readonly [number, number])[];

/** A gradient's value at `t`, between the stops either side of it */
function along(stops: Stops, t: number, read: (value: number) => number = (value) => value) {
  let i = 0;
  while (i < stops.length - 2 && t > stops[i + 1][0]) i += 1;
  const [t0, v0] = stops[i];
  const [t1, v1] = stops[i + 1];
  const f = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  return read(v0) + (read(v1) - read(v0)) * f;
}

/** Feathered smoothly above and below: how much of the band there is, through its thickness */
const FEATHER: Stops = [[0, 0], [0.15, 0.15], [0.3, 0.5], [0.42, 0.85], [0.5, 1], [0.58, 0.85], [0.7, 0.5], [0.85, 0.15], [1, 0]];
/** Heat colours spread through the band's thickness, warm on top, cool below */
const HEAT: Stops = [[0, 0xff8a65], [0.3, 0xffd54f], [0.6, 0x69f0ae], [1, 0x64b5f6]];

function erf(x: number) {
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
  return x < 0 ? -y : y;
}

/** How much of the light at the band's core there is `d` from its middle: a quarter of the band, blurred by 12 */
function core(d: number) {
  const half = (BAND_HEIGHT * 0.25) / 2;
  const spread = 12 * Math.SQRT2;
  return 0.5 * (erf((half - d) / spread) + erf((half + d) / spread));
}

/** An opacity as a colour string takes it: never below nothing, and never so small that it's written with an exponent */
const alpha = (value: number) => Math.max(0, Math.round(value * 1e4) / 1e4);

/** A gradient down the band, with a stop at each of `locations` */
function downBand(locations: number[], colour: (t: number) => string) {
  const sorted = [...new Set(locations.map((t) => Math.round(t * 1e4) / 1e4))].sort((a, b) => a - b);
  return {
    locations: sorted as [number, number, ...number[]],
    colors: sorted.map(colour) as [string, string, ...string[]],
  };
}

/** The heat colours at 16%, feathered. (iOS blurs them by 10 as well, which the feather leaves nothing to see of.) */
const HEAT_LIGHT = downBand([...FEATHER, ...HEAT].map(([t]) => t), (t) => {
  const channel = (shift: number) => Math.round(along(HEAT, t, (colour) => (colour >> shift) & 0xff));
  return `rgba(${channel(16)},${channel(8)},${channel(0)},${alpha(0.16 * along(FEATHER, t))})`;
});
/** Faint light at the core of the band: white at 18%, feathered */
const CORE_LIGHT = downBand(
  [...Array.from({ length: 21 }, (_, i) => i / 20), ...FEATHER.map(([t]) => t)],
  (t) => `rgba(255,255,255,${alpha(0.18 * core((t - 0.5) * BAND_HEIGHT) * along(FEATHER, t))})`,
);

/**
 * The glass light band that crosses the card with a change of level, its middle on the line between the old words
 * and the new. On iOS everything near it is bent as well (a distortion shader, strongest mid-sweep); here the words
 * under it are drawn as they are, and it is the band's light alone.
 */
function HeatBand({
  width, glass, sweep, band,
}: {
  width: number;
  /** How strong the glass is, of what it is as first made */
  glass: number;
  sweep: SharedValue<number>;
  band: SharedValue<number>;
}) {
  const light = useAnimatedStyle(() => {
    // Only while the band's crossing
    const active = sweep.value > 0 && sweep.value < 1;
    return { opacity: active ? glass : 0, transform: [{ translateY: band.value - BAND_HEIGHT / 2 }] };
  });

  return (
    <Animated.View
      pointerEvents="none"
      needsOffscreenAlphaCompositing
      style={[{ position: 'absolute', left: -20, top: 0, width: width + 40, height: BAND_HEIGHT }, light]}
    >
      <LinearGradient colors={HEAT_LIGHT.colors} locations={HEAT_LIGHT.locations} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={CORE_LIGHT.colors} locations={CORE_LIGHT.locations} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

// MARK: - Levels

/** 792:13209 — plain language */
function Simply() {
  return (
    <>
      <Header title="Parag Parikh Flexi Cap" subtitle="A mutual fund from PPFAS" />
      <At x={14} y={77}><Label>Worth today</Label></At>
      <At x={128} y={77}><Amount whole="Rs1,42,300" /></At>
      <At x={14} y={116}><Label>Growth</Label></At>
      <At x={128} y={116}><Amount whole="Rs49,300" /></At>
      <At x={14} y={157}><Label>Yearly growth</Label></At>
      <At x={128} y={157}><Value>Grew 12.4% a year</Value></At>
      <At x={128} y={179}><Caption>Growth</Caption></At>
      <At x={14} y={212}><Label strong>Fee by fund</Label></At>
      <At x={128} y={212}><Value>0.63%</Value></At>
      <At x={128} y={234}><Caption>Applicable when you exit</Caption></At>
    </>
  );
}

/** 792:13236 — "any" */
function Any() {
  return (
    <>
      <Header title="Parag Parikh Flexi Cap" subtitle="Direct · Growth" />
      <At x={14} y={77}><Label>Total worth</Label></At>
      <At x={128} y={77}><Amount whole="Rs1,42,300" /></At>
      <At x={251} y={77}>
        <FigmaText face="walsheimMedium" size={19.23} color={hex(GAIN)} numberOfLines={1}>+42.3%</FigmaText>
      </At>
      <At x={14} y={122}><Label>XIRR</Label></At>
      <At x={128} y={122}><Value>12.4%</Value></At>
      <At x={128} y={144}><Caption>Know more</Caption></At>
      <At x={14} y={177}><Label strong>Expense ratio</Label></At>
      <At x={128} y={177}><Value>0.63%</Value></At>
      <At x={128} y={199}><Caption>Applicable when you exit</Caption></At>
    </>
  );
}

/**
 * Shortest form: no rows and no explanations. The worth is rounded into the header and the rest is a strip of
 * figures under their abbreviations, so it reads as a different widget from the one before it, not that one with
 * its captions taken out.
 */
function Terms({ width }: { width: number }) {
  return (
    <>
      <Header title="Parag Parikh Flexi Cap" subtitle="Direct · Growth" />
      <At x={0} y={24} style={{ width: width - 14, alignItems: 'flex-end' }}>
        <FigmaText face="walsheimMedium" size={19.23} color="#000000" numberOfLines={1}>Rs1.42L</FigmaText>
      </At>
      <At x={14} y={70} style={{ width: width - 28, height: 1, backgroundColor: 'rgba(0,0,0,0.07)' }} />
      <At x={14} y={83}><Figure name="RETURN" figure="+42.3%" color={hex(GAIN)} /></At>
      <At x={122} y={83}><Figure name="XIRR" figure="12.4%" /></At>
      <At x={230} y={83}><Figure name="TER" figure="0.63%" /></At>
    </>
  );
}

/** One figure of the shortest form: its abbreviation in small capitals over it */
function Figure({ name, figure, color = hex(INK) }: { name: string; figure: string; color?: string }) {
  return (
    <View style={{ alignItems: 'flex-start' }}>
      <FigmaText face="walsheim" size={11} tracking={0.99} color="rgba(0,0,0,0.5)" numberOfLines={1}>{name}</FigmaText>
      <FigmaText face="walsheimMedium" size={17} color={color} numberOfLines={1} style={{ marginTop: 4 }}>{figure}</FigmaText>
    </View>
  );
}

function Header({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <>
      <At x={59} y={17}>
        <FigmaText face="walsheimMedium" size={15} color="rgba(0,0,0,0.83)">{title}</FigmaText>
      </At>
      <At x={59} y={37}>
        <FigmaText face="walsheim" size={14} color="rgba(0,0,0,0.56)">{subtitle}</FigmaText>
      </At>
    </>
  );
}

function Label({ children, strong = false }: { children: string; strong?: boolean }) {
  return <FigmaText face="walsheim" size={15} color={hex(INK, strong ? 1 : 0.8)}>{children}</FigmaText>;
}

function Value({ children }: { children: string }) {
  return <FigmaText face="walsheim" size={15} color={hex(INK)}>{children}</FigmaText>;
}

function Caption({ children }: { children: string }) {
  return <FigmaText face="walsheim" size={13} color="rgba(0,0,0,0.5)">{children}</FigmaText>;
}

function Amount({ whole }: { whole: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      <FigmaText face="walsheimMedium" size={19.23} color="#000000">{whole}</FigmaText>
      <FigmaText face="walsheimMedium" size={14.859} color="rgba(0,0,0,0.6)" style={{ marginLeft: 1, paddingTop: 4.2 }}>.02</FigmaText>
    </View>
  );
}
