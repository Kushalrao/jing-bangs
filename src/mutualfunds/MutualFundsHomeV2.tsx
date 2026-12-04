import MaskedViewClass from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, FlatList, Keyboard, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View, ViewProps } from 'react-native';
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FundsFootNav, FundsTab, tabBarBottom } from '../app/AppFootNav';
import { useAppShell } from '../app/AppShell';
import { TAB_BAR_HEIGHT, TAB_SLIDE } from '../app/FloatingTabBar';
import {
  animate, At, BorderTokens, ColorScale, DsText, GapText, Haptics, hex, ImageName, Img, Motion, Presence, RadiusTokens, shadow,
  SpacingScale, spring,
} from '../ds';
import { ListedFund, MutualFundCatalogue } from './catalogue';
import { kotak, listed, MutualFund } from './data';
import { categoryNamed, FUND_KINDS, FundCategories, FundCategory, fundsOf, MutualFundCategory } from './MutualFundCategory';
import { FundPush, type FundPushProps } from './MutualFundDetail';
import { FundsHomeHero, FundsHomeHeroGround } from './MutualFundsHomeHero';
import { MutualFundInvestment } from './MutualFundInvestment';
import { MutualFundPortfolio, PORTFOLIO_HOLDINGS, PortfolioHolding } from './MutualFundPortfolio';
import { ListedFundRow } from './MutualFundRow';
import { FundColumns, FundKindChip, FundPeriod, FundPeriodPicker, FundSearchField, Place, returnedOver } from './MutualFundSearch';
import { dsShadow, titleInk } from './parts';

/**
 * Figma "iPhone 14 Plus - 559" (118:26118, file `sub7vIn6sMBlHb4SIWHyek`, which took the place of 101:17619): the
 * mutual funds explore page, the homepage's second version as it now stands, with its top as "iPhone 14 Plus -
 * 560" (129:27417) has it, less its back button, which the owner asked to go. Its three tabs ("All", "Portfolio"
 * and "For you") are at the foot of the page, under the advisor's pill, in the app's own bar of tabs
 * (`FundsFootNav`), with a round home button before them that goes to the app's homepage. Under "All": the
 * search field and, under it, the fund page's dial with what the advisory says of its ranks and ratings, on a
 * ground of its own (445:8118, `FundsHomeHero`, which took the place of "Mutual funds" over the search field);
 * then "Categories", six tiles to a grid (597:20929), a tinted card of funds ranked by performance, two plain lists, a list under the cube heading, the categories again, and then "All mutual funds": the kinds of
 * fund as chips over a card of funds. Each list has "FUND" and "3Y RETURNS" over its funds; a tap on the returns
 * brings up the choices of stretch (118:26105), and the one picked is the stretch every list's returns are over.
 * The advisor's pill stays at the foot. (iOS `MutualFundsHomeV2.swift`.)
 *
 * The frame before it had the month's risers as small charts ("Rising in november") after the lists, and a card
 * for each kind of fund, one under the other, where "All mutual funds" is; this frame took both away. It was drawn
 * first as 47:6749, with "Explore Mutual Funds" as a title over the search field and a row of nine kinds of fund
 * where the tabs are; the frame took those away.
 *
 * It is pushed over the app's tabs from the app's Portfolio tab; the first version (`MutualFundsHome`, with the fund
 * houses' map) is kept behind `EXPO_PUBLIC_MF_HOME=v1`. A tap on a fund in a row pushes that fund's page (`MutualFundDetail`);
 * `EXPO_PUBLIC_MF_FUND=1` opens with the drawn fund's already up. "Portfolio" puts the portfolio page in this
 * one's place (137:28193, `MutualFundPortfolio`; `EXPO_PUBLIC_MF_PORTFOLIO=1` opens on it), and "All" brings this
 * one back where it was left; "For you" has no page yet. A category card, a kind's chip or the ranked card's expand
 * button pushes that category's page (`MutualFundCategory`), which lists the real funds of the kind.
 *
 * The search field stays at the top as the page scrolls under it (437:7147: the owner asked for it to stick), and
 * the page fades out under it. It searches the list of active funds (`MutualFundCatalogue.search`). A tap on it
 * sends it into the top bar, brings the keyboard up and puts search over the page, under the bar (161:7836): a card of funds,
 * every fund in the list while nothing is typed and, once something is, the funds found for it, best first. A tap
 * on a fund opens its page. While search is up the tabs at the foot are gone, the field is at the bar's
 * leading edge, and a round button with a cross after it cancels the search and goes back to the page, the field
 * to its place in it. The frame draws it with nothing typed; what it shows for something typed, and for nothing
 * found, is made here from the same parts.
 *
 * Opened from the app's Explore tab for a kind's page alone (`opening`), that page is up over this one from the
 * start, and back from it leaves the mutual funds (`onLeave`).
 *
 * The funds in its lists are real ones too, from the list of active funds (`MutualFundCatalogue`), where the frame
 * has placeholders: each list is the top of its category by what the funds have returned a year over three years.
 * Every fund's row can be held to lift it out with questions, and swiped right to send it to the advisor as
 * context, as a fund page's cards can (`ListedFundRow`'s `holdable`).
 *
 * The ground under every tab, and under search, is #FDFEFA, which the owner asked for.
 */
export type MutualFundsHomeV2Props = {
  /** Opens with the drawn fund's page already pushed over it (iOS `-mfFund`) */
  opensFund?: boolean;
  /**
   * The tab that is up to begin with (iOS `init(startsOn:)`). Without it, "All", or "Portfolio" with
   * `EXPO_PUBLIC_MF_PORTFOLIO=1`
   */
  startsOn?: FundsTab;
  /** Goes to the app's homepage, which this page is pushed over: the round home button beside the tabs */
  onHome?: () => void;
  /**
   * Told the tab that is up whenever it changes, and once to begin with (iOS `.preference(key: FundsTabKey.self)`):
   * the app's foot draws the same bar while it is carried
   */
  onTab?: (tab: FundsTab) => void;
  /** A kind whose page is up over this one from the start (iOS `init(opening:)`, from the app's Explore tab) */
  opening?: FundCategory;
  /**
   * The page was opened for a kind's page alone (`opening`): back from that page leaves this one too (iOS
   * `onLeave`)
   */
  onLeave?: () => void;
};

/**
 * The ground of the page under every tab, and of search: #FDFEFA, which the owner asked for (the frames have white
 * under "All" and the base surface under "Portfolio"). Gap: #FDFEFA has no semantic token
 */
export const MUTUAL_FUNDS_GROUND = hex(0xfdfefa);

/**
 * SwiftUI's `.mask`, for the page going out under its search field: the masked view the app's build already has
 * (`@react-native-masked-view/masked-view`, drawn through the New Architecture's interop layer). Its typings are a
 * class older React's types accept and React 19's do not; it is the same component.
 */
const MaskedView = MaskedViewClass as unknown as React.ComponentType<ViewProps & { maskElement: React.ReactElement }>;

/** iOS `-mfPortfolio`: opens on "Portfolio"; `-mfInvestment`: with the drawn fund's investment details already up */
const opensPortfolio = process.env.EXPO_PUBLIC_MF_PORTFOLIO === '1';
const opensInvestment = process.env.EXPO_PUBLIC_MF_INVESTMENT === '1';

