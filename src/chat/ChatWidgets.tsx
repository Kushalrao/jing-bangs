import React from 'react';
import { StyleSheet, View } from 'react-native';

import { BorderTokens, ColorScale, GapText, ImageName, SpacingScale } from '../ds';
import { FundHouseLogo } from '../mutualfunds/parts';
import { FundReturnsWidget } from './FundReturnsWidget';
import { ChatWidgetSurface, useChatWidgetPlace, WidgetInk } from './widgetSurface';

/**
 * The widgets the advisor sends in the chat in place of words (Figma `JhfhiW0p34yxOi0tseCiNE`). Every answer is
 * followed by one, each in its turn (`CHAT_WIDGETS_IN_TURN`), for now. (iOS `ChatWidgets.swift`.)
 *
 * - `nav`: 34:578, a fund's NAV and its year's high and low (`FundNavWidget`)
 * - `topFunds`: 34:732, the top funds of a kind, ranked by score (`TopFundsWidget`)
 * - `topReturns`: 34:787, what the top funds of a kind returned, as bars (`TopFundReturnsWidget`)
 * - `returns`: 20:1425, a fund's returns as a line (`FundReturnsWidget`)
 */
export type ChatWidget = 'nav' | 'topFunds' | 'topReturns' | 'returns';

/** The order they are sent in, one after each answer */
export const CHAT_WIDGETS_IN_TURN: ChatWidget[] = ['nav', 'topFunds', 'topReturns', 'returns'];

/** What a message being written is about (144:995's card): a logo, a name, and a line about it */
export type ChatFieldContext = { logo: ImageName; house: string; title: string; about: string };

/**
 * What it is in the field when it is replied to (144:995): the logo of its fund, or of the first of its funds,
 * its name, and a line on what it shows
 */
export function widgetContext(kind: ChatWidget): ChatFieldContext {
  switch (kind) {
    case 'nav': return { logo: 'MFHomeHDFC', house: 'HDFC Mutual Fund', title: 'HDFC Mid Cap Fund', about: 'NAV, 52 week high and low' };
    case 'topFunds': return { logo: 'MFHomeInvesco', house: 'Invesco Mutual Fund', title: 'Top 3 small cap funds', about: 'Ranked by score' };
    case 'topReturns': return { logo: 'MFHomeBandhan', house: 'Bandhan Mutual Fund', title: 'Top 3 small cap funds', about: '3Y annualised return' };
    case 'returns': return { logo: 'MFHomePPFAS', house: 'PPFAS Mutual Fund', title: 'Parag Parikh Flexi Cap Fund', about: 'Returns, 1M to 5Y' };
  }
}

/** What a reply to it quotes, in place of words */
export function widgetQuoted(kind: ChatWidget): string {
  switch (kind) {
    case 'nav': return 'HDFC Mid Cap Fund · NAV';
    case 'topFunds': return 'Top 3 small cap funds · ranked by score';
    case 'topReturns': return 'Top 3 small cap funds · 3Y returns';
    case 'returns': return 'Parag Parikh Flexi Cap Fund · returns';
  }
}

/** A widget of the chat's, by its kind */
export function ChatWidgetView({ kind }: { kind: ChatWidget }) {
  switch (kind) {
    case 'nav': return <FundNavWidget />;
    case 'topFunds': return <TopFundsWidget />;
    case 'topReturns': return <TopFundReturnsWidget />;
    case 'returns': return <FundReturnsWidget />;
  }
}

// MARK: - What the three have in common

/**
 * 34:578, 34:732, 34:787: the widget, 299 across in the chat (as wide as it is given when opened) with 17 inside
 * its 0.7 edge, on its surface
 */
function ChatWidgetShell({ children }: { children: React.ReactNode }) {
  const place = useChatWidgetPlace();
  return (
    <ChatWidgetSurface place={place} style={{ width: place.width }}>
      {/* Gap: 17 inside the 0.7 edge, no spacing token */}
      <View style={{ padding: 17.7 }}>{children}</View>
    </ChatWidgetSurface>
  );
}

/**
 * 34:580, 34:738: a fund house's logo, 41 across, on its white tile of 51. The tile's edge is the frame's
 * #DFDCDA (border/default), which the rows' and cards' tile (`FundHouseLogo`) doesn't have
 */
