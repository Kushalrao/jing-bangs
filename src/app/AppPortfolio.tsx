import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BorderTokens, ColorScale, GapText, hex, Haptics, Img, RadiusTokens, SpacingScale } from '../ds';
import { advisoryCard, Askable, useAskAbout } from '../mutualfunds/AdvisorBar';
import { dsShadow, titleInk } from '../mutualfunds/parts';
import { FRAME_TOP, HOME_INVESTMENT_LINE, PageTopRule } from './AppHome';
import { AppArea, useAppShell } from './AppShell';
import { APP_FIELD_RISE, footScrollOf } from './AppTabs';

// iOS `AppPortfolio.swift`: `AppPortfolioPage`, `HoldingCard`, `TabGround`. Its `AppArea` is in `AppShell.tsx`.

const HEAD_INK = hex(0x33302d); // Gap: #33302D, "Portfolio", is unbound
const GROUND = hex(0xfcfcfc); // Gap: #FCFCFC, the page's ground, is unbound

/**
 * The app's Portfolio tab (iOS `AppPortfolioPage`, Figma `rN4tByoQwh7z7cbpkByZjC` node 42:3664): "Portfolio" (H1, in
 * the unbound #33302D) on a pale ground, and a card for each kind of thing held, 17 apart: "Mutual Funds", 287 tall,
 * with the portfolio's chart, and "Fixed Deposits", 210 tall. A tap on a card pushes that kind's own page in over the
 * tabs: the mutual funds' portfolio page (`FundPortfolioPage`, whose ₹8,30,280 the card has) and the fixed deposits'
 * page on "Your deposits" (not in the clone: that tap does nothing). Each card can be held and swiped to the advisor.
 *
 * The frame writes the same figure and the same line on both cards, and they are built so. The black rule across the
 * top is `PageTopRule` (55:5222). Not taken from the frame: the empty white card far under the cards.
 */
export function AppPortfolioPage() {
  const insets = useSafeAreaInsets();
  const { openArea, footScrolled } = useAppShell();
  const ask = useAskAbout();

  /** A finger lifted after a hold is not a tap: the card is then held, lifted out of the page (`Askable`) */
  const open = (area: AppArea) => {
    if (ask.held !== null) return;
    Haptics.tap();
    openArea(area);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: GROUND }}
      showsVerticalScrollIndicator={false}
      overScrollMode="never"
      scrollEventThrottle={16}
      onScroll={(event) => footScrolled(footScrollOf(event))}
      contentContainerStyle={{
        // 42:3977 is 87 down the frame, 43 under its status bar. Gap: 43, no spacing token
        paddingTop: insets.top + 43,
        // Room under the last card for the advisor's field and the bar of tabs. Gap: clear of the foot
        paddingBottom: APP_FIELD_RISE + 40,
      }}
    >
      <TabGround shift={insets.top - FRAME_TOP} />
      {/* 42:3977: H1's type in the unbound #33302D */}
      <GapText family="reckless" size={45} lineHeight={49} color={HEAD_INK} numberOfLines={1} accessibilityRole="header" style={{ marginLeft: SpacingScale.spaceXl }}>
        Portfolio
      </GapText>
      {/* Gap: 17 between the two cards, 29 under "Portfolio", no spacing tokens */}
      <View style={{ gap: 17, paddingHorizontal: SpacingScale.spaceLg, marginTop: 29 }}>
        {/* 42:3753, with Shadow/1 */}
        <Askable context={advisoryCard({ holding: 'funds' }, () => <HoldingCard kind="funds" />)}>
          <HoldingCard kind="funds" onPress={() => open({ kind: 'fundPortfolio' })} />
        </Askable>
        {/* 53:5187, with Shadow/2 */}
        <Askable context={advisoryCard({ holding: 'deposits' }, () => <HoldingCard kind="deposits" />)}>
          <HoldingCard kind="deposits" onPress={() => open({ kind: 'fixedDeposits', held: true })} />
        </Askable>
      </View>
      <PageTopRule />
    </ScrollView>
  );
}

/** What a card of the Portfolio tab is for (iOS `HoldingCard.Kind`) */
export type HoldingKind = 'funds' | 'deposits';

const KINDS: Record<HoldingKind, { name: string; tall: number; worthDown: number; shadow: 'shadow1' | 'shadow2' }> = {
  // How far under the rule the figure starts: level with the chart's foot on the mutual funds' card
  funds: { name: 'Mutual Funds', tall: 287, worthDown: 112, shadow: 'shadow1' },
  deposits: { name: 'Fixed Deposits', tall: 210, worthDown: 23, shadow: 'shadow2' },
};
/** The frame writes the mutual funds' figure on both */
const WORTH = '₹8,30,280';
const MARK = hex(0x799800); // Gap: accent-lime/500 has no semantic token

