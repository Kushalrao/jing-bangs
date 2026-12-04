import { LinearGradient } from 'expo-linear-gradient';
import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BorderTokens, ColorScale, DsText, GapText, Haptics, hex, ImageName, Img, RadiusTokens, SpacingScale,
} from '../ds';
import { DawnBackground } from '../onboarding/v2/DawnBackground';
import { fundNamed, kotak, MutualFund, returning } from './data';
import { FundPush } from './MutualFundDetail';
import { HOUSE_MAP_HEIGHT, MutualFundsHouseMap } from './MutualFundsHouseMap';
import { dsShadow, FundHouseLogo, titleInk, upInk } from './parts';

/**
 * Figma "iPhone 14 Plus - 511" (10:4545, file `sub7vIn6sMBlHb4SIWHyek`): the mutual funds homepage. The rule under
 * the status bar, "Explore mutual funds", the "All · Watchlist" row, and runs of funds, each under a picture, a
 * title and a line about it, with the advisor's pill at the foot. (iOS `MutualFundsHome.swift`.)
 *
 * Before the title is the fund houses' map (15:6337, `MutualFundsHouseMap`), which arrives cell by cell when the
 * page opens. Under the runs come three sections drawn in other frames of the same file, in the order they were
 * asked for: "Performing small caps" (15:6246), funds in columns of four that scroll sideways; "All mutual funds"
 * (15:6247), one card of rows; and the tinted cards (15:6248), each a short ranked list. No frame shows them
 * together, so the space between one section and the next is `space4xl`, the scale's gap between major sections.
 *
 * It is what a plain launch opens. The frames draw one state only, so the row does not switch. A tap on a fund
 * pushes that fund's page (`MutualFundDetail`, with its content from `data.ts`); `EXPO_PUBLIC_MF_FUND=1` opens
 * with the drawn fund's already up.
 */
export type MutualFundsHomeProps = {
  /** Opens with the drawn fund's page already pushed over it (iOS `-mfFund`) */
  opensFund?: boolean;
};

/** One fund, as a card (10:4563) or a row (13:5774, 8:3851) */
type Fund = {
  id: number;
  /** The fund house, as written beside its logo on a card */
  house?: string;
  /** The fund house's logo */
  logo: ImageName;
  name: string;
  /** What it has returned, as written */
  returned: string;
  /** The span the return is over, in its badge */
  period?: string;
  /** The line under its name in a list: "Growth • Equity • Small cap" */
  kind?: string;
};

/** A run of funds under one heading (10:4562) */
type Collection = { id: number; /** The picture beside the heading */ art: ImageName; title: string; detail: string; funds: Fund[] };

/** A tinted card with a short ranked list (8:3066) */
type Ranking = { id: number; title: string; detail: string; tint: string; funds: Fund[] };

/** The frame's two runs, with the copy as it is drawn */
const COLLECTIONS: Collection[] = [0, 1].map((run) => ({
  id: run,
  art: 'TopicCubeGreen',
  title: 'Rising small cap funds',
  detail: 'Symbol the soaring bird formed from geometric shapes and fluid arcs, expressing',
  funds: [0, 1].map((id) => ({ id, house: 'HDFC', logo: 'MFHomeHDFC', name: 'HDFC Small Cap Fund', returned: '24.6%' })),
}));

/** 13:5868: "Performing small caps", in the frame's two columns of four */
const PERFORMING: Fund[][] = [
  [
    { id: 0, logo: 'MFHomeHDFC', name: 'HDFC Small Cap Fund', returned: '27.6%' },
    { id: 1, logo: 'MFHomeQuant', name: 'Quant Small Cap Fund', returned: '24.6%' },
    { id: 2, logo: 'MFHomeTata', name: 'Tata Small Cap Fund', returned: '23.2%' },
    { id: 3, logo: 'MFHomeNippon', name: 'Nippon India Small Cap', returned: '22.4%' },
  ],
  [
    { id: 4, logo: 'MFHomeSBI', name: 'SBI Small Cap Fund', returned: '20.9%' },
    { id: 5, logo: 'MFHomeBandhan', name: 'Bandhan Small Cap Fund', returned: '20.3%' },
    { id: 6, logo: 'MFHomeAxis', name: 'Axis Small Cap Fund', returned: '19.6%' },
    { id: 7, logo: 'MFHomeKotak', name: 'Kotak Small Cap Fund', returned: '18.8%' },
  ],
];

