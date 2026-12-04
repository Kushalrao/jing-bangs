import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import React, { useMemo, useRef } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { BorderTokens, ColorScale, DsText, GapText, Haptics, hex, ImageName, images, Img, RadiusTokens, SpacingScale } from '../ds';
import { useAskAbout } from './AdvisorBar';
import type { Holding } from './data';
import { DsSurface, dsShadow, FundHouseLogo } from './parts';

/*
 * The cards of a fund's page that node 541:10823 adds or redraws (Figma `sub7vIn6sMBlHb4SIWHyek`): the advisor's
 * recommendation and the user's investment over the chart (839:3366 and 839:5868, which took the place of the
 * advisor's review), the fund's holdings as a map, its split by company size and by sector as rings, and its
 * minimum investments. The chart, the charges, the managers and the fund house are the page's own
 * (`MutualFundDetail`, `FundGrowthChart`, `FundHouseCard`). (iOS `MutualFundCards.swift`.)
 */

/** A place on the screen, in points from its top leading corner (SwiftUI's `CGRect` in `.global`) */
export type ScreenRect = { x: number; y: number; width: number; height: number };

// MARK: - Switch your fund

// The widget's colours as 923:6376 has them, which took the place of 839:3366's (#F3F2EA, #F5FAD3 and the #1F1513
// pill)
const adviceGround = hex(0xfcf0e5); // Gap: #FCF0E5, the widget's ground, is unbound
const adviceLight = hex(0xfff5d2); // Gap: #FFF5D2, the light on that ground, is unbound
const ownPill = hex(0x301402); // Gap: #301402, this widget's pill, is unbound
const adviceRule = '#000000'; // Gap: #000000, the rule over "by advisory team", is unbound

/** A box's 1 pt edge, round its rows, 15 round. Gap: a 1 pt edge, not the hairline */
function Boxed({ edge = 1, children }: { edge?: number; children: React.ReactNode }) {
  return (
    <View>
      <View style={{ borderRadius: RadiusTokens.radius15, overflow: 'hidden' }}>{children}</View>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius15, borderWidth: edge, borderColor: ColorScale.borderSubtle }]}
      />
    </View>
  );
}

export type FundSwitchAdviceProps = {
  /** The two funds' rows are away, on the switch plan's page or on their way there or back */
  carried?: boolean;
  /** "View switch details" was tapped: where the fund to sell's row and the fund to buy's are on screen */
  onDetails?: (sell: ScreenRect, buy: ScreenRect) => void;
};

/**
 * 839:3366, in the colours of 923:6376: the advisor's recommendation, "Switch your fund", 395 tall, on a ground of
 * its own (#FCF0E5 with a soft light, #FFF5D2, in its middle) inside a hairline edge. Under the title and why, the
 * fund to sell and the fund to buy, each on a white row inside a hairline, with a short line joining the two; then
 * a dark brown pill (#301402), "View switch details", a rule and "by advisory team".
 *
 * All of it is the frame's, as written: it draws one state, the same for every fund. The pill opens "Switch fund
 * plan" (839:7301, `FundSwitchPlan`), which the two funds' rows are carried over to: the page is told where the two
 * are on screen, and they are not drawn here while they are away (`carried`). The chevron does nothing yet: no
 * frame draws what it opens. A tap anywhere on the widget is the pill's; it is a widget of the page besides, held
 * and swiped (`Askable` with `advisoryCard('switchAdvice', …)`, which the page gives it).
 */
