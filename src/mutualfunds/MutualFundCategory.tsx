import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Keyboard, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import {
  animate, ColorScale, GapText, Haptics, hex, ImageName, images, Img, RadiusTokens, shadow, SpacingScale, spring, springConfig,
} from '../ds';
import { ListedFund, MutualFundCatalogue } from './catalogue';
import { ListedFundRow } from './MutualFundRow';
import { FundColumns, FundKindChip, FundSearchField, matches } from './MutualFundSearch';
import { dsShadow } from './parts';

/**
 * A set of funds that has a page of its own: a kind of fund from the homepage's row, one of its category cards, or
 * what its ranked card opens out to. The funds are the real ones, from the list of active funds
 * (`MutualFundCatalogue`). (iOS `FundCategory` in `MutualFundCategory.swift`.)
 */
export type FundCategory = {
  id: string;
  /** The page's title */
  title: string;
  /** What its funds are called in the line under the title: "small cap funds" */
  noun: string;
  /**
   * The drawing at the top of its page: the category's own, from the frames of category cards (47:3036, 47:3772,
   * 47:4268)
   */
  art: ImageName;
  /** Whether a fund belongs in it */
  includes: (fund: ListedFund) => boolean;
};

/**
 * What the kind's funds invest in, for the line under the page's title ("Funds investing in smaller companies,
 * ranked by 3-year annualised returns", 79:12166), and what the page's pill asks about ("What are small cap?",
 * 111:22481), by the category's id
 */
const ABOUT: Record<string, { invests: string; asks: string }> = {
  equity: { invests: 'company shares', asks: 'equity funds' },
  debt: { invests: 'bonds and other loans', asks: 'debt funds' },
  hybrid: { invests: 'a mix of shares and bonds', asks: 'hybrid funds' },
  'small-cap': { invests: 'smaller companies', asks: 'small cap' },
  'performing-small-cap': { invests: 'smaller companies', asks: 'small cap' },
  'mid-cap': { invests: 'mid-sized companies', asks: 'mid cap' },
  'large-cap': { invests: 'the largest companies', asks: 'large cap' },
  liquid: { invests: 'very short-term loans', asks: 'liquid funds' },
  banking: { invests: 'banks and financial services', asks: 'banking funds' },
  technology: { invests: 'technology companies', asks: 'technology funds' },
  'real-estate': { invests: 'housing and real estate', asks: 'real estate funds' },
  infrastructure: { invests: 'infrastructure builders', asks: 'infrastructure funds' },
  pharma: { invests: 'pharma and healthcare', asks: 'pharma funds' },
  fmcg: { invests: 'consumer goods companies', asks: 'FMCG funds' },
  energy: { invests: 'energy and power', asks: 'energy funds' },
  automobile: { invests: 'automobile and transport', asks: 'automobile funds' },
  commodities: { invests: 'commodities and resources', asks: 'commodities funds' },
  index: { invests: 'an index, as it stands', asks: 'index funds' },
  elss: { invests: 'company shares, with a tax saving', asks: 'ELSS' },
  all: { invests: 'every kind of fund', asks: 'mutual funds' },
};

export const investsOf = (category: FundCategory) => ABOUT[category.id]?.invests ?? category.noun;
export const asksOf = (category: FundCategory) => ABOUT[category.id]?.asks ?? category.noun;

const ordered = new Map<string, ListedFund[]>();

/** A category's funds, the better three-year return first. Worked out the first time they are asked for. */
export function fundsOf(category: FundCategory): ListedFund[] {
  let funds = ordered.get(category.id);
  if (!funds) {
    funds = MutualFundCatalogue.ranked(MutualFundCatalogue.funds.filter(category.includes));
    ordered.set(category.id, funds);
  }
  return funds;
}

/**
 * The list classes funds by asset class, SEBI category and size of company, and has no column for the sector a
 * fund invests in. A sector's funds are told by their names, among the equity funds the list classes as sectoral
 * or thematic.
 */
const sector = (...words: string[]) => (fund: ListedFund) => {
  if (fund.assetClass !== 'Equity' || !(fund.category.includes('Sectoral') || fund.category.includes('Thematic'))) return false;
  const name = fund.name.toLowerCase();
  return words.some((word) => name.includes(word));
};

