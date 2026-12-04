import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation, Easing, SharedValue, useAnimatedReaction, useAnimatedStyle, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import {
  animate, At, ColorScale, DsText, easeOut, GapText, Haptics, Img, instant, shadow, spring, springConfig,
} from '../../ds';
import { useSprung, VerifiedSource, Wash, WASHES } from './pieces';

/**
 * The line between the report and its simple version. Where it stands is a shared value, so dragging the line
 * redraws the line and what it uncovers and nothing else: not the page, and not the chat with its report under it.
 */
export type Compare = {
  /** Where the line stands across the phone's screen: 0 at its left edge (all simple) to 1 at its right (all
   *  the report) */
  split: SharedValue<number>;
  /**
   * 0 or 1: the report has more of the screen than its simple version, more than half. It goes by where the line
   * is going, not where it has got to: sent to its rest, the simple version leads from the start (iOS: the
   * model's `split`, which is at its target as soon as it's set, and `reportLeads`)
   */
  leads: SharedValue<number>;
  /** 0 to 1: the line and the simple version are there */
  shown: SharedValue<number>;
  /** 0 or 1: the line has come in, or a finger has taken it or a tab. From then the side with less of the screen
   *  is out of focus */
  focusing: SharedValue<number>;
};

/** Beside each other, how far out of focus the side with less of the screen is */
const UNFOCUSED = 7;

/**
 * Whichever of the two has less of the screen is out of focus; they change over slowly as the line is taken across
 * the middle. This is the blur for one of them: the report (which is out of focus while its simple version has
 * more than half) or the simple version (while the report has).
 */
export function useFocusBlur(compare: Compare, of: 'report' | 'simple') {
  const { leads, focusing } = compare;
  const blur = useSharedValue(0);
  useAnimatedReaction(
    () => focusing.value > 0.5 && (leads.value > 0.5) === (of === 'simple'),
    (out, before) => {
      if (out === before) return;
      blur.value = withTiming(out ? UNFOCUSED : 0, { duration: 900, easing: Easing.bezier(0.42, 0, 0.58, 1) });
    },
  );
  return useAnimatedStyle(() => ({ filter: [{ blur: blur.value }] }));
}

export type CompareLayerProps = {
  compare: Compare;
  /** It has already been dragged all the way left once */
  simplified: boolean;
  /** A finger has been on the line: it's no longer shown how it moves */
  onTouched: () => void;
  /** The line's been dragged all the way left, to nothing but the simple version: the heading says so */
  onSimplified: () => void;
};

/** How far across the screen's 312 the middle of the line is: its 11 stay within it */
const lineX = (split: number) => {
  'worklet';
  return 5.5 + split * 301;
};

const MOVE = springConfig(0.6, 0.84);
/** Where the line comes to rest: a quarter of the way across, three quarters of the screen simple */
export const SPLIT_REST = 0.25;
/** How the line gets from one tab's place to the other's: in from the right by its handle, to its rest */
export const REVEAL = spring(0.7, 0.86);

/**
 * The two tabs over the phone (1519:11060), 327 × 47 on white: "Research", the report, and "What you read", the
 * same put simply. The one whose side has more of the phone's screen is the chosen one, white on a black pill that
 * slides between them. Tapped, a tab takes the line to its place: off to the right for all of the report, or to
 * where it rests for the simple version. Of `Compare` it reads only which side leads, so a drag redraws it only
 * as the line crosses the middle.
 */
