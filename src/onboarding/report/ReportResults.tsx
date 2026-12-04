import React, { Fragment, memo, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { Image, Pressable, StyleProp, Text, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  interpolateColor, SharedValue, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withDelay, withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { At, Curves, Haptics, hex, ImageName, images, Img, Motion, shadow, spring, springConfig } from '../../ds';
import {
  AskPill, Bar, Columns, Display, ExtremeRow, HAIRLINE, INK, PAPER, Paragraph, ReadBlock, RULE, SECONDARY, SpreadCard, TableCard, Tag,
  VersusCard,
} from './cards';
import { Ask, Bars, Extremes, percent, ReportContent, Section, Spread, Table, Versus } from './content';
import { AnalysisSheetMetrics } from './metrics';
import { ArrivingUp, ReelContext, ReportScope, ScopeContext, SectionContext } from './scope';
import { ScrollPort, sectionSnap, useScroll } from './scroll';
import { TurningCube } from './TurningCube';
import { Line, Para } from './type';

/** How many parts come in: the header, the cube, the main line, the sections */
const PARTS = 5;
/** The animation each part comes in with (`AnalysisSheet.revealResults`) */
const ARRIVAL: Motion = spring(0.6, 0.86);
/** An opened question's answer is brought into view on this */
const ANSWER = springConfig(0.45, 0.86);
const EASE_OUT = Curves.easeOut;

/** How much of a section is air under what's in it */
function slack(content: ReportContent, index: number): number {
  if (index <= 0) return 697 - (341 + content.hero.length * 51 + 40);
  if (index > content.sections.length) return 40;
  const section = content.sections[index - 1];
  switch (section.kind) {
    case 'versus': return section.item.ask === undefined ? 60 : 99;
    case 'extremes': return 55;
    case 'spreads': return 33;
    case 'bars':
    case 'table': return 60;
  }
}

/**
 * How tall each section has turned out, and from that where each starts and where what's in it ends, kept for
 * the UI thread: the scroll settles by them, and a graph knows by them when it has come into view.
 */
function useSections(content: ReportContent) {
  /** The opening, the sections, and the closing read where there is one */
  const count = 1 + content.sections.length + (content.reads.length === 0 ? 0 : 1);
  /** How tall each section has turned out, the opening first and the closing read last; -1 until it's known */
  const heights = useSharedValue<number[]>([]);
  const known = useRef<number[]>([]);
  const measure = useCallback((index: number, height: number) => {
    if (known.current[index] === height) return;
    known.current[index] = height;
    heights.value = Array.from({ length: count }, (_, i) => known.current[i] ?? -1);
  }, [count, heights]);
  const slacks = useMemo(() => Array.from({ length: count }, (_, index) => slack(content, index)), [content, count]);

  /** Where each section starts. Until one has been laid out it's taken to be a sheet tall. */
  const tops = useDerivedValue(() => {
    const tall = heights.value;
    const starts = [0];
    for (let index = 0; index < count - 1; index++) {
      starts.push(starts[index] + (tall[index] >= 0 ? tall[index] : 700));
    }
    return starts;
  });
  /**
   * Where what's in each section ends, a little air under it: the scroll stops there on its way to the next
   * section only when that's below the sheet's foot
   */
  const feet = useDerivedValue(() => {
    const tall = heights.value;
    return tops.value.map((top, index) => top + (tall[index] >= 0 ? tall[index] : 700) - slacks[index] + 24);
  });

  return { count, measure, tops, feet };
}

export type ReportResultsProps = {
  content: ReportContent;
  /** How many parts have come in: the header, the cube, the main line, the sections */
  shown: number;
  /** "Understood", floating at the foot; the report on the user's own funds ends the chat with it */
  onUnderstood?: () => void;
  /** The sheet's height, which shrinks when the suggestion comes out under it */
  height?: number;
  onClose?: () => void;
  /** Scrolled a little way in: it's being read */
  onRead?: () => void;
  /** Only what it says, top to bottom, with no sheet about it and no scrolling of its own: for `ReportReel` */
  document?: boolean;
};

/**
 * A report, 368 wide, in sections the scroll settles on, a dot for each (1080:14346, opening as 1182:17998): the
 * turning cube and the figure it turns on, then a chart or table to a section with what it shows said over it,
 * the strongest and weakest fund of each kind, and the read on it all.
 */
export function ReportResults({ document = false, ...rest }: ReportResultsProps) {
  return document ? <Document content={rest.content} shown={rest.shown} /> : <Sheet {...rest} />;
}

ReportResults.parts = PARTS;

/** The report as a page of its own, laid out wherever it's put; the reel that holds it is what scrolls */
function Document({ content, shown }: { content: ReportContent; shown: number }) {
  const reel = useContext(ReelContext);
  const still = useScroll();
  const scroll = reel ?? still;
  const origin = useSharedValue(0);
  const { measure, tops } = useSections(content);

  // With nothing to scroll it, all of it counts as in view
  useEffect(() => {
    if (reel === null) still.viewport.value = Number.MAX_SAFE_INTEGER;
  }, [reel, still]);

  const scope = useMemo<ReportScope>(() => ({ scroll, origin, tops, measure, reveal: () => {} }), [scroll, origin, tops, measure]);

  return (
    <ScopeContext.Provider value={scope}>
      <View
        style={{ backgroundColor: PAPER }}
        onLayout={(event) => {
          origin.value = event.nativeEvent.layout.y;
        }}
      >
        <Pages content={content} cube={shown > 1} words={shown > 2} sections={shown > 3} bottom={0} />
      </View>
    </ScopeContext.Provider>
  );
}

function Sheet({ content, shown, onUnderstood, height = AnalysisSheetMetrics.reportHeight, onClose, onRead }: Omit<ReportResultsProps, 'document'>) {
  const scroll = useScroll();
  const origin = useSharedValue(0);
  const { count, measure, tops, feet } = useSections(content);
  /** What Understood covers at the foot, its fade apart */
  const covered = onUnderstood === undefined ? 0 : 76;
  /** How much of the report shows under its header */
  const showing = height - 51 - covered;
  const span = useSharedValue(showing);
  useEffect(() => {
    span.value = showing;
  }, [showing, span]);

  const snap = useCallback((from: number, natural: number, velocity: number, limit: number) => {
    'worklet';
    return sectionSnap(tops.value, feet.value, span.value, from, natural, velocity, limit);
  }, [tops, feet, span]);

  const latest = useRef({ onRead, showing });
  latest.current = { onRead, showing };
  const read = useCallback(() => latest.current.onRead?.(), []);
  useAnimatedReaction(
    () => scroll.offset.value >= 100,
    (reading, before) => {
      if (reading && before === false) scheduleOnRN(read);
    },
  );

  /** The section at the top of the sheet */
  const section = useSharedValue(0);
  const tick = useCallback(() => Haptics.thresholdCrossed(), []);
  useAnimatedReaction(
    () => {
      const starts = tops.value;
      let index = 0;
      for (let i = 0; i < starts.length; i++) {
        if (starts[i] <= scroll.offset.value + 120) index = i;
      }
      return index;
    },
    (index, before) => {
      if (before === null || index === before) return;
      // a light tick as one section gives way to the next, either way
      scheduleOnRN(tick);
      section.value = index;
    },
  );

  // An opened question's answer is brought up clear of the sheet's foot, and of what covers it
  const reveal = useCallback((index: number, foot: number, grown: number) => {
    const fraction = (latest.current.showing - 16) / (AnalysisSheetMetrics.reportHeight - 51);
    scheduleOnUI(() => {
      'worklet';
      // its foot, a point tall, set as far down the window as the sheet shows
      const mark = (tops.value[index] ?? 0) + foot - 1;
      const limit = Math.max(0, scroll.length.value + grown - scroll.viewport.value);
      const to = Math.min(Math.max(mark + fraction - fraction * scroll.viewport.value, 0), limit);
      // once it has grown
      scroll.offset.value = withDelay(50, withSpring(to, ANSWER));
    });
  }, [scroll, tops]);

  const scope = useMemo<ReportScope>(() => ({ scroll, origin, tops, measure, reveal }), [scroll, origin, tops, measure, reveal]);

  return (
    <ScopeContext.Provider value={scope}>
      <View style={{ width: AnalysisSheetMetrics.width, height }}>
        {/* Laid out at its full height whatever the sheet shows of it: when the sheet gives up its foot to the
            suggestion mid-scroll, the scroll isn't resized under the finger, only covered */}
        <View style={{ width: AnalysisSheetMetrics.width, height: AnalysisSheetMetrics.reportHeight, backgroundColor: PAPER }}>
          {/* The header stays where it is while the rest scrolls under it */}
          <ArrivingUp flow arrived={shown > 0} motion={ARRIVAL}>
            <Header title={content.header} onClose={onClose} />
          </ArrivingUp>
          <ScrollPort scroll={scroll} snap={snap} style={{ width: AnalysisSheetMetrics.width, height: AnalysisSheetMetrics.reportHeight - 51 }}>
            {/* what the sheet has given up at its foot, so the last of it can still be brought into view */}
            <Pages
              content={content}
              cube={shown > 1}
              words={shown > 2}
              sections={shown > 3}
              bottom={AnalysisSheetMetrics.reportHeight - height + covered}
            />
          </ScrollPort>
          {/* the header's rule, as dark as the sections' (1182:16918) */}
          <ArrivingUp arrived={shown > 0} motion={ARRIVAL} pointerEvents="none">
            <At x={19} y={50.5}>
              <View style={{ width: 330, height: 1, backgroundColor: RULE }} />
            </At>
          </ArrivingUp>
          {/* 1182:17545: a dot for each section down the right edge, the one being read darker */}
          <ArrivingUp arrived={shown > 2} motion={ARRIVAL} pointerEvents="none">
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{ position: 'absolute', top: 272, right: 6, gap: 15 }}
            >
              {Array.from({ length: count }, (_, index) => <Dot key={index} index={index} section={section} />)}
            </View>
          </ArrivingUp>
        </View>
        {onUnderstood === undefined ? null : (
          <ArrivingUp flow arrived={shown > 1} motion={ARRIVAL} style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
            <Understood action={onUnderstood} />
          </ArrivingUp>
        )}
      </View>
    </ScopeContext.Provider>
  );
}

/** One of the dots down the sheet's right edge, darker while its section is the one being read */
function Dot({ index, section }: { index: number; section: SharedValue<number> }) {
  const lit = useSharedValue(index === 0 ? 1 : 0);
  useAnimatedReaction(
    () => section.value === index,
    (now, before) => {
      if (before !== null && now !== before) lit.value = withTiming(now ? 1 : 0, { duration: 200, easing: EASE_OUT });
    },
  );
  const filled = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(lit.value, [0, 1], ['#DFDCDA', '#8C8886']) }));
  return <Animated.View style={[{ width: 7, height: 7, borderRadius: 3.5 }, filled]} />;
}