/** 8:3850: "All mutual funds", the frame's seven rows */
const ALL_FUNDS: Fund[] = [
  { id: 0, logo: 'MFHomeQuant', name: 'Quant Small Cap Fund', returned: '24.6%', kind: 'Growth • Equity • Small cap' },
  { id: 1, logo: 'MFHomeHDFC', name: 'HDFC Mid Cap Fund', returned: '26.1%', kind: 'Growth • Equity • Mid cap' },
  { id: 2, logo: 'MFHomePPFAS', name: 'Parag Parikh Flexi Cap', returned: '21.4%', kind: 'Growth • Equity • Flexi cap' },
  { id: 3, logo: 'MFHomeSBI', name: 'SBI Contra Fund', returned: '22.9%', kind: 'Growth • Equity • Contra' },
  { id: 4, logo: 'MFHomeICICI', name: 'ICICI Pru Large Cap', returned: '18.7%', kind: 'Growth • Equity • Large cap' },
  { id: 5, logo: 'MFHomeMotilal', name: 'Motilal Oswal Midcap', returned: '27.3%', kind: 'Growth • Equity • Mid cap' },
  { id: 6, logo: 'MFHomeTata', name: 'Tata Small Cap Fund', returned: '23.2%', kind: 'Growth • Equity • Small cap' },
];

const RANKED_FUNDS: Fund[] = [0, 1, 2].map((id) => (
  { id, logo: 'MFHomeICICI', name: 'ICICI Pru Large Cap', returned: '18.7%', kind: 'Growth • Equity • Large cap' }
));

const aquaTint = hex(0xd1ebed); // Gap: #D1EBED, the first card's tint, is unbound
const leafTint = hex(0xdfedd1); // Gap: #DFEDD1, the second card's tint, is unbound
const cardEdge = 'rgba(0,0,0,0.09)'; // Gap: black 9%, the inner card's edge, is unbound
const ruleInk = 'rgba(0,0,0,0.57)'; // Gap: black 57%, the rule's colour, is unbound
const footWash = hex(0xf3f6f3); // Gap: #F3F6F3, the wash under the pill, is unbound

/** 8:3066, 8:3097: the two tinted cards, with the same fund three times in each, as drawn */
const RANKINGS: Ranking[] = [
  { id: 0, title: 'Best small caps', detail: 'Ranked by performance', tint: aquaTint, funds: RANKED_FUNDS },
  { id: 1, title: 'Rising healthcare funds', detail: 'Ranked by performance', tint: leafTint, funds: RANKED_FUNDS },
];

/** The map sits 22 under the rule; it counts as in sight while a twentieth of it is */
const MAP_GONE = 22 + HOUSE_MAP_HEIGHT * 0.95;

type Open = (fund: Fund) => void;