/**
 * 42:3753, 53:5187: a card of the Portfolio tab (iOS `HoldingCard`), white, with no edge. Its head is 49 tall over a
 * rule: a lime square, 25 across, which stands for the kind's mark (the frame draws no mark yet), its name (H5's type
 * in the unbound #212121) and a chevron. Under the rule, what is held comes to (27/35) and a line about it (P4,
 * tertiary) 7 under that. The mutual funds' card has the portfolio's chart (53:5170) at its trailing side, the figure
 * level with the chart's foot.
 */
export function HoldingCard({ kind, onPress }: { kind: HoldingKind; onPress?: () => void }) {
  const about = KINDS[kind];
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={`${about.name}, ${WORTH}`}
      style={[{ height: about.tall, borderRadius: RadiusTokens.radius23, backgroundColor: ColorScale.surfaceWidget }, dsShadow(about.shadow)]}
    >
      {/* Gap: 17 before the square, the chevron 18 from the card's edge, no spacing tokens */}
      <View style={{ height: 49, flexDirection: 'row', alignItems: 'center', paddingLeft: 17, paddingRight: 18.076 }}>
        {/* Gap: radius 7 has no radius token */}
        <View style={{ width: 25, height: 25, borderRadius: 7, backgroundColor: MARK }} />
        {/* Gap: H5's type in the unbound #212121 */}
        <GapText family="walsheim" medium size={19} lineHeight={27} color={titleInk} numberOfLines={1} style={{ marginLeft: SpacingScale.spaceMd }}>
          {about.name}
        </GapText>
        <View style={{ flex: 1 }} />
        <Img name="MFInvestmentChevron" width={9.073} height={15.679} style={{ tintColor: titleInk }} />
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: BorderTokens.hairline, backgroundColor: ColorScale.borderSubtle }} />
      </View>
      {kind === 'funds' && (
        // 53:5170: the portfolio's chart as the frame has it, 175 × 138, 9 under the rule and 7 from the card's
        // trailing edge. Gap: 7, no spacing token
        <View pointerEvents="none" style={{ position: 'absolute', right: 7, top: 49 + SpacingScale.spaceMd, width: 175, height: 138, overflow: 'hidden' }}>
          <Img name="PortfolioTabChart" width={175} height={138} />
        </View>
      )}
      {/* Gap: 17 before the figure, 7 under it, no spacing tokens */}
      <View style={{ paddingLeft: 17, paddingRight: SpacingScale.spaceLg, paddingTop: about.worthDown, gap: 7, alignItems: 'flex-start' }}>
        {/* Gap: Outfit SemiBold 27/35 in the frame; GT Walsheim Md 27/35 here, which has no text style */}
        <GapText family="walsheim" medium size={27} lineHeight={35} color={ColorScale.contentPrimary} numberOfLines={1}>
          {WORTH}
        </GapText>
        {/* Gap: Outfit Regular 15/21 in the frame (P4 on a 21 pt line); GT Walsheim here */}
        <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentTertiary}>
          {HOME_INVESTMENT_LINE}
        </GapText>
      </View>
    </Pressable>
  );
}

const TAB_GROUND_TALL = 1100;
/** The colour down the frame's side, by how far down. Gap: the ground's colours are unbound */
const TAB_GROUND_STOPS: [number, number][] = [
  [0, 0xfdfdfc], [150, 0xfbfbf9], [300, 0xf6f6f4], [455, 0xf5f6f3], [560, 0xedeeec], [700, 0xefefee],
  [800, 0xf3f3f3], [900, 0xf8f8f8], [1100, 0xfcfcfc],
];

/**
 * The ground of the Portfolio tab, and of the Explore tab after it, which scrolls with the page (iOS `TabGround`):
 * faint blurs of colour under white (42:3742 … 42:3746), which cannot be drawn here as the frame builds them. These
 * are the colours the frame's picture has down its side, at the frame's heights. `shift` is how much lower the page
 * starts than the frame's does. Put it first in the page's content, whose top is the screen's.
 */
export function TabGround({ shift }: { shift: number }) {
  const width = useWindowDimensions().width;
  const whole = TAB_GROUND_TALL + shift;
  return (
    <LinearGradient
      pointerEvents="none"
      colors={TAB_GROUND_STOPS.map(([, hue]) => hex(hue)) as [string, string, ...string[]]}
      locations={TAB_GROUND_STOPS.map(([down]) => (down + shift) / whole) as [number, number, ...number[]]}
      style={[StyleSheet.absoluteFill, { bottom: undefined, width, height: whole }]}
    />
  );
}