// Each drawing is the one the frames give the category: 47:2976 "Equity fund", 47:3020 "Debt fund", 47:2956
// "Hybrid fund", 47:3055 "Banking", 47:3097 "Technology", 47:3385 "Real estate", 47:4619 "Liquid funds". The
// homepage's row names its small, mid and large cap icons "Start small", "Balanced" and "Low risk", so those sizes
// take 47:4645, 47:3899 and 47:3877.
export const FundCategories = {
  equity: { id: 'equity', title: 'Equity funds', noun: 'equity funds', art: 'MFCatArtEquity', includes: (fund) => fund.assetClass === 'Equity' },
  debt: { id: 'debt', title: 'Debt funds', noun: 'debt funds', art: 'MFCatArtDebt', includes: (fund) => fund.assetClass === 'Debt' },
  hybrid: { id: 'hybrid', title: 'Hybrid funds', noun: 'hybrid funds', art: 'MFCatArtHybrid', includes: (fund) => fund.assetClass === 'Hybrid' },
  smallCap: { id: 'small-cap', title: 'Small cap funds', noun: 'small cap funds', art: 'MFCatArtStartSmall', includes: (fund) => fund.category === 'Small Cap Fund' },
  midCap: { id: 'mid-cap', title: 'Mid cap funds', noun: 'mid cap funds', art: 'MFCatArtBalanced', includes: (fund) => fund.category === 'Mid Cap Fund' },
  largeCap: { id: 'large-cap', title: 'Large cap funds', noun: 'large cap funds', art: 'MFCatArtLowRisk', includes: (fund) => fund.category === 'Large Cap Fund' },
  // 541:9778 …: the explore page's grid adds three. The list has few index funds as such (it is the list of
  // active funds): an index fund is told by its name. "View all" is every fund in the list
  index: { id: 'index', title: 'Index funds', noun: 'index funds', art: 'MFExploreCatIndex', includes: (fund) => fund.name.toLowerCase().includes('index') },
  elss: { id: 'elss', title: 'ELSS', noun: 'ELSS funds', art: 'MFExploreCatELSS', includes: (fund) => fund.category === 'ELSS' },
  all: { id: 'all', title: 'All mutual funds', noun: 'mutual funds', art: 'MFExploreCatAll', includes: () => true },
  liquid: { id: 'liquid', title: 'Liquid funds', noun: 'liquid funds', art: 'MFCatArtLiquid', includes: (fund) => fund.category === 'Liquid Fund' },
  banking: { id: 'banking', title: 'Banking funds', noun: 'banking and financial services funds', art: 'MFCatArtBanking', includes: sector('banking', 'financial') },
  technology: { id: 'technology', title: 'Technology funds', noun: 'technology funds', art: 'MFCatArtTechnology', includes: sector('tech', 'digital') },
  realEstate: { id: 'real-estate', title: 'Real estate funds', noun: 'housing and real estate funds', art: 'MFCatArtRealEstate', includes: sector('housing', 'realty', 'real estate') },
  /** The explore page's "New infrastructure funds" are its first three */
  infrastructure: { id: 'infrastructure', title: 'Infrastructure funds', noun: 'infrastructure funds', art: 'MFKindArtInfrastructure', includes: sector('infra') },
  // The kinds the explore page's cards add (111:21296 …), each with its card's drawing
  pharma: { id: 'pharma', title: 'Pharma funds', noun: 'pharma and healthcare funds', art: 'MFKindArtPharma', includes: sector('pharma', 'health') },
  fmcg: { id: 'fmcg', title: 'FMCG funds', noun: 'FMCG and consumption funds', art: 'MFKindArtFMCG', includes: sector('fmcg', 'consum') },
  energy: { id: 'energy', title: 'Energy funds', noun: 'energy and power funds', art: 'MFKindArtEnergy', includes: sector('energy', 'power') },
  automobile: { id: 'automobile', title: 'Automobile funds', noun: 'automobile and transport funds', art: 'MFKindArtAutomobile', includes: sector('auto', 'transport') },
  commodities: { id: 'commodities', title: 'Commodities funds', noun: 'commodities and resources funds', art: 'MFKindArtCommodities', includes: sector('commodit', 'metal', 'resources') },
  /** Figma 13:5191, as titled there: what the homepage's "Performing small caps" card opens out to */
  performingSmallCap: { id: 'performing-small-cap', title: 'Performing small cap', noun: 'small cap funds', art: 'MFCatArtStartSmall', includes: (fund) => fund.category === 'Small Cap Fund' },
} satisfies Record<string, FundCategory>;