function FundSwitchAdviceView({ carried = false, onDetails }: FundSwitchAdviceProps) {
  const ask = useAskAbout();
  const sell = useRef<React.ComponentRef<typeof View>>(null);
  const buy = useRef<React.ComponentRef<typeof View>>(null);

  // A tap anywhere on the widget is the pill's. A finger lifted after a hold is not a tap: the widget is then
  // held, lifted out of the page (`Askable`)
  const details = () => {
    if (!onDetails || carried || ask.held !== null) return;
    const sellRow = sell.current;
    const buyRow = buy.current;
    if (!sellRow || !buyRow) return;
    Haptics.tap();
    sellRow.measureInWindow((x, y, width, height) => {
      const sellAt = { x, y, width, height };
      buyRow.measureInWindow((bx, by, bw, bh) => onDetails(sellAt, { x: bx, y: by, width: bw, height: bh }));
    });
  };

  return (
    // The ground is the widget's own colour, so it is drawn behind, with Shadow/2, and not by the surface
    <Pressable onPress={details} disabled={!onDetails} accessibilityRole={onDetails ? 'button' : undefined}>
      <View style={[{ borderRadius: RadiusTokens.radius27, backgroundColor: adviceGround }, dsShadow('shadow2')]}>
        <View style={{ borderRadius: RadiusTokens.radius27, overflow: 'hidden' }}>
          {/* 923:6377: a soft light, 308 × 224, in the widget's middle.
              Gap: radius 26.66 has no radius token; 28 from the widget's edges, no spacing token */}
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { justifyContent: 'center', paddingHorizontal: 28 }]}>
            <View style={{ height: 224, borderRadius: 26.659, backgroundColor: adviceLight, filter: [{ blur: 70.85 }] }} />
          </View>
          {/* Gap: 15 inside the widget, 19 over the title and 13 under "by advisory team"; no spacing tokens */}
          <View style={{ paddingHorizontal: 15, paddingTop: 19, paddingBottom: 13 }}>
            {/* 839:5906, 839:5931: the title and a chevron at the trailing end, 2 under the title's top */}
            <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
              {/* Gap: Outfit Medium 23/29 in the frame (H4 on a 29 pt line), in the unbound #212121; GT Walsheim
                  Medium here. The title is 4 further in than the rows, no spacing token */}
              <GapText
                family="walsheim" medium size={23} lineHeight={29} color={FundSwitchAdvice.titleInk} numberOfLines={1}
                accessibilityRole="header" style={{ marginLeft: 4 }}
              >
                Switch your fund
              </GapText>
              <View style={{ flex: 1 }} />
              {/* Gap: the chevron is 21 from the widget's edge, 6 past the rows', and 2 under the title's top; no
                  spacing tokens */}
              <Img name="MFInvestmentChevron" width={9.073} height={15.679} style={{ marginRight: 6, marginTop: 2 }} />
            </View>
            {/* 839:5938. Gap: Outfit Regular 15/21 in the frame (P4 on a 21 pt line); GT Walsheim here. As far in as
                the title, and 3 under it; no spacing tokens */}
            <GapText
              family="walsheim" size={15} lineHeight={21} color={ColorScale.contentTertiary}
              style={{ maxWidth: 308 + 2, minHeight: 42, marginLeft: 4, marginTop: 3 }}
            >
              You have invested a great amount in the fund but stop for now
            </GapText>
            {/* 839:5937: the two funds, 13 apart, and the line joining them behind.
                Gap: 13 between the two funds and 21 under why, no spacing tokens */}
            <View style={{ gap: 13, marginTop: 21 }}>
              {/* 839:5936: 3 across and 24 tall, a point before the rows' middle */}
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
                <View style={{ width: 3, height: 24, backgroundColor: FundSwitchAdvice.join, transform: [{ translateX: -1 }, { translateY: 3.5 }] }} />
              </View>
              {/* 923:6383, 923:6390: each row has the hairline in the subtle border's colour now */}
              <View ref={sell} collapsable={false} style={{ opacity: carried ? 0 : 1 }}>
                <FundSwitchRow word="Sell" ink={FundSwitchAdvice.sellInk} logo="MFHomeKotak" name="Kotak Pru Large Cap" edged edge={BorderTokens.hairline} />
              </View>
              <View ref={buy} collapsable={false} style={{ opacity: carried ? 0 : 1 }}>
                <FundSwitchRow word="Buy" ink={FundSwitchAdvice.buyInk} logo="MFHomeAdityaBirla" name="Nippon Pru Large Cap" edged edge={BorderTokens.hairline} />
              </View>
            </View>
            {/* 839:6425: the pill, 53 tall. Gap: Md 15/23 has no text style; Shadow/1 is drawn without its spread.
                Gap: the pill is 17 from the widget's edges, and 21 under the funds; no spacing tokens */}
            <View
              style={[
                { height: 53, marginHorizontal: 2, marginTop: 21, borderRadius: 26.5, backgroundColor: ownPill, alignItems: 'center', justifyContent: 'center' },
                dsShadow('shadow1'),
              ]}
            >
              <GapText family="walsheim" medium size={15} lineHeight={23} color={ColorScale.contentOnColor} numberOfLines={1}>View switch details</GapText>
            </View>
            {/* 839:3387: the rule, its foot 27 under the pill, and 4 wider each side than the funds are.
                Gap: the rule is 11 from the widget's edges, no spacing token */}
            <View style={{ height: 1, backgroundColor: adviceRule, marginHorizontal: -4, marginTop: 26 }} />
            {/* 839:3386. Gap: Merriweather Medium 15/19 in the frame, which the app does not have; Reckless Medium
                15/19 here, which has no text style. 17 from the widget's edge and 9 under the rule, no spacing tokens */}
            <GapText family="reckless" medium size={15} lineHeight={19} color={ColorScale.contentPrimary} numberOfLines={1} style={{ marginLeft: 2, marginTop: 9 }}>
              by advisory team
            </GapText>
          </View>
        </View>
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius27, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]}
        />
      </View>
    </Pressable>
  );
}

