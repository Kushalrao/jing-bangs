import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import {
  animate, BorderTokens, ColorScale, fade, Fonts, GapText, ImageName, Img, Presence, spring, SpacingScale, textStyle,
} from '../ds';
import { XMark } from '../onboarding/gestures/Glyphs';
import type { ListedFund } from './catalogue';
import { dsShadow } from './parts';

// What the mutual funds pages' lists share (iOS `MutualFundSearch.swift`): the search field, the kind chips and
// how they wrap, the stretch a list's returns are over and its picker, and the "FUND / RETURNS" line over a list.

const promptInk = 'rgba(0,0,0,0.5)'; // Gap: black 50%, the search field's word, is unbound
const columnInk = 'rgba(0,0,0,0.5)'; // Gap: black 50%, a list's column names, is unbound

// MARK: The search field

export type FundSearchFieldProps = {
  /** The field's word at rest: "SEARCH MID CAP" */
  prompt: string;
  /** The size its words are set at: 15 on the explore page, 17 on a category's */
  size?: number;
  text: string;
  onChangeText: (text: string) => void;
  /** The field itself, for the page to give the keyboard to or take it from (SwiftUI's `FocusState` binding) */
  inputRef?: React.Ref<React.ComponentRef<typeof TextInput>>;
  /** The field has taken the keyboard, or given it up */
  onFocusChange?: (focused: boolean) => void;
  /** Takes the keyboard as soon as it is there */
  autoFocus?: boolean;
  /** Search is in use: the cross is there */
  active?: boolean;
  /** The cross was tapped: the page ends the search */
  onCancel?: () => void;
};

/**
 * What goes in a mutual funds page's search field (Figma 101:18267 on the explore page, 13:5408 on a category's):
 * the field's own word in capitals while nothing is typed, what is typed once something is, and, while search is
 * in use, a cross at the trailing end that cancels it. The pill round it is the page's own, which runs the width
 * of the page while search is in use, with the page's back button out of the way.
 *
 * The frames draw the field at rest only; how it is typed into is made here.
 */
export function FundSearchField({
  prompt, size = 15, text, onChangeText, inputRef, onFocusChange, autoFocus = false, active = false, onCancel,
}: FundSearchFieldProps) {
  return (
    <View style={{ flex: 1, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1, alignSelf: 'stretch', justifyContent: 'center' }}>
        {text.length === 0 && (
          // Gap: Md 15/21 and 17/23 at 5% tracking, in capitals, have no text style
          <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0 }}>
            <GapText family="walsheim" medium size={size} lineHeight={size + 6} trackingPercent={5} color={promptInk} numberOfLines={1}>
              {prompt}
            </GapText>
          </View>
        )}
        <TextInput
          ref={inputRef}
          value={text}
          onChangeText={onChangeText}
          onFocus={() => onFocusChange?.(true)}
          onBlur={() => onFocusChange?.(false)}
          autoFocus={autoFocus}
          allowFontScaling={false}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          underlineColorAndroid="transparent"
          cursorColor={ColorScale.contentPrimary}
          selectionColor={ColorScale.contentPrimary}
          accessibilityLabel={prompt.slice(0, 1) + prompt.slice(1).toLowerCase()}
          style={{
            alignSelf: 'stretch', flex: 1, padding: 0, margin: 0,
            fontFamily: Fonts.walsheimMedium, fontSize: size, color: ColorScale.contentPrimary,
            includeFontPadding: false, textAlignVertical: 'center',
          }}
        />
      </View>
      <Presence show={active} {...fade(0.2)}>
        <Pressable
          onPress={onCancel}
          accessibilityRole="button"
          accessibilityLabel="Cancel search"
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <XMark pointSize={17} color={ColorScale.contentSecondary} />
        </Pressable>
      </Presence>
    </View>
  );
}

/** The words typed, in lower case: letters and figures, parted by anything else */
const wordsOf = (typed: string) => typed.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 0);

