import { BlurMask, Canvas, RoundedRect } from '@shopify/react-native-skia';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ColorScale, DsText, GapText, hex, Haptics, ImageName, Img, RadiusTokens, SpacingScale } from '../ds';
import {
  BuildingColumnsGlyph, CalendarGlyph, ChartUptrendGlyph, ChevronRightGlyph, CircleLeftHalfFilledGlyph, HourglassGlyph,
  ListNumberGlyph,
} from '../home/Glyphs';
import { FundCategories, FundCategory, investsOf } from '../mutualfunds/MutualFundCategory';
import { dsShadow } from '../mutualfunds/parts';
import { FRAME_TOP, PageTopRule } from './AppHome';
import { TabGround } from './AppPortfolio';
import { AppArea, useAppShell } from './AppShell';
import { APP_FIELD_RISE, footScrollOf } from './AppTabs';

// iOS `AppExplore.swift`: `AppExplorePage`, `ExploreTint`, `ExploreTile`, `ExploreCard`, `ExploreRow`, `ExplorePress`.

const HEAD_INK = hex(0x33302d); // Gap: #33302D, "Explore", is unbound
const GROUND = hex(0xfcfcfc); // Gap: #FCFCFC, the page's ground, is unbound
/** 84:4133: what there is to explore */
const INTRO = 'Explore mutual funds and fixed deposits with expert financial guidance, backed by verified data and insights from Decade’s SEBI-registered wealth advisors.';

/** The SF Symbols the rows have as marks, hand-drawn (`home/Glyphs.tsx`) */
type Symbol = 'building.columns' | 'chart.line.uptrend.xyaxis' | 'circle.lefthalf.filled' | 'list.number' | 'hourglass' | 'calendar';

const GLYPHS: Record<Symbol, (props: { size: number; color: string }) => React.ReactElement> = {
  'building.columns': BuildingColumnsGlyph,
  'chart.line.uptrend.xyaxis': ChartUptrendGlyph,
  'circle.lefthalf.filled': CircleLeftHalfFilledGlyph,
  'list.number': ListNumberGlyph,
  hourglass: HourglassGlyph,
  calendar: CalendarGlyph,
};

/** The colours the frame's tiles have (84:4141, 84:4147, 84:4153), none of them bound (iOS `ExploreTile`) */
const TILES = {
  purple: hex(0xa872b3), // Gap: #A872B3, the first tile, is unbound
  slate: hex(0x64768e), // Gap: #64768E, the second tile, is unbound
  red: hex(0xc63f2b), // Gap: #C63F2B, the third and fourth tiles, is unbound
} as const;
type Tile = keyof typeof TILES;

/** What a section's card is coloured with: its ground, and the light low in it. None of the four is bound (iOS `ExploreTint`) */
const TINTS = {
  // 84:3439, the mutual funds': warm
  funds: { ground: hex(0xfcf0e5), light: hex(0xfff5d2) }, // Gap: #FCF0E5 and #FFF5D2 are unbound
  // 84:4169, the fixed deposits': pale blue
  deposits: { ground: hex(0xe5f3fc), light: hex(0xfffcd2) }, // Gap: #E5F3FC and #FFFCD2 are unbound
} as const;
type Tint = keyof typeof TINTS;

/** The kinds of fund the first list has, in the frame's order, with the symbol and the tile each has */
const FUND_KINDS: { kind: FundCategory; symbol: Symbol; tile: Tile }[] = [
  { kind: FundCategories.equity, symbol: 'chart.line.uptrend.xyaxis', tile: 'purple' },
  { kind: FundCategories.hybrid, symbol: 'circle.lefthalf.filled', tile: 'slate' },
  { kind: FundCategories.index, symbol: 'list.number', tile: 'red' },
  { kind: FundCategories.debt, symbol: 'building.columns', tile: 'red' },
];