export const FundSwitchAdvice = Object.assign(FundSwitchAdviceView, {
  // The portfolio page's card of the same advice (839:8047, `PortfolioSwitchCard`) has these too
  titleInk: hex(0x212121), // Gap: #212121, the title's colour, is unbound
  sellInk: hex(0xec452d), // Gap: brand/500 has no semantic token
  buyInk: hex(0x00a800), // Gap: utility-green/500 has no semantic token
  join: hex(0xd2cecc), // Gap: #D2CECC, the line joining the two funds, is unbound
  pill: hex(0x1f1513), // Gap: #1F1513, the pill of the portfolio page's card and of the switch plan's page, is unbound
});

export type FundSwitchRowProps = {
  word: string;
  ink: string;
  logo: ImageName;
  name: string;
  edged?: boolean;
  /** How thick that edge is: 1 on the portfolio page's card, and the hairline on a fund's page (923:6383) */
  edge?: number;
};

/**
 * 839:5908, 839:5924: a fund on a white row, 63 tall: the house's logo on its tile, 37, whether it is to sell or to
 * buy in Md 17/23, and the fund's name. On a white card the row has an edge (839:8055, the portfolio page's)
 */
export function FundSwitchRow({ word, ink, logo, name, edged = false, edge = 1 }: FundSwitchRowProps) {
  return (
    <View
      accessible
      accessibilityLabel={`${word} ${name}`}
      // Gap: the word starts 61 in, and 13 inside the row's trailing end; 9 from the word to the name; no spacing
      // tokens
      style={{
        minHeight: 63, flexDirection: 'row', alignItems: 'center', gap: 9, paddingLeft: 61, paddingRight: 13,
        borderRadius: RadiusTokens.radius23, backgroundColor: ColorScale.surfaceWidget,
      }}
    >
      {/* 839:5920, 839:5927: the frame rounds this tile by 9, a point more than the component's own.
          Gap: 13 inside the row, no spacing token */}
      <View style={{ position: 'absolute', left: 13, top: 0, bottom: 0, justifyContent: 'center' }}>
        <FundHouseLogo name={logo} side={37} />
      </View>
      {/* Gap: Md 17/23 in a colour of its own (H6's own face and line) */}
      <GapText family="walsheim" medium size={17} lineHeight={23} color={ink} numberOfLines={1}>{word}</GapText>
      {/* 839:5919, 839:5926. Gap: Outfit Regular 17/23 in the frame; GT Walsheim Regular 17/23 here, which has no
          text style */}
      <GapText family="walsheim" size={17} lineHeight={23} color={ColorScale.contentPrimary} numberOfLines={1} style={{ flexShrink: 1 }}>
        {name}
      </GapText>
      {edged && (
        // Gap: a 1 pt edge on the portfolio page's card, not the hairline
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius23, borderWidth: edge, borderColor: ColorScale.borderSubtle }]}
        />
      )}
    </View>
  );
}