export function CompareTabs({ compare, onTouched }: { compare: Compare; onTouched: () => void }) {
  const { split, leads, shown, focusing } = compare;
  const [reportLeads, setReportLeads] = useState(true);
  useAnimatedReaction(
    () => leads.value > 0.5,
    (now, before) => {
      if (now !== before) scheduleOnRN(setReportLeads, now);
    },
  );
  /** Where each tab has been laid out along the row: the pill goes from one's to the other's */
  const [frames, setFrames] = useState<({ x: number; width: number } | null)[]>([null, null]);
  const chosen = frames[reportLeads ? 0 : 1];
  // 0 "Research", 1 "What you read"
  const side = useSprung(reportLeads ? 0 : 1, 0.35, 0.86);
  // (first laid out, the pill is simply under its tab; from then it slides)
  const pillX = useSharedValue(0);
  const pillWidth = useSharedValue(0);
  const placed = useRef(false);
  const chosenX = chosen?.x;
  const chosenWidth = chosen?.width;
  useEffect(() => {
    if (chosenX === undefined || chosenWidth === undefined) return;
    const motion = placed.current ? spring(0.35, 0.86) : instant;
    placed.current = true;
    animate(pillX, chosenX, motion);
    animate(pillWidth, chosenWidth, motion);
  }, [chosenX, chosenWidth, pillX, pillWidth]);
  const pill = useAnimatedStyle(() => ({ left: pillX.value, width: Math.max(0, pillWidth.value) }));
  const researchOn = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, 1 - side.value)) }));
  const readOn = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, side.value)) }));

  const pick = (report: boolean) => {
    Haptics.tap();
    onTouched();
    animate(shown, 1, easeOut(0.2));
    animate(split, report ? 1 : SPLIT_REST, REVEAL);
    leads.value = report ? 1 : 0;
    focusing.value = 1;
  };

  const tab = (title: string, report: boolean, place: number) => (
    <Pressable
      onPress={() => pick(report)}
      onLayout={(event) => {
        const { x, width } = event.nativeEvent.layout;
        setFrames((all) => {
          if (all[place]?.x === x && all[place]?.width === width) return all;
          const next = [...all];
          next[place] = { x, width };
          return next;
        });
      }}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ selected: reportLeads === report }}
      // the whole of the pill's height takes the tap
      style={{ height: 47, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 11 }}
    >
      <View style={{ width: 18, height: 18 }}>
        <Img name="OnboardingCompareTab" width={18} height={18} style={{ tintColor: ColorScale.contentSecondary }} />
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, report ? researchOn : readOn]}>
          <Img name="OnboardingCompareTab" width={18} height={18} style={{ tintColor: ColorScale.contentOnColor }} />
        </Animated.View>
      </View>
      {/* H5: GT Walsheim Medium 19/27 */}
      <View>
        <DsText variant="h5" color="contentSecondary" numberOfLines={1}>{title}</DsText>
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, report ? researchOn : readOn]}>
          <DsText variant="h5" color="contentOnColor" numberOfLines={1}>{title}</DsText>
        </Animated.View>
      </View>
    </Pressable>
  );

  return (
    // 7 in from either end; the tabs, 39 tall, have 4 over and under them
    <View
      style={{
        width: 327, height: 47, borderRadius: 23.5, backgroundColor: ColorScale.surfaceWidget,
        flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 7,
      }}
    >
      {/* The chosen one's pill: 0 4 48.5 at 7% */}
      {chosen ? (
        <Animated.View
          pointerEvents="none"
          style={[
            { position: 'absolute', top: 4, height: 39, borderRadius: 19.5, backgroundColor: ColorScale.surfaceInverse },
            shadow(0.07, 48.5, 4),
            pill,
          ]}
        />
      ) : null}
      {tab('Research', true, 0)}
      {tab('What you read', false, 1)}
    </View>
  );
}

/**
 * The report and its simple version, side by side on the phone's screen (in the phone's own measure, 336 × 589):
 * the simple version from the line to the screen's right edge, and the line.
 */