export function MutualFundsHome({ opensFund = false }: MutualFundsHomeProps) {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  /** The screen's height as first laid out: the keyboard may shorten the window, and nothing here moves for it */
  const [tall, setTall] = useState<number | null>(null);
  const size = { width: window.width, height: tall ?? window.height };

  /** The fund whose page is pushed over this one */
  const [openedFund, setOpenedFund] = useState<MutualFund | null>(opensFund ? kotak : null);
  const [mapVisible, setMapVisible] = useState(true);
  const mapSeen = useRef(true);
  /** A pinch or a drag has the map, so the page keeps still */
  const [mapHandled, setMapHandled] = useState(false);

  // Opens a fund's page with the return that was tapped: the homepage writes two for one of its funds
  const open: Open = (fund) => {
    if (openedFund !== null) return;
    Haptics.tap();
    const figure = Number(fund.returned.replace('%', ''));
    const found = fundNamed(fund.name);
    setOpenedFund(Number.isFinite(figure) ? returning(found, figure) : found);
  };

  return (
    <View
      style={styles.root}
      onLayout={(event) => {
        const { height } = event.nativeEvent.layout;
        setTall((before) => Math.max(before ?? 0, height));
      }}
    >
      {/* The advisor stays at the foot of the page; a fund's page is pushed over it, and the bar is carried across */}
      <FundPush fund={openedFund} onBack={() => setOpenedFund(null)} size={size}>
      <DawnBackground width={size.width} height={size.height} />
      <View style={{ flex: 1, paddingTop: insets.top }}>
        {/* 10:4552: the line under the status bar; the page scrolls away beneath it.
            Gap: the 1 pt rule ends 5 under the status bar, no spacing token */}
        <View style={{ height: 1, marginHorizontal: SpacingScale.spaceMd, marginTop: 4, backgroundColor: ruleInk }} />
        <ScrollView
          showsVerticalScrollIndicator={false}
          scrollEnabled={!mapHandled}
          scrollEventThrottle={32}
          onScroll={(event) => {
            const seen = event.nativeEvent.contentOffset.y < MAP_GONE;
            if (seen === mapSeen.current) return;
            mapSeen.current = seen;
            setMapVisible(seen);
          }}
          // Room to scroll the last card clear of the advisor's pill
          contentContainerStyle={{ paddingBottom: SpacingScale.space10xl + insets.bottom }}
        >
          {/* 15:6337: the fund houses' map, edge to edge, before the title. No frame shows the two together: the
              map takes the title's place 22 under the rule, and the title follows a section's space below.
              Gap: 22 under the rule, no spacing token */}
          <View style={{ marginTop: 22 }}>
            <MutualFundsHouseMap width={size.width} visible={mapVisible} onHandling={setMapHandled} />
          </View>
          {/* Gap: Reckless Medium 43/49 has no text style (H1 is Regular 45/49). Broken where the frame breaks it.
              The title sits 17 from the screen's edges, no spacing token */}
          <GapText
            family="reckless"
            medium
            size={43}
            lineHeight={49}
            color={titleInk}
            accessibilityRole="header"
            accessibilityLabel="Explore mutual funds"
            style={{ marginHorizontal: 17, marginTop: SpacingScale.space4xl }}
          >
            {'Explore mutual\nfunds'}
          </GapText>
          {/* Gap: 19 under the title, no spacing token */}
          <View style={{ marginTop: 19 }}>
            <Tabs />
          </View>
          {/* Gap: 40 under the row and 27 between the runs, no spacing tokens */}
          <View style={{ paddingHorizontal: SpacingScale.spaceLg, marginTop: 40, gap: 27 }}>
            {COLLECTIONS.map((collection) => <Run key={collection.id} collection={collection} open={open} />)}
          </View>
          <View style={{ marginTop: SpacingScale.space4xl }}>
            <Performing open={open} />
          </View>
          <View style={{ paddingHorizontal: SpacingScale.spaceLg, marginTop: SpacingScale.space4xl }}>
            <AllFunds open={open} />
          </View>
          <View style={{ paddingHorizontal: SpacingScale.spaceMdLg, marginTop: SpacingScale.space4xl, gap: SpacingScale.spaceXl }}>
            {RANKINGS.map((ranking) => <RankingCard key={ranking.id} ranking={ranking} open={open} />)}
          </View>
        </ScrollView>
      </View>

      {/* 10:4615: the page fades into a pale wash behind the pill, 125 up from the foot of the screen */}
      <LinearGradient
        pointerEvents="none"
        colors={[hex(0xf3f6f3, 0), footWash]}
        style={{ position: 'absolute', left: 0, right: 0, top: size.height - 125, height: 125 }}
      />
      </FundPush>
    </View>
  );
}

// MARK: All · Watchlist

/**
 * 10:4712, 10:4556, 10:4559: "All" in its black pill, then "Watchlist" twice, as drawn; the row runs off the
 * trailing edge
 */