// MARK: - Your investment

const investmentInk = hex(0x212121); // Gap: #212121, the title's colour, is unbound
const risen = hex(0x3fd519); // Gap: utility-green/400 has no semantic token

/** 839:5874, 839:5875: P4 on this page's 21 pt line */
function InvestmentLabel({ children, style }: { children: string; style?: object }) {
  return <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentSecondary} numberOfLines={1} style={style}>{children}</GapText>;
}

/**
 * 839:5868: "Your investment", 201 tall: under the title, a box with what the user's holding in the fund is worth
 * now, and how far it has risen, over what was put in.
 *
 * All of it is the frame's, as written: it draws one state, the same for every fund. The chevron does nothing yet:
 * no frame draws what it opens.
 */
export function FundYourInvestment() {
  return (
    <DsSurface fill={ColorScale.surfaceWidget} radius={RadiusTokens.radius23}>
      {/* Gap: 15 inside the card, 17 over the title and 24 under the box; no spacing tokens */}
      <View style={{ paddingHorizontal: 15, paddingTop: 17, paddingBottom: 24 }}>
        {/* 839:5869, 839:5870: the title and a chevron at the trailing end.
            Gap: the title is 4 further in than the box, no spacing token */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 4 }}>
          {/* Gap: Md 19/27 in the unbound #212121 (H5's own face and line) */}
          <GapText family="walsheim" medium size={19} lineHeight={27} color={investmentInk} numberOfLines={1} accessibilityRole="header">
            Your investment
          </GapText>
          <View style={{ flex: 1 }} />
          {/* Gap: the chevron is 21 from the card's edge, 6 past the box's; no spacing token */}
          <Img name="MFInvestmentChevron" width={9.073} height={15.679} style={{ marginRight: 6 }} />
        </View>
        {/* 839:5871: the box, 116 tall. Gap: 17 under the title, no spacing token */}
        <View style={{ marginTop: 17 }}>
          <Boxed>
            {/* Gap: 15 inside the box, 17 inside its trailing edge; no spacing tokens */}
            <View style={{ paddingLeft: 15, paddingRight: 17 }}>
              {/* The worth is 17 under the box's top, and what is before it a little under that.
                  Gap: 17 inside the box and 14 over the rule, no spacing tokens */}
              <View
                accessible
                accessibilityLabel="Current value Rs3,84,508, up 38.32%"
                style={{ flexDirection: 'row', alignItems: 'flex-start', paddingTop: 17, paddingBottom: 14 }}
              >
                {/* Gap: 3 under the worth's top, no spacing token */}
                <InvestmentLabel style={{ marginTop: 3 }}>Current value</InvestmentLabel>
                {/* 839:5879, 839:5877: the mark points up, 9 after the words and 3 before the figure.
                    Gap: 9 after the words and 8 under the worth's top, no spacing tokens */}
                <Img name="MFInvestmentRise" width={10} height={10} style={{ marginLeft: 9, marginTop: 8 }} />
                {/* Gap: Md 15/23 has no text style; 3 after the mark and 2 under the worth's top, no spacing tokens */}
                <GapText family="walsheim" medium size={15} lineHeight={23} color={risen} numberOfLines={1} style={{ marginLeft: 3, marginTop: 2 }}>
                  38.32%
                </GapText>
                <View style={{ flex: 1, minWidth: SpacingScale.spaceXs }} />
                {/* 839:5876. Gap: Md 19/25 has no text style */}
                <GapText family="walsheim" medium size={19} lineHeight={25} color={risen} numberOfLines={1}>Rs3,84,508</GapText>
              </View>
              {/* 839:5872. Gap: a 1 pt rule, not the hairline; the box's whole width, no spacing token */}
              <View style={{ height: 1, backgroundColor: ColorScale.borderSubtle, marginLeft: -15, marginRight: -17 }} />
              {/* Gap: 15 under the rule and 19 inside the box, no spacing tokens */}
              <View accessible style={{ flexDirection: 'row', alignItems: 'flex-start', paddingTop: 15, paddingBottom: 19 }}>
                {/* Gap: 3 under the figure's top, no spacing token */}
                <InvestmentLabel style={{ marginTop: 3 }}>Invested</InvestmentLabel>
                <View style={{ flex: 1, minWidth: SpacingScale.spaceXs }} />
                {/* 839:5878: P3 */}
                <DsText variant="p3" color="contentPrimary" numberOfLines={1}>Rs2,77,986</DsText>
              </View>
            </View>
          </Boxed>
        </View>
      </View>
    </DsSurface>
  );
}