function WidgetLogo({ name, house }: { name: ImageName; house: string }) {
  return (
    <View>
      <FundHouseLogo name={name} side={51} bordered={false} house={house} />
      {/* Gap: radius 11 has no radius token */}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: 11, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderDefault }]}
      />
    </View>
  );
}

/**
 * 34:586, 34:733, 34:788: a widget's heading and the line under it. The frames set their words in Inter; here
 * they are in the app's own face, GT Walsheim, at the frames' sizes, as in `FundReturnsWidget`. 34:788 has its
 * heading quieter (`quiet`): Rg 17/23 in the secondary ink, where the others have Md 19/27.
 */
function WidgetHeading({ title, sub, quiet = false }: { title: string; sub: string; quiet?: boolean }) {
  return (
    <View style={{ gap: SpacingScale.space2xs }}>
      {quiet ? (
        // Gap: Inter 17 in the frame; GT Walsheim Rg 17/23 here, which has no text style
        <GapText family="walsheim" size={17} lineHeight={23} color={ColorScale.contentSecondary} accessibilityRole="header">{title}</GapText>
      ) : (
        // Gap: Inter Md 19 in the frame; GT Walsheim Md 19/27 here, which has no text style
        <GapText family="walsheim" medium size={19} lineHeight={27} color={ColorScale.contentPrimary} accessibilityRole="header">{title}</GapText>
      )}
      {/* Gap: Inter 13 in the frame; GT Walsheim Rg 13/19 here, which has no text style */}
      <GapText family="walsheim" size={13} lineHeight={19} color={ColorScale.contentTertiary}>{sub}</GapText>
    </View>
  );
}

// MARK: - 34:578, a fund's NAV

const NAV = {
  fund: 'HDFC Mid Cap Fund',
  kind: 'Direct • Equity • Mid Cap',
  asOf: 'As of 20 Nov 2026',
  /** 34:590 to 34:600 */
  figures: [
    { label: 'Latest NAV', value: '₹232.52' }, { label: '52 week high', value: '₹237.63' }, { label: '52 week low', value: '₹198.62' },
  ],
};

/**
 * "Widget / NAV of a fund: key figures" (34:578), 299 × 323: the fund's logo, name and kind, then "NAV" with the
 * day it is as of, and three figures in rows with a line between them: the latest NAV and the year's high and low.
 * The fund and its figures are the frame's.
 */
export function FundNavWidget() {
  return (
    <ChatWidgetShell>
      <View style={{ gap: SpacingScale.spaceXl }}>
        {/* 34:579: the logo on its tile, and the name with the kind under it, level with the tile's middle */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceLg }}>
          <WidgetLogo name="MFHomeHDFC" house="HDFC Mutual Fund" />
          <View style={{ flex: 1, gap: 3 /* Gap: 3 under the name, no spacing token */ }}>
            {/* Gap: Inter 17 in the frame; GT Walsheim Rg 17/23 here, which has no text style */}
            <GapText family="walsheim" size={17} lineHeight={23} color={ColorScale.contentPrimary} accessibilityRole="header">{NAV.fund}</GapText>
            {/* Gap: Inter 13 in the frame; GT Walsheim Rg 13/19 here, which has no text style */}
            <GapText family="walsheim" size={13} lineHeight={19} color={ColorScale.contentTertiary}>{NAV.kind}</GapText>
          </View>
        </View>
        <View style={{ gap: SpacingScale.spaceMdLg }}>
          <WidgetHeading title="NAV" sub={NAV.asOf} />
          {/* 34:589: each figure 13 over and under, its name leading and the figure trailing, a 1 pt line between two */}
          <View>
            {NAV.figures.map((figure, place) => (
              <React.Fragment key={figure.label}>
                {place > 0 && <View style={{ height: 1, backgroundColor: ColorScale.borderDefault }} />}
                <View
                  accessible
                  accessibilityLabel={`${figure.label}, ${figure.value}`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceMdLg, paddingVertical: SpacingScale.spaceMdLg }}
                >
                  {/* Gap: Inter 15 in the frame; GT Walsheim Rg 15/21 here, which has no text style */}
                  <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentSecondary} style={{ flex: 1 }}>{figure.label}</GapText>
                  {/* Gap: Inter Md 17 in the frame; GT Walsheim Md 17/23 here, which has no text style */}
                  <GapText family="walsheim" medium size={17} lineHeight={23} color={ColorScale.contentPrimary} numberOfLines={1}>{figure.value}</GapText>
                </View>
              </React.Fragment>
            ))}
          </View>
        </View>
      </View>
    </ChatWidgetShell>
  );
}