function Tabs() {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // The pill's shadow reaches past the row
      style={{ marginVertical: -60 }}
      // Gap: the row starts 17 from the screen's edge, no spacing token
      contentContainerStyle={{ paddingHorizontal: 17, paddingVertical: 60, gap: SpacingScale.space3xl, alignItems: 'center' }}
    >
      <View
        accessible
        accessibilityLabel="All"
        accessibilityState={{ selected: true }}
        style={[
          {
            height: 47, flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceMd,
            // Gap: 11 inside the pill, no spacing token
            paddingHorizontal: 11, borderRadius: RadiusTokens.radius27, backgroundColor: ColorScale.surfaceInverse,
          },
          dsShadow('shadow2'),
        ]}
      >
        <Img name="MFHomeAll" />
        <DsText variant="h3" color="contentOnColor" numberOfLines={1}>All</DsText>
      </View>
      {[0, 1].map((index) => (
        // Gap: 10 from the bookmark to its word, no spacing token
        <View key={index} accessible accessibilityLabel="Watchlist" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Img name="MFHomeBookmark" />
          {/* Gap: Rg 27/35 has no text style */}
          <GapText family="walsheim" size={27} lineHeight={35} color={ColorScale.contentTertiary} numberOfLines={1}>Watchlist</GapText>
        </View>
      ))}
    </ScrollView>
  );
}

// MARK: A run of funds

function Run({ collection, open }: { collection: Collection; open: Open }) {
  return (
    <View>
      {/* The heading is 68 tall in the frame, whatever its lines come to.
          Gap: the heading sits 4 inside its run, with 17 from the picture to the words, no spacing tokens */}
      <View style={{ height: 68, flexDirection: 'row', alignItems: 'flex-start', gap: 17, paddingLeft: 4, paddingRight: SpacingScale.spaceLg }}>
        {/* 10:4581: the cube, 59.23 × 57.21 here. Gap: the picture sits 3.67 down, no spacing token */}
        <Img name={collection.art} width={59.23} height={57.21} style={{ marginTop: 3.67 }} />
        {/* Gap: 3 under the title, no spacing token */}
        <View style={{ flex: 1, gap: 3 }}>
          <DsText variant="h5" numberOfLines={1} accessibilityRole="header">{collection.title}</DsText>
          <DsText variant="p5" color="contentTertiary" numberOfLines={2}>{collection.detail}</DsText>
        </View>
      </View>
      {/* Gap: 28 from the heading to its funds, no spacing token */}
      <View style={{ flexDirection: 'row', gap: SpacingScale.spaceMdLg, marginTop: 28 }}>
        {collection.funds.map((fund) => <FundCard key={fund.id} fund={fund} open={open} />)}
      </View>
    </View>
  );
}

/** 10:4563: a square card with the fund house, the fund's name over two lines, and what it has returned */
function FundCard({ fund, open }: { fund: Fund; open: Open }) {
  return (
    // Gap: the card is #FEFEFE in the frame, unbound; `surfaceWidget` is white. It has no shadow there.
    <Pressable
      onPress={() => open(fund)}
      accessibilityRole="button"
      accessibilityLabel={`${fund.house}, ${fund.name}, ${fund.returned}`}
      style={{
        flex: 1, aspectRatio: 1, borderRadius: RadiusTokens.radius23, backgroundColor: ColorScale.surfaceWidget,
        paddingLeft: SpacingScale.spaceLg, paddingTop: SpacingScale.spaceLg, overflow: 'hidden',
      }}
    >
      <View style={{ height: 23, flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceSm }}>
        <FundHouseLogo name={fund.logo} side={23} />
        <DsText variant="lb1" numberOfLines={1}>{fund.house}</DsText>
      </View>
      {/* Gap: 17 under the fund house, no spacing token. 125 wide in the frame; Android sets type a hair wider */}
      <DsText variant="p3" style={{ width: 127, marginTop: 17 }}>{fund.name}</DsText>
      <View style={{ marginTop: SpacingScale.spaceXs }}>
        <Returned text={fund.returned} />
      </View>
    </Pressable>
  );
}