/**
 * How far above the foot of the screen the pill's top is over the tabs: the bar is 64 tall and 21 above the foot,
 * and the pill, 53 tall, is 9 above the bar (as under the app's own tabs)
 */
const PILL_RISE = 147;

type Lists = {
  /** 118:26439: "All mutual funds", as the frame lists them: the eight small cap funds that have returned most */
  all: ListedFund[];
  /**
   * Every other fund in the list, the better return first: what search lists after those eight while nothing is
   * typed (161:8639 draws the eight)
   */
  others: ListedFund[];
  /**
   * 57:8327: the ranked card's three funds: the small cap funds that have returned most a year over three years,
   * which are the first three of the page its expand button opens
   */
  ranked: ListedFund[];
  /** 57:8429: "Upcoming mid caps", the first three mid cap funds by the same measure */
  midCaps: ListedFund[];
  /** 57:8430: "New infrastructure funds", the first three infrastructure funds by the same measure */
  infrastructure: ListedFund[];
  /**
   * 57:8659: "Rising small cap funds", the three small cap funds after the ranked card's, so that no fund is on
   * the page twice. The frame repeats the infrastructure funds here.
   */
  rising: ListedFund[];
};

let made: Lists | null = null;

/** The page's funds, picked out of the list of active funds the first time they are asked for */
function lists(): Lists {
  if (made) return made;
  const small = fundsOf(FundCategories.smallCap);
  const all = small.slice(0, 8);
  const shown = new Set(all.map((fund) => fund.id));
  made = {
    all,
    others: MutualFundCatalogue.ranked(MutualFundCatalogue.funds.filter((fund) => !shown.has(fund.id))),
    ranked: small.slice(0, 3),
    midCaps: fundsOf(FundCategories.midCap).slice(0, 3),
    infrastructure: fundsOf(FundCategories.infrastructure).slice(0, 3),
    rising: small.slice(3, 6),
  };
  return made;
}

/** 47:7226: the categories. The frame's third and fourth cards are empty, and are kept so. */
const CATEGORIES: ({ title: string; art: ImageName; artTop: number } | null)[] = [
  { title: 'Equity funds', art: 'MFHome2CatEquity', artTop: 70 }, { title: 'Hybrid funds', art: 'MFHome2CatHybrid', artTop: 79 }, null, null,
];

const promptInk = 'rgba(0,0,0,0.5)'; // Gap: black 50%, the search field's word, is unbound
const rankedInk = hex(0xa872b3); // Gap: accent-lavender/500 has no semantic token
const rankedTop = hex(0xd0f7f4, 0.44); // Gap: #D0F7F4 44%, the top of the ranked card, is unbound
const rankedFoot = hex(0xe7fce4, 0.44); // Gap: #E7FCE4 44%, the foot of the ranked card, is unbound
const footWash = hex(0xf3f6f3); // Gap: #F3F6F3, the wash under the pill, is unbound
/** Gap: 0 4 50 at 8%, the top bar's shadow: Shadow/1's shape at a stronger tint */
const barShadow = shadow(0.08, 50, 4);
/** Gap: 0 4 48.5 at 7%, the search field's shadow (once the chosen tab's too), is not a Shadow style */
const fieldShadow = shadow(0.07, 48.5, 4);
/** Gap: 0 4 100 at 8%, the ranked card's shadow: Shadow/1's shape at a stronger tint, spread not drawn */
const rankedShadow = shadow(0.08, 100, 4);

const PUSH = spring(0.45, 0.92);
/** The field widens over the back button, and narrows again, on this spring */
const SEARCH_SPRING = spring(0.35, 0.85);
// The springs a fund's card opens out and goes back on (`MutualFundDetail`)
const OPEN_MOVE = spring(0.5, 0.78);
const OPEN_GROW = spring(0.58, 0.7);
const CLOSE_MOVE = spring(0.42, 0.84);
const CLOSE_GROW = spring(0.46, 0.76);

/** How far a row's shadows are let reach past it: a sideways scroller clips what it holds on Android */
const REACH = 60;

/** A list's funds, the better return over the chosen stretch first; a fund that hasn't run that long is last */
function ordered(funds: ListedFund[], period: FundPeriod): ListedFund[] {
  if (period === '3Y') return funds;
  return funds
    .map((fund, offset) => ({ fund, offset, returned: returnedOver(fund, period) }))
    .sort((a, b) =>
      (a.returned === undefined ? 1 : 0) - (b.returned === undefined ? 1 : 0) || (b.returned ?? 0) - (a.returned ?? 0) || a.offset - b.offset)
    .map((each) => each.fund);
}

type OpenFund = (fund: ListedFund) => void;
type OpenPeriods = (place: Place) => void;

