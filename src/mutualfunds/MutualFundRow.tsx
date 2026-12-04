import React from 'react';
import { Pressable, View } from 'react-native';

import { ColorScale, DsText, GapText, hex, ImageName, Img, RadiusTokens, SpacingScale } from '../ds';
import { Askable, listedFund } from './AdvisorBar';
import type { ListedFund } from './catalogue';
import { FundPeriod, returnedOver } from './MutualFundSearch';
import { DsSurface, FundHouseLogo } from './parts';

// The row the mutual funds pages list funds with, and the rating it carries (iOS: `MutualFundRow`,
// `FundRatingMark` and `FundRatingDots` in `MutualFundsHomeV2.swift`, and `MutualFundsHomeV2View.Tone`). They live
// here, apart from the homepage, because a fund's page draws the rating too.

/** How a rating is coloured (57:8336, 57:8351, 57:8366) */
export type Tone = 'lavender' | 'yellow' | 'green';

/** A tone's two colours: the figure's ink, and the filled dots */
export const TONES: Record<Tone, { ink: string; dot: string }> = {
  lavender: {
    ink: hex(0x74527b), // Gap: accent-lavender/700 has no semantic token
    dot: hex(0xa872b3), // Gap: accent-lavender/500 has no semantic token
  },
  yellow: {
    ink: hex(0x684600), // Gap: accent-yellow/800 has no semantic token
    dot: hex(0xb47e00), // Gap: accent-yellow/500 has no semantic token
  },
  green: {
    ink: hex(0x043300), // Gap: utility-green/900 has no semantic token
    dot: hex(0x3fd519), // Gap: utility-green/400 has no semantic token
  },
};

/**
 * The colour a score out of five is written in: green from 4, lavender from 3, yellow under it, as the frame's
 * ratings are (4.5, 3.1 and 2.9). (Swift: `Tone(score:)`.)
 */
export const toneFor = (score: number): Tone => (score >= 4 ? 'green' : score >= 3 ? 'lavender' : 'yellow');

/** A rating out of five as a figure and five dots (57:8336, 101:15361) */
export function FundRatingMark({ rating, filled, tone }: {
  /** As written: "4.7" */
  rating: string;
  /** How many of the five dots are filled */
  filled: number;
  tone: Tone;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceXs }}>
      {/* Gap: Md 17/21 at 4% tracking has no text style */}
      <GapText family="walsheim" medium size={17} lineHeight={21} trackingPercent={4} color={TONES[tone].ink} numberOfLines={1}>{rating}</GapText>
      <FundRatingDots filled={filled} tone={tone} />
    </View>
  );
}

/** Five 15 pt dots, the first of them filled (57:8338, 101:15224) */
export function FundRatingDots({ filled, tone }: { filled: number; tone: Tone }) {
  return (
    // Gap: 3 between the dots, no spacing token
    <View importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', gap: 3 }}>
      {[0, 1, 2, 3, 4].map((place) => (
        <View
          key={place}
          style={[
            { width: 15, height: 15, borderRadius: 7.5 },
            place < filled
              ? { backgroundColor: TONES[tone].dot }
              // Gap: a 1 pt ring, not the hairline
              : { borderWidth: 1, borderColor: ColorScale.borderDefault },
          ]}
        />
      ))}
    </View>
  );
}

// MARK: The row

const upInk = hex(0x3fd519); // Gap: utility-green/400 has no semantic token
const downInk = hex(0xf0453a); // Gap: utility-red/500 has no semantic token

export type MutualFundRowProps = {
  name: string;
  /** The fund house's logo */
  logo?: ImageName;
  /** The fund house's name, whose first letter stands in where the app has no logo for it */
  house?: string;
  /** What it has returned, as written: "18.7%" */
  returned: string;
  /** Written in green, or in red for a loss */
  up?: boolean;
  /** Its rating out of five, as written, and how many of the five dots are filled */
  rating: string;
  filled: number;
  tone: Tone;
  /** "Direct • Equity • Large cap" */
  kind: string;
  /** What the fund is first at, written over its name where its rating would be (79:12044): "Highest 3Y return" */
  badge?: string;
  /** The widest return the row keeps room for: "49.5%" to one decimal, "49.55%" to two */
  widest?: string;
  onTap: () => void;
};

/**
 * Figma 57:8328: a mutual fund as a list row, 71 tall. Its fund house's logo, its name in full with its return at
 * the trailing edge, its rating as a figure and five dots, and what kind of fund it is. It is the row the mutual
 * funds pages list funds with: the homepage's lists, and the category pages'.
 */