/**
 * Every word typed is in the fund's name or its house's, whatever the case: what a category's page filters its
 * own funds by. Nothing typed matches every fund. (Swift: `ListedFund.matches(_:)`.)
 */
export function matches(fund: ListedFund, typed: string): boolean {
  const words = wordsOf(typed);
  if (words.length === 0) return true;
  const named = `${fund.name} ${fund.house}`.toLowerCase();
  return words.every((word) => named.includes(word));
}

// MARK: Chips

/**
 * Lays views out in rows, as many to a row as fit its width, each row starting at the leading edge (Swift's
 * `FlowRows` layout; here the flex box's own wrapping, each row's views centred on its height)
 */
export function FlowRows({ spacing, children }: { spacing: number; children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing }}>{children}</View>;
}

/**
 * A kind of fund as a chip: its orb and its name in a white pill (Figma 47:7332, 111:20982). Gap: #FEFEFE with a
 * 1 pt edge in the frames; here the white widget surface with the hairline.
 */
export function FundKindChip({ title, orb, onPress, label }: {
  title: string;
  /** The orb */
  orb: ImageName;
  onPress?: () => void;
  /** What a screen reader calls it, where that is not what is written */
  label?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      // A capsule: the chip is 51 tall
      style={[{ borderRadius: 25.5, backgroundColor: ColorScale.surfaceWidget }, dsShadow('shadow1')]}
    >
      <View
        style={{
          flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceMd, overflow: 'hidden',
          // Gap: 12 above and below, edge included, no spacing token
          paddingHorizontal: SpacingScale.spaceLg, paddingVertical: 12, borderRadius: 25.5,
        }}
      >
        {/* The orb is drawn with its own soft shadow, 44.18 across around its 27 */}
        <View style={{ width: 27, height: 27 }}>
          <Img name={orb} width={44.18} height={44.18} style={{ position: 'absolute', left: (27 - 44.18) / 2, top: (27 - 44.18) / 2 }} />
        </View>
        {/* Gap: P4 on the 21 pt line this file gives it (the token's line is 23) */}
        <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentPrimary} numberOfLines={1}>{title}</GapText>
      </View>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: 25.5, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]}
      />
    </Pressable>
  );
}

// MARK: The stretch a list's returns are over

/**
 * The stretch a list's returns are over (Figma 118:26105): a month, six months, a year, three years, five, or
 * since the fund began
 */
export type FundPeriod = '1M' | '6M' | '1Y' | '3Y' | '5Y' | 'ALL';
export const FUND_PERIODS: FundPeriod[] = ['1M', '6M', '1Y', '3Y', '5Y', 'ALL'];

/** As it's read out: "a year over three years" */
export const FUND_PERIOD_SPOKEN: Record<FundPeriod, string> = {
  '1M': 'over a month', '6M': 'over six months', '1Y': 'over a year', '3Y': 'a year over three years',
  '5Y': 'a year over five years', ALL: 'a year since they began',
};

const MASK = (BigInt(1) << BigInt(64)) - BigInt(1);

/**
 * What a fund has returned over that stretch, in percent, or nothing where it hasn't run that long. Three years
 * is the list's headline, as before: the longest shorter stretch stands in for a fund younger than that.
 *
 * The list of active funds has no one-month or six-month returns. Those two are sample figures, made from the
 * fund's one-year return and its scheme code so that a fund always shows the same ones; they are not the fund's
 * real returns. (Swift: `ListedFund.returned(over:)`.)
 */
export function returnedOver(fund: ListedFund, period: FundPeriod): number | undefined {
  switch (period) {
    case '3Y': return fund.headline;
    case '1Y': return fund.oneYear;
    case '5Y': return fund.fiveYear;
    case 'ALL': return fund.sinceInception;
    case '6M':
    case '1M': {
      const year = fund.oneYear ?? fund.sinceInception;
      // 0 to 1, the same for a fund every time
      const part = (salt: number) => Number((((BigInt(fund.id) * BigInt(salt)) & MASK) >> BigInt(20)) % BigInt(1000)) / 1000;
      return period === '6M' ? (year / 2) * (0.75 + 0.5 * part(2_654_435_761)) : (year / 12) * (2.4 * part(40_503) - 0.4);
    }
  }
}