/**
 * The banks the second list has: the first two the fixed deposits' page has to browse (iOS
 * `FixedDepositsHomeView.browse.prefix(2)`), each with its logo and its best rate (`Deposit.rate`)
 */
const BANKS: { name: string; logo: ImageName; rate: string }[] = [
  { name: 'Bajaj Finance', logo: 'FDBajaj', rate: '7.75%' },
  { name: 'Suryoday SF Bank', logo: 'FDSuryoday', rate: '8.25%' },
];

/** What someone might be after (iOS `FixedDepositsHomeView.Intent`: `.shortTerm`, `.longTerm`), with its own line */
const INTENTS: { title: string; detail: string; symbol: Symbol }[] = [
  { title: 'Short term', detail: 'Best 1 year rates', symbol: 'hourglass' },
  { title: 'Long term', detail: 'Best 5 year rates', symbol: 'calendar' },
];

/**
 * The app's Explore tab (iOS `AppExplorePage`, Figma `rN4tByoQwh7z7cbpkByZjC` node 84:3350): the tabs' top (the
 * rule and "Explore", H1 in the unbound #33302D, 19 in), under it a line on what there is to explore (84:4133), and
 * two sections, "Mutual funds" (84:4201) and "Fixed deposits" (84:4200), 37 apart. A section is its name (H4) and,
 * 17 under it, a card (`ExploreCard`), warm for the mutual funds and pale blue for the fixed deposits: a white list
 * of four rows and under it a black pill, "Explore all".
 *
 * The frame's rows are stand-ins: both of its lists are the same four kinds of fund, each with "Personal details"
 * under it and a mark from a settings page. The owner asked for real content only, so the rows here are the app's
 * own:
 *
 * - "Mutual funds": the frame's four kinds in its order (equity, hybrid, index, debt), each with what its funds
 *   invest in and opening its own page (`MutualFundCategory`, pushed over the tabs); the pill opens the mutual
 *   funds' explore page.
 * - "Fixed deposits": two banks, each with its best rate and opening its page, and two of what someone might be
 *   after ("Short term", "Long term"), each opening the fixed deposits' page narrowed to it; the pill opens that
 *   page as it is. The fixed deposits are not in the clone: these do nothing here.
 *
 * A row's mark is the frame's tile, 41 across in one of its three colours, with a symbol for what the row is; a bank
 * has its logo there.
 */
export function AppExplorePage() {
  const insets = useSafeAreaInsets();
  const { openArea, footScrolled } = useAppShell();
  const open = (area: AppArea) => () => openArea(area);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: GROUND }}
      showsVerticalScrollIndicator={false}
      overScrollMode="never"
      scrollEventThrottle={16}
      onScroll={(event) => footScrolled(footScrollOf(event))}
      contentContainerStyle={{
        // 84:3437 is 87 down the frame, 43 under its status bar. Gap: 43, no spacing token
        paddingTop: insets.top + 43,
        // Room under the last card for the advisor's field and the bar of tabs. Gap: clear of the foot
        paddingBottom: APP_FIELD_RISE + 40,
      }}
    >
      <TabGround shift={insets.top - FRAME_TOP} />
      {/* 84:3437: H1's type in the unbound #33302D. Gap: "Explore" is 19 in, no spacing token */}
      <GapText family="reckless" size={45} lineHeight={49} color={HEAD_INK} numberOfLines={1} accessibilityRole="header" style={{ marginLeft: 19 }}>
        Explore
      </GapText>
      {/* 84:4133: 7 under "Explore", 19 in from each side. Gap: P4 on a 21 pt line (the token's line is 23) */}
      <GapText
        family="walsheim"
        size={15}
        lineHeight={21}
        color={ColorScale.contentTertiary}
        style={{ marginHorizontal: 19, marginTop: SpacingScale.spaceSm }}
      >
        {INTRO}
      </GapText>
      {/* 84:4201. Gap: 27 under the line, no spacing token */}
      <Section name="Mutual funds" tint="funds" onAll={open({ kind: 'mutualFunds', held: false })} style={{ marginTop: 27 }}>
        {FUND_KINDS.map(({ kind, symbol, tile }) => (
          <ExploreRow
            key={kind.id}
            mark={{ symbol, tile }}
            title={kind.title}
            // What its funds invest in, in the words its own page has
            detail={`Invest in ${investsOf(kind)}`}
            action={open({ kind: 'fundCategory', category: kind })}
          />
        ))}
      </Section>
      {/* 84:4200. Gap: 37 between the sections, no spacing token */}
      <Section name="Fixed deposits" tint="deposits" onAll={open({ kind: 'fixedDeposits', held: false })} style={{ marginTop: 37 }}>
        {BANKS.map((bank) => (
          <ExploreRow key={bank.name} mark={{ logo: bank.logo }} title={bank.name} detail={`Up to ${bank.rate} PA`} action={open({ kind: 'depositBank', bank: bank.name })} />
        ))}
        {INTENTS.map((intent) => (
          <ExploreRow key={intent.title} mark={{ symbol: intent.symbol, tile: 'red' }} title={intent.title} detail={intent.detail} action={open({ kind: 'depositIntent', intent: intent.title })} />
        ))}
      </Section>
      <PageTopRule />
    </ScrollView>
  );
}