export function MutualFundsHomeV2({ opensFund = false, startsOn, onHome = () => {}, onTab, opening, onLeave }: MutualFundsHomeV2Props) {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  /** The foot's bar is being carried between this page and the app's tabs: this page's own bar, and its pill, are not drawn meanwhile */
  const { footCarried } = useAppShell();
  /** The screen's height as first laid out: the keyboard may shorten the window, and nothing here moves for it */
  const [tall, setTall] = useState<number | null>(null);
  /** The page's height now, which the keyboard may have shortened */
  const [heightNow, setHeightNow] = useState<number | null>(null);
  const size = { width: window.width, height: tall ?? window.height };
  const root = useRef<React.ComponentRef<typeof View>>(null);

  /**
   * The fund whose page is pushed over this one is `PushedFund`'s to keep, not this page's: a tap on a fund then
   * draws only the fund's page, and not this whole page again first, which kept the tap waiting. This page opens one
   * through `openFundPage` and knows one is up by `fundUp`. `EXPO_PUBLIC_MF_FUND=1` opens with the drawn fund's
   * already up.
   */
  const fundUp = useRef(opensFund);
  const openFundPage = useRef<((fund: MutualFund) => void) | null>(null);
  /**
   * The fund of the portfolio's whose investment details are pushed over this page, and the one still drawn
   * while its page leaves
   */
  const [openedHolding, setOpenedHolding] = useState<PortfolioHolding | null>(opensInvestment ? PORTFOLIO_HOLDINGS[2] : null);
  const [pushedHolding, setPushedHolding] = useState<PortfolioHolding | null>(openedHolding);
  /** The category whose page is pushed over this one, under the advisor's pill, and the one drawn while it leaves */
  const [openedCategory, setOpenedCategory] = useState<FundCategory | null>(opening ?? null);
  const [pushedCategory, setPushedCategory] = useState<FundCategory | null>(opening ?? null);
  /** A kind's page was what this page was opened for */
  const [cameForKind] = useState(opening !== undefined);
  /** Back from a kind's page: opened for this page alone, back leaves the mutual funds */
  const leaveCategory = () => {
    if (cameForKind && onLeave) onLeave();
    else setOpenedCategory(null);
  };

  /** The tab that is up */
  const [tab, setTab] = useState<FundsTab>(() => startsOn ?? (opensPortfolio || opensInvestment ? 'portfolio' : 'all'));
  // The app is told the tab that is up, to begin with and whenever it changes
  const onTabNow = useRef(onTab);
  onTabNow.current = onTab;
  useEffect(() => {
    onTabNow.current?.(tab);
  }, [tab]);

  /** Search is up over the page */
  const [searching, setSearching] = useState(false);
  /** The search field is in the bar or on its way there or back, and not in the page */
  const [flying, setFlying] = useState(false);
  /** What is typed into the search field */
  const [query, setQuery] = useState('');
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  /** How far the field has gone from its place at the top of the page, 0, into the bar's place for search, 1 */
  const sought = useSharedValue(0);
  /** How much of the screen the keyboard has, the navigation bar under it included; none while it is away */
  const [keyboard, setKeyboard] = useState(0);

  /** The stretch every list's returns are over (118:26105) */
  const [period, setPeriod] = useState<FundPeriod>('3Y');
  /** The choices of stretch are up */
  const [picking, setPicking] = useState(false);
  const pickingNow = useRef(false);
  const pickerOut = useRef(false);
  /** Where on the screen the column's words that were tapped were when they brought the choices up */
  const atX = useSharedValue(0);
  const atY = useSharedValue(0);
  const atWidth = useSharedValue(0);
  const atHeight = useSharedValue(0);
  /** How far the page had scrolled then: the choices stay with the words if the page moves under them */
  const atScroll = useSharedValue(0);
  const scrolled = useSharedValue(0);
  /**
   * How far the choices have come out from under the column's words (0 to 1), and how far they've grown from the
   * words' size to their own: each on its own spring, as a fund's card opens out
   */
  const pillMove = useSharedValue(0);
  const pillGrow = useSharedValue(0);

  const funds = lists();

  // MARK: Opening things

  const openCategory = (category: FundCategory | undefined) => {
    if (!category || openedCategory !== null) return;
    Haptics.tap();
    setPushedCategory(category);
    setOpenedCategory(category);
  };

  /** Opens a listed fund's page */
  const openFund = (fund: ListedFund) => {
    if (fundUp.current) return;
    Haptics.tap();
    input.current?.blur();
    openFundPage.current?.(listed(fund));
  };
  const openFundNow = useRef(openFund);
  openFundNow.current = openFund;
  /** One function for every row, so a list's rows are not drawn again each time the page is */
  const openRow = useRef<OpenFund>((fund) => openFundNow.current(fund)).current;

  // MARK: The stretch picker

  /** Brings the choices up from the column's words at `place`; they come out once they're there */
  const openPeriods: OpenPeriods = (place) => {
    if (pickingNow.current) return;
    Haptics.tap();
    const show = (left: number, top: number) => {
      pillMove.value = 0;
      pillGrow.value = 0;
      atX.value = place.x - left;
      atY.value = place.y - top;
      atWidth.value = place.width;
      atHeight.value = place.height;
      atScroll.value = scrolled.value;
      pickingNow.current = true;
      pickerOut.current = false;
      setPicking(true);
    };
    if (root.current) root.current.measureInWindow((left, top) => show(left, top));
    else show(0, 0);
  };
  useEffect(() => {
    if (!picking) return;
    pickerOut.current = true;
    animate(pillMove, 1, OPEN_MOVE);
    animate(pillGrow, 1, OPEN_GROW);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picking]);

  /** Sends the choices back under the column's words, and takes them away once they're there */
  const closePeriods = () => {
    if (!pickingNow.current || !pickerOut.current) return;
    pickerOut.current = false;
    animate(pillGrow, 0, CLOSE_GROW);
    animate(pillMove, 0, CLOSE_MOVE, () => {
      if (pickerOut.current) return;
      pickingNow.current = false;
      setPicking(false);
    });
  };
  const closePeriodsNow = useRef(closePeriods);
  closePeriodsNow.current = closePeriods;

  const pick = (picked: FundPeriod) => {
    Haptics.tap();
    setPeriod(picked);
    // A moment to see the pill land on it, and the choices go back
    setTimeout(() => closePeriodsNow.current(), 300);
  };

  /**
   * 118:26105: the choices of stretch, under the column's words that brought them up (over them where there's no
   * room under), their trailing end 10 from the screen's as the frame has it. They come out from under those
   * words: starting behind them at their size, moving out to their place and growing to their own size, and go
   * back the same way once one's picked.
   */
  const choices = useAnimatedStyle(() => {
    const top = atY.value - (scrolled.value - atScroll.value);
    const under = top + atHeight.value + 6;
    // Clear of the advisor's pill at the foot, over the tabs
    const fits = under - insets.top + 57 < size.height - insets.top - insets.bottom - 167;
    const rest = fits ? under : top - 6 - 57;
    // Behind the words: as wide as they are, its trailing end at theirs, its middle on theirs
    const small = Math.min(1, atWidth.value / 352);
    const grown = Math.min(Math.max(pillGrow.value, 0), 1);
    const behind = top + atHeight.value / 2 - 57 / 2;
    return {
      top: behind + (rest - behind) * pillMove.value,
      // Gap: 10 from the screen's trailing edge, no spacing token
      right: 10 + (size.width - (atX.value + atWidth.value) - 10) * (1 - pillMove.value),
      opacity: Math.min(1, grown / 0.3),
      transform: [{ scale: small + (1 - small) * pillGrow.value }],
    };
  });

  // MARK: Tabs

  /** Brings a tab's page up. "For you" has no page yet, and stays as it is. */
  const choose = (chosen: FundsTab) => {
    if (chosen === tab || chosen === 'forYou') return;
    Haptics.tabInner();
    closePeriods();
    setTab(chosen);
  };

  /**
   * The tabs are at the foot of the page, under the advisor's pill, while the page itself is up: a category's page
   * covers them, search puts them away, and the pill goes back down to its own place
   */
  const tabsUp = openedCategory === null && !searching;
  /** The tabs go while search is up, and come back as it goes */
  const navSeen = useSharedValue(searching ? 0 : 1);
  useEffect(() => {
    animate(navSeen, searching ? 0 : 1, SEARCH_SPRING);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searching]);
  const navLook = useAnimatedStyle(() => ({ opacity: Math.min(Math.max(navSeen.value, 0), 1) }));

  // The page under "All" keeps its place under the others, out of sight
  const pageShown = useSharedValue(tab === 'all' ? 1 : 0);
  const pageWas = useRef({ searching, tab });
  useEffect(() => {
    const motion: Motion = pageWas.current.searching !== searching ? SEARCH_SPRING : TAB_SLIDE;
    pageWas.current = { searching, tab };
    animate(pageShown, searching || tab !== 'all' ? 0 : 1, motion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searching, tab]);
  const pageLook = useAnimatedStyle(() => ({ opacity: Math.min(Math.max(pageShown.value, 0), 1) }));
  /**
   * The fade at the top of the page, under the others than "All" (whose page goes out under its search field by
   * itself), and not while search is up
   */
  const topFadeLook = useAnimatedStyle(() => ({ opacity: searching ? 0 : 1 - Math.min(Math.max(pageShown.value, 0), 1) }));

  // MARK: Search

  /** A tap on the page's search field: search comes up, and its field in the bar takes the keyboard */
  const beginSearch = () => {
    if (searching) return;
    Haptics.tap();
    closePeriods();
    setFlying(true);
    setSearching(true);
    animate(sought, 1, SEARCH_SPRING);
  };

  const endSearch = () => {
    if (!searching) return;
    Haptics.tap();
    input.current?.blur();
    Keyboard.dismiss();
    setSearching(false);
    setQuery('');
    animate(sought, 0, SEARCH_SPRING, (finished) => {
      if (finished) setFlying(false);
    });
  };

  // Its field in the bar takes the keyboard once it is there (it asks for it itself too, as it appears)
  useEffect(() => {
    if (!searching) return undefined;
    const soon = setTimeout(() => input.current?.focus(), 60);
    return () => clearTimeout(soon);
  }, [searching]);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      // Android gives the keyboard's height less the navigation bar it covers, so that goes back on
      setKeyboard(event.endCoordinates.height + insets.bottom);
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboard(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, [insets.bottom]);
  /** How much of the page as it is now is under the keyboard: none where the window has shrunk to make room */
  const covered = keyboard > 0 ? Math.max(0, (heightNow ?? size.height) - (size.height - keyboard)) : 0;

  // 437:7147: on the page the field is 57 tall, 15 from the screen's sides and 15 under the status bar.
  // 129:27419, 161:7838: while search is up it is 13 from the screen's edge and 11 under the status bar, and leaves
  // room after it for the round button
  const entryTop = insets.top + 15;
  const entryWidth = size.width - 30;
  const barTop = insets.top + 11;
  const barWidth = size.width - SpacingScale.spaceMdLg - 7 - 49.9 - SpacingScale.spaceMdLg;
  const flight = useAnimatedStyle(() => ({
    left: 15 + (SpacingScale.spaceMdLg - 15) * sought.value,
    top: entryTop + (barTop - entryTop) * sought.value,
    width: entryWidth + (barWidth - entryWidth) * sought.value,
  }));
  const inBar = useAnimatedStyle(() => ({ opacity: Math.min(Math.max(sought.value, 0), 1) }));
  const inPage = useAnimatedStyle(() => ({ opacity: 1 - Math.min(Math.max(sought.value, 0), 1) }));

  // MARK: Back

  // Android's own back takes away what was brought up last. A fund's page is `FundPush`'s to take away.
  const backNow = useRef<() => boolean>(() => false);
  backNow.current = () => {
    if (openedHolding !== null) {
      setOpenedHolding(null);
      return true;
    }
    if (fundUp.current) return false;
    if (pickingNow.current) {
      closePeriods();
      return true;
    }
    if (openedCategory !== null) {
      leaveCategory();
      return true;
    }
    if (searching) {
      endSearch();
      return true;
    }
    return false;
  };
  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => backNow.current());
    return () => handler.remove();
  }, []);

  const onScroll = useAnimatedScrollHandler((event) => {
    scrolled.value = event.contentOffset.y;
  });

  /** The ground of the page under every tab, and of search */
  const ground = MUTUAL_FUNDS_GROUND;
  const clear = hex(0xfdfefa, 0);

  const all = useMemo(() => ordered(funds.all, period), [funds, period]);
  const allLeader = all.length > 0 && returnedOver(all[0], period) !== undefined ? all[0].id : undefined;

  return (
    <View
      ref={root}
      collapsable={false}
      style={[styles.root, { backgroundColor: ground }]}
      onLayout={(event) => {
        const { height } = event.nativeEvent.layout;
        setHeightNow(height);
        setTall((before) => Math.max(before ?? 0, height));
      }}
    >
      {/* The advisor stays at the foot of the page; a fund's page is pushed over it, and the bar is carried across */}
      <PushedFund
        opens={openFundPage}
        up={fundUp}
        initial={opensFund ? kotak : null}
        size={size}
        footRise={tabsUp ? PILL_RISE : 100}
        footInset={tabsUp ? SpacingScale.spaceXl : undefined}
        footCarried={footCarried}
      >
        <View style={{ flex: 1 }}>
          {/* 437:7134: the ground of the page's top, under "All", behind the page and up under the status bar */}
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, pageLook]}>
            <FundsHomeHeroGround scroll={scrolled} top={insets.top} />
          </Animated.View>
          {/* The 1 keeps the page from running up under the status bar as it scrolls */}
          <View style={{ flex: 1, paddingTop: insets.top + 1 }}>
            <View style={{ flex: 1 }}>
              {/* The search field stays at the top: the page goes out under it, gone by the field's foot, whatever
                  ground is behind it there (the top's own moves with the page and is not cut) */}
              <MaskedView
                pointerEvents="box-none"
                style={StyleSheet.absoluteFill}
                maskElement={
                  <View style={{ flex: 1 }}>
                    <View style={{ height: 60 }} />
                    <LinearGradient colors={['rgba(0,0,0,0)', '#000000']} style={{ height: 22 }} />
                    <View style={{ flex: 1, backgroundColor: '#000000' }} />
                  </View>
                }
              >
              <Animated.ScrollView
                showsVerticalScrollIndicator={false}
                scrollEventThrottle={16}
                onScroll={onScroll}
                pointerEvents={searching || tab !== 'all' ? 'none' : 'auto'}
                importantForAccessibility={searching || tab !== 'all' ? 'no-hide-descendants' : 'auto'}
                style={[StyleSheet.absoluteFill, pageLook]}
                // Room to scroll the last card clear of the advisor's pill, and of the tabs under it
                contentContainerStyle={{ paddingBottom: SpacingScale.space10xl + SpacingScale.space6xl + insets.bottom }}
              >
                {/* 445:8118: the page's top, which took the place of "Mutual funds" over the search field
                    (129:27473). The search field (437:7147) is first, 15 under the status bar and 15 from the sides;
                    the field itself is in the bar over the page, where it stays as the page scrolls under it: this
                    is its room. Gap: 15 under the status bar, 1 of it the line over the page; no spacing token */}
                <View style={{ height: 57, marginTop: 14 }} />
                {/* 437:7137 …: the dial, what is said of it, and "Learn more", down to the foot of the top's ground,
                    24 under the pill. Gap: 23.2 under the search field and 24 under the pill, no spacing tokens */}
                <View style={{ marginTop: 23.2, marginBottom: 24 }}>
                  <FundsHomeHero />
                </View>
                {/* 597:20929 (which took the place of the row of category cards, 129:27438): "Categories", six to a
                    grid. Gap: 15 from the screen's sides, no spacing token */}
                <View style={{ paddingHorizontal: 15, marginTop: SpacingScale.spaceXl }}>
                  <CategoryGrid open={openCategory} />
                </View>
                {/* Gap: 32 under the categories, no spacing token */}
                <View style={{ paddingHorizontal: SpacingScale.spaceMdLg, marginTop: 32 }}>
                  <RankedCard funds={ordered(funds.ranked, period)} period={period} open={openRow} expand={() => openCategory(FundCategories.performingSmallCap)} />
                </View>
                {/* The sections after it are 47 apart. Gap: 17 from the screen's edges, no spacing token */}
                <View style={{ paddingHorizontal: 17, marginTop: SpacingScale.space6xl }}>
                  <List heading="Upcoming mid caps" funds={ordered(funds.midCaps, period)} period={period} open={openRow} pick={openPeriods} />
                </View>
                <View style={{ paddingHorizontal: 17, marginTop: SpacingScale.space6xl }}>
                  <List heading="New infrastructure funds" funds={ordered(funds.infrastructure, period)} period={period} open={openRow} pick={openPeriods} />
                </View>
                <View style={{ paddingHorizontal: 17, marginTop: SpacingScale.space6xl }}>
                  <CubeList funds={ordered(funds.rising, period)} period={period} open={openRow} pick={openPeriods} />
                </View>
                <View style={{ marginTop: SpacingScale.space6xl }}>
                  <Categories heading="Rising small cap funds" across={173} open={openCategory} />
                </View>
                <View style={{ marginTop: SpacingScale.space6xl }}>
                  <AllFunds funds={all} leader={allLeader} period={period} open={openRow} pick={openPeriods} openKind={(title) => openCategory(categoryNamed(title))} />
                </View>
              </Animated.ScrollView>
              </MaskedView>

              {/* 137:28193: the page under "Portfolio", over the one under "All", which keeps its place */}
              <Presence
                show={tab === 'portfolio'}
                enter={{ opacity: 0, motion: TAB_SLIDE }}
                exit={{ opacity: 0, motion: TAB_SLIDE }}
                style={StyleSheet.absoluteFill}
                pointerEvents="auto"
              >
                <MutualFundPortfolio
                  ground={MUTUAL_FUNDS_GROUND}
                  // Its last fund scrolls clear of the tabs under the advisor's pill
                  footRoom={SpacingScale.space6xl}
                  onOpen={(holding) => {
                    if (openedHolding !== null) return;
                    setPushedHolding(holding);
                    setOpenedHolding(holding);
                  }}
                />
              </Presence>

              <Presence
                show={searching}
                enter={{ opacity: 0, motion: SEARCH_SPRING }}
                exit={{ opacity: 0, motion: SEARCH_SPRING }}
                style={[StyleSheet.absoluteFill, { backgroundColor: MUTUAL_FUNDS_GROUND }]}
                pointerEvents="auto"
              >
                <Search query={query} period={period} covered={covered} bottom={insets.bottom} open={openRow} />
              </Presence>
            </View>
          </View>

          {/* No frame draws the page scrolled: the page fades out into its own ground as it goes up to where the bar
              is while search is up. (Search's card doesn't go up.) Not under "All", whose page goes out under its
              search field by itself */}
          <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[{ position: 'absolute', left: 0, right: 0, top: 0 }, topFadeLook]}>
            <View style={{ height: insets.top + 68, backgroundColor: ground }} />
            <LinearGradient colors={[ground, clear]} style={{ height: 20 }} />
          </Animated.View>

          {/* 161:7838: the bar at the top while search is up: the search field, come up from the page, at the leading
              edge, and after it a round button with a cross, which cancels the search and goes back to the page.
              Without search, under "All", it has the search field as the page has it (437:7147), which stays there
              as the page scrolls under it: the owner asked for it to stick. The frame 129:27419 has a round back
              button and the three tabs there, and the owner asked for the tabs at the foot of the page and for the
              button to go. The way back to the app is the home button beside the tabs. */}
          {!flying && (
            // 437:7147: the field as it is on the page, 15 from the screen's sides and 15 under the status bar. A
            // tap brings search up
            <Animated.View
              pointerEvents={tab === 'all' ? 'auto' : 'none'}
              importantForAccessibility={tab === 'all' ? 'auto' : 'no-hide-descendants'}
              style={[{ position: 'absolute', left: 15, top: entryTop, width: entryWidth, height: 57 }, pageLook]}
            >
              <Pressable onPress={beginSearch} accessibilityRole="search" accessibilityLabel="Search mutual funds" style={{ flex: 1 }}>
                <SearchEntry />
              </Pressable>
            </Animated.View>
          )}
          {flying && (
            <Animated.View style={[{ position: 'absolute', height: 57 }, flight]}>
              {/* 437:7147: the field as it is on the page, which goes as it rises */}
              <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, inPage]}>
                <SearchEntry />
              </Animated.View>
              {/* 101:18267: the search field, 57 tall. A tap anywhere in the field is a tap on what is typed.
                  Gap: 18.3 inside the field, no spacing token */}
              <Animated.View pointerEvents={searching ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, inBar]}>
                <Pressable
                  onPress={() => input.current?.focus()}
                  accessible={false}
                  style={[
                    {
                      flex: 1, flexDirection: 'row', paddingLeft: 18.3, paddingRight: SpacingScale.spaceXs,
                      borderRadius: 28.5, backgroundColor: ColorScale.surfaceWidget,
                    },
                    barShadow,
                  ]}
                >
                  <FundSearchField prompt="SEARCH MID CAP" text={query} onChangeText={setQuery} inputRef={input} autoFocus />
                  <View
                    pointerEvents="none"
                    style={[StyleSheet.absoluteFill, { borderRadius: 28.5, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]}
                  />
                </Pressable>
              </Animated.View>
            </Animated.View>
          )}
          {/* 161:7839: the cross, on a round button 49.9 × 49 with Shadow/2.
              Gap: 7 from the field to the button, no spacing token */}
          <Presence
            show={searching}
            enter={{ opacity: 0, scale: 0.6, motion: SEARCH_SPRING }}
            exit={{ opacity: 0, scale: 0.6, motion: SEARCH_SPRING }}
            style={{ position: 'absolute', right: SpacingScale.spaceMdLg, top: barTop + (57 - 49) / 2, width: 49.9, height: 49 }}
            pointerEvents="auto"
          >
            <Pressable
              onPress={endSearch}
              accessibilityRole="button"
              accessibilityLabel="Cancel search"
              style={[{ flex: 1, borderRadius: 24.5, backgroundColor: ColorScale.surfaceWidget }, dsShadow('shadow2')]}
            >
              <Img name="MFExploreClose" width={49.9} height={49} />
              <View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, { borderRadius: 24.5, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]}
              />
            </Pressable>
          </Presence>

          {/* 118:26105: the choices of stretch. A tap anywhere else puts them away too. */}
          {picking && (
            <View style={StyleSheet.absoluteFill}>
              <Pressable onPress={closePeriods} accessibilityRole="button" accessibilityLabel="Close" style={StyleSheet.absoluteFill} />
              <Animated.View style={[{ position: 'absolute', transformOrigin: 'right center' }, choices]}>
                <FundPeriodPicker chosen={period} onPick={pick} />
              </Animated.View>
            </View>
          )}

          {/* 47:6970: the page fades into a pale wash behind the pill, 125 up from the foot of the screen, and as much
              further up as the tabs put the pill */}
          <LinearGradient
            pointerEvents="none"
            colors={[hex(0xf3f6f3, 0), footWash]}
            style={{ position: 'absolute', left: 0, right: 0, top: size.height - 172, height: 172 }}
          />

          {/* The three tabs, at the foot of the page under the advisor's pill, where they were in a row beside the
              back button (129:27424): the app's own bar of tabs (`FloatingTabBar`), 21 in from the screen's sides
              and its foot. They go while search is up. Before them, apart from them, is a round button as tall as
              the bar with a house on it, which goes back to the app's homepage (`FundsFootNav`). While the foot is
              carried between this page and the app's tabs, they go and come back at once. */}
          <View
            pointerEvents={searching || footCarried ? 'none' : 'box-none'}
            importantForAccessibility={searching ? 'no-hide-descendants' : 'auto'}
            style={{
              position: 'absolute', left: SpacingScale.spaceXl, right: SpacingScale.spaceXl,
              top: size.height - tabBarBottom(insets.bottom) - TAB_BAR_HEIGHT, opacity: footCarried ? 0 : 1,
            }}
          >
            <Animated.View style={navLook}>
              <FundsFootNav tab={tab} choose={choose} onHome={onHome} />
            </Animated.View>
          </View>

          {/* iOS push: a category's page comes in from the trailing edge, over this one and under the advisor's
              pill, which stays where it is. Its funds open their pages as the homepage's do. */}
          <Presence
            show={openedCategory !== null}
            enter={{ x: size.width, motion: PUSH }}
            exit={{ x: size.width, motion: PUSH }}
            onGone={() => setPushedCategory(null)}
            style={StyleSheet.absoluteFill}
            pointerEvents="auto"
          >
            {pushedCategory && (
              <MutualFundCategory
                // Another kind's page takes this one's place, from its top
                key={pushedCategory.id}
                category={pushedCategory}
                onOpen={(fund) => {
                  if (fundUp.current) return;
                  Haptics.tap();
                  openFundPage.current?.(listed(fund));
                }}
                onKind={(kind) => {
                  Haptics.tap();
                  setPushedCategory(kind);
                  setOpenedCategory(kind);
                }}
                onBack={leaveCategory}
              />
            )}
          </Presence>
        </View>
      </PushedFund>

      {/* 232:18617: what is held of a fund of the portfolio's, pushed in over the page and its foot, with a foot
          of its own */}
      <Presence
        show={openedHolding !== null}
        enter={{ x: size.width, motion: PUSH }}
        exit={{ x: size.width, motion: PUSH }}
        onGone={() => setPushedHolding(null)}
        style={StyleSheet.absoluteFill}
        pointerEvents="auto"
      >
        {pushedHolding && <MutualFundInvestment holding={pushedHolding} onBack={() => setOpenedHolding(null)} />}
      </Presence>
    </View>
  );
}