/** The pill sliding to the stretch picked */
const PICK = spring(0.32, 0.8);

/**
 * Where each stretch is in the pill for a chosen one: the chosen one's black pill is 58 across (or its word, if
 * that is wider), the others are their words with 27 between them; 21 either side of the black pill is shared out
 * evenly (the frame has 7.5 and 13.5); the first and last words sit 23 in from the pill's ends
 */
function laidOut(chosen: number, words: number[]) {
  'worklet';
  const starts: number[] = [];
  const widths: number[] = [];
  let x = 9.5;
  for (let index = 0; index < words.length; index += 1) {
    const isChosen = index === chosen;
    const inside = isChosen ? Math.max(58, words[index]) : words[index];
    const across = inside + 2 * (isChosen ? 10.5 : 13.5);
    starts.push(x);
    widths.push(across);
    x += across;
  }
  return { starts, widths, whole: x + 9.5 };
}

/** One stretch in the picker, which moves along as the black pill takes its room from one and gives it to another */
function PeriodWord({ index, period, isChosen, place, onPick }: {
  index: number;
  period: FundPeriod;
  isChosen: boolean;
  place: (index: number) => { left: number; width: number };
  onPick: (period: FundPeriod) => void;
}) {
  const style = useAnimatedStyle(() => place(index));
  return (
    <Animated.View style={[{ position: 'absolute', top: 0, height: 57 }, style]}>
      <Pressable
        onPress={() => onPick(period)}
        accessibilityRole="button"
        accessibilityLabel={`Returns ${FUND_PERIOD_SPOKEN[period]}`}
        accessibilityState={{ selected: isChosen }}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
      >
        {/* Gap: Md 17/23 at 9% tracking has no text style */}
        <GapText
          family="walsheim" medium size={17} lineHeight={23} trackingPercent={9} numberOfLines={1}
          color={isChosen ? ColorScale.contentOnColor : ColorScale.contentPrimary}
        >
          {period}
        </GapText>
      </Pressable>
    </Animated.View>
  );
}

/**
 * The pill a list's returns column brings up (Figma 118:26105), 57 tall: the six stretches in a row, the chosen
 * one white on a black pill, 58 × 45, which slides to another when it's picked.
 */