/** A section: its name (84:3441, H4 on the frame's 29 pt line, 19 in) and, 17 under it, its card, 15 in */
function Section({ name, tint, onAll, style, children }: {
  name: string;
  tint: Tint;
  onAll: () => void;
  style?: object;
  children: React.ReactNode;
}) {
  return (
    // Gap: 17 from the name to the card, no spacing token
    <View style={[{ gap: 17, paddingHorizontal: SpacingScale.spaceLg }, style]}>
      {/* H4's own line is 35: from the top of the frame's 29, its words are where the frame has them. Gap: the
          name is 19 in, 4 past the card's edge; no spacing token */}
      <View style={{ height: 29, overflow: 'visible', marginLeft: 4 }}>
        <DsText variant="h4" numberOfLines={1} accessibilityRole="header" style={{ position: 'absolute', left: 0, top: 0 }}>{name}</DsText>
      </View>
      <ExploreCard name={name} tint={tint} onAll={onAll}>{children}</ExploreCard>
    </View>
  );
}

/** 84:3440, 84:4170: the light in a card, 308 × 224, its middle 85.5 under the card's and 2 after, blurred */
const LIGHT = { width: 308, height: 224, x: 2, y: 85.5, corner: 26.659, blur: 35.4 };

/**
 * 84:3439, 84:4169: a section's card (iOS `ExploreCard`), in its section's colour (warm #FCF0E5 for the mutual funds,
 * pale blue #E5F3FC for the fixed deposits) with corners of 35 and a pale yellow light low in it: 9 in from its
 * edges a white list with corners of 23, its rows 31 apart with 17 over the first and under the last, and 21 under
 * the list a black pill, "Explore all" with a chevron (84:3511), 25 over the card's foot.
 */