// MARK: The top of the page

/**
 * 437:7147 (129:28190 before it): the search field as it is in the page, 57 tall: the glass and "SEARCH MID CAP". A tap brings search
 * up, and the field goes up into the bar.
 */
/**
 * `FundPush` with the fund it pushes kept here, under the page and not in it: opening a fund's page or taking it
 * back draws this again and leaves the page itself, which is given whole as `children`, as it is.
 */
function PushedFund({ opens, up, initial, children, ...push }: Omit<FundPushProps, 'fund' | 'onBack'> & {
  /** Given the way to open a fund's page */
  opens: React.RefObject<((fund: MutualFund) => void) | null>;
  /** Kept at whether a fund's page is up */
  up: React.RefObject<boolean>;
  /** The fund whose page is up from the start, if any */
  initial: MutualFund | null;
}) {
  const [fund, setFund] = useState<MutualFund | null>(initial);
  useEffect(() => {
    opens.current = (next) => {
      if (up.current) return;
      up.current = true;
      setFund(next);
    };
    return () => {
      opens.current = null;
    };
  }, [opens, up]);
  return (
    <FundPush
      fund={fund}
      onBack={() => {
        up.current = false;
        setFund(null);
      }}
      {...push}
    >
      {children}
    </FundPush>
  );
}