export function CompareLayer({ compare, simplified, onTouched, onSimplified }: CompareLayerProps) {
  const { split, leads, shown, focusing } = compare;
  /** Where the line stood when the drag began */
  const dragFrom = useSharedValue(0);

  const settleLeft = (away: boolean) => {
    if (away || !simplified) Haptics.tap();
    onSimplified();
  };

  // The line (1519:11050; before it, 1249:5255, 13 across) is dragged across; let go near the left edge, it goes
  // all the way, and the heading changes for it. Measured on the screen, not on the line itself, which moves under
  // the finger as it's dragged.
  const drag = usePanGesture({
    minDistance: 0,
    onBegin: () => {
      'worklet';
      // straight to where the finger is, whatever else is still settling
      cancelAnimation(split);
      dragFrom.value = split.value;
      leads.value = split.value > 0.5 ? 1 : 0;
      focusing.value = 1;
      scheduleOnRN(onTouched);
    },
    onUpdate: (event) => {
      'worklet';
      split.value = Math.min(1, Math.max(0, dragFrom.value + event.translationX / 301));
      leads.value = split.value > 0.5 ? 1 : 0;
    },
    onFinalize: () => {
      'worklet';
      if (split.value >= 0.08) return;
      // all the way: nothing but the simple version, and the heading says what that is
      const away = split.value > 0;
      split.value = withSpring(0, MOVE);
      leads.value = 0;
      scheduleOnRN(settleLeft, away);
    },
  });

  // Only from the line rightwards: it keeps its place as the line moves over it, and takes touches only there
  const window = useAnimatedStyle(() => ({ transform: [{ translateX: lineX(split.value) }], opacity: shown.value }));
  const held = useAnimatedStyle(() => ({ transform: [{ translateX: -lineX(split.value) }] }));
  const line = useAnimatedStyle(() => ({ transform: [{ translateX: lineX(split.value) }], opacity: shown.value }));
  // out of focus while the report has more of the screen (as the report is while this has)
  const unfocused = useFocusBlur(compare, 'simple');

  const step = (by: number) => {
    onTouched();
    focusing.value = 1;
    const to = Math.min(1, Math.max(0, split.value + by));
    split.value = withSpring(to, MOVE);
    leads.value = to > 0.5 ? 1 : 0;
    if (to === 0) onSimplified();
  };


  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width: 336, height: 589 }} pointerEvents="box-none">
      {/* Cut to the screen's corners: the simple version, and the line at either end of its run */}
      <At x={12} y={12} style={{ width: 312, height: 577, overflow: 'hidden', borderTopLeftRadius: 49, borderTopRightRadius: 49 }}>
        <Animated.View style={[{ width: 312, height: 577, overflow: 'hidden' }, window]}>
          {/* (its own wash under it, so its edges out of focus thin out onto that and not onto the report) */}
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: 312, height: 577 }, held]} pointerEvents="none">
            <Wash colors={WASHES[0]} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
          </Animated.View>
          <Animated.View style={[{ width: 312, height: 577 }, held]}>
            <Animated.View style={[{ width: 312, height: 577 }, unfocused]}>
              <SimpleVersion />
            </Animated.View>
          </Animated.View>
        </Animated.View>

        {/* The line between the two (1519:11050; before it, 1249:5255, 13 across): 11 across on white, from the
            screen's top to the phone's foot, cut to the screen's corners at either end of its run. 0 2 34 +6 at 9%,
            drawn without the spread, as SwiftUI draws it */}
        <Animated.View
          pointerEvents="none"
          style={[{ position: 'absolute', left: -5.5, top: 0, width: 11, height: 577, backgroundColor: '#FFFFFF' }, shadow(0.09, 34, 2), line]}
        />
      </At>

      {/* The line's handle (1519:11051): a white round, 34 across, with an arrow each way, on the middle of the line
          292 down the screen. It isn't cut to the screen as the line is, so at either end of the line's run it lies
          over the phone's edge, all of it there to take hold of. The line under it takes the drag. */}
      <Animated.View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        style={[{ position: 'absolute', left: 12 - 17, top: 12 + 292 - 17, width: 34, height: 34 }, line]}
      >
        <Img name="OnboardingCompareHandle" width={34} height={34} />
      </Animated.View>

      {/* What's dragged: 56 across, over the line */}
      <GestureDetector gesture={drag}>
        <Animated.View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Between the report and its simple version"
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(event) => step(event.nativeEvent.actionName === 'increment' ? -0.25 : 0.25)}
          style={[{ position: 'absolute', left: 12 - 28, top: 12, width: 56, height: 577 }, line]}
        />
      </GestureDetector>
    </View>
  );
}

/**
 * The report put simply (1277:18163), over the screen from the line to its right edge. The frame's card is 327
 * across; it's drawn at the screen's 312, and it starts 48 down (where the phone's island, since taken off the
 * phone, ended) and scrolls, since what's under the phone covers its foot.
 */