export const MutualFundRow = React.memo(function MutualFundRow({
  name, logo, house, returned, up = true, rating, filled, tone, kind, badge, widest = '49.5%', onTap,
}: MutualFundRowProps) {
  return (
    <Pressable
      onPress={onTap}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${badge ? `${badge}, ` : ''}${returned}, rated ${rating} of 5, ${kind}`}
      // 71 with a name of one line, as the frame draws it, and a line taller for each line more; 67 with a badge
      style={{ minHeight: badge ? 67 : 71, flexDirection: 'row', alignItems: 'flex-start', gap: SpacingScale.spaceLg }}
    >
      <FundHouseLogo name={logo} side={51} house={house} />
      <View style={{ flex: 1 }}>
        {badge !== undefined && (
          // 79:12044: the mark and what the fund is first at. Gap: 1 over the name, no spacing token
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceXs, paddingBottom: 1 }}>
            <Img name="MFCatTop" />
            {/* Gap: Reckless Regular 15/21 has no text style */}
            <GapText family="reckless" size={15} lineHeight={21} color={ColorScale.contentPrimary} numberOfLines={1}>{badge}</GapText>
          </View>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: SpacingScale.spaceXs }}>
          {/* The name is given in full, over as many lines as it needs; the return keeps to the first */}
          <DsText variant="p3" style={{ flex: 1 }}>{name}</DsText>
          {/* The return's room is always that of the widest it's set for ("49.5%"), so the name beside it breaks
              the same way whatever the return is.
              Gap: H6 (Md 17/23) in a utility colour with no content token */}
          <View>
            <GapText family="walsheim" medium size={17} lineHeight={23} color={upInk} numberOfLines={1} style={{ opacity: 0 }}>{widest}</GapText>
            {/* A return wider than that runs out towards the name, as a fixed-size text does on iOS */}
            <View style={{ position: 'absolute', right: 0, top: 0, width: 160, alignItems: 'flex-end' }}>
              <GapText family="walsheim" medium size={17} lineHeight={23} color={up ? upInk : downInk} numberOfLines={1}>{returned}</GapText>
            </View>
          </View>
        </View>
        {badge === undefined && (
          // Gap: 3 under the name, no spacing token
          <View style={{ marginTop: 3 }}>
            <FundRatingMark rating={rating} filled={filled} tone={tone} />
          </View>
        )}
        {/* Gap: P5 on the 19 pt line this file gives it (the token's line is 21).
            Gap: 3 under the name where there is no rating, no spacing token */}
        <GapText
          family="walsheim" size={13} lineHeight={19} color={ColorScale.contentTertiary} numberOfLines={1}
          style={{ marginTop: badge === undefined ? SpacingScale.spaceXs : 3 }}
        >
          {kind}
        </GapText>
      </View>
    </Pressable>
  );
});

export type ListedFundRowProps = {
  fund: ListedFund;
  /** The stretch its return is over */
  over?: FundPeriod;
  /** How many decimals the return is written to: one, as the explore page has it, or two, as a category's page does */
  decimals?: number;
  badge?: string;
  /**
   * The row can be held to lift it out with questions, and swiped to the right to send it to the advisor, as a
   * card of a fund's page can (`Askable`); off for the lifted copy itself. It needs an `AdvisorBar` above it.
   */
  holdable?: boolean;
  /** The row was tapped: told which fund, so one function can serve a whole list */
  onOpen: (fund: ListedFund) => void;
};

/**
 * A fund from the list of active funds as a row: its name in full, its house's logo, the return it is ranked by
 * over the stretch asked for, and its score among its category's funds as the figure and dots. A fund that hasn't
 * run that long has a dash. (Swift: `MutualFundRow.init(_:over:decimals:badge:holdable:onTap:)`.)
 */
export const ListedFundRow = React.memo(function ListedFundRow({
  fund, over = '3Y', decimals = 1, badge, holdable = true, onOpen,
}: ListedFundRowProps) {
  const returned = returnedOver(fund, over);
  const row = (
    <MutualFundRow
      name={fund.name}
      logo={fund.logo}
      house={fund.house}
      returned={returned === undefined ? '–' : `${returned.toFixed(decimals)}%`}
      up={(returned ?? 0) >= 0}
      rating={fund.score.toFixed(1)}
      filled={Math.round(fund.score)}
      tone={toneFor(fund.score)}
      kind={fund.kindLine}
      badge={badge}
      widest={decimals > 1 ? `49.${'5'.repeat(decimals)}%` : '49.5%'}
      onTap={() => onOpen(fund)}
    />
  );
  if (!holdable) return row;
  // Our usual: hold to lift it out with questions, swipe it right to ask the advisor about it. They take hold of
  // the row with a margin round it, so that what is lifted is the row on a card a little bigger than it; the
  // margin is taken back again, so the row lies in its list as it did. (iOS `Holdable`.)
  return (
    <Askable context={listedFund(fund, () => <LiftedRow fund={fund} />)} style={{ margin: -SpacingScale.spaceLg }}>
      <View style={{ padding: SpacingScale.spaceLg }}>{row}</View>
    </Askable>
  );
});

/**
 * The row lifted out of its list on a card of its own, as wide as the margin it is held by. As on iOS, it is the
 * row as it is first given (its return a year over three years, to one decimal), whatever the list shows.
 */
function LiftedRow({ fund }: { fund: ListedFund }) {
  return (
    <DsSurface fill={ColorScale.surfaceWidget} radius={RadiusTokens.radius23}>
      <View style={{ padding: SpacingScale.spaceLg }}>
        <ListedFundRow fund={fund} holdable={false} onOpen={() => {}} />
      </View>
    </DsSurface>
  );
}