function SearchEntry() {
  return (
    <View
      style={[
        {
          flex: 1, height: 57, flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceMd,
          // Gap: 18 inside the field, no spacing token
          paddingLeft: 18, borderRadius: 28.5, backgroundColor: ColorScale.surfaceWidget,
        },
        fieldShadow,
      ]}
    >
      <Img name="MFHome2Search" />
      {/* Gap: Md 15/21 at 5% tracking, in capitals, has no text style */}
      <GapText family="walsheim" medium size={15} lineHeight={21} trackingPercent={5} color={promptInk} numberOfLines={1}>SEARCH MID CAP</GapText>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: 28.5, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]}
      />
    </View>
  );
}

// MARK: Search

/**
 * Search, over the page and under the top bar (161:7836): the funds in the widget card, as "All mutual funds" has
 * them. With nothing typed it is every fund in the list: the page's own eight first, as the frame draws them, then
 * the rest, the better return first. With something typed it is the funds the list finds for it, best first. The
 * card keeps its place under the top bar and the funds scroll inside it (`FundSearchCard`); a drag on them puts
 * the keyboard away.
 */
function Search({ query, period, covered, bottom, open }: {
  query: string;
  period: FundPeriod;
  /** How much of the page's foot is under the keyboard */
  covered: number;
  /** The navigation bar's height */
  bottom: number;
  open: OpenFund;
}) {
  const typed = query.trim();
  const found = useMemo(() => {
    const funds = lists();
    return typed.length === 0 ? [...ordered(funds.all, period), ...funds.others] : MutualFundCatalogue.search(typed, 50);
  }, [typed, period]);
  // (the frame's "Highest 3Y return" is on the first of them all; among the funds found it isn't said)
  const leader = typed.length === 0 && found.length > 0 && returnedOver(found[0], period) !== undefined ? found[0].id : undefined;

  if (found.length === 0) {
    // No frame draws this.
    // Gap: 17 from the screen's edges and 30 under the top bar, no spacing tokens
    return (
      <View style={{ paddingHorizontal: 17, paddingTop: 93 }}>
        <Title>No funds found</Title>
        {/* Gap: P4 on the 21 pt line this file gives it (the token's line is 23) */}
        <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentTertiary} style={{ marginTop: SpacingScale.spaceMd }}>
          {`Nothing in the list of active funds matches “${typed}”. Try a fund house, or a kind such as small cap or liquid.`}
        </GapText>
      </View>
    );
  }
  return (
    // 161:8639. Gap: the card starts 87 under the status bar, 20 under the field; no spacing token
    <View style={{ flex: 1, paddingHorizontal: SpacingScale.spaceMdLg, paddingTop: 86 }}>
      <FundSearchCard funds={found} leader={leader} period={period} covered={covered} bottom={bottom} open={open} />
    </View>
  );
}