/** "Understood", floating at the foot over a soft fade of the page, 334 × 45, 31pt up */
function Understood({ action }: { action: () => void }) {
  return (
    <View>
      <LinearGradient pointerEvents="none" colors={[hex(0xfcfcfa, 0), PAPER]} style={{ height: 40 }} />
      <View style={{ alignItems: 'center', paddingBottom: 31, backgroundColor: PAPER }}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            Haptics.tap();
            action();
          }}
          style={[{ width: 334, height: 45, borderRadius: 22.5, backgroundColor: '#000000' }, shadow(0.12, 40, 6)]}
        >
          <Line face="walsheimMedium" size={17} height={45} width={334} align="center" color="#FFFFFF">Understood</Line>
        </Pressable>
      </View>
    </View>
  );
}

/** "Report" and its mark (1080:14415), the close (1080:14421), and the rule under them */
function Header({ title, onClose }: { title: string; onClose?: () => void }) {
  return (
    <View style={{ width: AnalysisSheetMetrics.width, height: 51 }}>
      <At x={19} y={15}>
        <Img name="ReportIcon" />
      </At>
      <At x={55} y={11}>
        <Line face="walsheimMedium" size={19} height={29} color="#000000">{title}</Line>
      </At>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close analysis"
        onPress={onClose}
        style={{ position: 'absolute', left: 322 - 8.5, top: 12 - 8.5, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
      >
        <Img name="ReportClose" />
      </Pressable>
      <At x={19} y={50.5}>
        <View style={{ width: 330, height: 1, backgroundColor: HAIRLINE }} />
      </At>
    </View>
  );
}

// MARK: - The report's sections (1080:14346, opening as 1182:17998)

/** What the report says, top to bottom, 368 across: the opening, each section, and the closing read */
const Pages = memo(function Pages({ content, cube, words, sections, bottom }: {
  content: ReportContent;
  /** The parts that have come in */
  cube: boolean;
  words: boolean;
  sections: boolean;
  /** Room left under it all */
  bottom: number;
}) {
  return (
    <View style={{ width: AnalysisSheetMetrics.width, paddingLeft: 17, paddingBottom: bottom }}>
      <View style={{ width: 334 }}>
        <SectionContext.Provider value={0}>
          <Opening content={content} cube={cube} words={words} />
        </SectionContext.Provider>
        <ArrivingUp flow arrived={sections} motion={ARRIVAL}>
          {content.sections.map((section, index) => (
            <SectionContext.Provider key={index} value={index + 1}>
              <SectionView section={section} />
            </SectionContext.Provider>
          ))}
          {content.reads.length === 0 ? null : <OurRead content={content} />}
        </ArrivingUp>
      </View>
    </View>
  );
});

const SectionView = memo(function SectionView({ section }: { section: Section }) {
  switch (section.kind) {
    case 'bars': return <BarsSection item={section.item} />;
    case 'versus': return <VersusSection item={section.item} />;
    case 'table': return <TableSection item={section.item} />;
    case 'extremes': return <ExtremesSection item={section.item} />;
    case 'spreads': return <SpreadsSection items={section.items} />;
  }
});

/** A section, from its top left corner: it tells the report how tall it has turned out */
function SectionRoot({ style, children }: { style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const scope = useContext(ScopeContext);
  const index = useContext(SectionContext);
  return (
    <View
      style={[{ width: 334 }, style]}
      onLayout={(event) => scope?.measure(index, event.nativeEvent.layout.height)}
    >
      {children}
    </View>
  );
}

/** The rule across a section's head */
function HeadRule() {
  return <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: -0.5, width: 334, height: 1, backgroundColor: RULE }} />;
}

/** A section of a set height: a rule across its head, and what's in it placed from its top-left corner */
function SectionFrame({ height, children }: { height: number; children: React.ReactNode }) {
  return (
    <View style={{ width: 334, height }}>
      <HeadRule />
      {children}
    </View>
  );
}

/**
 * A section laid out to a set height, with its question, if it has one, hung under it: the question opens to
 * its answer where it is, and the section grows by that much
 */
function Asking({ ask, under, air, children }: { ask?: Ask; under: number; air: number; children: React.ReactNode }) {
  return (
    <SectionRoot>
      <SectionFrame height={under}>{children}</SectionFrame>
      {ask === undefined ? null : (
        <>
          <AskPill item={ask} />
          <View style={{ height: air }} />
        </>
      )}
    </SectionRoot>
  );
}

/**
 * The top of the report (1182:17998): a cube that keeps turning to another face, and the figure the report
 * turns on. Its name is in the header.
 */
const Opening = memo(function Opening({ content, cube, words }: { content: ReportContent; cube: boolean; words: boolean }) {
  const foot = 341 + content.hero.length * 51;
  const logo = content.sourceLogo in images ? images[content.sourceLogo as ImageName] : null;
  return (
    <SectionRoot style={{ height: 697 }}>
      {/* 1182:17994, 165 × 160 at (85, 71); its canvas is wider, for the corners that swing out as it turns */}
      <ArrivingUp arrived={cube} motion={ARRIVAL} pointerEvents="none">
        <At x={85 + TurningCube.rest.width / 2 - TurningCube.canvas / 2} y={71 + TurningCube.rest.height / 2 - TurningCube.canvas / 2}>
          <TurningCube arrow={content.arrow} />
        </At>
      </ArrivingUp>
      <ArrivingUp arrived={words} motion={ARRIVAL} pointerEvents="none">
        <At x={0} y={313}>
          <Line face="walsheim" size={15} height={21} color={SECONDARY}>{content.period}</Line>
        </At>
        {/* the frame's line runs to two lines; the source sits 13 under however many this one takes */}
        <Display lines={content.hero} face="reckless" color={hex(0x3fd519)} style={{ position: 'absolute', left: 0, top: 341 }} />
        <At x={0} y={foot + 13}>
          <View style={{ flexDirection: 'row', alignItems: 'center', height: 27 }}>
            <Line face="recklessRegular" size={19} height={27} color={hex(0x787373)}>{content.source}</Line>
            {logo === null ? null : (
              <Image source={logo.source} resizeMode="cover" fadeDuration={0} style={{ width: 18, height: 17, marginLeft: 5, borderRadius: 3 }} />
            )}
          </View>
        </At>
      </ArrivingUp>
    </SectionRoot>
  );
});

/** "Great half-year" (1174:16543): columns on a scale, some of them below the floor (1114:15914) */
function BarsSection({ item }: { item: Bars }) {
  const { unit, floor } = item;
  const rules: [number, number, number][] = [
    ...item.ticks.filter((tick) => tick !== 0).map((tick): [number, number, number] => [floor - tick * unit, 338, 0.05]),
    [floor, 338, 0.14],
    [326, 338, 0.25],
  ];
  const bars: Bar[] = item.bars.map((bar, index) => ({
    x: 15 + index * 79, height: bar.change * unit, value: percent(bar.change), label: bar.label, colour: bar.colour,
  }));
  return (
    <Asking ask={item.ask} under={item.ask === undefined ? 654 : 611} air={60}>
      <At x={0} y={17}>
        <Tag text={item.tag} />
      </At>
      <At x={0} y={53}>
        <Para face="walsheim" size={19} leading={27} color={INK} width={334}>
          {item.lead}
          <Text style={{ color: hex(item.figure.startsWith('-') ? 0xf0453a : 0x00a800) }}>{item.figure}</Text>
          {item.rest}
        </Para>
      </At>
      <At x={0} y={163}>
        <Para face="walsheim" size={15} leading={21} color={SECONDARY} width={332}>{item.caption}</Para>
      </At>
      <Columns
        style={{ position: 'absolute', left: 0, top: 218 }}
        height={376}
        floor={floor}
        labels={333}
        rules={rules}
        ticks={item.ticks.map((tick): [string, number] => [String(tick), floor - tick * unit])}
        bars={bars}
      />
    </Asking>
  );
}

/** "Highest return in fund category" (1174:16544): four columns from a floor (1174:16516) */
function VersusSection({ item }: { item: Versus }) {
  return (
    <Asking ask={item.ask} under={item.ask === undefined ? 606 : 563} air={99}>
      <At x={0} y={45}>
        <Tag text={item.tag} />
      </At>
      <At x={0} y={86}>
        <Paragraph text={item.text} />
      </At>
      <VersusCard item={item} style={{ position: 'absolute', left: 0, top: 212 }} />
    </Asking>
  );
}

/**
 * A table (1182:16610, 1182:16660): its heading if it opens a new part of the report (1182:16608), what it shows
 * in a few words, a sentence, the rows, and under them a read or a question. As tall as all that comes to.
 */
function TableSection({ item }: { item: Table }) {
  return (
    <SectionRoot style={{ paddingBottom: 60 }}>
      <HeadRule />
      {item.heading === undefined ? (
        <Tag text={item.tag} style={{ marginTop: 37 }} />
      ) : (
        <>
          <Display lines={item.heading} face="recklessRegular" color={hex(0x282424)} style={{ marginTop: 37 }} />
          <Tag text={item.tag} style={{ marginTop: 28 }} />
        </>
      )}
      {item.text === undefined ? null : (
        <View style={{ marginTop: 23 }}>
          <Paragraph text={item.text} />
        </View>
      )}
      <TableCard first={item.first} values={item.values} rows={item.rows} style={{ marginTop: item.text === undefined ? 27 : 23 }} />
      {/* what's behind it, set as the read at the report's end is */}
      {item.read === undefined ? null : (
        <View style={{ marginTop: 28 }}>
          <ReadBlock item={item.read} />
        </View>
      )}
      {item.ask === undefined ? null : <AskPill item={item.ask} top={17} />}
    </SectionRoot>
  );
}

/** "Fund selection matters" (1182:17338): the best fund against the worst (1182:16824) */
function ExtremesSection({ item }: { item: Extremes }) {
  const { unit, floor } = item;
  const rules: [number, number, number][] = [
    ...item.ticks.filter((tick) => tick !== 0).map((tick): [number, number, number] => [floor - tick * unit, 338, 0.05]),
    [floor, 300, 0.25],
    [296, 338, 0.25],
  ];
  return (
    <SectionRoot>
      <SectionFrame height={845}>
        <Display lines={item.heading} face="recklessRegular" color={hex(0x282424)} style={{ position: 'absolute', left: 0, top: 47 }} />
        <At x={0} y={179}>
          <Tag text={item.tag} />
        </At>
        <At x={0} y={225}>
          <Paragraph text={item.text} />
        </At>
        <Columns
          style={{ position: 'absolute', left: 0, top: 328 }}
          height={462}
          floor={floor}
          labels={303}
          rules={rules}
          ticks={item.ticks.map((tick): [string, number] => [String(tick), floor - tick * unit])}
          bars={[
            { x: 62, height: item.best.change * unit, value: percent(item.best.change, true), label: item.best.label, colour: 0x3fd519 },
            { x: 212, height: item.worst.change * unit, value: percent(item.worst.change, true), label: item.worst.label, colour: null },
          ]}
        >
          <At x={11} y={373}>
            <ExtremeRow title="Highest" fund={item.best.fund} logo={item.best.logo} best />
          </At>
          <At x={0} y={404.5}>
            <View style={{ width: 334, height: 1, backgroundColor: HAIRLINE }} />
          </At>
          <At x={11} y={416}>
            <ExtremeRow title="Worst" fund={item.worst.fund} logo={item.worst.logo} best={false} />
          </At>
        </Columns>
      </SectionFrame>
    </SectionRoot>
  );
}

/** Each category's name over its strongest and weakest fund (1182:16791) */
function SpreadsSection({ items }: { items: Spread[] }) {
  return (
    <SectionRoot>
      <SectionFrame height={36 + items.length * 207 + 33}>
        {items.map((item, index) => {
          const y = 36 + index * 207;
          return (
            <Fragment key={index}>
              <At x={0} y={y}>
                <Line face="walsheim" size={17} height={25} width={334} align="center" color={hex(0x282424)}>{item.label}</Line>
              </At>
              <SpreadCard item={item} style={{ position: 'absolute', left: 0, top: y + 36 }} />
            </Fragment>
          );
        })}
      </SectionFrame>
    </SectionRoot>
  );
}

/** "Our read" (1182:16774), then the read on the year as it was */
const OurRead = memo(function OurRead({ content }: { content: ReportContent }) {
  return (
    <View style={{ width: 334 }}>
      <View style={{ width: 334, height: 215 }}>
        <HeadRule />
        <Display lines={['Our read']} face="recklessRegular" color={hex(0x282424)} style={{ position: 'absolute', left: 0, top: 47 }} />
        <At x={0} y={145}>
          <Line face="reckless" size={35} height={43} color={hex(0x33302d)}>{content.readTitle}</Line>
        </At>
      </View>
      <View style={{ paddingBottom: 40 }}>
        {content.reads.map((item, index) => (
          <View key={index} style={{ marginTop: index === 0 ? 0 : 21, paddingBottom: item.credit === undefined ? 0 : 27 }}>
            <ReadBlock item={item} />
          </View>
        ))}
      </View>
    </View>
  );
});
