import { Canvas, LinearGradient as SkiaLinearGradient, RoundedRect, vec } from '@shopify/react-native-skia';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BorderTokens, ColorScale, DsText, footLift, GapText, Haptics, hex, Img, RadiusTokens, shadow, SpacingScale, AgentFace } from '../ds';
import { MutualFundCatalogue } from './catalogue';
import { PortfolioFigure, PortfolioFigureLine, PortfolioHolding, rupees } from './MutualFundPortfolio';
import { TONES, toneFor } from './MutualFundRow';
import { dsShadow, FundHouseLogo } from './parts';

/**
 * Figma "iPhone 14 Plus - 579" (232:18617, file `sub7vIn6sMBlHb4SIWHyek`): what is held of one fund, the page a
 * tap on a fund of the portfolio's opens (`MutualFundPortfolio`). A back button and "Investment details / All
 * Folios" stay at the top. Under them a card: the fund (its house's logo, its name with "Direct Growth", what kind
 * it is, its rating), then what is held of it, what was put in and the gain, and "View all details". Then "Orders"
 * over a card, empty in the frame. At the foot, the advisor's "Ask" and what she says to do with the fund: "Hold
 * fund". (iOS `MutualFundInvestment.swift`.)
 *
 * The page is pushed in over the mutual funds page, its foot with it. The frame draws one fund (Kotak Nifty Midcap
 * 150 Momentum 50 Index Fund) with the portfolio's own three figures; here each fund has its own: what its row
 * says it is worth and how that has moved, and from those what was put in and the gain (`PortfolioHolding.invested`,
 * a sample). The fund's kind is its row's too.
 *
 * The frame draws one state: "All Folios", "View all details", "Ask", "Hold fund" and the more button do not
 * respond yet.
 */
export type MutualFundInvestmentProps = {
  holding: PortfolioHolding;
  onBack: () => void;
};

const barShadow = shadow(0.08, 50, 4); // Gap: 0 4 50 at 8%, Shadow/1's shape at a stronger tint
const captionInk = 'rgba(0,0,0,0.5)'; // Gap: black 50%, "Investment details", is unbound
const gainInk = hex(0x3fd519); // Gap: utility-green/400 has no semantic token
const lossInk = hex(0xf0453a); // Gap: utility-red/500 has no semantic token
const detailsFill = hex(0xf5f5f5); // Gap: #F5F5F5, the "View all details" pill, is unbound
const footWash = hex(0xf3f6f3); // Gap: #F3F6F3, the wash under the foot's pills, is unbound
const pillFill = hex(0xf9f9f9); // Gap: #F9F9F9, the foot's pills, is unbound
const pillLight = 'rgba(255,255,255,0.63)'; // Gap: white 63%, the light along a pill's top and foot, is unbound
const holdFill = hex(0x008eda); // Gap: #008EDA, the round behind the hold mark, is unbound

export function MutualFundInvestment({ holding, onBack }: MutualFundInvestmentProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.page}>
      {/* The 1 keeps the page from running up under the status bar as it scrolls */}
      <View style={{ flex: 1, paddingTop: insets.top + 1 }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          // Room to scroll the last card clear of the foot
          contentContainerStyle={{ paddingBottom: SpacingScale.space10xl + insets.bottom }}
        >
          {/* Gap: the card starts 89 under the status bar, 19 under the top bar; no spacing token */}
          <View style={{ paddingHorizontal: SpacingScale.spaceMdLg, marginTop: 88 }}>
            <Card holding={holding} />
          </View>
          {/* 235:18757. Gap: H4 on the 29 pt line this file gives it (the token's line is 35).
              Gap: 27 under the card, no spacing token */}
          <GapText
            family="walsheim"
            medium
            size={23}
            lineHeight={29}
            color={ColorScale.contentTertiary}
            numberOfLines={1}
            accessibilityRole="header"
            style={{ marginLeft: SpacingScale.spaceXl, marginTop: 27 }}
          >
            Orders
          </GapText>
          {/* 235:18756: empty in the frame. Gap: 17 under "Orders", no spacing token */}
          <View importantForAccessibility="no-hide-descendants" style={{ paddingHorizontal: SpacingScale.spaceMdLg, marginTop: 17 }}>
            <View style={[{ height: 101, borderRadius: RadiusTokens.radius23, backgroundColor: ColorScale.surfaceWidget }, dsShadow('shadow1')]} />
          </View>
        </ScrollView>
      </View>

      {/* No frame draws the page scrolled: it fades out into its ground as it goes up under the bar */}
      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        style={{ position: 'absolute', left: 0, right: 0, top: insets.top }}
      >
        <View style={{ height: 40, backgroundColor: ColorScale.surfaceBase }} />
        <LinearGradient colors={[ColorScale.surfaceBase, hex(0xfdfcfc, 0)]} style={{ height: 30 }} />
      </View>
      <Bar onBack={onBack} top={insets.top} />
      <Foot />
    </View>
  );
}