/**
 * Search's card of funds on the explore page (161:8639): the widget card, in the room it's given, with the funds
 * scrolling inside it. It keeps its place and its rounded top as they go up under it. A few funds, and it is only
 * as tall as they are; more than there's room for, and it runs on past the foot of that room, as the frame has it
 * run off the foot of the screen, the last of them scrolling clear of the advisor's pill.
 *
 * Its funds are 41 apart, each with its return to two decimals; `leader` is the one that says it has returned most
 * over the chosen stretch. Only the funds in sight, and a few either side, are drawn.
 */
function FundSearchCard({ funds, leader, period, covered, bottom, open }: {
  funds: ListedFund[];
  leader: number | undefined;
  period: FundPeriod;
  covered: number;
  bottom: number;
  open: OpenFund;
}) {
  /** How tall the room under the bar is, and how tall the funds are */
  const [room, setRoom] = useState(0);
  const [funded, setFunded] = useState<number | null>(null);
  const reach = Math.max(0, room - covered);
  const fits = funded !== null && funded < reach;
  // Room to scroll the last fund clear of the advisor's pill
  const clearing = fits ? 0 : SpacingScale.space10xl + bottom;
  const clearingDrawn = useRef(clearing);
  clearingDrawn.current = clearing;
  return (
    <View style={{ flex: 1 }} onLayout={(event) => setRoom(event.nativeEvent.layout.height)}>
      {room > 0 && (
        // 24 past the foot: its lower corners are never seen
        <View style={[{ maxHeight: reach + 24, borderRadius: RadiusTokens.radius23, backgroundColor: ColorScale.surfaceWidget }, dsShadow('shadow1')]}>
          <View style={{ flexShrink: 1, borderRadius: RadiusTokens.radius23, overflow: 'hidden' }}>
            <FlatList
              data={funds}
              keyExtractor={(fund) => `${fund.id}${fund.regular ? 'R' : ''}`}
              renderItem={({ item }) => (
                <ListedFundRow
                  fund={item} over={period} decimals={2} onOpen={open}
                  badge={item.id === leader ? `Highest ${period} return` : undefined}
                />
              )}
              // Gap: 41 between the rows, no spacing token
              ItemSeparatorComponent={Apart}
              showsVerticalScrollIndicator={false}
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
              initialNumToRender={8}
              maxToRenderPerBatch={12}
              windowSize={7}
              onContentSizeChange={(_, height) => setFunded(height - clearingDrawn.current)}
              style={{ flexGrow: 0 }}
              // Gap: 17 inside the card, 24 over the first fund and 28 under the last, no spacing tokens
              contentContainerStyle={{ paddingHorizontal: 17, paddingTop: 24, paddingBottom: 28 + clearing }}
            />
          </View>
        </View>
      )}
    </View>
  );
}