// MARK: Sections

/** A section's title (13:5680, 8:3849): H3, on the 35 pt line the frames give it (the token's line is 39) */
function Heading({ children }: { children: string }) {
  return (
    <View style={{ height: 35, justifyContent: 'center' }}>
      <DsText variant="h3" numberOfLines={1} accessibilityRole="header">{children}</DsText>
    </View>
  );
}

/** 15:6246: funds in columns of four, 271 wide, running off the trailing edge */
function Performing({ open }: { open: Open }) {
  return (
    <View>
      {/* Gap: the section starts 17 from the screen's edge, no spacing token */}
      <View style={{ paddingLeft: 17 }}>
        <Heading>Performing small caps</Heading>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        // Gap: 17 under the title, 27 between the columns, and the columns start 17 from the screen's edge
        style={{ marginTop: 17 }}
        contentContainerStyle={{ paddingHorizontal: 17, gap: 27 }}
      >
        {PERFORMING.map((column, index) => (
          // Gap: 14 between the rows, no spacing token
          <View key={index} style={{ gap: 14 }}>
            {column.map((fund) => <CompactRow key={fund.id} fund={fund} open={open} />)}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

/** 13:5774: the logo, then the name over the badge and the return */
function CompactRow({ fund, open }: { fund: Fund; open: Open }) {
  return (
    <Pressable
      onPress={() => open(fund)}
      accessibilityRole="button"
      accessibilityLabel={`${fund.name}, ${fund.returned}`}
      style={{ width: 271, height: 49, flexDirection: 'row', alignItems: 'flex-start', gap: SpacingScale.spaceMdLg }}
    >
      <View style={{ marginTop: SpacingScale.space2xs }}>
        <FundHouseLogo name={fund.logo} side={41} />
      </View>
      {/* Gap: 3 under the name, no spacing token */}
      <View style={{ gap: 3 }}>
        <DsText variant="p3" numberOfLines={1}>{fund.name}</DsText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceXs }}>
          <PeriodBadge text={fund.period ?? '3Y'} />
          <Returned text={fund.returned} />
        </View>
      </View>
    </Pressable>
  );
}

/**
 * 15:6247: one card of rows. The frame's card runs 39 past its seventh row, off the foot of the frame; here it
 * ends with its last row.
 */
function AllFunds({ open }: { open: Open }) {
  return (
    <View>
      {/* Gap: the title sits 2 inside the card's edge, no spacing token */}
      <View style={{ paddingLeft: 2 }}>
        <Heading>All mutual funds</Heading>
      </View>
      {/* Gap: 17 under the title. The card is #FEFEFE in the frame, unbound; `surfaceWidget` is white. It has no
          shadow there. */}
      <View style={{ marginTop: 17, borderRadius: RadiusTokens.radius23, backgroundColor: ColorScale.surfaceWidget, overflow: 'hidden' }}>
        {ALL_FUNDS.map((fund, index) => (
          <ListRow key={fund.id} fund={fund} insets={WIDE_ROW} ruled={index !== ALL_FUNDS.length - 1} open={open} />
        ))}
      </View>
    </View>
  );
}

/** 8:3066: a tinted card with its title, a line under it, and a white card of three rows */
function RankingCard({ ranking, open }: { ranking: Ranking; open: Open }) {
  return (
    <View
      style={{
        // Gap: 17 inside the tinted card, 17 over the title and 26 under the list, no spacing tokens
        paddingHorizontal: 17, paddingTop: 17, paddingBottom: 26,
        borderRadius: RadiusTokens.radius23, backgroundColor: ranking.tint, gap: SpacingScale.spaceSm,
      }}
    >
      {/* Gap: Reckless Medium 23/31 has no text style */}
      <GapText family="reckless" medium size={23} lineHeight={31} color={titleInk} numberOfLines={1} accessibilityRole="header">
        {ranking.title}
      </GapText>
      {/* Gap: Rg 15/21 has no text style (P4 is 15/23) */}
      <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentSecondary} numberOfLines={1}>
        {ranking.detail}
      </GapText>
      <View style={{ borderRadius: RadiusTokens.radius23, backgroundColor: ColorScale.surfaceWidget, overflow: 'hidden' }}>
        {/* Every row is ruled in the frame, the last one against the card's own edge */}
        {ranking.funds.map((fund) => <ListRow key={fund.id} fund={fund} insets={NARROW_ROW} ruled open={open} />)}
        {/* Gap: a 1 pt edge, not the hairline */}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius23, borderWidth: 1, borderColor: cardEdge }]} />
      </View>
    </View>
  );
}