// MARK: - Picture cards

const pictureInk = hex(0x212121); // Gap: #212121, the titles' colour, is unbound

export type FundPictureCardProps = {
  title: string;
  words: string;
  /** How far the picture is from the card's trailing edge */
  trailing: number;
  picture: React.ReactNode;
};

/**
 * A card of the page with a title and a few words at its leading side and a picture at its trailing side
 * (541:11943, 541:12061, 541:12093), 203 tall: the title 19 in and 17 down, the words in a column 130 across under
 * it, and the picture in the middle of the card's height, `trailing` from its trailing edge
 */
export function FundPictureCard({ title, words, trailing, picture }: FundPictureCardProps) {
  return (
    <DsSurface fill={ColorScale.surfaceWidget} radius={RadiusTokens.radius23}>
      <View style={{ height: 203, flexDirection: 'row', alignItems: 'center' }}>
        {/* Gap: 3 under the title, 19 inside the card and 17 over the title; no spacing tokens */}
        <View style={{ alignSelf: 'stretch', gap: 3, paddingLeft: 19, paddingTop: 17 }}>
          {/* Gap: Md 19/27 in the unbound #212121 (H5's own face and line) */}
          <GapText family="walsheim" medium size={19} lineHeight={27} color={pictureInk} numberOfLines={1} accessibilityRole="header">{title}</GapText>
          {/* P5 on its 19 pt line, in the secondary ink */}
          <GapText family="walsheim" size={13} lineHeight={19} color={ColorScale.contentSecondary} style={{ width: 130 + 2 }}>{words}</GapText>
        </View>
        <View style={{ flex: 1 }} />
        <View style={{ marginRight: trailing }}>{picture}</View>
      </View>
    </DsSurface>
  );
}

// MARK: - Holdings map

const mapShareInk = hex(0x00a800); // Gap: utility-green/500 has no semantic token
const mapGapInk = hex(0x8c8886, 0.2); // Gap: #8C8886 20%, between the cells, is unbound
const MAP_SIZE = { width: 190, height: 169 };

/**
 * Where each of `shares` goes in `room`, the largest first: laid in rows along the room's shorter side, each row
 * taking holdings while that keeps its cells nearer to square (a squarified map)
 */