function Apart() {
  return <View style={{ height: 41 }} />;
}

// MARK: Lists

/** A list's title (57:8326). Gap: H4 on the 29 pt line this file gives it (the token's line is 35) */
function Title({ children }: { children: string }) {
  return (
    <GapText family="walsheim" medium size={23} lineHeight={29} color={ColorScale.contentPrimary} numberOfLines={1} accessibilityRole="header">
      {children}
    </GapText>
  );
}

/** 57:8325: "Performing small caps", ranked, in a tinted card with a soft shadow and a white card inside it */
function RankedCard({ funds, period, open, expand }: { funds: ListedFund[]; period: FundPeriod; open: OpenFund; expand: () => void }) {
  return (
    // The tint is see-through, and its shadow must not show through it: the shadow is cast by a white card under
    // the tint, which on the white page looks the same as the tint alone.
    // Gap: 17 above and below and 22 under the title, no spacing tokens
    <View style={[{ paddingVertical: 17, gap: 22, borderRadius: RadiusTokens.radius23, backgroundColor: ColorScale.surfaceWidget }, rankedShadow]}>
      <LinearGradient pointerEvents="none" colors={[rankedTop, rankedFoot]} style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius23 }]} />
      {/* Gap: 17 inside the card, no spacing token */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 17 }}>
        {/* Gap: 1 between the two lines, no spacing token */}
        <View style={{ flex: 1, gap: 1 }}>
          {/* Gap: Rg 15/21 in accent-lavender/500 has no text style or content token */}
          <GapText family="walsheim" size={15} lineHeight={21} color={rankedInk} numberOfLines={1}>Ranked by performance</GapText>
          <Title>Performing small caps</Title>
        </View>
        {/* 57:8377: the expand button, 35 across; its tap target is 44 across */}
        <Pressable
          onPress={expand}
          hitSlop={4.5}
          accessibilityRole="button"
          accessibilityLabel="See all performing small caps"
          style={{ width: 35, height: 35, borderRadius: 17.5, alignItems: 'center', justifyContent: 'center', backgroundColor: ColorScale.surfaceWidget }}
        >
          <Img name="MFHome2Expand" />
        </Pressable>
      </View>
      {/* Gap: 17 inside the white card and 37 between the rows, no spacing tokens */}
      <View
        style={{
          marginHorizontal: SpacingScale.spaceMdLg, padding: 17, gap: 37,
          borderRadius: RadiusTokens.radius15, backgroundColor: ColorScale.surfaceWidget,
        }}
      >
        {funds.map((fund) => <ListedFundRow key={fund.id} fund={fund} over={period} onOpen={open} />)}
      </View>
    </View>
  );
}

/** 57:8429: a title over three funds. Gap: 17 under the title, no spacing token */
function List({ heading, funds, period, open, pick }: { heading: string; funds: ListedFund[]; period: FundPeriod; open: OpenFund; pick: OpenPeriods }) {
  return (
    <View style={{ gap: 17 }}>
      <Title>{heading}</Title>
      <Listed funds={funds} period={period} open={open} pick={pick} />
    </View>
  );
}

/** The column names, then the funds 15 under them, 29 apart; a tap on a fund opens its page (57:8328) */
function Listed({ funds, period, open, pick }: { funds: ListedFund[]; period: FundPeriod; open: OpenFund; pick: OpenPeriods }) {
  return (
    <View style={{ gap: SpacingScale.spaceLg }}>
      <FundColumns period={period} onPick={pick} />
      <View style={{ gap: SpacingScale.space3xl }}>
        {funds.map((fund) => <ListedFundRow key={fund.id} fund={fund} over={period} onOpen={open} />)}
      </View>
    </View>
  );
}

/** 57:8659: the cube, a title and a line about it, then three funds */
function CubeList({ funds, period, open, pick }: { funds: ListedFund[]; period: FundPeriod; open: OpenFund; pick: OpenPeriods }) {
  return (
    // Gap: 17 under the heading, no spacing token
    <View style={{ gap: 17 }}>
      {/* Gap: 17 from the picture to the words, no spacing token */}
      <View style={{ height: 68, flexDirection: 'row', alignItems: 'flex-start', gap: 17, paddingRight: SpacingScale.spaceLg }}>
        {/* 47:7266: the cube, 59.23 × 57.21 here. Gap: the picture sits 3.67 down, no spacing token */}
        <Img name="TopicCubeGreen" width={59.23} height={57.21} style={{ marginTop: 3.67 }} />
        {/* Gap: 3 under the title, no spacing token */}
        <View style={{ flex: 1, gap: 3 }}>
          <DsText variant="h5" numberOfLines={1} accessibilityRole="header">Rising small cap funds</DsText>
          {/* Gap: P5 on the 19 pt line this file gives it (the token's line is 21) */}
          <GapText family="walsheim" size={13} lineHeight={19} color={ColorScale.contentTertiary} numberOfLines={2}>
            Symbol the soaring bird formed from geometric shapes and fluid arcs, expressing
          </GapText>
        </View>
      </View>
      <Listed funds={funds} period={period} open={open} pick={pick} />
    </View>
  );
}

// MARK: All mutual funds

/**
 * 118:26436: "All mutual funds": the kinds of fund as chips, running off the trailing edge (a tap opens that
 * kind's page; the last is written as the frame writes it), then "FUND" and the returns' stretch over the funds in
 * the widget card, as a category's page lists them: returns to two decimals, and the first marked as the highest
 */