// MARK: The top bar

/**
 * 232:18619: the bar that stays at the top, 7 under the status bar: a round back button, 45 across, and a pill 57
 * tall that says whose details these are
 */
function Bar({ onBack, top }: { onBack: () => void; top: number }) {
  return (
    // Gap: 12 from the button to the pill; the pill is 10 under the status bar, 3 inside the bar's 63
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: SpacingScale.spaceMdLg, right: SpacingScale.spaceMdLg, top: top + 11, flexDirection: 'row', gap: 12 }}
    >
      {/* 232:18620: the category pages' back button at 45. The drawing carries its own soft shadow, 262 × 261
          around its 54 × 53; its tap target is the pill's height. */}
      <Pressable
        onPress={() => {
          Haptics.tap();
          onBack();
        }}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={{ width: 45, height: 57 }}
      >
        <Img
          name="MFCatBack"
          width={BACK.width}
          height={BACK.height}
          style={{ position: 'absolute', left: (45 - BACK.width) / 2, top: (57 - BACK.height) / 2 + (4 * 45) / 53 }}
        />
      </Pressable>
      {/* 232:18747 */}
      <View
        accessible
        style={[
          {
            flex: 1, height: 57, borderRadius: 28.5, backgroundColor: ColorScale.surfaceWidget, justifyContent: 'center',
            // Gap: 23 inside the pill, no spacing token
            paddingLeft: 23,
          },
          barShadow,
        ]}
      >
        {/* Gap: Lb1 on the 17 pt line this file gives it (the token's line is 21), in an unbound ink */}
        <GapText family="walsheim" size={13} lineHeight={17} color={captionInk} numberOfLines={1}>Investment details</GapText>
        {/* Gap: P3 on the 23 pt line the frame gives it (the token's line is 25) */}
        <GapText family="walsheim" size={17} lineHeight={23} color={ColorScale.contentPrimary} numberOfLines={1}>All Folios</GapText>
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: 28.5, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]}
        />
      </View>
    </View>
  );
}

/** The back button's drawing at 45 across its 54 */
const BACK = { width: (262 * 45) / 54, height: (261 * 45) / 53 };

// MARK: The fund's card