/** Where a list row's parts sit: the frames draw it in a wide card (8:3851) and a narrow one (8:3069) */
type RowInsets = { leading: number; logoToName: number; trailing: number };

// Gap: 19 from the card's edges, no spacing token
const WIDE_ROW: RowInsets = { leading: 19, logoToName: SpacingScale.spaceMdLg, trailing: 19 };
// Gap: 11 from the logo to the name, no spacing token
const NARROW_ROW: RowInsets = { leading: SpacingScale.spaceMdLg, logoToName: 11, trailing: SpacingScale.spaceLg };

/**
 * 8:3851: a 79 pt row with the logo, the name over what kind of fund it is, and the badge and return at the
 * trailing edge
 */
function ListRow({ fund, insets, ruled, open }: { fund: Fund; insets: RowInsets; ruled: boolean; open: Open }) {
  return (
    <Pressable
      onPress={() => open(fund)}
      accessibilityRole="button"
      accessibilityLabel={`${fund.name}, ${fund.kind}, ${fund.returned}`}
      style={{ height: 79, flexDirection: 'row', alignItems: 'flex-start', paddingLeft: insets.leading, paddingRight: insets.trailing }}
    >
      {/* Gap: the logo sits 19.5 down the row, no spacing token */}
      <View style={{ marginTop: 19.5 }}>
        <FundHouseLogo name={fund.logo} side={41} />
      </View>
      {/* Gap: the name sits 18 down the row, with 3 under it, no spacing tokens */}
      <View style={{ flex: 1, marginLeft: insets.logoToName, marginRight: SpacingScale.spaceXs, marginTop: 18, gap: 3 }}>
        <DsText variant="p3" numberOfLines={1}>{fund.name}</DsText>
        {/* P5 on the 19 pt line the frame gives it (the token's line is 21) */}
        <View style={{ height: 19, justifyContent: 'center' }}>
          <DsText variant="p5" color="contentTertiary" numberOfLines={1}>{fund.kind ?? ''}</DsText>
        </View>
      </View>
      {/* Gap: the return sits 18 down the row, no spacing token */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: SpacingScale.spaceXs, marginTop: 18 }}>
        <PeriodBadge text={fund.period ?? '3Y'} />
        <Returned text={fund.returned} />
      </View>
      {/* Gap: the rule under a row is 1 pt, not the hairline */}
      {ruled && <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 1, backgroundColor: ColorScale.borderSubtle }} />}
    </Pressable>
  );
}

/** 13:5778: the span a return is over, in its 21 pt badge */
function PeriodBadge({ text }: { text: string }) {
  return (
    // Gap: 5, the badge's radius, has no token
    <View
      style={{
        width: 21, height: 21, alignItems: 'center', justifyContent: 'center', borderRadius: 5,
        borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle,
      }}
    >
      {/* Gap: Lb1 on the 17 pt line this file gives it. On the token's 21 pt line the letters sit about 1.5 pt
          high of the badge's centre. */}
      <GapText family="walsheim" size={13} lineHeight={17} color={ColorScale.contentTertiary} numberOfLines={1}>{text}</GapText>
    </View>
  );
}

/** What a fund has returned: H6 (Md 17/23) in utility-green/500, which has no content token */
function Returned({ text }: { text: string }) {
  return <GapText family="walsheim" medium size={17} lineHeight={23} color={upInk} numberOfLines={1}>{text}</GapText>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: hex(0xfcfcfc) },
});