function AllFunds({ funds, leader, period, open, pick, openKind }: {
  funds: ListedFund[];
  leader: number | undefined;
  period: FundPeriod;
  open: OpenFund;
  pick: OpenPeriods;
  openKind: (title: string) => void;
}) {
  return (
    <View>
      {/* Gap: 17 from the screen's edge, no spacing token */}
      <View style={{ paddingLeft: 17 }}>
        <Title>All mutual funds</Title>
      </View>
      <View style={{ marginTop: SpacingScale.spaceMdLg }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          // The chips' shadows reach past the row
          style={{ marginVertical: -REACH }}
          contentContainerStyle={{ paddingHorizontal: SpacingScale.spaceMdLg, paddingVertical: REACH, gap: SpacingScale.spaceMd }}
        >
          {FUND_KINDS.map((kind) => (
            <FundKindChip
              key={kind.title}
              title={kind.title === 'Technology' ? 'Technologi' : kind.title}
              orb={kind.orb}
              label={kind.title}
              onPress={() => openKind(kind.title)}
            />
          ))}
        </ScrollView>
      </View>
      {/* Gap: 17 from the screen's edges, no spacing token */}
      <View style={{ paddingHorizontal: 17, marginTop: SpacingScale.spaceLg }}>
        <FundColumns period={period} onPick={pick} />
      </View>
      {/* 118:26439: funds in the widget card with its designed shadow, 41 apart.
          Gap: 17 inside the card, 24 over the first fund and 28 under the last, no spacing tokens */}
      <View
        style={[
          {
            marginHorizontal: SpacingScale.spaceMdLg, marginTop: SpacingScale.spaceLg, gap: 41, paddingHorizontal: 17, paddingTop: 24, paddingBottom: 28,
            borderRadius: RadiusTokens.radius23, backgroundColor: ColorScale.surfaceWidget,
          },
          dsShadow('shadow1'),
        ]}
      >
        {funds.map((fund) => (
          <ListedFundRow key={fund.id} fund={fund} over={period} decimals={2} badge={fund.id === leader ? `Highest ${period} return` : undefined} onOpen={open} />
        ))}
      </View>
    </View>
  );
}

// MARK: Categories

/**
 * 118:26173, 118:26210: a title over a row of cards, running off the trailing edge: "Mutual funds" at the top of
 * the page, its cards 168 across, and "Rising small cap funds" further down, its cards 173
 */
function Categories({ heading, across, open }: { heading: string; across: number; open: (category: FundCategory | undefined) => void }) {
  return (
    <View style={{ gap: SpacingScale.space2xl }}>
      {/* H3 on the 35 pt line the frame gives it (the token's line is 39).
          Gap: 17 from the screen's edge, no spacing token */}
      <View style={{ height: 35, justifyContent: 'center', paddingLeft: 17 }}>
        <DsText variant="h3" numberOfLines={1} accessibilityRole="header">{heading}</DsText>
      </View>
      <CategoryCards across={across} open={open} />
    </View>
  );
}

/** 129:27438: the row of category cards on its own, as it is under the search field at the top of the page */
function CategoryCards({ across, open }: { across: number; open: (category: FundCategory | undefined) => void }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // Gap: 17 from the screen's edges, no spacing token
      contentContainerStyle={{ paddingHorizontal: 17, gap: SpacingScale.spaceMdLg }}
    >
      {CATEGORIES.map((category, index) => (
        // 47:7227. Gap: #FEFEFE with a 1 pt edge in the frame; here the white widget surface with the hairline
        <Pressable
          key={index}
          onPress={() => open(category ? categoryNamed(category.title) : undefined)}
          disabled={category === null}
          accessible={category !== null}
          accessibilityRole={category ? 'button' : undefined}
          accessibilityLabel={category?.title}
          importantForAccessibility={category === null ? 'no-hide-descendants' : 'auto'}
          style={{ width: across, height: 173, borderRadius: RadiusTokens.radius23, backgroundColor: ColorScale.surfaceWidget, overflow: 'hidden' }}
        >
          {category && (
            <>
              {/* Gap: P3 in the unbound #212121; here in the primary content colour */}
              <At x={17} y={17}>
                <DsText variant="p3" numberOfLines={1}>{category.title}</DsText>
              </At>
              <At x={17} y={category.artTop}>
                <Img name={category.art} />
              </At>
            </>
          )}
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius23, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]}
          />
        </Pressable>
      ))}
    </ScrollView>
  );
}

/**
 * 597:20929: "Categories" over a grid of six, three to a row, 13 apart across and 15 down: a white tile 109 tall
 * with a fine edge, its drawing at the top and its name under it. Each opens its kind's page; "View all" opens
 * every fund in the list
 */
const GRID_CATEGORIES: { title: string; art: ImageName; across: number }[] = [
  { title: 'Equity funds', art: 'MFExploreCatEquity', across: 40.997 }, { title: 'Debt funds', art: 'MFExploreCatDebt', across: 52.879 },
  { title: 'Hybrid funds', art: 'MFExploreCatHybrid', across: 56.755 }, { title: 'Index funds', art: 'MFExploreCatIndex', across: 62.177 },
  { title: 'ELSS', art: 'MFExploreCatELSS', across: 47.349 }, { title: 'View all', art: 'MFExploreCatAll', across: 53.003 },
];

function CategoryGrid({ open }: { open: (category: FundCategory | undefined) => void }) {
  return (
    <View>
      {/* 541:10712. Gap: Outfit Medium 23/29 in the frame, which the app does not have; GT Walsheim Medium 23/29
          here (H4's line is 35). The title is 2 further in than the tiles, no spacing token */}
      <GapText family="walsheim" medium size={23} lineHeight={29} color={ColorScale.contentPrimary} numberOfLines={1} accessibilityRole="header" style={{ marginLeft: 2 }}>
        Categories
      </GapText>
      {/* Gap: the tiles start 48 down, 19 under the title; 13 across and 15 down between the tiles; no spacing
          tokens */}
      <View style={{ marginTop: 19, gap: 15 }}>
        {[0, 1].map((row) => (
          <View key={row} style={{ flexDirection: 'row', gap: 13 }}>
            {GRID_CATEGORIES.slice(row * 3, row * 3 + 3).map((category) => (
              <CategoryTile key={category.title} category={category} open={open} />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

/** 541:9743: a tile. Gap: #FEFEFE in the frame; the widget surface here */
function CategoryTile({ category, open }: { category: (typeof GRID_CATEGORIES)[number]; open: (category: FundCategory | undefined) => void }) {
  return (
    <Pressable
      onPress={() => open(categoryNamed(category.title))}
      accessibilityRole="button"
      accessibilityLabel={category.title}
      style={{
        flex: 1, height: 109, alignItems: 'center', justifyContent: 'space-between',
        paddingTop: SpacingScale.spaceXs, paddingBottom: SpacingScale.spaceXs,
        borderRadius: RadiusTokens.radius15, backgroundColor: ColorScale.surfaceWidget,
      }}
    >
      <View style={{ width: category.across, height: 54, alignItems: 'center', justifyContent: 'center' }}>
        <Img name={category.art} />
      </View>
      {/* Gap: P4 on its 21 pt line (the token's line is 23), in the unbound #212121; the frame's is in Outfit */}
      <GapText family="walsheim" size={15} lineHeight={21} color={titleInk} numberOfLines={1}>{category.title}</GapText>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius15, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