function mapCells(shares: number[], room: ScreenRect): ScreenRect[] {
  const total = shares.reduce((sum, each) => sum + each, 0);
  if (!(total > 0) || room.width <= 0 || room.height <= 0) return shares.map(() => ({ x: 0, y: 0, width: 0, height: 0 }));
  const scale = (room.width * room.height) / total;
  let areas = shares.map((share) => share * scale);
  const cells: ScreenRect[] = [];
  let left = { ...room };
  // How far from square the worst cell of a row is, the row laid along a side `side` long
  const worst = (row: number[], side: number) => {
    const sum = row.reduce((all, each) => all + each, 0);
    const most = Math.max(...row);
    const least = Math.min(...row);
    if (!(sum > 0) || !(least > 0)) return Infinity;
    return Math.max((side * side * most) / (sum * sum), (sum * sum) / (side * side * least));
  };
  while (areas.length > 0) {
    const side = Math.min(left.width, left.height);
    const row = [areas[0]];
    let next = 1;
    while (next < areas.length && worst([...row, areas[next]], side) <= worst(row, side)) {
      row.push(areas[next]);
      next += 1;
    }
    const sum = row.reduce((all, each) => all + each, 0);
    const thick = sum / side;
    let along = 0;
    const down = left.width >= left.height;
    for (const area of row) {
      const long = (area / sum) * side;
      // A column down the leading side, or a row along the top
      cells.push(down
        ? { x: left.x, y: left.y + along, width: thick, height: long }
        : { x: left.x + along, y: left.y, width: long, height: thick });
      along += long;
    }
    left = down
      ? { x: left.x + thick, y: left.y, width: Math.max(left.width - thick, 0), height: left.height }
      : { x: left.x, y: left.y + thick, width: left.width, height: Math.max(left.height - thick, 0) };
    areas = areas.slice(row.length);
  }
  return cells;
}

/**
 * 541:11947: a fund's holdings as a map, 190 × 169: a cell for each holding, as large as its share of what is
 * shown, the largest first from the leading side, with the company's logo, its short name where there is room, and
 * its share. The frame's is 20 holdings; a fund's largest twenty are mapped.
 */
function FundHoldingsMapView({ holdings }: { holdings: Holding[] }) {
  const shown = useMemo(() => [...holdings].sort((a, b) => b.share - a.share).slice(0, 20), [holdings]);
  const cells = useMemo(() => mapCells(shown.map((each) => each.share), { x: 0, y: 0, ...MAP_SIZE }), [shown]);
  return (
    <View
      accessible
      accessibilityLabel={`Holdings: ${shown.slice(0, 5).map((each) => `${each.short} ${each.share.toFixed(2)} percent`).join(', ')}`}
      style={{ width: MAP_SIZE.width, height: MAP_SIZE.height }}
    >
      <View style={{ flex: 1, borderRadius: RadiusTokens.radius15, overflow: 'hidden', backgroundColor: mapGapInk }}>
        {shown.map((holding, place) => {
          const cell = cells[place];
          return (
            <View
              key={holding.id}
              style={{
                position: 'absolute', left: cell.x + 0.277, top: cell.y + 0.277,
                width: Math.max(cell.width - 0.555, 0), height: Math.max(cell.height - 0.555, 0),
                backgroundColor: ColorScale.surfaceWidget, overflow: 'hidden',
              }}
            >
              <MapCell holding={holding} least={Math.min(cell.width, cell.height)} />
            </View>
          );
        })}
      </View>
      {/* Gap: the map's 0.555 edge is not the hairline */}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius15, borderWidth: 0.555, borderColor: ColorScale.borderSubtle }]}
      />
    </View>
  );
}

/**
 * A cell: the logo, the short name and the share, in one of the frame's three sizes by the room there is; the
 * smallest has no name. The frame's sizes are at the 190 the map is drawn at (its own is 178).
 */