function SimpleVersion() {
  const scale = 312.0 / 327;
  const height = 577;
  return (
    <View style={{ width: 312, height, overflow: 'hidden', borderTopLeftRadius: 49, borderTopRightRadius: 49 }}>
      <View style={{ width: 327, height: height / scale, transformOrigin: 'left top', transform: [{ scale }] }}>
        <Wash colors={WASHES[0]} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
        <ScrollView
          showsVerticalScrollIndicator={false}
          overScrollMode="never"
          // where the island it used to start under ended, and its last card clear of what's under the phone
          contentContainerStyle={{ paddingTop: 48, paddingBottom: 190, alignItems: 'center', gap: 18.66 }}
        >
          {/* 1277:18173 */}
          <SimpleCard height={146.617}>
            {/* Gap: GT Walsheim Regular 31.101/36.432 has no text style */}
            <At x={15.11} y={15.11}>
              <GapText family="walsheim" size={31.101} lineHeight={36.432} color={ColorScale.contentPrimary} style={{ width: 266.576 }}>
                Equity funds did +7.1% returns
              </GapText>
            </At>
            <At x={15.11} y={114.63}>
              <VerifiedSource />
            </At>
          </SimpleCard>

          {/* 1277:18164: the four kinds of fund, equity's the tallest and the only one filled */}
          <SimpleCard height={172.386} label="Equity funds returned more than index, hybrid and debt funds">
            {BARS.map((bar, index) => (
              <React.Fragment key={bar.label}>
                <At
                  x={bar.x}
                  y={172.386 - 55.09 - bar.height}
                  style={[
                    { width: 38.209, height: bar.height },
                    index === BARS.length - 1
                      ? { backgroundColor: '#3FD519' }
                      : { backgroundColor: '#FFFFFF', borderWidth: 0.889, borderColor: ColorScale.borderStrong },
                  ]}
                />
                {/* Gap: GT Walsheim Regular 10.663/15.106, tracking 7%, black at 60% */}
                <At x={bar.x + 38.209 / 2 - 48.872 / 2} y={130.62}>
                  <GapText
                    family="walsheim" size={10.663} lineHeight={15.106} trackingPercent={7} color="rgba(0,0,0,0.6)"
                    align="center" style={{ width: 48.872 }}
                  >
                    {bar.label}
                  </GapText>
                </At>
              </React.Fragment>
            ))}
          </SimpleCard>

          {/* 1277:18178 and 1277:18180 */}
          <SimpleNote height={122.625}>
            Equity funds did well as war fears eased and oil got cheaper, so foreign investors started buying again.
          </SimpleNote>
          <SimpleNote height={146.617}>
            Small-cap funds did better because they had fallen much more earlier, so they had more room to bounce back
          </SimpleNote>
        </ScrollView>
      </View>
    </View>
  );
}

const BARS = [
  { label: 'Debt\nfunds', x: 23.99, height: 24.88 },
  { label: 'Hybrid\nfunds', x: 94.19, height: 49.761 },
  { label: 'Index\nfunds', x: 164.39, height: 88.859 },
  { label: 'Equity\nfunds', x: 234.59, height: 103.076 },
];

/** One of its cards, 296.788 across on white */
function SimpleCard({ height, label, children }: { height: number; label?: string; children: React.ReactNode }) {
  return (
    <View
      accessible={!!label}
      accessibilityLabel={label}
      style={{ width: 296.788, height, borderRadius: 15.106, backgroundColor: '#FFFFFF', overflow: 'hidden' }}
    >
      {children}
    </View>
  );
}

/** A card of plain words (1277:18178) */
function SimpleNote({ height, children }: { height: number; children: string }) {
  return (
    <SimpleCard height={height}>
      {/* Gap: GT Walsheim Regular 20.438/23.992 has no text style; the colour is content/secondary */}
      <At x={13.33} y={13.33}>
        <GapText family="walsheim" size={20.438} lineHeight={23.992} color={ColorScale.contentSecondary} style={{ width: 270.13 }}>
          {children}
        </GapText>
      </At>
    </SimpleCard>
  );
}