/** The category a kind of fund in the homepage's row, or one of its category cards, opens */
export function categoryNamed(title: string): FundCategory | undefined {
  switch (title) {
    case 'Equity': case 'Equity funds': case 'Equity fund': return FundCategories.equity;
    case 'Debt': case 'Debt fund': case 'Debt funds': return FundCategories.debt;
    case 'Hybrid funds': case 'Hybrid fund': return FundCategories.hybrid;
    case 'Pharma': return FundCategories.pharma;
    case 'FMCG': return FundCategories.fmcg;
    case 'Infrastructure': return FundCategories.infrastructure;
    case 'Energy/ Power': return FundCategories.energy;
    case 'Automobile': return FundCategories.automobile;
    case 'Commodities': return FundCategories.commodities;
    case 'Small cap': return FundCategories.smallCap;
    case 'Mid cap': return FundCategories.midCap;
    case 'Large cap': return FundCategories.largeCap;
    case 'Liquid': return FundCategories.liquid;
    case 'Banking': return FundCategories.banking;
    case 'Technology': return FundCategories.technology;
    case 'Real estate': return FundCategories.realEstate;
    case 'Index funds': return FundCategories.index;
    case 'ELSS': return FundCategories.elss;
    case 'View all': return FundCategories.all;
    default: return undefined;
  }
}

/**
 * The kinds of fund over "All mutual funds" (47:7331, the row the explore page's first drawing had), each with
 * its orb. (On iOS this is `MutualFundsHomeV2View.kinds`; it is here so the homepage and this page can both
 * have it.)
 */
export const FUND_KINDS: { title: string; orb: ImageName }[] = [
  { title: 'Equity', orb: 'MFHome2ChipEquity' }, { title: 'Banking', orb: 'MFHome2ChipBanking' },
  { title: 'Small cap', orb: 'MFHome2ChipSmallCap' }, { title: 'Debt', orb: 'MFHome2ChipDebt' },
  { title: 'Real estate', orb: 'MFHome2ChipRealEstate' }, { title: 'Mid cap', orb: 'MFHome2ChipMidCap' },
  { title: 'Liquid', orb: 'MFHome2ChipLiquid' }, { title: 'Large cap', orb: 'MFHome2ChipLargeCap' },
  { title: 'Technology', orb: 'MFHome2ChipTechnology' },
];

export type MutualFundCategoryProps = {
  category: FundCategory;
  /** A fund was tapped */
  onOpen?: (fund: ListedFund) => void;
  /** A kind in the row was tapped */
  onKind?: (category: FundCategory) => void;
  onBack?: () => void;
};

const asksEdge = 'rgba(0,0,0,0.05)'; // Gap: black 5%, the asking pill's edge, is unbound
const footWash = hex(0xf3f6f3); // Gap: #F3F6F3, the wash under the pill, is unbound

/** The field widens over the back button, and narrows again, on this spring */
const SEARCH = spring(0.35, 0.85);
/** Built here: a spring config cannot be made inside a worklet */
const EDGE_BACK = springConfig(0.35, 0.9);
/** How far a row's shadows are let reach past it: a sideways scroller clips what it holds on Android */
const REACH = 60;
/** How many funds are drawn to begin with, and how many more each time the page nears its end (SwiftUI's lazy stack) */
const BATCH = 24;
/** A drop shadow is cast by pieces no taller than this: Android draws none for a view taller than it can hold */
const SHADOW_PIECE = 1200;

/**
 * Figma "Category – Small cap" (79:12035, file `sub7vIn6sMBlHb4SIWHyek`): a category's page. A back button and a
 * search field stay at the top. Under them come the category's drawing, its title, a line about what its funds
 * invest in, a pill that asks what the kind is, a row of the kinds of fund, "FUND" and "3Y RETURNS", and the
 * category's funds in a white card, the better return first. It takes the place of 13:5191.
 * (iOS `MutualFundCategoryView`.)
 *
 * Each fund is the mutual funds pages' own row (`MutualFundRow`), with its return to two decimals; the first has
 * "Highest 3Y return" over its name where the others have their rating. The drawing, the title, the line and the
 * pill's question are the category's own; the frame draws small cap.
 *
 * A tap on a kind in the row brings that kind's page in this one's place. The pill and "3Y RETURNS" do not
 * respond yet. The row's last kind is written "Technologi", as the frame writes it.
 *
 * The page has no pill of its own: it is pushed over a homepage and under that page's advisor pill, which stays
 * where it is. The back button, or a drag in from the leading edge, takes it back. The search field narrows the
 * page's own funds to those whose name or house has every word typed; while something is typed the drawing, the
 * title and the rows above the funds step aside for the funds found.
 */