function ExploreCard({ name, tint, onAll, children }: { name: string; tint: Tint; onAll: () => void; children: React.ReactNode }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const colours = TINTS[tint];
  return (
    <View
      onLayout={(event) => setSize({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}
      style={{
        borderRadius: RadiusTokens.radius35, overflow: 'hidden', backgroundColor: colours.ground,
        paddingHorizontal: SpacingScale.spaceMd, paddingTop: SpacingScale.spaceMd, paddingBottom: SpacingScale.space2xl,
        alignItems: 'center', gap: 21, // Gap: 21 from the list to the pill
      }}
    >
      {size.width > 0 && (
        <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
          <RoundedRect
            x={(size.width - LIGHT.width) / 2 + LIGHT.x}
            y={(size.height - LIGHT.height) / 2 + LIGHT.y}
            width={LIGHT.width}
            height={LIGHT.height}
            r={LIGHT.corner}
            color={colours.light}
          >
            <BlurMask blur={LIGHT.blur} style="normal" />
          </RoundedRect>
        </Canvas>
      )}
      {/* Gap: 31 between two rows, 17 over the first and under the last, no spacing tokens */}
      <View
        style={[
          { alignSelf: 'stretch', borderRadius: RadiusTokens.radius23, backgroundColor: ColorScale.surfaceWidget },
          dsShadow('shadow1'),
          { gap: 31, paddingHorizontal: SpacingScale.spaceLg, paddingVertical: 17 },
        ]}
      >
        {children}
      </View>
      {/* 84:3511: P4 on the frame's 21 pt line in white, 9 before a white chevron, in a black pill with Shadow/1 */}
      <Pressable
        onPress={() => {
          Haptics.tap();
          onAll();
        }}
        accessibilityRole="button"
        accessibilityLabel={`Explore all ${name.toLowerCase()}`}
        style={({ pressed }) => [
          {
            flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceMd,
            paddingHorizontal: SpacingScale.spaceLg, paddingVertical: 11, // Gap: 11 over and under the words
            borderRadius: 999, backgroundColor: ColorScale.surfaceInverse, opacity: pressed ? 0.55 : 1,
          },
          dsShadow('shadow1'),
        ]}
      >
        <View style={{ height: 21, justifyContent: 'center' }}>
          <DsText variant="p4" color="contentOnColor" numberOfLines={1}>Explore all</DsText>
        </View>
        <ChevronRightGlyph width={7} height={11} color={ColorScale.contentOnColor} />
      </Pressable>
    </View>
  );
}

/** The mark is 41 across */
const MARK_SIDE = 41;
const ROW_TALL = 43;

/**
 * 84:4163: a row of a section's list (iOS `ExploreRow`), 43 tall: its mark 41 across, 15 before its name (H6) with a
 * line about it 1 under the name (P5 on the frame's 19 pt line, tertiary), and a chevron at the trailing end.
 * Pressed, it is fainter while it is (`ExplorePress`).
 */
function ExploreRow({ mark, title, detail, action }: {
  /** An SF Symbol in white on one of the frame's tiles, or a bank's logo, by its image */
  mark: { symbol: Symbol; tile: Tile } | { logo: ImageName };
  title: string;
  detail: string;
  action: () => void;
}) {
  return (
    <Pressable
      onPress={() => {
        Haptics.tap();
        action();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${detail}`}
      style={({ pressed }) => ({
        minHeight: ROW_TALL, flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceLg,
        opacity: pressed ? 0.55 : 1,
      })}
    >
      {/* Gap: radius 13, the tile's, has no radius token */}
      <View
        importantForAccessibility="no-hide-descendants"
        style={{
          width: MARK_SIDE, height: MARK_SIDE, borderRadius: 13, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
          backgroundColor: 'symbol' in mark ? TILES[mark.tile] : undefined,
        }}
      >
        {'symbol' in mark
          ? React.createElement(GLYPHS[mark.symbol], { size: 21, color: ColorScale.contentOnColor })
          : <Img name={mark.logo} width={MARK_SIDE} height={MARK_SIDE} />}
      </View>
      {/* Gap: 1 from the name to its line, no spacing token */}
      <View style={{ flex: 1, gap: 1 }}>
        <View style={{ height: 23, justifyContent: 'center' }}>
          <DsText variant="h6" numberOfLines={1}>{title}</DsText>
        </View>
        <View style={{ height: 19, justifyContent: 'center' }}>
          <DsText variant="p5" color="contentTertiary" numberOfLines={1}>{detail}</DsText>
        </View>
      </View>
      {/* 84:4143 */}
      <ChevronRightGlyph width={8} height={13} color={ColorScale.contentTertiary} />
    </Pressable>
  );
}