// MARK: - 34:732, the top funds of a kind

type TopFund = {
  name: string;
  house: string;
  logo: ImageName;
  /** What it returned, in percent */
  returned: number;
  /** Its score, out of ten */
  score: number;
};

/** How many of the five dots it has: one for every two of its score, to the nearest */
const dotsOf = (fund: TopFund) => Math.min(5, Math.max(0, Math.round(fund.score / 2)));

const TOP = {
  title: 'Top 3 small cap funds',
  sub: 'Ranked by score · As of 20 Nov 2026',
  kind: 'Direct • Equity • Small Cap',
  /** 34:736, 34:753, 34:770 */
  funds: [
    { name: 'Invesco India Small Cap Fund', house: 'Invesco Mutual Fund', logo: 'MFHomeInvesco', returned: 21.0, score: 9.7 },
    { name: 'BANK OF INDIA Small Cap Fund', house: 'Bank of India Mutual Fund', logo: 'MFHomeBankOfIndia', returned: 18.0, score: 9.1 },
    { name: 'Bandhan Small Cap Fund', house: 'Bandhan Mutual Fund', logo: 'MFHomeBandhan', returned: 21.2, score: 8.7 },
  ] as TopFund[],
};

/**
 * "Widget / Top funds of a kind: ranked list" (34:732), 299 across: the heading, then the funds in their order,
 * each with its place, its house's logo, its name beside what it returned, its score with the five dots, and its
 * kind. The funds are the frame's.
 */
export function TopFundsWidget() {
  return (
    <ChatWidgetShell>
      <View style={{ gap: SpacingScale.spaceXl }}>
        <WidgetHeading title={TOP.title} sub={TOP.sub} />
        {TOP.funds.map((fund, place) => <TopFundRow key={fund.name} place={place + 1} fund={fund} />)}
      </View>
    </ChatWidgetShell>
  );
}

/** 34:736: the place, the tile, and the fund's details, all from the top */
function TopFundRow({ place, fund }: { place: number; fund: TopFund }) {
  return (
    <View
      accessible
      accessibilityLabel={`${place}. ${fund.name}, returned ${fund.returned.toFixed(1)} percent, score ${fund.score.toFixed(1)} out of 10`}
      style={{ flexDirection: 'row', alignItems: 'flex-start', gap: SpacingScale.spaceLg }}
    >
      {/* Gap: Inter Md 23 in the frame; GT Walsheim Md 23/29 here, which has no text style */}
      <GapText family="walsheim" medium size={23} lineHeight={29} color={ColorScale.contentPrimary} numberOfLines={1}>{`${place}`}</GapText>
      <WidgetLogo name={fund.logo} house={fund.house} />
      <View style={{ flex: 1, gap: 3 /* Gap: 3 between the name, the score and the kind, no spacing token */ }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: SpacingScale.spaceMd }}>
          {/* Gap: Inter 17 in the frame; GT Walsheim Rg 17/23 here, which has no text style */}
          <GapText family="walsheim" size={17} lineHeight={23} color={ColorScale.contentPrimary} style={{ flex: 1 }}>{fund.name}</GapText>
          {/* Gap: Inter Md 17 in the frame; GT Walsheim Md 17/23 here, which has no text style */}
          <GapText family="walsheim" medium size={17} lineHeight={23} color={WidgetInk.rise} numberOfLines={1}>{`${fund.returned.toFixed(1)}%`}</GapText>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceXs }}>
          {/* Gap: Inter Md 17 in the frame; GT Walsheim Md 17/21 here, which has no text style */}
          <GapText family="walsheim" medium size={17} lineHeight={21} color={WidgetInk.score} numberOfLines={1}>{fund.score.toFixed(1)}</GapText>
          <Dots earned={dotsOf(fund)} />
        </View>
        {/* Gap: Inter 13 in the frame; GT Walsheim Rg 13/19 here, which has no text style */}
        {/* One line at its own width, as `.fixedSize()` sets it, even where that runs past the column */}
        <View style={{ flexDirection: 'row' }}>
          <GapText family="walsheim" size={13} lineHeight={19} color={ColorScale.contentTertiary} numberOfLines={1} style={{ flexShrink: 0 }}>
            {TOP.kind}
          </GapText>
        </View>
      </View>
    </View>
  );
}