export function FundPeriodPicker({ chosen, onPick }: { chosen: FundPeriod; onPick: (period: FundPeriod) => void }) {
  // How wide each stretch's word is set: about so until they have been measured
  const [words, setWords] = useState<number[]>([27, 30, 25, 26, 26, 37]);
  const at = FUND_PERIODS.indexOf(chosen);
  /** The stretch the black pill is leaving and the one it is going to, and how far it has got */
  const from = useSharedValue(at);
  const to = useSharedValue(at);
  const gone = useSharedValue(1);
  const last = useRef(at);
  useEffect(() => {
    if (last.current === at) return;
    from.value = last.current;
    to.value = at;
    last.current = at;
    gone.value = 0;
    animate(gone, 1, PICK);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);

  const place = (index: number) => {
    'worklet';
    const before = laidOut(from.value, words);
    const after = laidOut(to.value, words);
    return {
      left: before.starts[index] + (after.starts[index] - before.starts[index]) * gone.value,
      width: before.widths[index] + (after.widths[index] - before.widths[index]) * gone.value,
    };
  };
  const whole = useAnimatedStyle(() => {
    const before = laidOut(from.value, words);
    const after = laidOut(to.value, words);
    return { width: before.whole + (after.whole - before.whole) * gone.value };
  });
  const pill = useAnimatedStyle(() => {
    const before = laidOut(from.value, words);
    const after = laidOut(to.value, words);
    const left = before.starts[from.value] + (after.starts[to.value] - before.starts[from.value]) * gone.value;
    const width = before.widths[from.value] + (after.widths[to.value] - before.widths[from.value]) * gone.value;
    // The black pill is its stretch's room less the 10.5 either side
    return { left: left + 10.5, width: width - 21 };
  });

  return (
    <Animated.View style={[{ height: 57, borderRadius: 28.5, backgroundColor: ColorScale.surfaceBase }, dsShadow('shadow2'), whole]}>
      {/* The words as they are set, to find how wide each is */}
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0, top: 0, flexDirection: 'row', opacity: 0 }}>
        {FUND_PERIODS.map((period, index) => (
          <Text
            key={period}
            allowFontScaling={false}
            numberOfLines={1}
            style={textStyle({ family: 'GT Walsheim Trial', weight: 'Md', size: 17, lineHeight: 23, trackingPercent: 9 })}
            onLayout={(event) => {
              const { width } = event.nativeEvent.layout;
              setWords((before) => (Math.abs(before[index] - width) < 0.25 ? before : before.map((each, other) => (other === index ? width : each))));
            }}
          >
            {period}
          </Text>
        ))}
      </View>
      {/* Gap: 6 above and below the chosen pill, no spacing token */}
      <Animated.View style={[{ position: 'absolute', top: 6, height: 45, borderRadius: 22.5, backgroundColor: ColorScale.surfaceInverse }, pill]} />
      {FUND_PERIODS.map((period, index) => (
        <PeriodWord key={period} index={index} period={period} isChosen={period === chosen} place={place} onPick={onPick} />
      ))}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: 28.5, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]}
      />
    </Animated.View>
  );
}

// MARK: The columns over a list

/** Where something is on the screen */
export type Place = { x: number; y: number; width: number; height: number };

/**
 * What a list of funds' two columns are, over the funds (Figma 111:21200, 111:20976): "FUND", and the stretch the
 * returns are over ("3Y RETURNS") with an arrow. Where the list lets the stretch be changed (`onPick`), a tap on
 * that brings its choices up, and is told where the words are on the screen; elsewhere it opens nothing.
 *
 * iOS also tells the list whenever those words move (`onMove`), so what they brought up can stay with them. Here
 * the page that brings the choices up follows its own scrolling instead.
 */
export function FundColumns({ period = '3Y', onPick }: { period?: FundPeriod; onPick?: (place: Place) => void }) {
  const words = useRef<React.ComponentRef<typeof View>>(null);
  const pick = () => {
    words.current?.measureInWindow((x, y, width, height) => onPick?.({ x, y, width, height }));
  };
  return (
    <View
      accessible
      accessibilityRole={onPick ? 'button' : undefined}
      accessibilityLabel={`Funds, by what they have returned ${FUND_PERIOD_SPOKEN[period]}`}
      accessibilityHint={onPick ? 'Changes the stretch the returns are over' : undefined}
      onAccessibilityTap={onPick ? pick : undefined}
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
    >
      {/* Gap: Md 15/21 at 5% tracking, in capitals, has no text style */}
      <GapText family="walsheim" medium size={15} lineHeight={21} trackingPercent={5} color={columnInk} numberOfLines={1}>FUND</GapText>
      <Pressable
        onPress={pick}
        disabled={!onPick}
        // Gap: the 44 pt tap target reaches 11.5 above and below the 21 pt words, no spacing token
        hitSlop={{ top: 11.5, bottom: 11.5, left: 8, right: 8 }}
      >
        {/* Gap: 5.86 from the words to the arrow, no spacing token */}
        <View ref={words} collapsable={false} style={{ flexDirection: 'row', alignItems: 'center', gap: 5.86 }}>
          <GapText family="walsheim" medium size={15} lineHeight={21} trackingPercent={5} color={columnInk} numberOfLines={1}>
            {`${period} RETURNS`}
          </GapText>
          <Img name="MFExploreChevronDown" />
        </View>
      </Pressable>
    </View>
  );
}
