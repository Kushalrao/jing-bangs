import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, {
  cancelAnimation, Easing, SharedValue, useAnimatedReaction, useAnimatedStyle, useFrameCallback, useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { animate, Haptics, hex, Img, shadow, spring } from '../../ds';
import { Arriving, Crossfade, Pulsing, Shimmering } from './effects';
import { ResearchSource, researchSources, SourceLogo } from './sources';
import { useSleep } from './tasks';
import { T } from './type';

/** How long the research takes */
export const researchDuration = 17;
/** How long the analysis takes: the first report is ready in three seconds */
export const analysisDuration = 3;

/** The cards' and sheets' shadow: 21% black, 117pt soft, 4pt down */
export const cardShadow = 0.21;
export const cardShadowRadius = 117;

export type ResearchSheetStyle = {
  height: number;
  /** The title's size and line height; it wraps on its own when `titleLines` is left out */
  titleSize: number;
  titleLineHeight: number;
  titleLines?: string[];
  titleInset: number;
  titleTop: number;
  /** Space under the title, before the plan */
  titleGap: number;
  /** The boxes' inset from the sheet's sides */
  inset: number;
  /** Space above the links box */
  linksGap: number;
  shadowOpacity: number;
  shadowRadius: number;
  /** "Research" over the title, with a close on the right (225:12081) */
  hasHeader?: boolean;
};

export const ResearchSheetStyles = {
  /** 99:1750, over the advisory chat */
  advisory: {
    height: 499, titleSize: 45, titleLineHeight: 46, titleLines: ['Market research', 'January’17'], titleInset: 12,
    titleTop: 12, titleGap: 30, inset: 23, linksGap: 7, shadowOpacity: 0.23, shadowRadius: 100,
  },
  /** 141:3689, over the welcome's chat */
  welcome: {
    height: 612, titleSize: 37, titleLineHeight: 43, titleInset: 17, titleTop: 4, titleGap: 36, inset: 19,
    linksGap: 17, shadowOpacity: cardShadow, shadowRadius: cardShadowRadius, hasHeader: true,
  },
} satisfies Record<string, ResearchSheetStyle>;

const LINE = 'rgba(194,194,194,0.33)';
const text = (opacity: number) => `rgba(33,33,33,${opacity})`;

export type ResearchCount = { value: string; label: string; width: number };

/** Labels set at their Figma widths; the wider ones run past the tile's edge and are cut off, as in Figma */
export const researchCounts: ResearchCount[] = [
  { value: '1,512', label: 'Portfolio disclosures', width: 105 },
  { value: '98', label: 'Scheme Information Document', width: 123 },
  { value: '118', label: 'Index factsheets (TRI)', width: 123 },
];

function Box({ radius, children }: { radius: number; children: React.ReactNode }) {
  return (
    <View style={{ borderRadius: radius, overflow: 'hidden', alignSelf: 'flex-start' }}>
      {children}
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: radius, borderWidth: 1, borderColor: LINE }}
      />
    </View>
  );
}

/** One of the counts, 113 × 104; the chat shows them too once the research is done */
export function CountTile({ count }: { count: ResearchCount }) {
  return (
    <Box radius={13}>
      <View style={{ width: 113, height: 104, paddingLeft: 12, paddingTop: 11, alignItems: 'flex-start' }}>
        <Img name="ResearchDoc" width={17} height={17} style={{ marginBottom: 6 }} />
        <T size={17} line={21} color={text(0.67)} style={{ marginBottom: 3 }}>{count.value}</T>
        {/* Its lines are the font's own: the 15 asked for is under that, and iOS takes no spacing under none */}
        {/* (and 2 of slack on its width, for Android's slightly wider setting) */}
        <T size={13} color={text(0.47)} style={{ width: count.width + 2, flexShrink: 0 }}>{count.label}</T>
      </View>
    </Box>
  );
}

export type ResearchSheetProps = {
  style?: ResearchSheetStyle;
  /** When the research began, in milliseconds since the epoch; with one, a progress timer (148:6544) runs under the title */
  researchStarted?: number;
  /** How long that timer runs */
  duration?: number;
  /** The title, when the research is about something in particular */
  heading?: string;
  /** Its parts come in one by one only the first time it opens; after that it's simply there */
  animatesIn?: boolean;
  /** The research is still going: the header shimmers */
  researching?: boolean;
  /** The close at the header's right */
  onClose?: () => void;
};