export function MutualFundCategory({ category, onOpen = () => {}, onKind = () => {}, onBack = () => {} }: MutualFundCategoryProps) {
  const insets = useSafeAreaInsets();
  /** The category's funds, ordered once when the page opens */
  const funds = useMemo(() => fundsOf(category), [category]);
  /** How far the page has been dragged back */
  const pulled = useSharedValue(0);
  /** What is typed into the search field */
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  /** How many of the funds listed are drawn so far */
  const [drawn, setDrawn] = useState(BATCH);
  const [cardHeight, setCardHeight] = useState(0);

  /** The funds listed: all of the category's, or those that match what is typed */
  const shown = useMemo(() => funds.filter((fund) => matches(fund, query)), [funds, query]);
  const typed = query.trim();
  const typing = typed.length > 0;
  /** Search is in use: the field has the keyboard, or something is typed */
  const searching = searchFocused || typing;

  const endSearch = () => {
    Haptics.tap();
    input.current?.blur();
    setQuery('');
  };

  // Android keeps the field in focus when its own back button puts the keyboard away: give the focus up with it
  useEffect(() => {
    const hidden = Keyboard.addListener('keyboardDidHide', () => input.current?.blur());
    return () => hidden.remove();
  }, []);

  /** 0 at rest, 1 while search is in use */
  const sought = useSharedValue(0);
  useEffect(() => {
    animate(sought, searching ? 1 : 0, SEARCH);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searching]);
  // While search is in use the back button is gone, and the field runs the width of the page.
  // Gap: 11 from the screen's edge, no spacing token
  const barEdge = useAnimatedStyle(() => ({ paddingLeft: 11 + (SpacingScale.spaceMdLg - 11) * Math.min(Math.max(sought.value, 0), 1) }));
  const backRoom = useAnimatedStyle(() => {
    const away = Math.min(Math.max(sought.value, 0), 1);
    return { width: (54 + SpacingScale.spaceXs) * (1 - away), opacity: 1 - away, transform: [{ scale: 1 - 0.4 * away }] };
  });

  const back = () => {
    Haptics.tap();
    onBack();
  };
  // A drag in from the leading edge takes the page back, as a pushed page goes
  const edge = usePanGesture({
    minDistance: 8,
    onUpdate: (event) => {
      'worklet';
      pulled.value = Math.max(0, event.translationX);
    },
    onDeactivate: (event) => {
      'worklet';
      // SwiftUI's predicted end is a quarter of a second's travel on
      if (event.translationX > 110 || event.translationX + event.velocityX * 0.25 > 260) scheduleOnRN(back);
      else pulled.value = withSpring(0, EDGE_BACK);
    },
  });
  const page = useAnimatedStyle(() => ({ transform: [{ translateX: pulled.value }] }));

  /** The category's first fund, where it has a three-year return to be first by */
  const leader = funds.length > 0 && funds[0].threeYear !== undefined ? funds[0].id : undefined;
  /** How many of the category's funds match what is typed */
  const found = shown.length === 0
    ? `None of the ${funds.length} ${category.noun} match “${typed}”.`
    : `${shown.length} of ${funds.length} ${category.noun} match “${typed}”.`;

  const open = (fund: ListedFund) => {
    input.current?.blur();
    onOpen(fund);
  };
  const opens = useRef(open);
  opens.current = open;
  const openRow = useRef((fund: ListedFund) => opens.current(fund)).current;

  // More of the funds are drawn as the page nears the end of those that are
  const nearEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    if (drawn < shown.length && contentOffset.y + layoutMeasurement.height > contentSize.height - 1400) setDrawn((before) => before + BATCH);
  };
  const art = images[category.art];

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: ColorScale.surfaceBase, paddingTop: insets.top }, page]}>
      {/* 13:5405: the back button and the search field, which stay at the top as the page scrolls under them.
          While search is in use the button is gone and the field runs the width of the page, with a cross at its
          trailing end that cancels the search and brings the whole page back.
          The frame's bar has no ground of its own; here it has the page's, so the funds pass out of sight under it */}
      <Animated.View
        style={[
          { height: 63, flexDirection: 'row', alignItems: 'center', paddingRight: SpacingScale.spaceMdLg, backgroundColor: ColorScale.surfaceBase, zIndex: 1 },
          barEdge,
        ]}
      >
        <Animated.View pointerEvents={searching ? 'none' : 'auto'} style={[{ height: 53 }, backRoom]}>
          <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Back" style={{ width: 54, height: 53 }}>
            {/* 13:5406: the drawing carries its own soft shadow, 262 × 261 around its 54 × 53 */}
            <Image
              source={images.MFCatBack.source}
              fadeDuration={0}
              // The drawing comes far larger than it is drawn
              resizeMethod="resize"
              style={{ position: 'absolute', left: (54 - 262) / 2, top: (53 - 261) / 2 + 4, width: 262, height: 261 }}
            />
          </Pressable>
        </Animated.View>
        {/* 13:5408: the search field, 57 tall. A tap anywhere in the field is a tap on what is typed.
            Gap: 0 4 50 at 5%, half Shadow/1's blur. Gap: 17 inside the field, no spacing token */}
        <Pressable
          onPress={() => input.current?.focus()}
          accessible={false}
          style={[
            {
              flex: 1, height: 57, flexDirection: 'row', paddingLeft: 17, paddingRight: SpacingScale.spaceXs,
              borderRadius: RadiusTokens.radius27, backgroundColor: ColorScale.surfaceWidget,
            },
            shadow(0.05, 50, 4),
          ]}
        >
          <FundSearchField
            prompt="SEARCH" size={17} text={query}
            onChangeText={(text) => {
              setQuery(text);
              setDrawn(BATCH);
            }}
            inputRef={input} onFocusChange={setSearchFocused} active={searching} onCancel={endSearch}
          />
        </Pressable>
      </Animated.View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={64}
        onScroll={nearEnd}
        // Room to scroll the last fund clear of the advisor's pill
        contentContainerStyle={{ alignItems: 'center', paddingBottom: SpacingScale.space10xl + insets.bottom }}
      >
        {typing ? (
          // Gap: P5 on the 19 pt line this file gives it (the token's line is 21).
          // Gap: 23 under the bar while something is typed, no spacing token
          <GapText family="walsheim" size={13} lineHeight={19} color={ColorScale.contentTertiary} align="center" style={{ width: 266, marginTop: 23 }}>
            {found}
          </GapText>
        ) : (
          <>
            {/* 79:12316: the category's drawing, 120 tall. Gap: 19 under the bar, no spacing token */}
            <Img name={category.art} width={(120 * art.width) / art.height} height={120} style={{ marginTop: 19 }} />
            {/* 79:12165. Gap: H2 (Reckless Regular 35) on the 43 pt line this file gives it (the token's line is 51).
                Gap: 18 under the drawing, no spacing token. 239 wide in the frame; Android sets type a hair wider */}
            <GapText
              family="reckless" size={35} lineHeight={43} color={ColorScale.contentPrimary} align="center"
              accessibilityRole="header" style={{ width: 241, marginTop: 18 }}
            >
              {category.title}
            </GapText>
            {/* 79:12166. Gap: P5 on the 19 pt line this file gives it (the token's line is 21).
                Gap: 8 under the title, no spacing token */}
            <GapText family="walsheim" size={13} lineHeight={19} color={ColorScale.contentTertiary} align="center" style={{ width: 266, marginTop: 8 }}>
              {`Funds investing in ${investsOf(category)}, ranked by 3-year annualised returns`}
            </GapText>
            {/* Gap: 12 under the line, no spacing token */}
            <View style={{ marginTop: 12 }}>
              <Asks category={category} />
            </View>
            <View style={{ alignSelf: 'stretch', marginTop: SpacingScale.space3xl }}>
              <Kinds category={category} onKind={onKind} />
            </View>
          </>
        )}
        {shown.length > 0 && (
          <>
            {/* 111:20976. Gap: 17 from the screen's edges, no spacing token */}
            <View style={{ alignSelf: 'stretch', paddingHorizontal: 17, marginTop: SpacingScale.spaceLg }}>
              <FundColumns />
            </View>
            {/* 79:12036: the funds, in the widget card with its designed shadow */}
            <View
              onLayout={(event) => setCardHeight(event.nativeEvent.layout.height)}
              style={{ alignSelf: 'stretch', marginHorizontal: SpacingScale.spaceMdLg, marginTop: SpacingScale.spaceLg }}
            >
              <CardShadow height={cardHeight} />
              <View
                style={{
                  // Gap: 41 between the rows, 17 inside the card, 24 over the first fund and 28 under the last,
                  // no spacing tokens
                  gap: 41, paddingHorizontal: 17, paddingTop: 24, paddingBottom: 28,
                  borderRadius: RadiusTokens.radius23, backgroundColor: ColorScale.surfaceWidget,
                }}
              >
                {shown.slice(0, drawn).map((fund) => (
                  <ListedFundRow key={fund.id} fund={fund} decimals={2} badge={fund.id === leader ? 'Highest 3Y return' : undefined} onOpen={openRow} />
                ))}
              </View>
            </View>
          </>
        )}
      </ScrollView>

      {/* 13:5202: the page fades into a pale wash behind the pill, 125 up from the foot of the screen */}
      <LinearGradient
        pointerEvents="none"
        colors={[hex(0xf3f6f3, 0), footWash]}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 125 }}
      />

      {/* The back button is the way back for assistive technologies.
          Gap: clear of the 63 pt bar, whose back button sits at this edge; no spacing token */}
      <GestureDetector gesture={edge}>
        <View importantForAccessibility="no" style={{ position: 'absolute', left: 0, top: insets.top + 63, bottom: 0, width: 20 }} />
      </GestureDetector>
    </Animated.View>
  );
}