function MapCell({ holding, least }: { holding: Holding; least: number }) {
  const tier = least >= 46 ? { logo: 14.2, name: 5.9, share: 6.5, gap: 1.8 }
    : least >= 28 ? { logo: 10.6, name: 4.7, share: 5.3, gap: 1.2 }
      : { logo: 8.3, name: undefined, share: 4.7, gap: 1.2 };
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: tier.gap }}>
      <View style={{ width: tier.logo, height: tier.logo, alignItems: 'center', justifyContent: 'center' }}>
        {/* Gap: a logo's own small radius */}
        <Image
          source={images[holding.logo].source}
          fadeDuration={0}
          resizeMode="contain"
          resizeMethod="resize"
          style={{ width: tier.logo * 0.8, height: tier.logo * 0.8, borderRadius: tier.logo * 0.14 }}
        />
      </View>
      {tier.name !== undefined && (
        // Gap: Rg at the map's own small sizes, which have no text style; 1 from the cell's sides, no spacing token
        <GapText
          family="walsheim" size={tier.name} lineHeight={tier.name * 1.2} color={ColorScale.contentPrimary}
          numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ paddingHorizontal: 1 }}
        >
          {holding.short}
        </GapText>
      )}
      <GapText family="walsheim" size={tier.share} lineHeight={tier.share * 1.2} color={mapShareInk} numberOfLines={1}>
        {`${holding.share.toFixed(2)}%`}
      </GapText>
    </View>
  );
}

export const FundHoldingsMap = Object.assign(FundHoldingsMapView, { size: MAP_SIZE, cells: mapCells });

// MARK: - Pie

const PIE_SIDE = 129;
/** The ring is between 43 and 61 out from the middle, and its parts are 1.5 degrees apart */
const PIE_RING = { inner: 43, outer: 61, apart: 1.5 };
/** The parts' colours, in turn. Gap: none of them has a semantic token */
const PIE_INKS = [0x3fd519, 0xcc97d7, 0xfebd12, 0xff678f, 0x7b8aa0];

/**
 * Where each part starts and how far round it goes, in degrees from twelve o'clock: the five largest, the largest
 * first
 */
function pieParts(shares: number[]): { from: number; sweep: number }[] {
  const drawn = shares.filter((share) => share > 0).sort((a, b) => b - a).slice(0, 5);
  const total = drawn.reduce((sum, each) => sum + each, 0);
  if (!(total > 0)) return [];
  let from = 0;
  return drawn.map((share) => {
    const sweep = (share / total) * 360;
    const part = { from, sweep };
    from += sweep;
    return part;
  });
}

/**
 * A band of a ring, between `inner` and `outer` out from the middle, from `from` degrees clockwise from twelve
 * o'clock for `sweep` degrees (the shape of iOS `FundDial.Band`)
 */
function band(middle: number, inner: number, outer: number, from: number, sweep: number) {
  // Skia counts its angles from three o'clock
  const start = from - 90;
  return Skia.PathBuilder.Make()
    .arcToOval(Skia.XYWHRect(middle - outer, middle - outer, 2 * outer, 2 * outer), start, sweep, true)
    .arcToOval(Skia.XYWHRect(middle - inner, middle - inner, 2 * inner, 2 * inner), start + sweep, -sweep, false)
    .close()
    .build();
}

export type FundPieProps = {
  /** The parts, in any order and of any sum: the five largest are drawn, as shares of those five */
  shares: number[];
  /** What is written in its middle */
  centre?: { figure: string; under: string };
};

/**
 * 433:5344 ("Pie chart"): shares of a whole as a ring, 129 across: up to five parts, the largest first from twelve
 * o'clock, clockwise, with a little room between them. `centre` is what is written in its middle.
 */
function FundPieView({ shares, centre }: FundPieProps) {
  const parts = pieParts(shares);
  const gap = parts.length > 1 ? PIE_RING.apart : 0;
  const paths = parts.map((part) =>
    band(PIE_SIDE / 2, PIE_RING.inner, PIE_RING.outer, part.from + gap / 2, Math.max(part.sweep - gap, 0.02)));
  return (
    <View importantForAccessibility="no-hide-descendants" style={{ width: PIE_SIDE, height: PIE_SIDE, alignItems: 'center', justifyContent: 'center' }}>
      <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
        {paths.map((path, place) => (
          <Path key={place} path={path} color={hex(PIE_INKS[place % PIE_INKS.length])} />
        ))}
      </Canvas>
      {centre && (
        <View style={{ alignItems: 'center' }}>
          {/* Gap: Md 16.43 at 9% tracking, which has no text style */}
          <GapText family="walsheim" medium size={16.429} lineHeight={17.646} trackingPercent={9} color={ColorScale.contentPrimary} numberOfLines={1}>
            {centre.figure}
          </GapText>
          {/* Gap: Rg 7.91, which has no text style */}
          <GapText family="walsheim" size={7.91} lineHeight={11.561} color={ColorScale.contentSecondary} numberOfLines={1}>
            {centre.under}
          </GapText>
        </View>
      )}
    </View>
  );
}