/**
 * The sheet that opens over the advisory chat to show the research being done (99:1750), 368 × 499. Its parts come
 * in one under another as the agent gets to them: the title, the plan, the web searches, the counts, then the
 * sources it read: 807 links, each with its site's logo, that scroll with the rest of the sheet.
 *
 * The welcome's chat opens a larger version of it (141:3689, 368 × 612) with a smaller title and wider boxes: the
 * same parts in the same order, set by a `Style`.
 */
export function ResearchSheet({
  style = ResearchSheetStyles.advisory, researchStarted, duration = researchDuration, heading, animatesIn = true,
  researching = false, onClose = () => {},
}: ResearchSheetProps) {
  const all = researchSources.length;
  /** How many of the parts have come in, top down */
  const [revealed, setRevealed] = useState(animatesIn ? 0 : 7);
  /** How many of the source rows have come in; the first screenful arrives one by one, the rest all at once */
  const [linksShown, setLinksShown] = useState(animatesIn ? 0 : all);
  /** The plan and the gathering are each worked on for a couple of seconds, pulsing softly, before they're done */
  const [planDone, setPlanDone] = useState(!animatesIn);
  const [resourcesDone, setResourcesDone] = useState(!animatesIn);
  const sleep = useSleep();

  useEffect(() => {
    // Back again: all there from its first frame
    if (!animatesIn) return;
    // Each part lands as the one before settles, as though the agent is working through them; the plan and the
    // gathering each take two seconds, pulsing, before they're marked done
    const land = async (beat: number) => {
      await sleep(beat);
      setRevealed((n) => n + 1);
      Haptics.revealGrain(0.45);
    };
    (async () => {
      await land(0.15);
      await land(0.55);
      await sleep(2);
      setPlanDone(true);
      await land(0.35);
      await sleep(2);
      setResourcesDone(true);
      for (const beat of [0.35, 0.12, 0.12, 0.45]) await land(beat);
      for (let i = 0; i < 10; i += 1) {
        await sleep(0.07);
        setLinksShown((n) => n + 1);
      }
      setLinksShown(all);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const boxWidth = 368 - style.inset * 2;
  const lead = style.titleInset - style.inset;
  const wordsWidth = boxWidth - 24 - 17 - 9;

  return (
    <View
      style={[
        { width: 368, height: style.height, borderRadius: 27, backgroundColor: '#FFFFFF', overflow: 'hidden' },
        shadow(style.shadowOpacity, style.shadowRadius * 2, 4),
      ]}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        style={{ width: 368, height: style.height }}
        contentContainerStyle={{ paddingHorizontal: style.inset, paddingBottom: 23, gap: 7 }}
      >
        {style.hasHeader ? (
          <Arriving arrived={revealed > 0} style={{ marginLeft: lead, marginTop: 17 }}>
            {/* "Research" (233:12927), Walsheim Medium 23 on a 29pt line, shimmering softly while it works; the
                close sits level with it at the right */}
            <View style={{ flexDirection: 'row', alignItems: 'center', height: 29 }}>
              <Shimmering active={researching}>
                <T face="walsheimMedium" size={23} line={29} color="#000000">Research</T>
              </Shimmering>
              <View style={{ flex: 1 }} />
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close research"
                style={{
                  width: 44, height: 44, marginVertical: -7.5, marginRight: 17 - style.inset - 7.5,
                  alignItems: 'center', justifyContent: 'center',
                }}
              >
                <View style={{ width: 29, height: 29, borderRadius: 14.5, backgroundColor: 'rgba(0,0,0,0.06)', alignItems: 'center', justifyContent: 'center' }}>
                  <Cross />
                </View>
              </Pressable>
            </View>
          </Arriving>
        ) : null}

        <Arriving
          arrived={revealed > 0}
          style={{ marginLeft: lead, marginTop: style.titleTop, marginBottom: style.titleGap - 7, gap: 10, alignItems: 'flex-start' }}
        >
          {/* Set at its line height, tighter than the font's own: line by line when the lines are given, otherwise wrapped */}
          {style.titleLines ? (
            <View>
              {style.titleLines.map((line) => (
                <T key={line} face="reckless" size={style.titleSize} line={style.titleLineHeight} color="rgba(0,0,0,0.93)">
                  {line}
                </T>
              ))}
            </View>
          ) : (
            // (wrapped, it's on the font's own lines: the line height asked for is under them, which iOS won't set)
            <T face="reckless" size={style.titleSize} color="rgba(0,0,0,0.93)" style={{ width: 342 + 2 }}>
              {heading ?? 'Market research January’17'}
            </T>
          )}
          {researchStarted !== undefined ? (
            <View style={{ marginBottom: 23 - (style.titleGap - 7) }}>
              <ResearchTimer started={researchStarted} duration={duration} />
            </View>
          ) : null}
        </Arriving>

        {/* 99:1788 */}
        <Arriving arrived={revealed > 1}>
          <Box radius={13}>
            <Pulsing active={!planDone} style={{ flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, width: boxWidth, height: 43 }}>
              <Img name="ResearchDoc" width={17} height={17} />
              <Crossfade
                changed={planDone}
                width={wordsWidth}
                before={<T size={14} color={text(0.67)}>Creating the plan</T>}
                after={<T size={14} color={text(0.67)}>Research plan created</T>}
              />
            </Pulsing>
          </Box>
        </Arriving>

        {/* 99:1793 */}
        <Arriving arrived={revealed > 2}>
          <Box radius={13}>
            <Pulsing active={!resourcesDone} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 9, paddingHorizontal: 12, paddingTop: 12, width: boxWidth, height: 63 }}>
              <Img name="ResearchGlobe" width={17} height={17} />
              <View style={{ gap: 3, alignItems: 'flex-start' }}>
                <Crossfade
                  changed={resourcesDone}
                  width={wordsWidth}
                  before={<T size={14} color={text(0.67)}>Gathering resources</T>}
                  after={<T size={14} color={text(0.67)}>Gathered 890 resources</T>}
                />
                <T size={13} color={text(0.47)}>Credible sources verified by research agent</T>
              </View>
            </Pulsing>
          </Box>
        </Arriving>

        {/* 101:1805, 101:1815, 101:1821: they run off the right edge and scroll sideways */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          nestedScrollEnabled
          style={{ marginHorizontal: -style.inset }}
          contentContainerStyle={{ paddingHorizontal: style.inset, gap: 7 }}
        >
          {researchCounts.map((count, index) => (
            <Arriving key={count.label} arrived={revealed > 3 + index}>
              <CountTile count={count} />
            </Arriving>
          ))}
        </ScrollView>

        <Arriving arrived={revealed > 6} style={{ marginTop: style.linksGap - 7 }}>
          {/* The sources it read (99:1751), 44pt rows with a hairline under each */}
          <Box radius={17}>
            {researchStarted !== undefined ? (
              <LiveLinks started={researchStarted} linksShown={linksShown} width={boxWidth} />
            ) : (
              <View style={{ width: boxWidth }}>
                {researchSources.map((source) => (
                  <Arriving key={source.id} arrived={source.id < linksShown} motion={spring(0.4, 0.86)} lift={8} scale={1}>
                    <SourceRow source={source} width={boxWidth} />
                  </Arriving>
                ))}
              </View>
            )}
          </Box>
        </Arriving>
      </ScrollView>
    </View>
  );
}

ResearchSheet.researchDuration = researchDuration;
ResearchSheet.analysisDuration = analysisDuration;
ResearchSheet.counts = researchCounts;

/** SF Symbols' xmark at 13pt semibold, in black at 60%, drawn as two strokes */
function Cross() {
  const stroke = { position: 'absolute', left: -1.2, top: 4.3, width: 12.9, height: 1.9, borderRadius: 0.95, backgroundColor: '#000000' } as const;
  return (
    <View style={{ width: 10.5, height: 10.5, opacity: 0.6 }}>
      <View style={[stroke, { transform: [{ rotate: '45deg' }] }]} />
      <View style={[stroke, { transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}

function SourceRow({ source, width }: { source: ResearchSource; width: number }) {
  return (
    <View style={{ width }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, height: 43 }}>
        <View style={{ marginRight: 9 }}>
          <SourceLogo domain={source.domain} />
        </View>
        <T size={13} color={text(0.67)} numberOfLines={1} ellipsizeMode="tail" style={{ width: 201 }}>{source.title}</T>
        <View style={{ flexGrow: 1, minWidth: 5 }} />
        <T size={13} color={text(0.47)} numberOfLines={1} style={{ flexShrink: 1 }}>{source.domain}</T>
      </View>
      <View style={{ height: 1, backgroundColor: LINE }} />
    </View>
  );
}

const ROW = 44;
/** The rows kept on the go: a window of five and a half shows, one more leaving at its top and one coming at its foot */
const SLOTS = 8;

/**
 * While the research runs, the sources keep rolling up through a window of five and a half rows, newer ones
 * coming in at the foot, as it reads its way through them
 */
function LiveLinks({ started, linksShown, width }: { started: number; linksShown: number; width: number }) {
  /** How far the list has rolled, in points. Rolls once the rows have come in, at a row every 0.6s */
  const travel = useSharedValue(0);
  useFrameCallback(() => {
    'worklet';
    const elapsed = Math.max(0, (Date.now() - started) / 1000 - 3.2);
    travel.value = (elapsed * ROW) / 0.6;
  });
  const [first, setFirst] = useState(0);
  useAnimatedReaction(
    () => Math.floor(travel.value / ROW),
    (now, before) => {
      if (now !== before) scheduleOnRN(setFirst, now);
    },
  );

  return (
    <View style={{ width, height: ROW * 5.5, overflow: 'hidden' }}>
      {Array.from({ length: SLOTS }, (_, slot) => (
        <LinkSlot key={slot} slot={slot} first={first} travel={travel} linksShown={linksShown} width={width} />
      ))}
      {/* Fading out at the foot, where the next ones come in (a mask in SwiftUI; here the sheet's white over it) */}
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(255,255,255,0)', '#FFFFFF']}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: ROW * 5.5 * 0.2 }}
      />
    </View>
  );
}

/**
 * One of the rows on the go. Each keeps a place in the list an eighth of the way round from the next, and takes
 * a new source only as it goes from above the window to below it, out of sight; where it stands is worked out
 * frame by frame from how far the list has rolled.
 */
function LinkSlot({ slot, first, travel, linksShown, width }: {
  slot: number; first: number; travel: SharedValue<number>; linksShown: number; width: number;
}) {
  const index = first + ((((slot - first) % SLOTS) + SLOTS) % SLOTS);
  const source = researchSources[index % researchSources.length];
  const shown = index < linksShown;
  const opacity = useSharedValue(shown ? 1 : 0);
  const was = useRef(shown);
  useEffect(() => {
    if (was.current === shown) return;
    was.current = shown;
    animate(opacity, shown ? 1 : 0, spring(0.4, 0.86));
  }, [shown, opacity]);

  const placed = useAnimatedStyle(() => {
    const top = Math.floor(travel.value / ROW);
    const at = top + ((((slot - top) % SLOTS) + SLOTS) % SLOTS);
    return { opacity: Math.max(0, Math.min(1, opacity.value)), transform: [{ translateY: at * ROW - travel.value }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width }, placed]}>
      <SourceRow source={source} width={width} />
    </Animated.View>
  );
}

/** The research's progress (148:6544), 334 × 21: a 277pt track that fills as the time left counts down beside it */
export function ResearchTimer({ started, duration }: { started: number; duration: number }) {
  const elapsed = () => Math.min(Math.max((Date.now() - started) / 1000, 0), duration);
  const done = useSharedValue(duration > 0 ? elapsed() / duration : 1);
  const [left, setLeft] = useState(() => Math.ceil(duration - elapsed()));

  useEffect(() => {
    const so = elapsed();
    done.value = duration > 0 ? so / duration : 1;
    done.value = withTiming(1, { duration: Math.max(0, duration - so) * 1000, easing: Easing.linear });
    const id = setInterval(() => {
      const now = elapsed();
      setLeft(Math.ceil(duration - now));
      if (now >= duration) clearInterval(id);
    }, 100);
    return () => {
      clearInterval(id);
      cancelAnimation(done);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, duration]);

  const filled = useAnimatedStyle(() => ({ width: Math.max(7, 277 * done.value) }));
  const two = (n: number) => (n < 10 ? `0${n}` : `${n}`);

  return (
    <View style={{ width: 334, height: 21, justifyContent: 'center' }}>
      <View style={{ position: 'absolute', left: 0, top: 7, width: 277, height: 7, borderRadius: 3.5, backgroundColor: hex(0x262626, 0.11) }} />
      <Animated.View style={[{ position: 'absolute', left: 0, top: 7, height: 7, borderRadius: 3.5, backgroundColor: hex(0x262626) }, filled]} />
      <T size={13} line={21} tracking={1.43} color="#000000" align="right" style={{ width: 334, fontVariant: ['tabular-nums'] }}>
        {`${two(Math.floor(left / 60))}:${two(left % 60)}`}
      </T>
    </View>
  );
}