/** 34:746: five dots, 15 across and 3 apart; those earned are green, the rest an outline */
function Dots({ earned }: { earned: number }) {
  return (
    <View importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', gap: 3 /* Gap: 3 between two dots, no spacing token */ }}>
      {[0, 1, 2, 3, 4].map((place) => (
        <View
          key={place}
          style={
            place < earned
              ? { width: 15, height: 15, borderRadius: 7.5, backgroundColor: WidgetInk.rise }
              // Gap: the dot's edge is 1 thick, not the hairline
              : { width: 15, height: 15, borderRadius: 7.5, borderWidth: 1, borderColor: WidgetInk.dotEdge }
          }
        />
      ))}
    </View>
  );
}

// MARK: - 34:787, what the top funds returned

const RETURNS = {
  title: 'Top 3 small cap funds',
  sub: '3Y annualised return · As of 20 Nov 2026',
  /** 34:793, 34:796, 34:799: the house, and what its fund returned in percent */
  bars: [{ house: 'Bandhan', returned: 21.2 }, { house: 'Invesco', returned: 21.0 }, { house: 'ITI', returned: 20.4 }],
  /** How tall the bar of the fund that returned the most is */
  tallest: 186,
};

/** How tall a fund's bar is: its share of the most returned */
function barHeight(returned: number) {
  const most = Math.max(...RETURNS.bars.map((bar) => bar.returned));
  return (RETURNS.tallest * returned) / Math.max(most, 0.01);
}

/**
 * "Widget / Returns of the top funds: bar graph" (34:787), 299 × 345: the heading, then a bar for each fund, 43
 * across and as tall as what it returned (the most is 186), with the figure over it and the house's name under
 * the base line. The fund that returned the most has its bar green; the others are outlines. The funds are the
 * frame's.
 */
export function TopFundReturnsWidget() {
  const most = Math.max(...RETURNS.bars.map((bar) => bar.returned));
  return (
    <ChatWidgetShell>
      <View style={{ gap: SpacingScale.spaceXl }}>
        <WidgetHeading title={RETURNS.title} sub={RETURNS.sub} quiet />
        <View style={{ gap: SpacingScale.spaceMdLg }}>
          {/* 34:792: the bars standing on the base line, 215 with the line, the first and last 17 from the sides */}
          <View>
            <View
              style={{
                height: 214, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between',
                paddingHorizontal: 17, // Gap: 17 beside the first and last bar, no spacing token
              }}
            >
              {RETURNS.bars.map((bar) => (
                <View
                  key={bar.house}
                  accessible
                  accessibilityLabel={`${bar.house}, ${bar.returned.toFixed(1)} percent`}
                  style={{ alignItems: 'center', gap: SpacingScale.space2xs }}
                >
                  {/* Gap: Inter Md 15 in the frame; GT Walsheim Md 15/21 here, which has no text style */}
                  <GapText family="walsheim" medium size={15} lineHeight={21} color={ColorScale.contentPrimary} numberOfLines={1}>
                    {`${bar.returned.toFixed(1)}%`}
                  </GapText>
                  <View
                    style={
                      bar.returned === most
                        ? { width: 43, height: barHeight(bar.returned), backgroundColor: WidgetInk.rise }
                        // Gap: the bar's edge is 1 thick, not the hairline
                        : { width: 43, height: barHeight(bar.returned), borderWidth: 1, borderColor: ColorScale.borderStrong }
                    }
                  />
                </View>
              ))}
            </View>
            <View style={{ height: 1, backgroundColor: ColorScale.borderDefault }} />
          </View>
          {/* 34:802: each house's name, 55 across, under the middle of its bar */}
          <View
            importantForAccessibility="no-hide-descendants"
            style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 11 /* Gap: 11 beside the first and last name, no spacing token */ }}
          >
            {RETURNS.bars.map((bar) => (
              <View key={bar.house} style={{ width: 55, alignItems: 'center' }}>
                {/* Gap: Inter 12 in the frame; GT Walsheim Rg 12/17 here, which has no text style */}
                <GapText family="walsheim" size={12} lineHeight={17} color={ColorScale.contentTertiary} numberOfLines={1}>{bar.house}</GapText>
              </View>
            ))}
          </View>
        </View>
      </View>
    </ChatWidgetShell>
  );
}
