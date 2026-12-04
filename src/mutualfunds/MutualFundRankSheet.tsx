import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Pressable, StyleProp, Text, View, ViewStyle } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';

import { BorderTokens, ColorScale, DsText, Fonts, GapText, hex, Img, RadiusTokens, SpacingScale } from '../ds';
import { FundDial } from './MutualFundRankBadge';
import { DsSurface } from './parts';

// iOS `MutualFundRankSheet.swift`.

/** Gap: #000000, the sheet's title and rules, is unbound */
const titleInk = '#000000';
/** Gap: black 57%, the rule under the title, is unbound */
const sheetRuleInk = 'rgba(0,0,0,0.57)';
/** Gap: #ECF1F6, the top of the score's ground, is unbound */
const sheetGroundTop = hex(0xecf1f6);
/** Gap: #FAFFE0 80%, the light on that ground, is unbound */
const sheetGroundLight = hex(0xfaffe0, 0.8);

/**
 * A soft light or shade: a shape blurred by `radius`. Android blurs a view inside its own bounds, so the shape is
 * drawn in a clear box with room round it for the blur to spread into, and the box is what is blurred.
 */
function Glow({ radius, style, children }: { radius: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const room = radius * 3;
  return (
    <View pointerEvents="none" style={[{ position: 'absolute', padding: room, filter: [{ blur: radius }] }, style]}>
      {children}
    </View>
  );
}

export type FundRankSheetProps = {
  rank: number;
  /** What the fund is ranked among: "Small cap funds" */
  among: string;
  score: number;
  onClose?: () => void;
};

/**
 * "Fund rank & review" (Figma `sub7vIn6sMBlHb4SIWHyek` node 532:9525, 368 × 706): what a tap on a fund page's dial
 * opens. Under its title, the dial; where the fund ranks, "In Small cap funds" over "17th Rank"; and, on a ground
 * of its own, a card with the fund's score and what it is made of, over "by advisory research team".
 *
 * The dial itself is not drawn here: the page draws it over the sheet (`FundDial.Still`), carrying it up out of
 * the page as the sheet opens, and this leaves its room (`dialPlace`).
 *
 * The rank, the kind of fund and the score are the fund's own. What the score is made of is the frame's, as
 * written: it draws one state, and three of its six lines are the same. "In Small cap funds" has a mark after it
 * and no frame for what it opens: it does nothing yet.
 */
function FundRankSheetView({ rank, among, score, onClose = () => {} }: FundRankSheetProps) {
  return (
    <View accessibilityViewIsModal style={{ height: FundRankSheet.height, alignItems: 'center', alignSelf: 'stretch' }}>
      <SheetHeader onClose={onClose} />
      {/* The dial's room (541:10777): its 208 × 209.3, 19 under the rule. Gap: 19, no spacing token */}
      <View style={{ height: 209.316, marginTop: 19 }} />
      {/* Gap: 9.7 under the dial, no spacing token */}
      <View style={{ marginTop: 9.7 }}>
        <FundRankLine rank={rank} among={among} />
      </View>
      {/* Gap: 15 under the rank, no spacing token */}
      <Scored score={score} />
    </View>
  );
}

export const FundRankSheet = Object.assign(FundRankSheetView, {
  /** How tall the sheet is */
  height: 706,
  /** The dial in the sheet is 179.04 of its 200 across (541:10779) */
  dialScale: 179.038 / 200,
  /**
   * Where the dial's own 200 starts, in a sheet `across` wide: its 208 is in the middle, 70 down, and the dial
   * 14.48 and 17.3 into that
   */
  dialPlace(across: number): { x: number; y: number } {
    return { x: (across - 208) / 2 + 14.481, y: 70 + 17.307 };
  },
  /** What the score is made of, as the frame has it (541:14926) */
  parts: [
    { name: 'New return advantage', marks: '19.1 / 25' }, { name: 'Consistency', marks: '10 / 10' }, { name: 'Downside Risk', marks: '10 / 10' },
    { name: 'New return advantage', marks: '19.1 / 25' }, { name: 'New return advantage', marks: '19.1 / 25' }, { name: 'New return advantage', marks: '19.1 / 25' },
  ] as const,
  /** A rank as it is said: 1st, 2nd, 3rd, 4th … 11th, 12th, 13th … 21st */
  ordinal(rank: number): string {
    const last = rank % 10;
    const lastTwo = rank % 100;
    if (lastTwo >= 11 && lastTwo <= 13) return 'th';
    switch (last) {
      case 1: return 'st';
      case 2: return 'nd';
      case 3: return 'rd';
      default: return 'th';
    }
  },
});

/**
 * 532:9697, 532:9696, 532:9701, 532:9694: the mark, "Fund rank & review", the cross, and the rule under them,
 * 51 down
 */
function SheetHeader({ onClose }: { onClose: () => void }) {
  return (
    <View style={{ alignSelf: 'stretch' }}>
      {/* Gap: 11 over the title and 19 inside the sheet, no spacing tokens */}
      <View style={{ height: 29, marginTop: 11, marginHorizontal: 19, flexDirection: 'row', alignItems: 'center' }}>
        {/* Gap: the mark sits 1 under the middle of the title's line, as the frame has it */}
        <View style={{ width: 24.924, height: 21, top: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Img name="MFRankSheetMark" />
        </View>
        {/* Gap: Md 19 on a 29 pt line (H5's line is 27). Gap: the face sits 2 higher in its line here than the
            frame's does. Gap: 11 from the mark to the title, no spacing token */}
        <GapText family="walsheim" medium size={19} lineHeight={29} color={titleInk} numberOfLines={1} accessibilityRole="header" style={{ marginLeft: 11, top: 2 }}>
          {'Fund rank & review'}
        </GapText>
        <View style={{ flex: 1 }} />
        {/* Its tap target is 44 */}
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={8.5} style={{ width: 27, height: 27 }}>
          <Img name="MFRankSheetClose" />
        </Pressable>
      </View>
      {/* Gap: the rule is 51 down, 19 inside the sheet; no spacing tokens */}
      <View style={{ height: 1, marginTop: 10.5, marginHorizontal: 19, backgroundColor: sheetRuleInk }} />
    </View>
  );
}

/**
 * 532:9526: the foot of the sheet, 329 tall, on a ground of its own: the card with the score, a rule from side to
 * side, and "by advisory research team"
 */
function Scored({ score }: { score: number }) {
  return (
    <View style={{ marginTop: 15, height: 329, alignSelf: 'stretch', alignItems: 'center', overflow: 'hidden' }}>
      <LinearGradient colors={[sheetGroundTop, ColorScale.surfaceWidget]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      {/* 532:9527: a soft light, 341 × 288, from 49 over the ground's top, blurred by 26.2.
          Gap: radius 26.66 has no radius token; 13 inside the sheet, no spacing token */}
      <Glow radius={26.195} style={{ left: 13 - 26.195 * 3, right: 13 - 26.195 * 3, top: -49 - 26.195 * 3 }}>
        <View style={{ height: 288, borderRadius: 26.659, backgroundColor: sheetGroundLight }} />
      </Glow>
      {/* Gap: 13 inside the sheet and over the card, no spacing tokens */}
      <View style={{ alignSelf: 'stretch', paddingHorizontal: 13, paddingTop: 13 }}>
        <FundScoreBreakdown score={score} />
      </View>
      {/* Gap: the rule is 31 under the card, no spacing token */}
      <View style={{ alignSelf: 'stretch', height: 1, marginTop: 30.5, backgroundColor: titleInk }} />
      {/* 532:9528. Gap: Merriweather Medium 17/25 in the frame; Reckless Medium 17/25 here, which has no text
          style. Gap: 17 under the rule, no spacing token */}
      <GapText family="reckless" medium size={17} lineHeight={25} color={ColorScale.contentPrimary} numberOfLines={1} style={{ marginTop: 17 }}>
        by advisory research team
      </GapText>
    </View>
  );
}

/** Gap: #212121, "In Small cap funds", is unbound */
const amongInk = hex(0x212121);

/** `chevron.right` at `.system(size: 14, weight: .medium)`, in its 12 × 23 */
function ChevronRight({ color }: { color: string }) {
  return (
    <View style={{ width: 12, height: 23, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={8} height={14} viewBox="0 0 8 14">
        <Path d="M1.2 1.2 L6.6 7 L1.2 12.8" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </View>
  );
}

/**
 * Where the ending of "17th" stands: SwiftUI raises it 12 over the line the figures stand on. Here the three are
 * set on one 47 pt line each, which centres each face's height in it, so the smaller one already stands higher by
 * half the difference of its ascent and descent; it is moved up by the rest. Reckless's ascent and descent are
 * taken as 0.93 and 0.27 of its size.
 */
const ORDINAL_RISE = 12 - ((0.93 - 0.27) / 2) * (37 - 23.865);

/**
 * 541:14917, 541:14781: what a fund is ranked among, with a mark after it, and its rank under that, the rank's
 * ending raised: "In Small cap funds" over "17th Rank". The mark has no frame for what it opens: it does nothing
 * yet.
 */
export function FundRankLine({ rank, among }: {
  rank: number;
  /** What the fund is ranked among: "Small cap funds" */
  among: string;
}) {
  const ending = FundRankSheet.ordinal(rank);
  // Gap: Merriweather SemiBold 37 in the frame, the ending at 23.87 and raised; Reckless Medium here, which has
  // no text style
  const face = { fontFamily: Fonts.recklessMedium, color: ColorScale.contentPrimary, includeFontPadding: false, lineHeight: 47 } as const;
  return (
    <View accessible accessibilityLabel={`In ${among}, ${rank}${ending} rank`} style={{ height: 73, alignItems: 'center', gap: 3 /* Gap: 3 from the one to the other */ }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 /* Gap: 3 before the mark */ }}>
        {/* Gap: Rg 17/23 in the unbound #212121 (P3's line is 25) */}
        <GapText family="walsheim" size={17} lineHeight={23} color={amongInk} numberOfLines={1}>{`In ${among}`}</GapText>
        <ChevronRight color={amongInk} />
      </View>
      <View style={{ height: 47, flexDirection: 'row' }}>
        <Text allowFontScaling={false} style={[face, { fontSize: 37 }]}>{String(rank)}</Text>
        <Text allowFontScaling={false} style={[face, { fontSize: 23.865, transform: [{ translateY: -ORDINAL_RISE }] }]}>{ending}</Text>
        <Text allowFontScaling={false} style={[face, { fontSize: 37 }]}>{' Rank'}</Text>
      </View>
    </View>
  );
}

/** Gap: utility-green/400 has no semantic token */
const dotInk = hex(0x3fd519);

/**
 * 541:14923, 541:12243: the card with a fund's score, 226 tall: "Fund score", the score and its dots at the leading
 * side, and what it is made of at the trailing side, six lines with a rule between each (the frame's, as written:
 * `FundRankSheet.parts`). The lines are 188 across, `trailing` from the card's trailing edge
 */
export function FundScoreBreakdown({ score, trailing = 15 }: { score: number; trailing?: number }) {
  const said = score.toFixed(1);
  return (
    <DsSurface fill={ColorScale.surfaceWidget} radius={RadiusTokens.radius23} shadowed="shadow1">
      <View style={{ height: 226, flexDirection: 'row', alignItems: 'flex-start' }}>
        {/* Gap: 17 inside the card and 15 over "Fund score", no spacing tokens */}
        <View accessible accessibilityLabel={`Fund score ${said} of 5`} style={{ paddingLeft: 17, paddingTop: 15, alignItems: 'flex-start' }}>
          {/* 541:14924: H5 in the tertiary ink */}
          <DsText variant="h5" color="contentTertiary" numberOfLines={1} style={{ height: 27 }}>Fund score</DsText>
          {/* 541:14925. Gap: Syncopate Bold 33 in the frame, which the app does not have; iOS sets the system's face
              at its widest and heaviest, as on the dial. Android's has no wide cut: its heaviest here.
              Gap: 7 under "Fund score", no spacing token */}
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            style={{ fontSize: 31.4, fontWeight: '900', lineHeight: 34, height: 34, includeFontPadding: false, color: ColorScale.contentPrimary, marginTop: 7 }}
          >
            {said}
          </Text>
          {/* 541:14950: five dots, 11.76 across, as many filled as the score has whole points.
              Gap: 3 between the dots and 5 under the score, no spacing tokens */}
          <View style={{ flexDirection: 'row', gap: 3, marginTop: 5 }}>
            {[0, 1, 2, 3, 4].map((place) => (
              <View
                key={place}
                style={
                  place < Math.trunc(score)
                    ? { width: 11.762, height: 11.762, borderRadius: 5.881, backgroundColor: dotInk }
                    // Gap: a 0.9 pt ring, not the hairline
                    : { width: 11.762, height: 11.762, borderRadius: 5.881, borderWidth: 0.905, borderColor: ColorScale.borderDefault }
                }
              />
            ))}
          </View>
        </View>
        <View style={{ flex: 1 }} />
        {/* 541:14926: 188 across. Gap: 19 over the first line, no spacing token */}
        <View style={{ width: 188, marginRight: trailing, paddingTop: 19 }}>
          {FundRankSheet.parts.map((part, place) => (
            <React.Fragment key={place}>
              {place > 0 && (
                // Gap: 9 over and under a rule, less half its own thickness; no spacing token
                <View style={{ height: BorderTokens.hairline, marginVertical: 8.65, backgroundColor: ColorScale.borderSubtle }} />
              )}
              <View accessible style={{ height: 17, flexDirection: 'row', alignItems: 'center' }}>
                <DsText variant="lb2" color="contentTertiary" numberOfLines={1} style={{ flexShrink: 1 }}>{part.name}</DsText>
                <View style={{ flexGrow: 1, minWidth: SpacingScale.spaceXs }} />
                <DsText variant="lb1" color="contentTertiary" numberOfLines={1}>{part.marks}</DsText>
              </View>
            </React.Fragment>
          ))}
        </View>
      </View>
    </DsSurface>
  );
}

/** Gap: #FCFCFA, the top of its ground, is unbound */
const reviewGroundTop = hex(0xfcfcfa);
/** Gap: #FFFBE5, its ground, is unbound */
const reviewGround = hex(0xfffbe5);
/** Gap: #E8F4ED 60%, the light on its ground, is unbound */
const reviewLight = hex(0xe8f4ed, 0.6);
/** Gap: #828182, the shade behind the dial, is unbound */
const reviewShade = hex(0x828182);

/**
 * 541:14860: what a fund's page ends with, 843 tall and the screen's whole width: "Fund rank and review" over the
 * dial as a picture, the fund's rank in what it is ranked among, the card with its score, and under a rule from
 * side to side "by advisory research team" with a black pill, "View research", at the trailing side. Its ground
 * goes from the page's to a pale yellow, with a soft green light behind the card and a shade behind the dial.
 *
 * The dial here is the one the frame draws, with the score over the ring and no words on it (`FundDial.Still`),
 * not the page's own at its top. The rank, the kind of fund and the score are the fund's.
 */
function FundRankReviewView({ rank, among, score, onResearch = () => {} }: {
  rank: number;
  among: string;
  score: number;
  /** "View research" */
  onResearch?: () => void;
}) {
  const height = FundRankReview.height;
  return (
    <View style={{ alignSelf: 'stretch', height, alignItems: 'center' }}>
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0, right: 0, top: 0 }}>
        {/* 541:12123: from the page's ground into the pale yellow, which carries on under the page's foot */}
        <LinearGradient
          colors={[hex(0xfcfcfa, 0), reviewGroundTop, reviewGround, reviewGround]}
          locations={[0, 0.056, 0.273, 1]}
          style={{ height }}
        />
        <View style={{ height: 400, backgroundColor: reviewGround }} />
        {/* 541:12124: a shade behind the dial, 121.6 × 138.6, which the light over it blurs */}
        <View style={{ position: 'absolute', left: 0, right: 0, top: 220.3 - 30 * 3, alignItems: 'center' }}>
          <Glow radius={30} style={{ position: 'relative', opacity: 0.5, transform: [{ translateX: 18.3 }] }}>
            <Svg width={121.564} height={138.626}>
              <Ellipse cx={121.564 / 2} cy={138.626 / 2} rx={121.564 / 2} ry={138.626 / 2} fill={reviewShade} />
            </Svg>
          </Glow>
        </View>
        {/* 541:12125: a soft light, 362 × 574 from 88 down, blurred by 51. Gap: radius 26.66 has no radius token */}
        <Glow radius={48} style={{ left: SpacingScale.spaceMdLg - 48 * 3, right: SpacingScale.spaceMdLg - 48 * 3, top: 88 - 48 * 3 }}>
          <View style={{ height: 574, borderRadius: 26.659, backgroundColor: reviewLight }} />
        </Glow>
      </View>
      {/* 541:12127. Gap: Outfit Medium 27/35 in the frame, which the app does not have; GT Walsheim Medium 27/35
          here (H3's line is 39), in the secondary ink. Gap: 104 down, no spacing token */}
      <GapText family="walsheim" medium size={27} lineHeight={35} color={ColorScale.contentSecondary} numberOfLines={1} accessibilityRole="header" style={{ marginTop: 104 }}>
        Fund rank and review
      </GapText>
      {/* 541:12139: the dial, with a deeper shadow than it casts at the page's top (0 2 13 at 23%).
          Gap: 34 under the title, no spacing token */}
      <View accessible accessibilityLabel={`Fund rank ${rank}, score ${score.toFixed(1)} of 5`} style={{ marginTop: 34 }}>
        <FundDial.Still rank={String(rank)} score={score} cast={{ shade: 0.23, soft: 6.5 }} />
      </View>
      {/* Gap: 16 under the dial, no spacing token */}
      <View style={{ marginTop: 16 }}>
        <FundRankLine rank={rank} among={among} />
      </View>
      {/* Gap: 33 under the rank, no spacing token */}
      <View style={{ alignSelf: 'stretch', paddingHorizontal: SpacingScale.spaceMdLg, marginTop: 33 }}>
        <FundScoreBreakdown score={score} trailing={19} />
      </View>
      {/* Gap: the rule is 49 under the card, no spacing token */}
      <View style={{ alignSelf: 'stretch', height: 1, marginTop: 48.5, backgroundColor: '#000000' /* Gap: #000000, the rule, is unbound */ }} />
      {/* Gap: 18 from the leading edge, 20 from the trailing, the pill 15 under the rule and 15 under the pill;
          no spacing tokens */}
      <View style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 20, paddingTop: 14.5, paddingBottom: 15 }}>
        {/* 541:12126. Gap: Merriweather Medium 17/25 in the frame; Reckless Medium 17/25 here, which has no text style */}
        <GapText family="reckless" medium size={17} lineHeight={25} color={ColorScale.contentPrimary} numberOfLines={1}>
          by advisory research team
        </GapText>
        <View style={{ flexGrow: 1, minWidth: SpacingScale.spaceXs }} />
        {/* 541:14857: "View research", 43 tall */}
        <Pressable accessibilityRole="button" onPress={onResearch}>
          <DsSurface fill={ColorScale.surfaceInverse} radius={RadiusTokens.radius27} shadowed="shadow1">
            {/* P4 on the 21 pt line the frame gives it. Gap: 15 inside the pill and 11 over and under its words */}
            <View style={{ paddingHorizontal: 15, paddingVertical: 11 }}>
              <DsText variant="p4" color="contentOnColor" numberOfLines={1} style={{ height: 21, lineHeight: 21 }}>View research</DsText>
            </View>
          </DsSurface>
        </Pressable>
      </View>
    </View>
  );
}

export const FundRankReview = Object.assign(FundRankReviewView, {
  height: 843,
});