/** 232:18622: the fund and what is held of it, 426 tall with a name of three lines */
function Card({ holding }: { holding: PortfolioHolding }) {
  const tone = TONES[toneFor(holding.score)];
  const gained = holding.returns >= 0;
  const rating = holding.score.toFixed(1);
  return (
    <View
      style={[
        {
          borderRadius: RadiusTokens.radius23, backgroundColor: ColorScale.surfaceWidget,
          // Gap: 17 inside the card and over the fund, and 24 under the pill, no spacing tokens
          paddingHorizontal: 17, paddingTop: 17, paddingBottom: 24,
        },
        dsShadow('shadow1'),
      ]}
    >
      {/* 232:18623 */}
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={`${holding.name} Direct Growth, ${holding.kind}, rated ${rating} of 5`}
        style={{ flexDirection: 'row', alignItems: 'flex-start', gap: SpacingScale.spaceLg }}
      >
        <FundHouseLogo name={MutualFundCatalogue.logos[holding.house]} side={51} />
        {/* Gap: the name sits 4 down, no spacing token */}
        <View style={{ marginTop: 4 }}>
          {/* Gap: P3 on the 23 pt line the frame gives it (the token's line is 25). 207 wide in the frame; Android
              sets type a hair wider */}
          <GapText family="walsheim" size={17} lineHeight={23} color={ColorScale.contentPrimary} style={{ width: 209 }}>
            {`${holding.name} Direct Growth`}
          </GapText>
          {/* Gap: P5 on the 19 pt line this file gives it (the token's line is 21); 1 under the name */}
          <GapText family="walsheim" size={13} lineHeight={19} color={ColorScale.contentTertiary} numberOfLines={1} style={{ marginTop: 1 }}>
            {holding.kind}
          </GapText>
        </View>
        <View style={{ flex: 1 }} />
        {/* 232:18629: its rating, the figure and one dot. Gap: the rating sits 6 down, no spacing token */}
        <View style={{ height: 21, flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceXs, marginTop: 6 }}>
          {/* Gap: Md 17/21 at 4% tracking has no text style */}
          <GapText family="walsheim" medium size={17} lineHeight={21} trackingPercent={4} color={tone.ink} numberOfLines={1}>{rating}</GapText>
          <View style={{ width: 15, height: 15, borderRadius: 7.5, backgroundColor: tone.dot }} />
        </View>
      </View>
      {/* 237:3751. Gap: 23 between a figure and a line, no spacing token */}
      <View style={{ gap: 23, marginTop: SpacingScale.space6xl }}>
        <PortfolioFigure name="Current value" moved={{ by: holding.moved, up: holding.up }}>
          <DsText variant="h5" numberOfLines={1}>{holding.worth}</DsText>
        </PortfolioFigure>
        <PortfolioFigureLine />
        <PortfolioFigure name="Invested">
          <DsText variant="h5" numberOfLines={1}>{rupees(holding.invested)}</DsText>
        </PortfolioFigure>
        <PortfolioFigureLine />
        <PortfolioFigure name="Total returns">
          {/* Gap: H5 in a utility colour with no content token */}
          <GapText family="walsheim" medium size={19} lineHeight={27} color={gained ? gainInk : lossInk} numberOfLines={1}>
            {rupees(holding.returns)}
          </GapText>
        </PortfolioFigure>
      </View>
      {/* 237:3825. Gap: 30 under the figures, no spacing token */}
      <View
        accessible
        accessibilityLabel="View all details"
        style={{
          alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceMd, marginTop: 30,
          paddingHorizontal: SpacingScale.spaceMdLg, paddingVertical: SpacingScale.spaceSm, borderRadius: 17.5, backgroundColor: detailsFill,
        }}
      >
        {/* Gap: Rg 13/21 is Lb1's size and line in the primary ink, as the frame sets it */}
        <GapText family="walsheim" size={13} lineHeight={21} color={ColorScale.contentPrimary} numberOfLines={1}>View all details</GapText>
        <Img name="MFInvestChevron" />
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: 17.5, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderStrong }]}
        />
      </View>
    </View>
  );
}

// MARK: The foot

/**
 * A pill of the foot (232:18640): its fill, its own soft shadow, and the light along its top and its foot. The
 * light is a 4 pt line 2 inside the pill's edge, there at the top and the foot and gone across the middle.
 */
function Pill({ width, height, children, label }: { width: number; height: number; children: React.ReactNode; label: string }) {
  return (
    // Gap: the pill's own soft shadow, 0 3 15 at 3%, not a Shadow style
    <View
      accessible
      accessibilityLabel={label}
      style={[{ width, height, borderRadius: height / 2, backgroundColor: pillFill, justifyContent: 'center' }, shadow(0.03, 15, 3)]}
    >
      <Canvas pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height }}>
        {/* Gap: the light is 4 pt, not the hairline */}
        <RoundedRect x={4} y={4} width={width - 8} height={height - 8} r={(height - 8) / 2} style="stroke" strokeWidth={4}>
          <SkiaLinearGradient
            start={vec(0, 0)}
            end={vec(0, height)}
            colors={[pillLight, 'rgba(255,255,255,0)', 'rgba(255,255,255,0)', pillLight]}
            positions={[0, 0.4, 0.6, 1]}
          />
        </RoundedRect>
      </Canvas>
      {children}
    </View>
  );
}