/**
 * The card's designed shadow (Shadow/1), cast from under the card by pieces one over the other: together they
 * cast what the whole card would, and none is too tall for Android to draw a shadow for
 */
function CardShadow({ height }: { height: number }) {
  const pieces = Math.max(1, Math.ceil(height / SHADOW_PIECE));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: pieces }, (_, piece) => (
        <View
          key={piece}
          style={[
            {
              position: 'absolute', left: 0, right: 0, top: piece * SHADOW_PIECE,
              height: Math.max(0, Math.min(SHADOW_PIECE, height - piece * SHADOW_PIECE)),
              backgroundColor: ColorScale.surfaceWidget,
              borderTopLeftRadius: piece === 0 ? RadiusTokens.radius23 : 0, borderTopRightRadius: piece === 0 ? RadiusTokens.radius23 : 0,
              borderBottomLeftRadius: piece === pieces - 1 ? RadiusTokens.radius23 : 0,
              borderBottomRightRadius: piece === pieces - 1 ? RadiusTokens.radius23 : 0,
            },
            dsShadow('shadow1'),
          ]}
        />
      ))}
    </View>
  );
}

/** 111:22479: the pill that asks what the kind is, with its arrow. It does not respond yet. */
function Asks({ category }: { category: FundCategory }) {
  return (
    <View
      accessible
      style={[
        {
          flexDirection: 'row', alignItems: 'center', gap: 11, // Gap: 11 from the question to the arrow, no spacing token
          paddingHorizontal: SpacingScale.spaceLg, paddingVertical: SpacingScale.spaceMdLg,
          // A capsule: the pill is 49 tall
          borderRadius: 24.5, backgroundColor: ColorScale.surfaceBase,
        },
        // Gap: 0 3 30 at 3%, not a Shadow style
        shadow(0.03, 30, 3),
      ]}
    >
      {/* Gap: P3 on the 23 pt line this file gives it (the token's line is 25) */}
      <GapText family="walsheim" size={17} lineHeight={23} color={ColorScale.contentPrimary} numberOfLines={1}>
        {`What are ${asksOf(category)}?`}
      </GapText>
      <Img name="MFCatAsk" />
      {/* Gap: a 2 pt edge, not the hairline */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 24.5, borderWidth: 2, borderColor: asksEdge }]} />
    </View>
  );
}

/**
 * 111:20981: the kinds of fund, running off the trailing edge; a tap brings that kind's page in this one's place.
 * The last is written as the frame writes it.
 */
function Kinds({ category, onKind }: { category: FundCategory; onKind: (category: FundCategory) => void }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      // The chips' shadows reach past the row
      style={{ marginVertical: -REACH }}
      // Gap: 17 from the screen's edges, no spacing token
      contentContainerStyle={{ paddingHorizontal: 17, paddingVertical: REACH, gap: SpacingScale.spaceMd }}
    >
      {FUND_KINDS.map((kind) => (
        <FundKindChip
          key={kind.title}
          title={kind.title === 'Technology' ? 'Technologi' : kind.title}
          orb={kind.orb}
          label={kind.title}
          onPress={() => {
            const other = categoryNamed(kind.title);
            if (other && other.id !== category.id) onKind(other);
          }}
        />
      ))}
    </ScrollView>
  );
}