export const FundPie = Object.assign(FundPieView, { side: PIE_SIDE, ring: PIE_RING, inks: PIE_INKS, parts: pieParts });

// MARK: - Minimum investments

const minimumsInk = hex(0x212121); // Gap: #212121, the titles' colour, is unbound
const sipInk = hex(0xb47e00); // Gap: accent-yellow/500 has no semantic token
/** The least for an investment that is not an SIP, as the frame writes it for both */
const LUMP_SUM = 'Rs1,000';

/** 541:10987, 541:10989: what it is the least for, and the least, in Md 21/27, both in the secondary ink */
function Least({ name, least, height }: { name: string; least: string; height: number }) {
  return (
    // Gap: 15 inside a box, no spacing token
    <View accessible style={{ height, flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceXs, paddingHorizontal: 15 }}>
      <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentSecondary} numberOfLines={1} style={{ flexShrink: 1 }}>{name}</GapText>
      <View style={{ flex: 1 }} />
      {/* Gap: Md 21/27 has no text style */}
      <GapText family="walsheim" medium size={21} lineHeight={27} color={ColorScale.contentSecondary} numberOfLines={1}>{least}</GapText>
    </View>
  );
}

/**
 * 541:10982: "Minimum investments", 317 tall: the least for a first and a second investment in a box, and under
 * "SIP" the least for an SIP in a box of its own
 */
function FundMinimumsView({ sip }: {
  /** The least for an SIP, as the fund's facts have it ("Rs500") */
  sip: string;
}) {
  return (
    <DsSurface fill={ColorScale.surfaceWidget} radius={RadiusTokens.radius23}>
      {/* Gap: 15 inside the card, 17 over the title and 17 under the last box; no spacing tokens */}
      <View style={{ paddingHorizontal: 15, paddingTop: 17, paddingBottom: 17 }}>
        {/* Gap: Md 19/27 in the unbound #212121 (H5's own face and line). The title is 4 further in than the boxes,
            no spacing token */}
        <GapText family="walsheim" medium size={19} lineHeight={27} color={minimumsInk} numberOfLines={1} accessibilityRole="header" style={{ marginLeft: 4 }}>
          Minimum investments
        </GapText>
        {/* Gap: 17 under the title, no spacing token */}
        <View style={{ marginTop: 17 }}>
          <Boxed>
            <Least name="Minimum for 1st investment" least={LUMP_SUM} height={57} />
            {/* Gap: a 1 pt rule, not the hairline */}
            <View style={{ height: 1, backgroundColor: ColorScale.borderSubtle }} />
            <Least name="Minimum for 2nd investment" least={LUMP_SUM} height={58} />
          </Boxed>
        </View>
        {/* 541:10995: P4 on this page's 21 pt line, in the charges' yellow.
            Gap: 15 inside the boxes' edge and 34 under the first box, no spacing tokens */}
        <GapText family="walsheim" size={15} lineHeight={21} color={sipInk} numberOfLines={1} style={{ marginLeft: 15, marginTop: 34 }}>SIP</GapText>
        {/* Gap: 7 under "SIP", no spacing token */}
        <View style={{ marginTop: 7 }}>
          <Boxed>
            <Least name="Minimum for SIP" least={sip} height={61} />
          </Boxed>
        </View>
      </View>
    </DsSurface>
  );
}

export const FundMinimums = Object.assign(FundMinimumsView, { lumpSum: LUMP_SUM });