/**
 * 232:18637: the foot, 125 tall with the home indicator's room: the page fades into a pale wash, and on it the
 * advisor's "Ask", 117 across, and after it what she says to do with the fund, 230 across in the frame and as far
 * as 13 short of the trailing edge here, with the more button at its end.
 *
 * iOS blurs the page behind the wash with the system's thinnest material; here the page under it is veiled, as
 * under the fund page's foot.
 */
function Foot() {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  /** The frame leaves 34 for the home indicator; a taller navigation bar lifts the pills clear of it */
  const lift = footLift(insets.bottom);
  /** What is left across for the second pill: 17 before the first, 13 between the two and 13 after */
  const across = window.width - 17 - 117 - 2 * SpacingScale.spaceMdLg;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 125 + lift }}>
      {/* The wash comes in over the first third of the foot, and the veil with it */}
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(250,250,248,0)', 'rgba(250,250,248,0.72)', 'rgba(250,250,248,0.72)']}
        locations={[0, 0.35, 1]}
        style={StyleSheet.absoluteFill}
      />
      {/* Gap: #F8F8F5 40%, the top of the foot's wash, is unbound; a third of the way down it is #F6F7F4 at 61% */}
      <LinearGradient
        pointerEvents="none"
        colors={[hex(0xf8f8f5, 0), hex(0xf6f7f4, 0.61), footWash]}
        locations={[0, 0.35, 1]}
        style={StyleSheet.absoluteFill}
      />
      {/* The pills' middle is 77.5 up from the foot of the screen.
          Gap: 17 from the screen's edge, and the taller pill ends 48 up from the foot of the screen */}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute', left: 17, right: SpacingScale.spaceMdLg, bottom: 48 + lift, height: 59,
          flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceMdLg,
        }}
      >
        {/* 232:18640 */}
        <Pill width={117} height={53} label="Ask your advisor">
          {/* Her face is drawn 42.84 across around its 39 */}
          <View style={{ position: 'absolute', left: SpacingScale.spaceSm, width: 39, height: 39 }}>
            <AgentFace picture="MFDetailAvatar" face={39 / 42.8361} width={42.8361} height={42.8361} style={{ position: 'absolute', left: (39 - 42.8361) / 2, top: (39 - 42.8361) / 2 }} />
          </View>
          {/* Gap: 56 inside the pill, no spacing token */}
          <DsText variant="h6" numberOfLines={1} style={{ marginLeft: 56 }}>Ask</DsText>
        </Pill>
        {/* 232:18704 */}
        <Pill width={across} height={59} label="Hold fund, From advisor">
          {/* 232:18708. Gap: 11 inside the pill, no spacing token */}
          <View style={{ position: 'absolute', left: 11, width: 33, height: 33, borderRadius: 16.5, backgroundColor: holdFill, alignItems: 'center', justifyContent: 'center' }}>
            {/* The system's "stop.circle", 20 pt medium, drawn by hand: a ring round a small filled square */}
            <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 1.9, borderColor: ColorScale.contentOnColor, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 7.4, height: 7.4, borderRadius: 1.6, backgroundColor: ColorScale.contentOnColor }} />
            </View>
          </View>
          {/* Gap: 59 inside the pill, no spacing token */}
          <View style={{ marginLeft: 59 }}>
            <DsText variant="h6" numberOfLines={1}>Hold fund</DsText>
            {/* Gap: P5 on the 19 pt line this file gives it (the token's line is 21) */}
            <GapText family="walsheim" size={13} lineHeight={19} color={ColorScale.contentTertiary} numberOfLines={1}>From advisor</GapText>
          </View>
          {/* 232:18711: the more button, 43 across; its drawing carries its shadow, 129 around its 53 */}
          <View accessible accessibilityRole="button" accessibilityLabel="More" style={{ position: 'absolute', right: SpacingScale.spaceMd, width: 43, height: 43 }}>
            <Img name="MFDetailMore" width={MORE} height={MORE} style={{ position: 'absolute', left: (43 - MORE) / 2, top: (43 - MORE) / 2 }} />
          </View>
        </Pill>
      </View>
    </View>
  );
}

/** The more button's drawing at 43 across its 53 */
const MORE = (129 * 43) / 53;

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: ColorScale.surfaceBase },
});
