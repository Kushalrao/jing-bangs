import { Canvas, Oval, Group } from '@shopify/react-native-skia';
import { LinearGradient } from 'expo-linear-gradient';
import React, { startTransition, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler, Image, Pressable, ScrollView, StyleProp, StyleSheet, TextProps, useWindowDimensions, View, ViewStyle,
} from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { SharedValue, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { EdgeInsets, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AgentFace, animate, BorderTokens, ColorScale, Curves, DsText, easeOut, footLift, GapText, Haptics, hex, ImageName, images, Img, Motion, Presence,
  RadiusTokens, shadow, ShadowToken, SpacingScale, spring, springConfig, Swap,
} from '../ds';
import { FigmaText } from '../onboarding/gestures/FigmaText';
import {
  AdvisorBar, AdvisorComposer, advisoryCard, Askable, fundCard, FundSection, SwipeShield, useAskAbout, WidgetGestures,
} from './AdvisorBar';
import {
  capSplitOf, chargeLinesOf, chargesOf, chartsFor, companiesIn, directPlan, fact, fundId, FundRanking, kotak, logoOf,
  MutualFund, navOf, Period, ratingOf, sectorArt, shortName,
} from './data';
import {
  FundHoldingsMap, FundMinimums, FundPictureCard, FundPie, FundSwitchAdvice, FundYourInvestment, ScreenRect,
} from './MutualFundCards';
import { FundGain, FundGrowthChart } from './MutualFundGrowthChart';
import { FundHouseCard } from './MutualFundHouse';
import { FundDial, FundRankBadge } from './MutualFundRankBadge';
import { FundRankReview, FundRankSheet } from './MutualFundRankSheet';
import { RegularFundTitle } from './MutualFundRegular';
import { FundResearch } from './MutualFundResearch';
import { FundRatingDots, FundRatingMark, toneFor, TONES } from './MutualFundRow';
import { FundSwitchPlan } from './MutualFundSwitchPlan';
import { dsShadow, FundHouseLogo, titleInk } from './parts';

/**
 * A mutual fund's page, in the two ways the file `sub7vIn6sMBlHb4SIWHyek` draws it (`FundLayout`). (iOS
 * `MutualFundDetail.swift`.)
 *
 * "iPhone 14 Plus - 551" (101:15915) is the newer, and what opens. The fund house's logo and name and the fund's
 * name stand in the middle at the top, over the fund's rank and score on a dial (`FundRankBadge`) and a row of two
 * small tabs ("Market · Research"). Under "Market" (541:10823) come the advisor's two cards ("Switch your fund",
 * `FundSwitchAdvice`, and "Your investment", `FundYourInvestment`), a card with the fund's return beside what funds
 * of its kind return on average, its NAV over three years, the periods and its facts in two columns, then Holdings
 * as a map, the split by company size and by sector as rings, the minimum investments, Fund charges, Fund managers,
 * the fund house (`FundHouseCard`) and, the screen's whole width, "Fund rank and review" (`FundRankReview`). Under
 * "Research" is the article on the fund (`FundResearch`), and the dial is tilted back and taken apart.
 *
 * "iPhone 14 Plus - 550" (101:15002) is kept behind `EXPO_PUBLIC_MF_FUND_V2=1` (iOS `-mfFundV2`). The fund's NAV
 * over a month is on the sunken ground, then a white sheet opens with the fund's return as a tab, then its house,
 * its name, its Decade rating and the "Market · For you · View research" row, and carries Fund basics and the
 * same four cards. Under them the rating is written again, large, over a card the frame leaves empty.
 *
 * Both have a round back button at the top, and "Ask advisor" and "Start SIP" side by side at the foot.
 *
 * The page is drawn for one fund, `kotak`, and shows any other the same way. It opens from a fund on a mutual
 * funds homepage or a category's page, or straight away with `EXPO_PUBLIC_MF_FUND=1`; the back button, or a drag
 * from the leading edge, takes it back. `EXPO_PUBLIC_MF_RESEARCH=1` (iOS `-mfResearch`) opens it on "Research".
 *
 * The dial is the fund's rank among its like and its score: a drag round its outer part turns through the funds
 * this one is ranked among, and the page shows the one turned to, its house and name sliding in from the side its
 * rank comes from. A tap on the dial opens "Fund rank & review" out of it (`FundRankSheet`), the dial carried up
 * into the sheet.
 *
 * The chart (`FundGrowthChart`) can be read with a finger, by a drag across it, and its periods choose how far
 * back it goes.
 *
 * The cards are widgets, as the app's other pages' are:
 * - A tap on the chart, on Holdings or on Sector exposure opens the card out, from where it is, into a pop-up
 *   over the page: the chart taller with the period's figures, every holding (101:17152), or the sectors with the
 *   companies in them. A tap outside the pop-up, or a drag down on its title, closes it back into the card.
 * - A tap on "Switch your fund" opens "Switch fund plan" (`FundSwitchPlan`), its two funds' rows carried over to it.
 * - A hold on a card lifts it out of the page with questions about it, and a swipe to the right sends it to the
 *   advisor's composer, which comes out of "Ask advisor" (`AdvisorComposer`, `Askable`). A tap on "Ask advisor"
 *   opens the composer too.
 *
 * Once the fund's name has scrolled away, and under "Research", the bar at the top carries it (105:19390): the back
 * button grows, and a pill beside it has the house's logo and name over the fund's name. On the card's page the
 * tabs stay under that bar from where they reach it (105:18624), and a tap chooses one.
 *
 * A fund's Regular plan (188:13171, reached from search) is the same page with the plan in its name, "Regular"
 * painted red once the page is in, and a card out of that word on what the plan costs, with a pill that pushes the
 * Direct plan's page in over this one (`RegularFundTitle`, `FundPush`). Only the card's page draws it.
 *
 * Where iOS puts the system's thinnest material (behind the foot's wash, the pop-up's and the rank sheet's cover,
 * and the stuck tabs), the page here is veiled, not blurred: a backdrop blur needs a native module.
 */
export type MutualFundDetailProps = {
  /** The fund the page is for */
  fund?: MutualFund;
  /** Which of the two drawn pages this is */
  layout?: FundLayout;
  /**
   * Draws the foot's pills itself. A homepage that pushes the page carries them across from its own bar
   * (`FundPush`), and the page then draws only the wash behind them.
   */
  ownsFoot?: boolean;
  /** How far the page has been dragged back, as a share of its width, while it is being dragged */
  onPull?: (share: number) => void;
  /** "View Direct Fund" on a Regular plan's page (188:13572): opens the same fund's Direct plan */
  onDirect?: (fund: MutualFund) => void;
  /** Takes the page away (the back button, or a drag in from the leading edge) */
  onBack?: () => void;
  /**
   * The page has covered the whole of itself (a pop-up, or the advisor's composer), or no longer has, so that a
   * foot bar carried over it gives way (iOS `FundFootCoveredKey`)
   */
  onCovered?: (covered: boolean) => void;
};

/**
 * Which of the two drawn pages a fund's page is: 101:15002, the chart on the page's ground and the rest on a
 * white sheet; or 101:15915, the fund's logo, name and rating at the top and the chart in a card with the fund's
 * facts
 */
export type FundLayout = 'sheet' | 'card';

/** The newer is what opens; `EXPO_PUBLIC_MF_FUND_V2=1` opens the one before it */
const CHOSEN: FundLayout = process.env.EXPO_PUBLIC_MF_FUND_V2 === '1' ? 'sheet' : 'card';

const upInk = hex(0x00a800); // Gap: utility-green/500 has no semantic token
const chargeInk = hex(0xb47e00); // Gap: accent-yellow/500 has no semantic token
const footTop = hex(0xf8f8f5, 0.4); // Gap: #F8F8F5 40%, the top of the foot's wash, is unbound
const footWash = hex(0xf3f6f3); // Gap: #F3F6F3, the foot's wash, is unbound
const factRule = hex(0xd2cecc); // Gap: #D2CECC, the rules in Fund basics, is unbound
const valueInk = 'rgba(0,0,0,0.56)'; // Gap: black 56%, a fact's value, is unbound
const houseInk = 'rgba(0,0,0,0.5)'; // Gap: black 50%, the fund house's name, is unbound
const holdingInk = hex(0x74527b); // Gap: accent-lavender/700 has no semantic token
// Gap: 0 4 50 at 8%, the back button's shadow and the bar's pill's: Shadow/1's shape at a stronger tint
const backShadow = shadow(0.08, 50, 4);
// Gap: 0 2.24 27.2 at 7%, the chosen tab's shadow, is not a Shadow style
const tabShadow = shadow(0.07, 27.2, 2.243);

// The pop-up's springs are the foot's, which are the chat's: it travels a little ahead of its size, which goes just
// past and settles; closing is tighter
const OPEN_MOVE = spring(0.5, 0.78);
const OPEN_GROW = spring(0.58, 0.7);
const CLOSE_MOVE = spring(0.42, 0.84);
const CLOSE_GROW = spring(0.46, 0.76);
const PUSH = spring(0.45, 0.92);
// "Fund rank & review" rising from the foot of the screen and going back down to it, as a sheet does: no give
const SHEET_RISE = spring(0.5, 0.92);
const SHEET_FALL = spring(0.42, 0.95);
/**
 * A tap lifts the dial off the page, a tenth larger, before it comes down to its size in the sheet (the owner's, not
 * a frame's): up at once under the finger, the rest of the way as the sheet sets off, then down with a little give
 */
const DIAL_LIFTED = 1.1;
const DIAL_LIFT = easeOut(0.16);
const DIAL_LIFT_REST = { duration: 110, easing: Curves.easeOut };
const DIAL_LAND = springConfig(0.5, 0.8);
const STICK = spring(0.35, 0.85);
/** How far a row's shadows are let reach past it: a sideways scroller clips what it holds on Android */
const REACH = 60;

type Size = { width: number; height: number };
type Box = { x: number; y: number; width: number; height: number };
/** The cards that open out into a pop-up */
type PopSection = 'growth' | 'holdings' | 'sectors';
type Fact = { label: string; value: string };

/** A share of the fund as the frame writes it: "6.42%" */
const shareOf = (value: number) => `${value.toFixed(2)}%`;

function unit(value: number) {
  'worklet';
  return Math.min(1, Math.max(0, value));
}

/** A value that follows what it is told to be, with a motion (state changed inside SwiftUI's `withAnimation`) */
function useFollowing(target: number, motion: Motion): SharedValue<number> {
  const value = useSharedValue(target);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    animate(value, target, motion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return value;
}

export function MutualFundDetail({
  fund = kotak, layout = CHOSEN, ownsFoot = true, onPull, onDirect, onBack = () => {}, onCovered,
}: MutualFundDetailProps) {
  const window = useWindowDimensions();
  /** The screen's height as first laid out: the keyboard may shorten the window, and nothing here moves for it */
  const [tall, setTall] = useState<number | null>(null);
  const size = { width: window.width, height: tall ?? window.height };
  /** How far the page has been dragged back */
  const pulled = useSharedValue(0);
  /** The advisor's composer is up */
  const [composing, setComposing] = useState(false);
  const dragged = useAnimatedStyle(() => ({ transform: [{ translateX: pulled.value }] }));

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, dragged]}
      onLayout={(event) => {
        const { height } = event.nativeEvent.layout;
        setTall((before) => Math.max(before ?? 0, height));
      }}
    >
      {/* The advisor's composer comes out of "Ask advisor", 104 above the foot of the screen, and a held card is
          lifted over everything */}
      <AdvisorComposer size={size} pillRise={104} onComposing={setComposing}>
        <FundPage
          fund={fund} layout={layout} ownsFoot={ownsFoot} onPull={onPull} onDirect={onDirect} onBack={onBack}
          onCovered={onCovered} size={size} pulled={pulled} composing={composing}
        />
      </AdvisorComposer>
    </Animated.View>
  );
}

type FundPageProps = Required<Pick<MutualFundDetailProps, 'fund' | 'layout' | 'ownsFoot' | 'onBack'>>
  & Pick<MutualFundDetailProps, 'onPull' | 'onDirect' | 'onCovered'>
  & { size: Size; pulled: SharedValue<number>; composing: boolean };

/** A tab chosen: the dial, the page's ground and what is round the dial go to that tab's together */
const TAB_CHANGE = spring(0.6, 0.86);
/** Words that one tab has and another has not: quickly gone, and in a little after the dial has started */
const WORDS_IN = easeOut(0.32, 0.18);
const WORDS_OUT = easeOut(0.14);
/** The dial turned to another fund: its house and name change over with this */
const TURN = spring(0.64, 0.8);
/** The cards under "Market" coming in, once they have been made after the page's top */
const CARDS_IN = easeOut(0.22);
/** How far a name travels as it comes in or goes out */
const TURN_TRAVEL = 84;
/** `EXPO_PUBLIC_MF_RESEARCH=1` (iOS `-mfResearch`) opens the page on "Research" */
const OPENS_ON_RESEARCH = process.env.EXPO_PUBLIC_MF_RESEARCH === '1';
/** The dial's own 200 across, in its room 364 across (iOS `FundRankBadge.side`, `FundRankBadge.across`) */
const DIAL_SIDE = 200;

/** What of the dial is shown: whole under "Market", tilted back and taken apart under "Research" (454:10400) */
type Showing = 'rank' | 'score' | 'parts';

/** A value that goes to 1 or 0 as words come in or go out (`WORDS_IN`, `WORDS_OUT`) */
function useWords(shown: boolean): SharedValue<number> {
  const value = useSharedValue(shown ? 1 : 0);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    animate(value, shown ? 1 : 0, shown ? WORDS_IN : WORDS_OUT);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);
  return value;
}

function FundPage({
  fund: opened, layout, ownsFoot, onPull, onDirect, onBack, onCovered, size, pulled, composing,
}: FundPageProps) {
  const insets = useSafeAreaInsets();
  const ask = useAskAbout();
  /**
   * The fund the dial at the top has been turned to (`FundRankBadge`), which the page then shows in place of the
   * one it was opened for: the dial stays as it is, and everything else is that fund's
   */
  const [turned, setTurned] = useState<MutualFund | null>(null);
  /** The fund the page shows */
  const fund = turned ?? opened;
  /**
   * The fund the cards under the tabs show: the same, a moment later. The dial, the name over it and the bar change
   * with the turn; the cards, which are most of the page's work, follow as soon as there is time, so that the dial
   * is not kept waiting for them at every rank it is turned past. (On iOS they change in the one pass.)
   */
  const cardsFund = useDeferredValue(fund);
  /**
   * The cards under "Market" are drawn once the page itself is up: its top comes in at the tap, and the cards, which
   * are two thirds of the page's work, are made while it does and fade in as soon as they are. (On iOS the page comes
   * in whole.)
   */
  const [cardsIn, setCardsIn] = useState(false);
  useEffect(() => {
    startTransition(() => setCardsIn(true));
  }, []);
  /** The funds the dial turns through: the ones the opened fund is ranked among */
  const ranking = FundRanking.of(opened);
  /**
   * Which way the dial was last turned: -1 to a better fund, one higher in the ranks, and 1 to a worse one. The
   * name goes the way the rank does on the wheel: turned to a worse fund, clockwise, that fund's name comes in from
   * the leading side as the one it takes the place of goes out to the trailing side; and a better fund's the other
   * way
   */
  const [turnWay, setTurnWay] = useState(1);
  /** The chart is being read */
  const [reading, setReading] = useState(false);
  /** The period the chart shows: the frame of the sheet draws the first, and the frame of the card the fourth */
  const [period, setPeriod] = useState<Period>(layout === 'sheet' ? '1M' : '3Y');
  /** The card that is opened out into its pop-up, or on its way there or back, and where it was on the page */
  const [popUp, setPopUp] = useState<{ section: PopSection; from: Box } | null>(null);
  /** How far the pop-up has travelled from the card's place, 0, to its own, 1, and how far it has changed size */
  const popMove = useSharedValue(0);
  const popGrow = useSharedValue(0);
  const closing = useRef(false);
  /** The cards that open out, to find where they are on the page when they do */
  const cards = useRef<Partial<Record<PopSection, React.ComponentRef<typeof View> | null>>>({});
  const page = useRef<React.ComponentRef<typeof View>>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  /** The fund's name has scrolled away, and the bar at the top carries it */
  const [stuck, setStuck] = useState(false);
  /** Which of the card page's two tabs is chosen: "Market" or "Research" */
  const [picked, setPicked] = useState(OPENS_ON_RESEARCH ? 1 : 0);
  /** The tabs have scrolled up to the bar, and stay under it */
  const [tabsStuck, setTabsStuck] = useState(false);
  /** How far down the page the tabs are */
  const tabsTop = useRef<number | null>(null);
  /**
   * "Fund rank & review" is up, risen from the foot of the screen under the dial (`FundRankSheet`), or on its way
   * there or back: where the dial's own 200 was on the page when it opened
   */
  const [rankSheet, setRankSheet] = useState<Box | null>(null);
  /** How far the sheet has risen, 0 under the foot of the screen to 1 in its place, and the dial over it with it */
  const sheetMove = useSharedValue(0);
  /** The dial's size, the page's own and the one over the sheet alike: 1 on the page, lifted at a tap, the sheet's */
  const sheetGrow = useSharedValue(1);
  const sheetClosing = useRef(false);
  /** Whether it is up, for what the cards call: they are not made again as it comes and goes */
  const rankSheetUp = useRef(false);
  rankSheetUp.current = rankSheet !== null;
  /** The dial's room on the page, for the sheet to open out of */
  const dial = useRef<React.ComponentRef<typeof View>>(null);
  /**
   * "Switch fund plan" is up (`FundSwitchPlan`), or on its way there or back: where the advice's two rows, which it
   * carries over, were on screen when it was opened
   */
  const [switchPlan, setSwitchPlan] = useState<{ sell: ScreenRect; buy: ScreenRect } | null>(null);
  /** How far the two rows have travelled to their places on that page, and how far they have grown, as a pop-up's */
  const switchMove = useSharedValue(0);
  const switchGrow = useSharedValue(0);
  const switchClosing = useRef(false);
  /** Each period's curve, for the figures under the pop-up's chart */
  const charts = useMemo(() => chartsFor(cardsFund), [cardsFund]);
  // The chart is drawn 364 across, the frame's card; on a narrower screen it is drawn smaller to fit its card
  const fit = Math.min(1, (size.width - 2 * SpacingScale.spaceMdLg) / 364);

  /** How the dial at the top is shown, which goes by the tab */
  const showing: Showing = layout === 'card' && picked === 1 ? 'parts' : 'rank';
  /**
   * The bar at the top carries the fund's name: once the name has scrolled away, and under "Research", whose frame
   * has the name there and not on the page
   */
  const barred = stuck || showing !== 'rank';
  const stuckBy = useFollowing(barred ? 1 : 0, STICK);
  // What is round the dial goes to the tab's together with it
  const dialTop = useFollowing(showing === 'rank' ? 192 : 105, TAB_CHANGE);
  const saidTall = useFollowing(showing === 'rank' ? 23 : 150, TAB_CHANGE);
  const tabsGap = useFollowing(showing === 'rank' ? 50 : 22, TAB_CHANGE);
  const glow = useFollowing(showing === 'rank' ? 0 : 1, TAB_CHANGE);
  const marketWords = useWords(showing === 'rank');
  const researchWords = useWords(showing !== 'rank');

  // The foot's pills go while a pop-up or a sheet is over the page, or the composer is up
  const covered = popUp !== null || rankSheet !== null || switchPlan !== null || composing;
  const coveredRef = useRef(onCovered);
  coveredRef.current = onCovered;
  useEffect(() => {
    coveredRef.current?.(covered);
  }, [covered]);
  useEffect(() => () => coveredRef.current?.(false), []);

  const back = () => {
    Haptics.tap();
    onBack();
  };

  /** The dial turned to the fund at `rank` */
  const turn = (rank: number) => {
    const next = ranking.fundAt(rank);
    if (!next) return;
    // The way is set first, so that the name going out has it too; the fund follows at once
    setTurnWay(rank < ranking.rank(fund) ? -1 : 1);
    setTurned(sameAs(next, opened) ? null : next);
  };

  // MARK: Pop-ups

  const open = (section: PopSection) => {
    if (popUp !== null || rankSheetUp.current || ask.held !== null) return;
    const card = cards.current[section];
    if (!card || !page.current) return;
    Haptics.tap();
    // The pop-up starts in the card's place and sets off once it is there (`PopUpLayer`)
    page.current.measureInWindow((pageX, pageY) => {
      card.measureInWindow((x, y, width, height) => {
        closing.current = false;
        popMove.value = 0;
        popGrow.value = 0;
        setPopUp({ section, from: { x: x - pageX, y: y - pageY, width, height } });
      });
    });
  };

  const closePopUp = () => {
    if (popUp === null || closing.current) return;
    closing.current = true;
    Haptics.tap();
    animate(popMove, 0, CLOSE_MOVE);
    animate(popGrow, 0, CLOSE_GROW, (finished) => {
      if (finished) setPopUp(null);
    });
  };

  // MARK: Fund rank & review

  /** A tap on the dial: "Fund rank & review" rises from the foot of the screen, under the dial */
  const openRankSheet = () => {
    if (rankSheet !== null || popUp !== null || showing !== 'rank' || !dial.current || !page.current) return;
    Haptics.tap();
    const room = dial.current;
    page.current.measureInWindow((pageX, pageY) => {
      room.measureInWindow((x, y, width) => {
        sheetClosing.current = false;
        sheetMove.value = 0;
        // The dial's own 200, in the middle of its room and 9 into it, is where the dial over the sheet starts
        setRankSheet({ x: x - pageX + (width - DIAL_SIDE) / 2, y: y - pageY + 9, width: DIAL_SIDE, height: DIAL_SIDE });
        // Lifted under the finger at once, on the page, measured first as it lay: the sheet is a moment in coming
        animate(sheetGrow, DIAL_LIFTED, DIAL_LIFT);
      });
    });
  };

  /**
   * The sheet is there, under the foot of the screen, with the dial over the page's: they set off. Started from the
   * sheet's own first pass, not from the tap: a spring begun before the sheet was drawn was part gone, or all of it,
   * by the time there was anything to see.
   */
  const riseRankSheet = () => {
    if (sheetClosing.current) return;
    animate(sheetMove, 1, SHEET_RISE);
    // What is left of the lift, then down to its size in the sheet as it gets there
    sheetGrow.value = withSequence(withTiming(DIAL_LIFTED, DIAL_LIFT_REST), withSpring(FundRankSheet.dialScale, DIAL_LAND));
  };

  const closeRankSheet = () => {
    if (rankSheet === null || sheetClosing.current) return;
    sheetClosing.current = true;
    Haptics.tap();
    animate(sheetMove, 0, SHEET_FALL);
    animate(sheetGrow, 1, SHEET_FALL, (finished) => {
      if (finished) setRankSheet(null);
    });
  };

  // MARK: Switch fund plan

  /** "View switch details": the page opens with the two rows in their places, and they set off once it is there */
  const openSwitchPlan = (sell: ScreenRect, buy: ScreenRect) => {
    if (switchPlan !== null || popUp !== null || rankSheet !== null) return;
    switchClosing.current = false;
    switchMove.value = 0;
    switchGrow.value = 0;
    setSwitchPlan({ sell, buy });
    animate(switchMove, 1, OPEN_MOVE);
    animate(switchGrow, 1, OPEN_GROW);
  };

  /** Back: the two cards go back into their rows, and the page goes once they are there */
  const closeSwitchPlan = () => {
    if (switchPlan === null || switchClosing.current) return;
    switchClosing.current = true;
    animate(switchMove, 0, CLOSE_MOVE);
    animate(switchGrow, 0, CLOSE_GROW, (finished) => {
      if (finished) setSwitchPlan(null);
    });
  };

  // Android's own back closes a pop-up, the rank sheet or "Switch fund plan" before it takes the page
  const closeRef = useRef({ closePopUp, closeRankSheet, closeSwitchPlan });
  closeRef.current = { closePopUp, closeRankSheet, closeSwitchPlan };
  const over = popUp !== null ? 'popUp' : rankSheet !== null ? 'rankSheet' : switchPlan !== null ? 'switchPlan' : null;
  useEffect(() => {
    if (over === null) return undefined;
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (over === 'popUp') closeRef.current.closePopUp();
      else if (over === 'rankSheet') closeRef.current.closeRankSheet();
      else closeRef.current.closeSwitchPlan();
      return true;
    });
    return () => handler.remove();
  }, [over]);

  // MARK: The cards

  const chart = (look: 'sheet' | 'card' | 'popUp', held = false) => (
    <ChartBox fund={cardsFund} look={look} fit={fit} period={period} onPeriod={held ? () => {} : setPeriod} onReading={held ? undefined : setReading} />
  );
  /** What is in the card's page's chart card: the chart, then the facts, then the date they are of */
  const growthBody = (held = false) => (
    // Gap: 19 under the last line, no spacing token
    <View style={{ alignItems: 'center', paddingBottom: 19 }}>
      {chart('card', held)}
      {/* Gap: the facts start 17 under the chart's 310, no spacing token */}
      <View style={{ alignSelf: 'stretch', marginTop: 17 }}>
        <Columns all={cardsFund.facts} leading={3} />
      </View>
      {/* 541:11322: Lb2 in the tertiary ink. Gap: 19 under the facts, no spacing token */}
      <View style={{ alignSelf: 'stretch', height: 17, justifyContent: 'center', paddingLeft: SpacingScale.spaceLg, marginTop: 19 }}>
        <DsText variant="lb2" color="contentTertiary" numberOfLines={1}>Details as of 23 Nov 2025</DsText>
      </View>
    </View>
  );

  /** The few words under a picture card's title. The frame has the same for all three, as written */
  const pictureWords = 'What the fund holds hybrid fund here in simple paragraph';
  /** 541:11943: "Holdings", with the fund's holdings as a map at its trailing side. A tap opens them all out */
  const holdingsCard = <FundPictureCard title="Holdings" words={pictureWords} trailing={17} picture={<FundHoldingsMap holdings={cardsFund.holdings} />} />;
  /** 541:12093: "Sector exposure", a ring of the fund's five largest sectors. A tap opens them all out */
  const sectorsCard = (
    <FundPictureCard title="Sector exposure" words={pictureWords} trailing={35} picture={<FundPie shares={cardsFund.sectors.slice(0, 5).map((each) => each.share)} />} />
  );
  /**
   * 541:12061: "Market cap split", a ring of the fund's split by company size. The frame writes "₹4.82L" over
   * "Total value" in the ring's middle, as its ring does where nothing else is given it: kept as written
   */
  const capSplit = capSplitOf(cardsFund);
  const capSplitCard = (
    <View accessible accessibilityLabel={`Market cap split: ${capSplit.map((each) => `${each.name} ${Math.trunc(each.share)} percent`).join(', ')}`}>
      <FundPictureCard
        title="Market cap split" words={pictureWords} trailing={40}
        picture={<FundPie shares={capSplit.map((each) => each.share)} centre={{ figure: '₹4.82L', under: 'Total value' }} />}
      />
    </View>
  );

  const holdings = <Boxed title="Fund holdings"><LargestHoldings fund={cardsFund} /></Boxed>;
  const sectors = <Boxed title="Sectors exposure"><LargestSectors fund={cardsFund} /></Boxed>;

  /**
   * One of the page's cards on its own, as it rests on the page: for a copy of it lifted over the page. The chart
   * is on the period the page is showing.
   */
  const section = (which: FundSection): React.ReactNode => {
    switch (which) {
      case 'growth':
        return layout === 'card'
          ? <Surface>{growthBody(true)}</Surface>
          : <View style={{ backgroundColor: ColorScale.surfaceSunken1 }}>{chart('sheet', true)}</View>;
      case 'basics': return <Basics fund={cardsFund} />;
      case 'holdings': return layout === 'card' ? holdingsCard : holdings;
      case 'sectors': return layout === 'card' ? sectorsCard : sectors;
      case 'charges': return layout === 'card' ? <ChargeLines fund={cardsFund} /> : <Charges fund={cardsFund} />;
      case 'managers': return <Managers fund={cardsFund} />;
    }
  };

  /** A card of the page as a widget: a hold lifts it out with questions, and a swipe to the right sends it to the advisor */
  const asking = (which: FundSection, card: React.ReactNode, style?: StyleProp<ViewStyle>) => (
    <Askable
      context={fundCard(cardsFund, which, () => section(which))}
      radius={which === 'growth' && layout === 'sheet' ? 0 : RadiusTokens.radius23}
      style={style ?? { alignSelf: 'stretch' }}
    >
      {card}
    </Askable>
  );

  /**
   * A card that opens out into a pop-up when it is tapped, and is a widget besides. It is left empty while its
   * pop-up is up, which has grown out of it. What is in the card keeps its own taps (the chart's periods). A
   * finger lifted after a hold is not a tap: the card is then held, lifted out of the page, and the tap is let go.
   */
  const opening = (which: PopSection, card: React.ReactNode, style?: StyleProp<ViewStyle>) => asking(
    which,
    <Pressable
      onPress={() => open(which)}
      accessibilityRole="button"
      accessibilityHint={`Opens ${POP_TITLES[which].toLowerCase()}`}
    >
      <View
        ref={(view) => {
          cards.current[which] = view;
        }}
        collapsable={false}
        style={{ opacity: popUp?.section === which ? 0 : 1 }}
      >
        {card}
      </View>
    </Pressable>,
    style,
  );

  /** What the card holds on the page, which the pop-up starts as */
  const compact = (which: PopSection): React.ReactNode => {
    switch (which) {
      case 'holdings': return layout === 'card' ? holdingsCard : <BoxedBody title="Fund holdings"><LargestHoldings fund={cardsFund} /></BoxedBody>;
      case 'sectors': return layout === 'card' ? sectorsCard : <BoxedBody title="Sectors exposure"><LargestSectors fund={cardsFund} /></BoxedBody>;
      case 'growth': return layout === 'card' ? growthBody(true) : chart('sheet', true);
    }
  };

  /** What the pop-up holds once it is open */
  const expanded = (which: PopSection): React.ReactNode => {
    switch (which) {
      case 'holdings': return <AllHoldings fund={cardsFund} onClose={closePopUp} />;
      case 'sectors': return <AllSectors fund={cardsFund} onClose={closePopUp} />;
      case 'growth':
        return (
          // The chart's pop-up, in the manner of the holdings': the chart, taller, and under it what the NAV has
          // done over the period it shows. No frame draws it.
          <PopUpBody title="Fund performance" onClose={closePopUp}>
            {/* Gap: 17 under the chart, as in the card; no spacing token */}
            <View style={{ alignItems: 'center', gap: 17 }}>
              {chart('popUp')}
              <Columns all={spread(cardsFund, period, charts[period].series)} leading={2} />
            </View>
          </PopUpBody>
        );
    }
  };

  // MARK: The page's two layouts

  const rating = ratingOf(fund);

  /** 101:15020: the white sheet, rounded at the top, that carries the rest of the page */
  const sheet = (
    <View
      style={[
        // Gap: the frame throws the sheet's shadow upward (0 −4 48.5 at 7%); Shadow/2 is near it, thrown down.
        // Gap: 43 under the last card, no spacing token
        {
          alignSelf: 'stretch', paddingBottom: 43, backgroundColor: ColorScale.surfaceWidget,
          borderTopLeftRadius: RadiusTokens.radius27, borderTopRightRadius: RadiusTokens.radius27,
        },
        dsShadow('shadow2'),
      ]}
    >
      {/* 101:15353: the return, in the middle of the 50 pt at the top of the sheet */}
      <View style={{ height: 50, alignItems: 'center', justifyContent: 'center' }}>
        <FundGain fund={fund} />
      </View>
      <RowRule />
      {/* Gap: 17 inside the sheet; the name is 332 across in the frame's 390, 41 short of the edge; no spacing tokens */}
      <View style={{ paddingLeft: 17, paddingRight: 41 }}>
        {/* 101:15333: the fund house's logo on its tile, and its name in capitals.
            Gap: 20 under the tab's rule, no spacing token */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceSm, marginTop: 20 }}>
          <FundHouseLogo name={logoOf(fund)} side={23} house={fund.house} />
          {/* Gap: Md 17/23 at 5% tracking, in capitals, has no text style */}
          <GapText family="walsheim" medium size={17} lineHeight={23} trackingPercent={5} color={houseInk} numberOfLines={1} style={{ flexShrink: 1 }}>
            {fund.house.toUpperCase()}
          </GapText>
        </View>
        {/* 101:15021: the fund's name. Gap: GT Walsheim Md 35/43 has no text style */}
        <GapText
          family="walsheim" medium size={35} lineHeight={43} color={ColorScale.contentPrimary}
          accessibilityRole="header" accessibilityLabel={fund.name} style={{ marginTop: SpacingScale.spaceMd }}
        >
          {fund.title}
        </GapText>
        {/* Gap: 17 under the name, no spacing token */}
        <View style={{ marginTop: 17, alignItems: 'flex-start' }}>
          <Rated rating={rating} />
        </View>
      </View>
      {/* Gap: 38 under the rating, no spacing token */}
      <View style={{ marginTop: 38 }}>
        <Views />
      </View>
      {/* Gap: 23 between the cards and 30 under the row, no spacing tokens */}
      <View style={{ paddingHorizontal: SpacingScale.spaceMdLg, marginTop: 30, gap: 23 }}>
        {asking('basics', <Basics fund={fund} />)}
        {opening('holdings', holdings)}
        {opening('sectors', sectors)}
        {asking('charges', <Charges fund={fund} />)}
        {asking('managers', <Managers fund={fund} />)}
      </View>
      {/* Gap: 119 under the last card, no spacing token */}
      <View style={{ marginTop: 119 }}>
        <Verdict rating={rating} />
      </View>
      {/* 101:15220: the card under the rating, which the frame leaves empty.
          Gap: 27 under the rating's line, no spacing token */}
      <Surface
        fill={ColorScale.surfaceBase} border={ColorScale.borderSubtle}
        style={{ marginHorizontal: SpacingScale.spaceMdLg, marginTop: 27 }}
      >
        <View importantForAccessibility="no-hide-descendants" style={{ height: 321 }} />
      </Surface>
    </View>
  );

  const rank = ranking.rank(fund);
  const score = ranking.score(fund);

  /**
   * What is under "Market": 541:10823's cards, 23 apart, in the frame's order. It took away the calculator and the
   * rating written large, which no frame had given a place among them
   */
  const market = useMemo(() => (!cardsIn ? null : (
    // Gap: 23 between the cards and 28 under the row, no spacing tokens
    <Presence show animateOnMount enter={{ opacity: 0, motion: CARDS_IN }} style={{ alignSelf: 'stretch', gap: 23, marginTop: 28 }}>
      {/* The advisor's two cards are widgets too: held to lift them out with questions, swiped right to send them to
          her. A tap on the first opens "Switch fund plan"; no frame draws what the second opens */}
      <Askable context={advisoryCard('switchAdvice', () => <FundSwitchAdvice />)} radius={RadiusTokens.radius27} style={{ alignSelf: 'stretch' }}>
        <FundSwitchAdvice carried={switchPlan !== null} onDetails={openSwitchPlan} />
      </Askable>
      <Askable context={advisoryCard('yourInvestment', () => <FundYourInvestment />)} radius={RadiusTokens.radius23} style={{ alignSelf: 'stretch' }}>
        <FundYourInvestment />
      </Askable>
      {/* 541:11300: the card with the return beside the average, the chart, the periods and, under them, the
          fund's facts in two columns */}
      {opening('growth', <Surface>{growthBody()}</Surface>)}
      {opening('holdings', holdingsCard)}
      {capSplitCard}
      {opening('sectors', sectorsCard)}
      <FundMinimums sip={fact(cardsFund, 'Min SIP')} />
      {asking('charges', <ChargeLines fund={cardsFund} />)}
      {asking('managers', <Managers fund={cardsFund} />)}
      <FundHouseCard house={cardsFund.house} logo={logoOf(cardsFund)} />
      {/* 541:14860: what the page ends with, the screen's whole width. "View research" has no frame for what it
          opens: here it goes to the page's "Research", at its top */}
      <View style={{ marginHorizontal: -SpacingScale.spaceMdLg }}>
        <FundRankReview
          rank={ranking.rank(cardsFund)} among={ranking.among} score={ranking.score(cardsFund)}
          onResearch={() => {
            Haptics.tap();
            setPicked(1);
            scroll.current?.scrollTo({ y: 0, animated: true });
          }}
        />
      </View>
    </Presence>
    // Made again only when what the cards show changes, so that a turn of the dial, which changes the fund over them
    // first, leaves them as they are until their own fund follows. What they call (`open`, `openSwitchPlan`,
    // `section`) reads only these.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  )), [cardsIn, cardsFund, ranking, layout, period, fit, popUp, switchPlan, ask.held]);

  const placed = useAnimatedStyle(() => ({ marginTop: dialTop.value }));
  // The page's own dial is the one seen until the dial over the sheet sets off, and again the moment that one is
  // back in its place: the two change over in the frame they are drawn in, on the UI thread, with nothing between
  // Its size is the lifted dial's too, so that a tap lifts it here before the other takes over, at the same size
  const lifted = useAnimatedStyle(() => ({ opacity: sheetMove.value > 0.001 ? 0 : 1, transform: [{ scale: sheetGrow.value }] }));
  const saidRoom = useAnimatedStyle(() => ({ height: saidTall.value }));
  const tabsRoom = useAnimatedStyle(() => ({ marginTop: tabsGap.value }));
  const namedSeen = useAnimatedStyle(() => ({ opacity: marketWords.value, filter: [{ blur: 8 * (1 - marketWords.value) }] }));
  const byAdvisory = useAnimatedStyle(() => ({ opacity: marketWords.value }));
  const researchSaid = useAnimatedStyle(() => ({ opacity: researchWords.value, filter: [{ blur: 8 * (1 - researchWords.value) }] }));

  /**
   * 101:15915: the house and the fund's name over the dial, the tabs, and under them what the tab chosen has: the
   * cards under "Market", or the article under "Research"
   */
  const cardPage = (
    <View style={{ paddingHorizontal: SpacingScale.spaceMdLg, alignItems: 'center' }}>
      {/* The dial held is a little larger, and over what is under it on the page */}
      <View style={{ alignSelf: 'stretch', alignItems: 'center', zIndex: 1 }}>
        {/* 433:5154 (which took the place of the badge of discs, 379:19118): the fund's rank and score on a dial,
            drawn in code. It ripples in as the page comes in (`FundRankBadge`). Its outer part is the rank and its
            ring the score: a drag round the outer part turns through the funds this one is ranked among, and the
            page shows the one turned to. Under "Research" it is tilted back and taken apart, 106 under the status
            bar (454:10528). While the sheet is up the dial is in it, and not here.
            Gap: the dial is 22 under the name, and 106 under the status bar apart (1 of it the line over the page);
            no spacing token */}
        <Animated.View ref={dial} collapsable={false} style={[{ transformOrigin: ['50%', 9 + DIAL_SIDE / 2, 0] }, placed, lifted]}>
          <FundRankBadge
            rank={String(rank)} score={score} ranks={ranking.count} showing={showing}
            onTap={openRankSheet} onTurn={turn}
          />
        </Animated.View>
        {/* The house and the name are on the page under "Market" only: the bar has them otherwise. Gone before the
            dial is over where it was, and back once the dial is clear of it. The Regular plan's card reaches over
            what is under the name */}
        <Animated.View
          pointerEvents={showing === 'rank' ? 'box-none' : 'none'}
          importantForAccessibility={showing === 'rank' ? 'auto' : 'no-hide-descendants'}
          style={[{ position: 'absolute', left: 0, right: 0, top: 0, zIndex: 1 }, namedSeen]}
        >
          <Named fund={fund} way={turnWay} onDirect={onDirect} />
        </Animated.View>
      </View>
      {/* What is written under the dial. Under "Market", "by advisory" (433:5162) straight under it. Under
          "Research" (454:10437), the fund's SIP returns over two lines, 11 under the dial taken apart, and "by
          advisory" small under that. The frame draws one state, and what is said is its own, the same for every
          fund. Under "Research", 161 from the words' top to the tabs' (494:8396) */}
      <Animated.View style={[{ alignSelf: 'stretch', alignItems: 'center' }, saidRoom]}>
        {/* 433:5162. Gap: Merriweather Medium 19/23 in the frame, which the app does not have; Reckless Medium 19/23
            here, which has no text style. The one goes before the other comes */}
        <Animated.View importantForAccessibility={showing === 'rank' ? 'auto' : 'no-hide-descendants'} style={[{ position: 'absolute', top: 0 }, byAdvisory]}>
          <GapText family="reckless" medium size={19} lineHeight={23} color={ColorScale.contentPrimary} numberOfLines={1}>by advisory</GapText>
        </Animated.View>
        {/* Gap: 7 from what is said to "by advisory", and 11 under the dial apart; no spacing tokens */}
        <Animated.View
          accessible={showing !== 'rank'}
          importantForAccessibility={showing === 'rank' ? 'no-hide-descendants' : 'auto'}
          style={[{ position: 'absolute', top: 11, alignItems: 'center', gap: 7 }, researchSaid]}
        >
          {/* 454:10344, 494:8435. Gap: Merriweather Regular 25/33 in the frame, which the app does not have; Reckless
              Regular 25/33 here, which has no text style. Reckless is the narrower, so the lines are broken where
              the frame's break */}
          <View style={{ width: 329 + 2, height: 66 }}>
            <GapText family="reckless" size={25} lineHeight={33} color={ColorScale.contentPrimary} align="center">
              {'10 Year SIP until 2026 -\n+16.34% SIP returns a year'}
            </GapText>
          </View>
          {/* 454:10314, 494:8434. Gap: Merriweather Medium 13/23 in the frame; Reckless Medium 13/23 here, which has
              no text style */}
          <GapText family="reckless" medium size={13} lineHeight={23} color={ColorScale.contentQuaternary} numberOfLines={1}>by advisory</GapText>
          <Presence show={showing === 'parts'} enter={{ opacity: 0, motion: TAB_CHANGE }} exit={{ opacity: 0, motion: TAB_CHANGE }}>
            {/* 593:20815, 593:20816: where the figures are from, 14 under "by advisory".
                Gap: 34 between the two, and 14 under "by advisory", 7 of it the column's; no spacing tokens */}
            <View style={{ flexDirection: 'row', gap: 34, marginTop: 7 }}>
              {/* Gap: Rg 17/25, P3's face and line */}
              <DsText variant="p3" color="contentPrimary" numberOfLines={1}>Verified data source</DsText>
              <DsText variant="p3" color="contentPrimary" numberOfLines={1}>PPFAC Factsheet</DsText>
            </View>
          </Presence>
        </Animated.View>
      </Animated.View>
      {/* The tabs stay under the bar from where they reach it, 74 under the status bar: this row goes, and the one
          over the page takes its place. Gap: 50 under "by advisory", and 22 under it apart; no spacing token */}
      <Animated.View
        onLayout={(event) => {
          tabsTop.current = event.nativeEvent.layout.y;
        }}
        importantForAccessibility={tabsStuck ? 'no-hide-descendants' : 'auto'}
        style={[{ opacity: tabsStuck ? 0 : 1 }, tabsRoom]}
      >
        <Tabs picked={picked} onPick={setPicked} />
      </Animated.View>
      <View style={{ alignSelf: 'stretch' }}>
        <Crossfade id={picked === 1 ? 'research' : 'market'} motion={TAB_CHANGE}>
          {picked === 1 ? (
            // 541:11332: what is under "Research", 36 under the row and 368 across, 2 wider each side than the
            // page's cards. The same for every fund, for now.
            // Gap: the article is 368 across, 2 wider each side than the cards, and 36 under the row; no spacing tokens
            <View style={{ marginHorizontal: -2, marginTop: 36 }}>
              <FundResearch />
            </View>
          ) : market}
        </Crossfade>
      </View>
    </View>
  );

  // A drag in from the leading edge takes the page back, as a pushed page goes. The gesture is made once and
  // reads what it calls from here, so a render while a finger is down leaves it be.
  const latest = useRef({ onPull, back, width: size.width });
  latest.current = { onPull, back, width: size.width };
  const edge = usePanGesture(
    useMemo(
      () => ({
        runOnJS: true,
        minDistance: 8,
        onUpdate: (event: { translationX: number }) => {
          const along = Math.max(0, event.translationX);
          pulled.value = along;
          latest.current.onPull?.(Math.min(along / Math.max(latest.current.width, 1), 1));
        },
        onDeactivate: (event: { translationX: number; velocityX: number }) => {
          // SwiftUI's predicted end is a quarter of a second's travel on
          if (event.translationX > 110 || event.translationX + event.velocityX * 0.25 > 260) {
            latest.current.back();
          } else {
            animate(pulled, 0, spring(0.35, 0.9));
            latest.current.onPull?.(0);
          }
        },
      }),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [],
    ),
  );

  return (
    // The cards are not held or swiped through a pop-up or the rank sheet
    <WidgetGestures suspended={popUp !== null || rankSheet !== null}>
      <View ref={page} collapsable={false} style={StyleSheet.absoluteFill}>
        <Ground layout={layout} glow={glow} />
        {/* The 1 keeps the page from running up under the status bar as it scrolls */}
        <View style={{ flex: 1, paddingTop: insets.top + 1 }}>
          <ScrollView
            ref={scroll}
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={(event) => {
              const y = event.nativeEvent.contentOffset.y;
              // The name is under the bar once the page has scrolled this far: 440 on the sheet, 150 on the card's page
              const past = y > (layout === 'sheet' ? 440 : 150);
              if (past !== stuck) setStuck(past);
              const reached = layout === 'card' && tabsTop.current !== null && 1 + tabsTop.current - y <= 74;
              if (reached !== tabsStuck) setTabsStuck(reached);
            }}
            // Room to scroll the page's end clear of the foot
            contentContainerStyle={{ paddingBottom: SpacingScale.space10xl + insets.bottom }}
          >
            {layout === 'sheet' ? (
              <View style={{ alignItems: 'center' }}>
                {/* Gap: the chart starts 13 under the status bar, no spacing token */}
                <View style={{ marginTop: 12 }}>
                  {opening('growth', chart('sheet'), { alignSelf: 'center' })}
                </View>
                <View style={{ alignSelf: 'stretch', marginTop: SpacingScale.spaceXs }}>{sheet}</View>
              </View>
            ) : cardPage}
          </ScrollView>
        </View>

        <Header fund={fund} stuck={barred} stuckBy={stuckBy} top={insets.top} />
        {layout === 'card' && (
          // 105:18624: the tabs, 11 under the bar, once the page has scrolled them up to there.
          // Gap: the tabs are 74 under the status bar, 5 of it their ground; no spacing token
          <View
            pointerEvents={tabsStuck ? 'box-none' : 'none'}
            importantForAccessibility={tabsStuck ? 'auto' : 'no-hide-descendants'}
            style={{ position: 'absolute', left: 0, right: 0, top: insets.top + 69, alignItems: 'center', opacity: tabsStuck ? 1 : 0 }}
          >
            {/* Gap: the frame has the tabs straight on the page; a ground keeps their words clear of what scrolls
                under them */}
            <View style={{ paddingHorizontal: SpacingScale.spaceXs, paddingVertical: SpacingScale.spaceXs, borderRadius: 100, backgroundColor: hex(0xfaf9f8, 0.94) }}>
              <Tabs picked={picked} onPick={setPicked} />
            </View>
          </View>
        )}

        <Foot size={size} insets={insets} ownsFoot={ownsFoot} covered={covered} onAsk={ask.open} />
        <BackButton layout={layout} stuckBy={stuckBy} top={insets.top} hidden={reading && layout === 'sheet'} onBack={back} />
        <GestureDetector gesture={edge}>
          <View collapsable={false} importantForAccessibility="no" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 20 }} />
        </GestureDetector>

        {popUp !== null && (
          <PopUpLayer
            key={popUp.section}
            section={popUp.section}
            from={popUp.from}
            size={size}
            insets={insets}
            move={popMove}
            grow={popGrow}
            onClose={closePopUp}
            compact={compact(popUp.section)}
            expanded={expanded(popUp.section)}
          />
        )}
        {rankSheet !== null && (
          <RankSheetLayer
            from={rankSheet} size={size} insets={insets} move={sheetMove} grow={sheetGrow}
            rank={rank} among={ranking.among} score={score}
            spin={(rank - ranking.rank(opened)) * 30}
            label={`Fund rank ${rank} of ${ranking.count}, score ${score.toFixed(1)} of 5`}
            onUp={riseRankSheet}
            onClose={closeRankSheet}
          />
        )}
        {switchPlan !== null && (
          // 839:7301: "Switch fund plan", over the whole page, the advice's two rows carried into it. Its widgets
          // are not the page's: they are held and swiped while the page's are put aside
          <WidgetGestures suspended={false}>
            <View style={StyleSheet.absoluteFill}>
              <FundSwitchPlan sell={switchPlan.sell} buy={switchPlan.buy} move={switchMove} grow={switchGrow} onBack={closeSwitchPlan} />
            </View>
          </WidgetGestures>
        )}
      </View>
    </WidgetGestures>
  );
}

/** The same fund: what the dial turned back to the one the page was opened for is */
const sameAs = (one: MutualFund, other: MutualFund) => fundId(one) === fundId(other) && one.house === other.house;

/**
 * 433:5148, 433:5136: the fund house over the fund's name, 53 under the status bar, with the name's two lines'
 * room: 170 in all, and the dial 22 under it. Another fund's, when the dial is turned to it, comes in from the side
 * its rank comes to the wheel's top from, growing to its size and clearing from a blur as it comes, and the one
 * going out moves off to the other side, growing smaller and blurring away (iOS `FundTurnSlide`).
 */
function Named({ fund, way, onDirect }: { fund: MutualFund; way: number; onDirect?: (fund: MutualFund) => void }) {
  const from = -way * TURN_TRAVEL;
  // Gap: iOS fades the one going out by halfway and the one coming in from five eighths of the way on curves of
  // their own; here each fades over the whole of its way
  const enter = { opacity: 0, x: from, scale: 0.86, blur: 11, motion: TURN };
  const exit = { opacity: 0, x: -from, scale: 0.86, blur: 11, motion: TURN };
  const logo = logoOf(fund);
  return (
    <View>
      {/* 433:5148: the fund house over the name: its logo on a tile of 24.65 in 27, and its name.
          Gap: the house is 97 under the top of the frame, 53 under the status bar; no spacing token */}
      <View style={{ height: 27, marginTop: 53 }}>
        <Swap id={fund.house} enter={enter} exit={exit} style={{ position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center' }}>
          <View accessible accessibilityLabel={fund.house} style={{ flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceSm }}>
            {logo !== undefined && (
              <View style={{ width: 27, height: 27, alignItems: 'center', justifyContent: 'center' }}>
                <FundHouseLogo name={logo} side={24.652} house={fund.house} />
              </View>
            )}
            {/* Gap: GT Walsheim Md 17/25 has no text style (H6 is on a 23 pt line) */}
            <GapText family="walsheim" medium size={17} lineHeight={25} color={ColorScale.contentTertiary} numberOfLines={1}>{fund.house}</GapText>
          </View>
        </Swap>
      </View>
      {/* Gap: the name is 29 from the edges, 16 inside the cards' 13, and 12 under the house; no spacing tokens */}
      <View style={{ paddingHorizontal: 16, marginTop: 12, minHeight: 78 }}>
        {fund.regular ? (
          // 188:13175: a Regular plan's name says so, in red once the page is in, and the card that says what that
          // costs comes out of the word (188:13572)
          <RegularFundTitle
            name={fund.title}
            onDirect={() => {
              const direct = directPlan(fund);
              if (direct) onDirect?.(direct);
            }}
          />
        ) : (
          // 433:5136. Gap: Outfit SemiBold 35/39 in the frame, which the app does not have; GT Walsheim Md 35/39
          // here, which has no text style. The name has the frame's two lines' room whatever its length, so that
          // the dial under it stays where it is as it is turned from one fund to the next: a shorter name is in the
          // middle of that room, on one line or two at its own size, and only one too long for two lines is set
          // smaller to go in them
          <View style={{ height: 78 }}>
            <Swap id={fundId(fund)} enter={enter} exit={exit} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 78 }}>
              {/* The name is measured in more room than its two lines' 78: two lines of 39 come to a hair over 78 in
                  whole pixels, and Android, finding the name too tall for exactly 78, set every two-line name small
                  enough for one line. With room to spare it is set smaller only when it would take a third */}
              <View style={{ position: 'absolute', left: 0, right: 0, top: -20, bottom: -20, justifyContent: 'center' }}>
                <GapText
                  family="walsheim" medium size={35} lineHeight={39} color={ColorScale.contentPrimary} align="center"
                  numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6}
                  accessibilityRole="header" accessibilityLabel={fund.name}
                >
                  {fund.title}
                </GapText>
              </View>
            </Swap>
          </View>
        )}
      </View>
    </View>
  );
}

// MARK: Shared pieces

/**
 * A container with the Figma "Container styles": surface fill, corner radius, hairline border and drop shadow
 * (the iOS design system's `Surface`). What is inside is clipped to its outline.
 */
function Surface({ fill = ColorScale.surfaceWidget, radius = RadiusTokens.radius23, border, shadowed = 'shadow1', style, children }: {
  fill?: string;
  radius?: number;
  /** Draws the hairline border in this colour */
  border?: string;
  shadowed?: ShadowToken | null;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  return (
    <View style={[{ borderRadius: radius, backgroundColor: fill }, shadowed ? dsShadow(shadowed) : null, style]}>
      <View style={{ borderRadius: radius, overflow: 'hidden' }}>{children}</View>
      {border !== undefined && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: BorderTokens.hairline, borderColor: border }]} />
      )}
    </View>
  );
}

type Words = Omit<TextProps, 'style' | 'children'> & { children: string; color?: string; style?: TextProps['style'] };

/** A card's title (101:15382). Gap: H5 (Md 19/27) in the unbound #212121 */
function Heading({ children }: { children: string }) {
  return <GapText family="walsheim" medium size={19} lineHeight={27} color={titleInk} numberOfLines={1} accessibilityRole="header">{children}</GapText>;
}

/**
 * Body copy. Gap: P4 on the 21 pt line this file gives it (the token's line is 23), so that a row's words sit on
 * one baseline with its figures
 */
function Copy({ children, color = ColorScale.contentPrimary, ...rest }: Words) {
  return <GapText family="walsheim" size={15} lineHeight={21} color={color} numberOfLines={1} {...rest}>{children}</GapText>;
}

/** The small line under a name. Gap: P5 on the 19 pt line this file gives it (the token's line is 21) */
function Small({ children, ...rest }: Words) {
  return <GapText family="walsheim" size={13} lineHeight={19} color={ColorScale.contentTertiary} numberOfLines={1} {...rest}>{children}</GapText>;
}

/** The 1 pt rule under the sheet's tab and under a row in a box (101:15358, 101:15114). Gap: 1 pt, not the hairline */
function RowRule() {
  return <View style={{ height: 1, backgroundColor: ColorScale.borderSubtle }} />;
}

/** The chart at the frame's 364 across, drawn smaller where its card is narrower than that */
function ChartBox({ fund, look, fit, period, onPeriod, onReading }: {
  fund: MutualFund; look: 'sheet' | 'card' | 'popUp'; fit: number;
  period: Period; onPeriod: (period: Period) => void; onReading?: (reading: boolean) => void;
}) {
  const { height, reach } = CHARTS[look];
  return (
    <View style={{ width: 364 * fit, height: height * fit }}>
      <View style={{ width: 364, height, transformOrigin: 'left top', transform: [{ scale: fit }] }}>
        <FundGrowthChart fund={fund} look={look} period={period} onPeriod={onPeriod} onReading={onReading} />
      </View>
      {/* The chart is read by a drag across its ground, so a swipe that starts there does not send the card to the
          advisor */}
      <SwipeShield pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 364 * fit, height: reach * fit }} />
    </View>
  );
}

/** How tall each of the chart's three drawings is, and how far down it can be read from (`FundGrowthChart`) */
const CHARTS = {
  sheet: { height: 277, reach: 229 },
  card: { height: 310, reach: 262 },
  popUp: { height: 378, reach: 330 },
};

/**
 * The page's ground. The sheet's is the sunken surface. The card's is the base surface for the first 300 pt of
 * the screen and the sunken one from 375 down, where the frame has its first card; it stays where it is as the
 * page scrolls. Gap: the frame's ground is read off its picture, not a fill the file gives. Under "Research" it is
 * a near white with a green glow in it (454:10401 … 454:10404), which comes over the ground above.
 */
function Ground({ layout, glow }: { layout: FundLayout; glow: SharedValue<number> }) {
  const glowing = useAnimatedStyle(() => ({ opacity: glow.value }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: ColorScale.surfaceSunken1 }]}>
      {layout === 'card' && (
        <>
          <LinearGradient
            colors={[ColorScale.surfaceBase, ColorScale.surfaceBase, ColorScale.surfaceSunken1]}
            locations={[0, 0.8, 1]}
            style={{ height: 375 }}
          />
          <Animated.View style={[StyleSheet.absoluteFill, glowing]}>
            <FundGlow />
          </Animated.View>
        </>
      )}
    </View>
  );
}

const glowGround = hex(0xfcfcfc); // Gap: #FCFCFC, the ground under the glow, is unbound
const glowPale = hex(0xf0f0f0); // Gap: #F0F0F0, the glow's third light, is unbound
/** 454:10401 and 454:10402: the tall light and the one lying across, by tint */
const GLOW_LIGHTS = {
  research: { tall: hex(0xf6eddf), across: hex(0xbcdac4) }, // Gap: #F6EDDF and #BCDAC4, the glow under "Research", are unbound
  review: { tall: hex(0xf6f5df), across: hex(0xffec7f) }, // Gap: #F6F5DF and #FFEC7F, the glow in the review sheet, are unbound
};

/**
 * The ground of a fund's page under "Research" (454:10400): a near white with three soft lights in it, which are
 * three ellipses blurred until nothing of their shapes is left. Two of them take the tab's colour, a warm pale and
 * a green. The frame is 390 across, and the lights keep their places about the middle of a wider screen. It fills
 * its parent. `tint` `'review'` is the portfolio page's review sheet's (808:14757, 808:14758; `FundPortfolioPage`).
 */
export function FundGlow({ tint = 'research' }: { tint?: 'research' | 'review' }) {
  const { width, height } = useWindowDimensions();
  const shift = (width - 390) / 2;
  const lights = GLOW_LIGHTS[tint];
  /** An ellipse `w` × `h` about a middle, turned by `turn` degrees */
  const oval = (x: number, y: number, w: number, h: number, turn: number, color: string) => (
    <Group transform={[{ translateX: x }, { translateY: y }, { rotate: (turn * Math.PI) / 180 }]}>
      <Oval x={-w / 2} y={-h / 2} width={w} height={h} color={color} />
    </Group>
  );
  return (
    <View importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { backgroundColor: glowGround, overflow: 'hidden' }]}>
      {/* 454:10088: the frame blurs all of it by 145. This is the blur that comes nearest its picture */}
      <View style={{ position: 'absolute', left: 0, top: 0, width, height: Math.max(height, 800), filter: [{ blur: 125 }] }}>
        <Canvas style={StyleSheet.absoluteFill}>
          {/* 454:10085: 165 × 378, upright */}
          {oval(179.5 + shift, 307, 165, 378, 0, lights.tall)}
          {/* 454:10086: 119.4 × 273, turned to lie across */}
          {oval(305.9 + shift, 553.3, 119.377, 273.036, -86.94, lights.across)}
          {/* 454:10087: 359.5 × 446, off the trailing edge */}
          {oval(364.9 + shift, 215.2, 359.537, 446, -3.73, glowPale)}
          {/* The frame's blur carries on past its trailing edge with what is at that edge: the two lights that cross
              it, over the rows where they do */}
          {oval(390 + shift + 250, 553, 500, 94, 0, lights.across)}
          {oval(390 + shift + 250, 215, 500, 446, 0, glowPale)}
        </Canvas>
      </View>
    </View>
  );
}

// MARK: The top of the page

/**
 * 105:19390: the bar once the fund's name has scrolled away. Beside the back button, which is 45 across here, a
 * white pill carries the house's logo, the house's name and, under it, the fund's name without the house at its
 * start ("Asset allocation fund"). The bar has no ground of its own: the page scrolls under the button and the
 * pill, which cast the bar's shadow.
 */
function Header({ fund, stuck, stuckBy, top }: { fund: MutualFund; stuck: boolean; stuckBy: SharedValue<number>; top: number }) {
  // It comes out from beside the back button
  const out = useAnimatedStyle(() => ({ opacity: unit(stuckBy.value), transform: [{ scale: 0.94 + 0.06 * stuckBy.value }] }));
  return (
    <Animated.View
      pointerEvents="none"
      accessible={stuck}
      accessibilityLabel={fund.name}
      importantForAccessibility={stuck ? 'yes' : 'no-hide-descendants'}
      style={[
        {
          // Gap: the pill starts 70 in, 12 after the back button, and is 3 inside the bar's 63; no spacing tokens
          position: 'absolute', left: 70, right: SpacingScale.spaceMdLg, top: top + 3, height: 57,
          borderRadius: RadiusTokens.radius27, backgroundColor: ColorScale.surfaceWidget, transformOrigin: 'left center',
          // Gap: 12 inside the pill and from the logo to the words, no spacing token
          flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12,
        },
        backShadow,
        out,
      ]}
    >
      {/* 105:19745: the house's logo on its tile, 39 across */}
      <FundHouseLogo name={logoOf(fund)} side={39} house={fund.house} />
      <View style={{ flex: 1 }}>
        {/* Gap: Rg 13/17, Lb1 on the line this file gives it, in the unbound black 50% */}
        <GapText family="walsheim" size={13} lineHeight={17} color={houseInk} numberOfLines={1}>{fund.house}</GapText>
        {/* Gap: P3 on the 23 pt line this file gives it (the token's line is 25) */}
        <GapText family="walsheim" size={17} lineHeight={23} color={ColorScale.contentPrimary} numberOfLines={1}>{shortName(fund)}</GapText>
      </View>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius27, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]}
      />
    </Animated.View>
  );
}

/**
 * The round back button, which stays at the top as the page scrolls under it: 40 across, 15 in and 12 under the
 * status bar, on the sheet (101:15509), and 37 across, 13 under the status bar, on the card (101:15943), where it
 * is the category pages' button at seven tenths of its size. Once the fund's name has scrolled away it is 45
 * across, 13 in and 9 under the status bar, beside the bar's pill (105:19740). On the sheet it goes while the
 * chart is being read, when the price's pill can stand where it is.
 */
function BackButton({ layout, stuckBy, top, hidden, onBack }: {
  layout: FundLayout; stuckBy: SharedValue<number>; top: number; hidden: boolean; onBack: () => void;
}) {
  const sheet = layout === 'sheet';
  const rest = sheet ? 40 : 37.7;
  // Its tap target is 44 at least.
  // Gap: the card's button is 15.15 in, 12 to its tap target; the sheet's 44 pt tap target starts 10 under the
  // status bar; no spacing tokens
  const target = useAnimatedStyle(() => {
    const s = stuckBy.value;
    const side = Math.max(rest + (45 - rest) * s, 44);
    return {
      left: sheet ? SpacingScale.spaceMdLg : 12 + (SpacingScale.spaceMdLg - 12) * s,
      top: top + (sheet ? 10 + (SpacingScale.spaceMd - 10) * s : SpacingScale.spaceMd),
      width: side, height: side,
    };
  });
  // Drawn 45 across, as it is beside the bar's pill, and smaller before that
  const drawn = useAnimatedStyle(() => ({ transform: [{ scale: (rest + (45 - rest) * stuckBy.value) / 45 }] }));
  return (
    <Animated.View style={[{ position: 'absolute', opacity: hidden ? 0 : 1 }, target]} pointerEvents={hidden ? 'none' : 'auto'}>
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
      >
        <Animated.View style={[{ width: 45, height: 45 }, drawn]}>
          {sheet ? (
            <View style={[{ width: 45, height: 45, borderRadius: 22.5 }, backShadow]}>
              <Img name="MFDetailBack" width={45} height={45} />
            </View>
          ) : (
            // The drawing carries its own soft shadow, 262 × 261 around its 54 × 53, and is drawn to the button's size
            <Image
              source={images.MFCatBack.source}
              fadeDuration={0}
              style={{
                position: 'absolute', width: (262 * 45) / 54, height: (261 * 45) / 54,
                left: (45 - (262 * 45) / 54) / 2, top: (45 - (261 * 45) / 54) / 2 + (4 * 45) / 54,
              }}
            />
          )}
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

/** 101:15359: "Decade Rating", then the rating as the lists write it */
function Rated({ rating }: { rating: number }) {
  return (
    <View
      accessible
      accessibilityLabel={`Decade rating ${rating.toFixed(1)} of 5`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceMd }}
    >
      {/* Gap: Reckless Regular 17/21 has no text style */}
      <GapText family="reckless" size={17} lineHeight={21} color={ColorScale.contentPrimary} numberOfLines={1}>Decade Rating</GapText>
      <FundRatingMark rating={rating.toFixed(1)} filled={filledBy(rating)} tone={toneFor(rating)} />
    </View>
  );
}

/** How many of five dots a rating fills */
const filledBy = (rating: number) => Math.min(Math.max(Math.round(rating), 0), 5);

/**
 * 101:15222, 101:15221: the rating again, large, over its dots, and "Decade fund rating" under them. The frame
 * writes 4.9 here and 4.7 under the name; the page writes the fund's one rating in both places.
 */
function Verdict({ rating }: { rating: number }) {
  const tone = toneFor(rating);
  return (
    // Gap: 11 under the dots, no spacing token
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={`Decade fund rating, ${rating.toFixed(1)} of 5`}
      style={{ alignItems: 'center', gap: 11 }}
    >
      {/* Gap: 9 in the frame; the figure sits 7 lower on its 49 pt line here, so 16. No spacing token */}
      <View style={{ alignItems: 'center', gap: 16 }}>
        {/* Gap: Reckless SemiBold 53/49 has no text style, and the design system has no SemiBold face: Medium here */}
        <GapText family="reckless" medium size={53} lineHeight={49} color={TONES[tone].dot} numberOfLines={1}>{rating.toFixed(1)}</GapText>
        <FundRatingDots filled={filledBy(rating)} tone={tone} />
      </View>
      {/* Gap: Md 23/31 has no text style (H4 is 23/35) */}
      <GapText family="walsheim" medium size={23} lineHeight={31} color={titleInk} numberOfLines={1}>Decade fund rating</GapText>
    </View>
  );
}

/** 281:8939, 281:8949: each tab's line drawing, 18 tall and this wide */
const TABS: [string, ImageName, number][] = [['Market', 'MFDetailTabMarket', 21.1135], ['Research', 'MFDetailTabResearch', 17.4499]];
const tabInk = '#000000'; // Gap: #000000, the chosen tab's ink and edge, is unbound

/**
 * 274:7013, 281:8937 (which took the place of 101:16783 and 105:18624): the tabs, each a line drawing and a word
 * in H5, 11 in from the ends of its own pill's room. The chosen one is in black on a white pill inside a black edge
 * 1.7 thick (433:4882, which took the place of white on a black pill), and the others are in the tertiary ink at
 * 80%; a tap chooses a tab, and the pill moves to it. The frames' middle tab, "For you", was taken off the page, so
 * the row is of two. The row is drawn twice, in the page and over it once it has stuck under the bar, and each has
 * its own pill.
 */
function Tabs({ picked, onPick }: { picked: number; onPick: (place: number) => void }) {
  /** Where each tab is in the row, for the pill to go to */
  const [places, setPlaces] = useState<(Box | undefined)[]>([]);
  const left = useSharedValue(0);
  const width = useSharedValue(0);
  const placed = useRef(false);
  const chosen = places[picked];
  useEffect(() => {
    if (chosen === undefined) return;
    if (placed.current) {
      animate(left, chosen.x, TAB_CHANGE);
      animate(width, chosen.width, TAB_CHANGE);
    } else {
      placed.current = true;
      left.value = chosen.x;
      width.value = chosen.width;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen?.x, chosen?.width]);
  const pill = useAnimatedStyle(() => ({ left: left.value, width: Math.max(0, width.value) }));

  return (
    // Gap: 2 between the two, no spacing token
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      {chosen !== undefined && (
        // Gap: the chosen tab's edge is 1.7 thick, not the hairline
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute', top: chosen.y, height: chosen.height, borderRadius: 100,
              backgroundColor: ColorScale.surfaceWidget, borderWidth: 1.7, borderColor: tabInk,
            },
            tabShadow, pill,
          ]}
        />
      )}
      {TABS.map(([title, icon, across], place) => {
        const isChosen = place === picked;
        // The drawing takes its word's colour: black in the pill, the tertiary ink outside it
        const ink = isChosen ? tabInk : ColorScale.contentTertiary;
        return (
          <Pressable
            key={title}
            onPress={() => {
              if (isChosen) return;
              Haptics.tap();
              onPick(place);
            }}
            onLayout={(event) => {
              const { x, y, width: wide, height } = event.nativeEvent.layout;
              setPlaces((before) => {
                const was = before[place];
                if (was && was.x === x && was.y === y && was.width === wide && was.height === height) return before;
                const next = [...before];
                next[place] = { x, y, width: wide, height };
                return next;
              });
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: isChosen }}
            accessibilityLabel={title}
            // Gap: 11 inside a tab, and 6 over and under its word; no spacing tokens
            style={{
              flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceMd, paddingHorizontal: 11, paddingVertical: 6,
              opacity: isChosen ? 1 : 0.8,
            }}
          >
            <Img name={icon} width={across} height={18} style={{ tintColor: ink }} />
            {/* H5's own face and line; the chosen one's black is the frame's, not the primary ink */}
            <GapText family="walsheim" medium size={19} lineHeight={27} color={ink} numberOfLines={1}>{title}</GapText>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * SwiftUI's `if … { a.transition(.opacity) } else { b.transition(.opacity) }` in a column: what was there fades out
 * where it was, over the top of what replaces it, which fades in and takes the room
 */
function Crossfade({ id, motion, children }: { id: string; motion: Motion; children: React.ReactNode }) {
  const [items, setItems] = useState<{ id: string; node: React.ReactNode }[]>([{ id, node: children }]);
  /** What was showing at the first render is simply there; everything after it arrives */
  const initial = useRef<string | undefined>(id);
  const index = items.findIndex((item) => item.id === id);
  const current = { id, node: children };
  const shown = index === -1 ? [...items, current] : items.map((item, at) => (at === index ? current : item));
  useEffect(() => {
    if (id !== initial.current) initial.current = undefined;
    setItems(shown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  return (
    <>
      {shown.map((item) => (
        <Presence
          key={item.id}
          show={item.id === id}
          animateOnMount={item.id !== initial.current}
          enter={{ opacity: 0, motion }}
          exit={{ opacity: 0, motion }}
          onGone={() => setItems((all) => all.filter((other) => other.id !== item.id))}
          style={item.id === id ? undefined : { position: 'absolute', left: 0, right: 0, top: 0 }}
        >
          {item.node}
        </Presence>
      ))}
    </>
  );
}

/** 101:15463: "Market", chosen, then "For you" and "View research"; the row runs off the trailing edge */
function Views() {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // The pills' shadows reach past the row
      style={{ marginVertical: -REACH }}
      contentContainerStyle={{ paddingHorizontal: SpacingScale.spaceMdLg, paddingVertical: REACH, gap: SpacingScale.spaceMd, alignItems: 'center' }}
    >
      <ViewPill title="Market" orb="MFDetailOrbMarket" chosen />
      <ViewPill title="For you" orb="MFDetailOrbForYou" />
      <ViewPill title="View research" orb="MFDetailOrbResearch" />
    </ScrollView>
  );
}

/**
 * 101:15464, 101:15475: an orb and a word in a pill. The chosen one is black, inside a 2 pt edge on the sheet and
 * with none in the holdings' pop-up (101:17212). Gap: the pills not chosen are #FEFEFE with a 1 pt edge in the
 * frame; here they are the white widget surface with the hairline.
 */
function ViewPill({ title, orb, chosen = false, edged: wantsEdge = true }: { title: string; orb: ImageName; chosen?: boolean; edged?: boolean }) {
  const edged = chosen && wantsEdge;
  return (
    // Radius/27 on a pill 49 or 53 tall is a capsule, and is drawn as one
    <View
      accessible
      accessibilityLabel={title}
      accessibilityState={{ selected: chosen }}
      style={[
        { borderRadius: 100, backgroundColor: chosen ? ColorScale.surfaceInverse : ColorScale.surfaceWidget },
        dsShadow(edged ? 'shadow2' : 'shadow1'),
      ]}
    >
      <View
        style={{
          flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceMd, borderRadius: 100, overflow: 'hidden',
          // Gap: 15 inside the chosen pill's 2 pt edge, and 11 above and below inside it; no spacing tokens
          paddingHorizontal: edged ? 17 : SpacingScale.spaceLg, paddingVertical: edged ? 13 : 11,
        }}
      >
        {/* The orb is exported with its own soft shadow, 44.25 across around its 27. The orb's drawing is square,
            and its shadow's corner would show past the pill's round end */}
        <View style={{ width: 27, height: 27 }}>
          <Img name={orb} width={44.25} height={44.25} style={{ position: 'absolute', left: (27 - 44.25) / 2, top: (27 - 44.25) / 2 }} />
        </View>
        <Copy color={chosen ? ColorScale.contentOnColor : ColorScale.contentPrimary}>{title}</Copy>
      </View>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: 100 },
          // Gap: the chosen pill's 2 pt edge, not the hairline
          edged ? { borderWidth: 2, borderColor: ColorScale.borderStrong }
            : chosen ? null : { borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle },
        ]}
      />
    </View>
  );
}

// MARK: Cards

/** Facts in two columns, the first few on the leading side and the rest on the trailing one (101:16586 …) */
function Columns({ all, leading }: { all: Fact[]; leading: number }) {
  return (
    // Gap: 22 between the columns and 20 at the trailing edge, no spacing tokens
    <View style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'flex-start', gap: 22, paddingLeft: SpacingScale.spaceLg, paddingRight: 20 }}>
      {/* The leading column is 161 of the card's 364 in the frame */}
      <View style={{ width: 161 }}>
        <Facts facts={all.slice(0, leading)} />
      </View>
      <View style={{ flex: 1 }}>
        <Facts facts={all.slice(leading)} />
      </View>
    </View>
  );
}

/** A column of facts (101:16586 …), 34 from one to the next */
function Facts({ facts }: { facts: Fact[] }) {
  return (
    <View style={{ gap: SpacingScale.spaceMdLg }}>
      {facts.map((each, index) => (
        <View key={index} accessible style={{ flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceXs }}>
          <Copy>{each.label}</Copy>
          {/* Gap: Rg 15/21 in the unbound black 56% */}
          <Copy color={valueInk} style={{ flex: 1, textAlign: 'right' }}>{each.value}</Copy>
        </View>
      ))}
    </View>
  );
}

/** A card with its title, the arrows beside it, and under them a box of rows with a 1 pt edge (101:15085) */
function Boxed({ title, children }: { title: string; children: React.ReactNode }) {
  return <Surface><BoxedBody title={title}>{children}</BoxedBody></Surface>;
}

/** What is in such a card: the title, the arrows and the box of rows */
function BoxedBody({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    // Gap: 17 above and below and 17 under the title, no spacing tokens
    <View style={{ paddingHorizontal: SpacingScale.spaceLg, paddingVertical: 17, gap: 17 }}>
      {/* Gap: the title is 4 further in than the box, no spacing token */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 4 }}>
        <Heading>{title}</Heading>
        {/* 101:15087: the arrows, turned as the frame turns them.
            Gap: the arrows sit 6 under the title's top, no spacing token */}
        <Img name="MFDetailExpand" style={{ marginTop: 6, transform: [{ scaleX: -1 }] }} />
      </View>
      <View>
        <View style={{ borderRadius: RadiusTokens.radius15, overflow: 'hidden' }}>{children}</View>
        {/* Gap: a 1 pt edge, not the hairline */}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius15, borderWidth: 1, borderColor: ColorScale.borderSubtle }]} />
      </View>
    </View>
  );
}

/** A 57 pt row in a box: a 27 pt badge, a name, and a share at the trailing edge (101:15089) */
function BoxRow({ name, share, ink, ruled, children }: { name: string; share: number; ink: string; ruled: boolean; children: React.ReactNode }) {
  return (
    // Gap: 11 from the badge to the name, no spacing token
    <View accessible style={{ height: 57, flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: SpacingScale.spaceLg }}>
      <View importantForAccessibility="no-hide-descendants" style={{ width: 27, height: 27, alignItems: 'center', justifyContent: 'center' }}>{children}</View>
      <Copy style={{ flex: 1 }}>{name}</Copy>
      {/* Gap: Rg 15/21, P4 on this file's line; a holding's is in a utility colour with no content token */}
      <Copy color={ink}>{shareOf(share)}</Copy>
      {ruled && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
          <RowRule />
        </View>
      )}
    </View>
  );
}

/** 101:15371: Fund basics, a fact to a row with hairlines between, and "Scheme document" beside the title */
function Basics({ fund }: { fund: MutualFund }) {
  return (
    <Surface>
      {/* Gap: 4 under the last row, no spacing token */}
      <View style={{ paddingBottom: 4 }}>
        {/* Gap: 19 inside the card, 17 over the title and 6 under it; no spacing tokens */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: SpacingScale.spaceXs, paddingHorizontal: 19, paddingTop: 17, paddingBottom: 6 }}>
          <Heading>Fund basics</Heading>
          <Copy color={ColorScale.contentQuaternary}>Scheme document</Copy>
        </View>
        {fund.facts.map((each, index) => (
          <View
            key={index}
            accessible
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SpacingScale.spaceXs, paddingHorizontal: 19, paddingVertical: SpacingScale.spaceLg }}
          >
            <Copy>{each.label}</Copy>
            {/* Gap: Rg 15/21 in the unbound black 56% */}
            <Copy color={valueInk}>{each.value}</Copy>
            {index < fund.facts.length - 1 && (
              <View style={{ position: 'absolute', left: SpacingScale.spaceLg, right: SpacingScale.spaceLg, bottom: 0, height: BorderTokens.hairline, backgroundColor: factRule }} />
            )}
          </View>
        ))}
      </View>
    </Surface>
  );
}

/** 101:15085: the five largest holdings, a row each, with each one's share in green */
function LargestHoldings({ fund }: { fund: MutualFund }) {
  const largest = fund.holdings.slice(0, 5);
  return (
    <>
      {largest.map((holding, place) => (
        <BoxRow key={holding.id} name={holding.name} share={holding.share} ink={upInk} ruled={place < largest.length - 1}>
          {/* 101:15099: the company's logo on a round badge, on the page's ground */}
          <View style={{ width: 27, height: 27, borderRadius: 13.5, backgroundColor: ColorScale.surfaceBase, alignItems: 'center', justifyContent: 'center' }}>
            <Image source={images[holding.logo].source} fadeDuration={0} resizeMode="contain" resizeMethod="resize" style={{ width: 21.706, height: 21.706, borderRadius: 10.853 }} />
            {/* Gap: the badge's 0.371 stroke is not the hairline */}
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 13.5, borderWidth: 0.371, borderColor: ColorScale.borderSubtle }]} />
          </View>
        </BoxRow>
      ))}
    </>
  );
}

/** 101:15119: the five largest sectors, a row each, with each one's drawing */
function LargestSectors({ fund }: { fund: MutualFund }) {
  const largest = fund.sectors.slice(0, 5);
  return (
    <>
      {largest.map((sector, place) => {
        const art = sectorArt[sector.name];
        return (
          <BoxRow key={sector.name} name={sector.name} share={sector.share} ink={ColorScale.contentPrimary} ruled={place < largest.length - 1}>
            {art !== undefined && <Img name={art} />}
          </BoxRow>
        );
      })}
    </>
  );
}

/** 101:15195: Fund charges, numbered, each with its name in yellow over what it comes to */
function Charges({ fund }: { fund: MutualFund }) {
  return (
    <Surface>
      {/* Gap: 19 inside the card, 17 above and below, and 21 between the charges; no spacing tokens */}
      <View style={{ paddingHorizontal: 19, paddingVertical: 17, gap: 21 }}>
        <Heading>Fund charges</Heading>
        {chargesOf(fund).map((charge, place) => (
          <View
            key={place}
            accessible
            accessibilityLabel={`${charge.label === 'Exist load' ? 'Exit load' : charge.label}, ${charge.value}`}
            style={{ flexDirection: 'row', alignItems: 'flex-start' }}
          >
            {/* Gap: Md 21/29 has no text style. The names start 47 after the numbers do */}
            <GapText family="walsheim" medium size={21} lineHeight={29} color={ColorScale.contentPrimary} numberOfLines={1} style={{ width: 47 }}>
              {String(place + 1)}
            </GapText>
            <View style={{ gap: SpacingScale.spaceXs }}>
              <Copy color={chargeInk}>{charge.label}</Copy>
              {/* Gap: P2 on the 27 pt line this file gives it */}
              <GapText family="walsheim" size={19} lineHeight={27} color={ColorScale.contentPrimary} numberOfLines={1}>{charge.value}</GapText>
            </View>
          </View>
        ))}
      </View>
    </Surface>
  );
}

/**
 * 541:10996: Fund charges, numbered: each with its name in yellow, its figure where it has one, and what is said of
 * it under that
 */
function ChargeLines({ fund }: { fund: MutualFund }) {
  return (
    <Surface>
      {/* Gap: 21 inside the card, 19 from the trailing edge, 17 above and below, and 21 between the charges; no
          spacing tokens */}
      <View style={{ paddingLeft: 21, paddingRight: 19, paddingVertical: 17, gap: 21 }}>
        <Heading>Fund charges</Heading>
        {chargeLinesOf(fund).map((charge, place) => (
          <View key={place} accessible style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            {/* Gap: Md 21/29 has no text style. The names start 45 after the numbers do */}
            <GapText family="walsheim" medium size={21} lineHeight={29} color={ColorScale.contentPrimary} numberOfLines={1} style={{ width: 45 }}>
              {String(place + 1)}
            </GapText>
            <View style={{ flex: 1 }}>
              <View style={{ height: 21 }}>
                <Copy color={chargeInk}>{charge.label}</Copy>
              </View>
              {charge.value !== undefined && (
                // Gap: P2 on the 27 pt line this file gives it; 5 under the name, no spacing token
                <GapText family="walsheim" size={19} lineHeight={27} color={ColorScale.contentPrimary} numberOfLines={1} style={{ marginTop: 5 }}>
                  {charge.value}
                </GapText>
              )}
              {charge.note !== undefined && (
                // Gap: 5 under the name, or 7 under the figure; no spacing token
                <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentTertiary} style={{ marginTop: charge.value === undefined ? 5 : 7 }}>
                  {charge.note}
                </GapText>
              )}
            </View>
          </View>
        ))}
      </View>
    </Surface>
  );
}

/** 101:15209: the managers' portraits side by side, running off the card's trailing edge */
function Managers({ fund }: { fund: MutualFund }) {
  return (
    <Surface>
      {/* Gap: 17 over the title, no spacing token */}
      <View style={{ paddingTop: 17, paddingBottom: SpacingScale.space3xl, gap: SpacingScale.spaceMdLg }}>
        {/* Gap: 19 inside the card, no spacing token */}
        <View style={{ paddingLeft: 19 }}>
          <Heading>Fund managers</Heading>
        </View>
        {/* The row scrolls sideways, so a swipe along it is not one that sends the card to the advisor */}
        <SwipeShield>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            // Gap: 19 between the portraits and inside the card, no spacing token
            contentContainerStyle={{ paddingHorizontal: 19, gap: 19, alignItems: 'flex-start' }}
          >
            {fund.managers.map((manager, place) => (
              <View key={place} accessible style={{ gap: SpacingScale.spaceMd }}>
                {/* The frame has #33302F behind the portrait, which covers it; drawn here it showed as a dark fringe
                    round the corners, so it is left out */}
                <View importantForAccessibility="no-hide-descendants" style={{ width: 176, height: 186, borderRadius: RadiusTokens.radius27, overflow: 'hidden' }}>
                  <Image
                    source={images[manager.portrait].source}
                    fadeDuration={0}
                    resizeMode="cover"
                    resizeMethod="resize"
                    style={{ position: 'absolute', left: (176 - 188) / 2, top: (186 - 203) / 2, width: 188, height: 203 }}
                  />
                </View>
                <View>
                  <Copy>{manager.name}</Copy>
                  <Small>{manager.since}</Small>
                </View>
              </View>
            ))}
          </ScrollView>
        </SwipeShield>
      </View>
    </Surface>
  );
}

// MARK: Pop-ups

const POP_TITLES: Record<PopSection, string> = { growth: 'Fund performance', holdings: 'Fund holdings', sectors: 'Sectors exposure' };

/**
 * How tall a pop-up is, where it is not as tall as the screen lets it be: the sectors' is its title and five
 * sectors, and the chart's its title, the chart and two rows of figures
 */
const POP_HEIGHTS: Partial<Record<PopSection, number>> = { sectors: 504, growth: 535 };

/**
 * 101:17152: a card opened out over the page. It is the card itself, grown from where it is on the page to 13
 * from either side: as tall as the screen lets it be, 17 under the status bar and 30 over the foot of the screen,
 * or as tall as what it holds, in the middle of that. The card's own contents give way to the pop-up's as it
 * grows, and the page behind is covered. The frame draws the holdings' open; how a pop-up gets there is not
 * drawn.
 */
function PopUpLayer({ section, from, size, insets, move, grow, onClose, compact, expanded }: {
  section: PopSection; from: Box; size: Size; insets: EdgeInsets;
  move: SharedValue<number>; grow: SharedValue<number>; onClose: () => void;
  compact: React.ReactNode; expanded: React.ReactNode;
}) {
  const full = { x: 13, y: insets.top + 17, width: size.width - 26, height: size.height - insets.top - insets.bottom - 47 };
  const tall = Math.min(POP_HEIGHTS[section] ?? full.height, full.height);
  const to = { x: full.x, y: full.y + full.height / 2 - tall / 2, width: full.width, height: tall };

  // The pop-up starts in the card's place and sets off once it is there
  useEffect(() => {
    animate(move, 1, OPEN_MOVE);
    animate(grow, 1, OPEN_GROW);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cover = useAnimatedStyle(() => ({ opacity: unit(grow.value) }));
  const box = useAnimatedStyle(() => {
    const radius = RadiusTokens.radius23 + (RadiusTokens.radius27 - RadiusTokens.radius23) * unit(grow.value);
    return {
      left: from.x + (to.x - from.x) * move.value,
      top: from.y + (to.y - from.y) * move.value,
      width: from.width + (to.width - from.width) * grow.value,
      height: Math.max(from.height + (to.height - from.height) * grow.value, 1),
      borderRadius: radius,
    };
  });
  const clip = useAnimatedStyle(() => ({
    borderRadius: RadiusTokens.radius23 + (RadiusTokens.radius27 - RadiusTokens.radius23) * unit(grow.value),
  }));
  // The card's contents are gone by a third of the way, as the pop-up's start to come in
  const leaving = useAnimatedStyle(() => ({ opacity: 1 - Math.min(unit(grow.value) / 0.3, 1) }));
  const arriving = useAnimatedStyle(() => ({ opacity: unit((grow.value - 0.25) / 0.45) }));

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      {/* The page is covered by its own ground. Gap: the frame has the plain ground behind the pop-up; iOS lets a
          little of the page show through the system's thinnest material, and here it shows through the ground alone */}
      <Animated.View style={[StyleSheet.absoluteFill, cover]}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={[StyleSheet.absoluteFill, { backgroundColor: hex(0xf5f3f2, 0.94) }]}
        />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', backgroundColor: ColorScale.surfaceWidget }, dsShadow('shadow2'), box]}>
        <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, clip]}>
          <Animated.View
            pointerEvents="none"
            importantForAccessibility="no-hide-descendants"
            style={[{ position: 'absolute', left: 0, top: 0, width: from.width }, leaving]}
          >
            {compact}
          </Animated.View>
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: to.width, height: to.height }, arriving]}>
            {expanded}
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/**
 * A pop-up's title, with what stands under it, over what the pop-up holds. A drag down on the title closes the
 * pop-up, and a tap inside it is not a tap on the page behind it.
 */
function PopUpBody({ title, under, onClose, children }: { title: string; under?: React.ReactNode; onClose: () => void; children: React.ReactNode }) {
  const close = useRef(onClose);
  close.current = onClose;
  const drag = usePanGesture(
    useMemo(
      () => ({
        runOnJS: true,
        minDistance: 12,
        onDeactivate: (event: { translationY: number }) => {
          if (event.translationY > 50) close.current();
        },
      }),
      [],
    ),
  );
  return (
    <View style={{ flex: 1 }}>
      <Pressable accessible={false} onPress={() => {}} style={StyleSheet.absoluteFill} />
      <GestureDetector gesture={drag}>
        {/* Gap: 17 inside the pop-up, 21 over the title and 23 under it; what is under is cut off 10 under the title's
            part; no spacing tokens */}
        <View collapsable={false} style={{ paddingHorizontal: 17, paddingTop: 21, paddingBottom: 10, gap: 23 }}>
          {/* Gap: Md 23/31 has no text style (H4 is 23/35) */}
          <GapText family="walsheim" medium size={23} lineHeight={31} color={titleInk} align="center" numberOfLines={1} accessibilityRole="header">
            {title}
          </GapText>
          {under}
        </View>
      </GestureDetector>
      {children}
    </View>
  );
}

/**
 * 101:17152: "All", chosen, then "Sector" and "Fund", and every holding, the largest first, which scroll under
 * them
 */
function AllHoldings({ fund, onClose }: { fund: MutualFund; onClose: () => void }) {
  return (
    <PopUpBody
      title="Fund holdings"
      onClose={onClose}
      under={(
        // 101:17211
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceMd }}>
          <ViewPill title="All" orb="MFDetailOrbMarket" chosen edged={false} />
          <ViewPill title="Sector" orb="MFDetailOrbForYou" />
          <ViewPill title="Fund" orb="MFDetailOrbResearch" />
        </View>
      )}
    >
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        // Gap: the first holding is 27 under the row, 17 inside the list; 17 inside the pop-up; no spacing tokens
        contentContainerStyle={{ paddingTop: 17, paddingHorizontal: 17 }}
      >
        {fund.holdings.map((holding) => (
          <PopUpRow key={holding.id} name={holding.name} under={`Equity • ${holding.sector}`} share={holding.share}>
            <Image source={images[holding.logo].source} fadeDuration={0} resizeMode="contain" resizeMethod="resize" style={{ width: 32.961, height: 32.961, borderRadius: 16.48 }} />
          </PopUpRow>
        ))}
      </ScrollView>
    </PopUpBody>
  );
}

/**
 * The sectors' pop-up, in the manner of the holdings': each sector with its drawing, the largest of the fund's
 * holdings that are in it, and its share. No frame draws it.
 */
function AllSectors({ fund, onClose }: { fund: MutualFund; onClose: () => void }) {
  return (
    <PopUpBody title="Sectors exposure" onClose={onClose}>
      {/* Gap: the first sector is 27 under the title, as the holdings are under their row; 17 inside the pop-up; no
          spacing tokens */}
      <View style={{ paddingTop: 17, paddingHorizontal: 17 }}>
        {fund.sectors.map((sector) => {
          const art = sectorArt[sector.name];
          return (
            <PopUpRow key={sector.name} name={sector.name} under={companiesIn(fund, sector.name)} share={sector.share}>
              {art !== undefined && <Image source={images[art].source} fadeDuration={0} resizeMode="contain" style={{ width: 26, height: 26 }} />}
            </PopUpRow>
          );
        })}
      </View>
    </PopUpBody>
  );
}

/**
 * What the NAV has done over the period the chart shows: where it is, its highest and lowest, and how far it has
 * moved from the period's start, written as the fund's facts are
 */
function spread(fund: MutualFund, period: Period, series: number[]): Fact[] {
  const nav = navOf(fund);
  const last = series[series.length - 1] ?? 1;
  const prices = series.map((value) => (nav * value) / last);
  const rupees = (price: number) => `Rs${price.toFixed(2)}`;
  const change = (last / (series[0] ?? 1) - 1) * 100;
  return [
    { label: 'Nav', value: rupees(nav) },
    { label: `${period} high`, value: rupees(prices.length > 0 ? Math.max(...prices) : nav) },
    { label: `${period} low`, value: rupees(prices.length > 0 ? Math.min(...prices) : nav) },
    { label: `${period} change`, value: `${change >= 0 ? '+' : ''}${change.toFixed(1)}%` },
  ];
}

/**
 * 101:17155: a row of a pop-up, 85 from one to the next: a 41 pt badge, a name over a line about it, and a share
 * of the fund in lavender, then a rule
 */
function PopUpRow({ name, under, share, children }: { name: string; under: string; share: number; children: React.ReactNode }) {
  return (
    // Gap: 20 from a row to its rule and 21 from a rule to the next row, no spacing tokens
    <View accessible style={{ gap: 20, paddingBottom: 21 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: SpacingScale.spaceLg }}>
        {/* Gap: the badge sits 1 under the name's top, no spacing token */}
        <View
          importantForAccessibility="no-hide-descendants"
          style={{ width: 41, height: 41, marginTop: 1, borderRadius: 20.5, backgroundColor: ColorScale.surfaceBase, alignItems: 'center', justifyContent: 'center' }}
        >
          {children}
          {/* Gap: the badge's 0.563 stroke is not the hairline */}
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 20.5, borderWidth: 0.563, borderColor: ColorScale.borderSubtle }]} />
        </View>
        {/* Gap: 1 under the name, no spacing token */}
        <View style={{ flex: 1, gap: 1 }}>
          {/* Gap: P3 on the 23 pt line this file gives it (the token's line is 25). A long name is given in full */}
          <GapText family="walsheim" size={17} lineHeight={23} color={ColorScale.contentPrimary}>{name}</GapText>
          <Small>{under}</Small>
        </View>
        {/* Gap: P3 on this file's line, in an accent colour with no content token */}
        <GapText family="walsheim" size={17} lineHeight={23} color={holdingInk} numberOfLines={1} style={{ marginLeft: SpacingScale.spaceXs }}>
          {shareOf(share)}
        </GapText>
      </View>
      <RowRule />
    </View>
  );
}

// MARK: Fund rank & review

/**
 * 532:9525: "Fund rank & review", 11 from the screen's sides and 39 under the status bar. It comes up from the foot of
 * the screen as a sheet does, whole, and goes back down to it. The dial does not go with the sheet: it is lifted off
 * the page where it is, over the sheet rising behind it, and settles the short way into the sheet's place for it, a
 * little smaller; going back, the sheet goes down and the dial sits on the page again. It is drawn here, over the
 * sheet, turned as the page's is. A tap outside the sheet, or on its cross, takes it back.
 *
 * The owner asked for this in place of the sheet opening out of the dial's round, which is how iOS has it.
 */
function RankSheetLayer({ from, size, insets, move, grow, rank, among, score, spin, label, onUp, onClose }: {
  from: Box; size: Size; insets: EdgeInsets; move: SharedValue<number>; grow: SharedValue<number>;
  rank: number; among: string; score: number; spin: number; label: string;
  /** It is drawn, under the foot of the screen: it can set off */
  onUp: () => void;
  onClose: () => void;
}) {
  // Three frames after it is there, so that the dial drawn here is over the page's before the page's is put out: a
  // canvas has its picture a frame or two after it is made, and set off after one frame the dial was gone for one
  const up = useRef(onUp);
  up.current = onUp;
  useEffect(() => {
    let frames = 3;
    let frame = requestAnimationFrame(function wait() {
      frames -= 1;
      if (frames > 0) frame = requestAnimationFrame(wait);
      else up.current();
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const to = { x: 11, y: insets.top + 39, width: size.width - 22, height: FundRankSheet.height };
  // The dial's own 200: from where it is on the page to where the sheet has it
  const dialTo = FundRankSheet.dialPlace(to.width);
  const dialScale = FundRankSheet.dialScale;
  // Its middle, which it grows and shrinks about: `grow` is its size, lifted at the tap and the sheet's at rest
  const half = DIAL_SIDE / 2;
  const middleFrom = { x: from.x + half, y: from.y + half };
  const middleTo = { x: to.x + dialTo.x + half * dialScale, y: to.y + dialTo.y + half * dialScale };
  // How far under its place the sheet starts: its top at the foot of the screen
  const drop = size.height - to.y;

  const cover = useAnimatedStyle(() => ({ opacity: unit(move.value) }));
  const risen = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - move.value) * drop }] }));
  // Only one dial is ever seen: this one while it is off its place on the page, the page's own (`lifted`) while it
  // is in it, the two changing over in one frame. Both seen at once, before the rise and after the fall, cast the
  // dial's shadow twice for a moment and it blinked. In its place this one is all but clear, not clear, so that
  // Android goes on drawing it: a canvas kept clear had no picture for the first frames it was wanted
  const dialAt = useAnimatedStyle(() => ({
    opacity: move.value > 0.001 ? 1 : 0.01,
    left: middleFrom.x + (middleTo.x - middleFrom.x) * move.value - half,
    top: middleFrom.y + (middleTo.y - middleFrom.y) * move.value - half,
    transform: [{ scale: grow.value }],
  }));

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      {/* The page is covered by its own ground, as it is behind a pop-up */}
      <Animated.View style={[StyleSheet.absoluteFill, cover]}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={[StyleSheet.absoluteFill, { backgroundColor: hex(0xf5f3f2, 0.94) }]}
        />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: to.x, top: to.y, width: to.width, height: to.height }, risen]}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: ColorScale.surfaceWidget, borderRadius: RadiusTokens.radius27 }, dsShadow('shadow3')]} />
        <View style={[StyleSheet.absoluteFill, { overflow: 'hidden', borderRadius: RadiusTokens.radius27 }]}>
          {/* A tap inside it is not a tap on the page behind it */}
          <Pressable accessible={false} onPress={() => {}} style={StyleSheet.absoluteFill} />
          <FundRankSheet rank={rank} among={among} score={score} onClose={onClose} />
        </View>
      </Animated.View>
      {/* 541:10777: the dial, as the page has it, turned to the rank it is on */}
      <Animated.View
        pointerEvents="none"
        accessible
        accessibilityLabel={label}
        style={[{ position: 'absolute', width: DIAL_SIDE, height: DIAL_SIDE }, dialAt]}
      >
        <FundDial.Still rank={String(rank)} score={score} worded spin={spin} />
      </Animated.View>
    </View>
  );
}

// MARK: The foot

/**
 * 101:15391: the wash at the foot of the screen, 125 tall, with "Ask advisor" and "Start SIP" on it
 * (`MutualFundFoot`). Gap: the frame blurs what is behind the wash by 12, and iOS has the system's thinnest
 * material there; here the page under it is veiled.
 */
function Foot({ size, insets, ownsFoot, covered, onAsk }: { size: Size; insets: EdgeInsets; ownsFoot: boolean; covered: boolean; onAsk: () => void }) {
  const whole = useSharedValue(1);
  const seen = useFollowing(covered ? 0 : 1, easeOut(0.2));
  const showing = useAnimatedStyle(() => ({ opacity: seen.value }));
  return (
    <>
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 125 }}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(250,250,248,0.72)' }]} />
        <LinearGradient colors={[footTop, footWash]} style={StyleSheet.absoluteFill} />
      </View>
      {ownsFoot && (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, showing]}>
          <MutualFundFoot move={whole} grow={whole} size={size} />
        </Animated.View>
      )}
      {/* The fund page's "Ask advisor" pill as something to tap: it opens the advisor's composer. The pill itself is
          drawn by `MutualFundFoot`, which a homepage may be carrying over the page. "Ask advisor" is 17 in and 17
          over the home indicator, whichever page draws it */}
      <Pressable
        onPress={onAsk}
        accessibilityRole="button"
        accessibilityLabel="Ask advisor"
        style={{ position: 'absolute', left: 17, top: size.height - 104 - footLift(insets.bottom), width: 169, height: 53, borderRadius: 26.5 }}
      />
    </>
  );
}

const pillFill = hex(0xf9f9f9); // Gap: #F9F9F9, the foot's pills, is unbound
const pillEdge = 'rgba(0,0,0,0.31)'; // Gap: black 31%, the pills' edge, is unbound
const promptInk = 'rgba(0,0,0,0.67)'; // Gap: black 67%, the advisor's prompt, is unbound

/** A place or a size between a homepage's and a fund page's */
function between(from: number, to: number, along: number) {
  'worklet';
  return from + (to - from) * along;
}

/** 0 until `grow` reaches `from`, 1 once it reaches `to` */
function rise(grow: number, from: number, to: number) {
  'worklet';
  return Math.min(Math.max((grow - from) / (to - from), 0), 1);
}

export type MutualFundFootProps = {
  /** How far the parts have travelled: 0 on a homepage, 1 on a fund's page */
  move: SharedValue<number>;
  /** How far they have changed size, and changed over from one page's contents to the other's */
  grow: SharedValue<number>;
  /** The whole screen */
  size: Size;
  /**
   * Where a homepage has its pill: its top this far above the foot of the screen, and, over a bar of tabs, it and
   * the mic this far in from the screen's sides (17 in from the middle 390, and the pill 294 across, without)
   */
  homeRise?: number;
  homeInset?: number;
};

/**
 * The bar at the foot of the mutual funds pages, as one thing that changes between them. On a homepage it is the
 * advisor's pill ("Ask your advisor", as `AdvisorBar` draws it at rest) and the mic. On a fund's page (101:15392)
 * the advisor's pill has drawn in to "Ask advisor", and the mic has opened out, into the room she left, as "Start
 * SIP". The bar can be anywhere between the two: it is what `FundPush` moves as a fund's page comes in, goes
 * back, or is dragged.
 *
 * Where its parts are and how big they are go separately, as the chat's page does when it grows out of its icon:
 * `move` is how far they have travelled and `grow` how far they have changed size, each from 0 on a homepage to 1
 * on a fund's page. Each has its own spring, so a part arrives a little ahead of its size, which goes just past
 * and settles.
 *
 * A homepage's pill is drawn in the middle 390 of the screen, as `AdvisorBar` draws it here; a fund page's pills
 * are 17 from the screen's edges, as on iOS. The bar moves between the two.
 */
export function MutualFundFoot({ move, grow, size, homeRise = 100, homeInset }: MutualFundFootProps) {
  const insets = useSafeAreaInsets();
  const wide = size.width;
  const side = (wide - 390) / 2;
  // A taller navigation bar lifts the pills clear of it, as it does the homepage's
  const foot = size.height - footLift(insets.bottom);

  // Both pills are 100 up from the foot on a homepage (more over its tabs) and 104 on a fund's page.
  // The advisor's pill: 294 across on a homepage (the row less the mic over its tabs), 169 on a fund's page.
  // The mic's 53 pt round, 9 clear of the homepage's pill, opens out into "Start SIP": from 9 clear of the
  // advisor's 169 to 17 short of the trailing edge, which is 178 across in the frame.
  const homeTop = foot - homeRise;
  const homeX = homeInset ?? 17 + side;
  const homeWidth = homeInset !== undefined ? wide - 2 * homeInset - 62 : 294;
  const homeMic = homeInset !== undefined ? wide - homeInset - 53 : 320 + side;
  const start = useAnimatedStyle(() => ({
    left: between(homeMic, 195, move.value),
    top: between(homeTop, foot - 104, move.value),
    width: between(53, wide - 212, grow.value),
  }));
  const advisor = useAnimatedStyle(() => ({
    left: between(homeX, 17, move.value),
    top: between(homeTop, foot - 104, move.value),
    width: between(homeWidth, 169, grow.value),
  }));
  // A pill of the foot (101:15393): its fill, its edge, and its own soft shadow.
  // Gap: the pill's own soft shadow, 0 3 15 at 3%, not a Shadow style
  const soft = useAnimatedStyle(() => ({
    boxShadow: [{ offsetX: 0, offsetY: 3, blurRadius: 2 * (15 - 7.5 * rise(grow.value, 0, 1)), spreadDistance: 0, color: 'rgba(0,0,0,0.03)' }],
  }));
  const startPill = useAnimatedStyle(() => ({ opacity: rise(grow.value, 0.15, 0.55) }));
  const startWords = useAnimatedStyle(() => ({ opacity: rise(grow.value, 0.5, 1) }));
  // The mic gives way in the middle of the pill it opens into; its drawing carries its shadow, 129 across around
  // its 53
  const mic = useAnimatedStyle(() => ({
    left: between(homeMic, 195, move.value) + between(53, wide - 212, grow.value) / 2 - 26.5 - 38,
    top: between(homeTop, foot - 104, move.value) - 35,
    opacity: 1 - rise(grow.value, 0.15, 0.55),
  }));
  // A homepage's plus and prompt stay where they are and are lost as the pill draws in over them; "Ask advisor"
  // comes in beside her face once it has
  const prompt = useAnimatedStyle(() => ({ opacity: 1 - rise(grow.value, 0, 0.35) }));
  const asking = useAnimatedStyle(() => ({ opacity: rise(grow.value, 0.5, 1) }));
  // Her face moves from beside the plus to the leading end of her pill, and grows from 30 to 39
  const face = useAnimatedStyle(() => {
    const across = between(32.9508, 42.8361, grow.value);
    return {
      left: between(homeX, 17, move.value) + between(39.525, 5.082, move.value),
      top: between(homeTop, foot - 104, move.value) + between(10.525, 5.082, move.value),
      width: across, height: across,
    };
  });
  // The drawing is laid out at its largest and scaled down to the frame, so it fills the frame as it grows
  const faceScale = useAnimatedStyle(() => ({ transform: [{ scale: between(32.9508, 42.8361, grow.value) / 42.8361 }] }));

  const pill = (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 26.5, backgroundColor: pillFill }, soft]} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 26.5, borderWidth: BorderTokens.hairline, borderColor: pillEdge }]} />
    </>
  );

  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <Animated.View style={[{ position: 'absolute', height: 53 }, start]}>
        <Animated.View style={[StyleSheet.absoluteFill, startPill]}>{pill}</Animated.View>
        {/* 101:15458: a plus and "Start SIP", in the middle of the pill; they come in once it has opened */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: 26.5, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SpacingScale.spaceXs },
            startWords,
          ]}
        >
          {/* The system's plus at 22 pt, drawn by hand, in its 19 × 26 */}
          <View style={{ width: 19, height: 26, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ position: 'absolute', width: 17, height: 2, borderRadius: 1, backgroundColor: ColorScale.contentPrimary }} />
            <View style={{ position: 'absolute', width: 2, height: 17, borderRadius: 1, backgroundColor: ColorScale.contentPrimary }} />
          </View>
          <DsText variant="h6" numberOfLines={1}>Start SIP</DsText>
        </Animated.View>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', width: 129, height: 129 }, mic]}>
        <Img name="MicButton" width={129} height={129} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', height: 53 }, advisor]}>
        {pill}
        <View style={[StyleSheet.absoluteFill, { borderRadius: 26.5, overflow: 'hidden' }]}>
          <Animated.View style={[StyleSheet.absoluteFill, prompt]}>
            <Img name="PlusIcon" width={13.0239} height={13.0156} style={{ position: 'absolute', left: 13.99, top: 20.82 }} />
            {/* Set as `AdvisorBar` sets it, so that the one takes over from the other without a jump */}
            <View style={{ position: 'absolute', left: 78, top: 15, width: 220 }}>
              <FigmaText face="walsheim" size={17} lineHeight={23} color={promptInk} numberOfLines={1}>Ask your advisor</FigmaText>
            </View>
          </Animated.View>
          {/* 101:15574 */}
          <Animated.View style={[{ position: 'absolute', left: 56, top: 15, width: 120 }, asking]}>
            <DsText variant="h6" numberOfLines={1}>Ask advisor</DsText>
          </Animated.View>
        </View>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute' }, face]}>
        {/* The agent's face is one drawing at either size: her round is 30 in the pill's 32.95 */}
        <Animated.View style={[styles.face, faceScale]}>
          <AgentFace picture="PillAvatar" face={30 / 32.9508} width={42.8361} height={42.8361} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

// MARK: Pushing the page

export type FundPushProps = {
  /** The fund whose page is up; setting it pushes the page, clearing it takes the page back */
  fund: MutualFund | null;
  /** The page wants to go: its back button, a drag in from its leading edge, or Android's own back */
  onBack: () => void;
  /** The whole screen, under the status bar and the navigation bar too */
  size: Size;
  /** A layer of the homepage's own has taken the screen over, so its advisor pill steps out of the way */
  hidesAdvisor?: boolean;
  /**
   * The homepage has a bar of tabs at its foot, and its pill is over it: its top `footRise` above the foot of the
   * screen, and it and its mic `footInset` in from the sides. Without, the pill is in its own place.
   */
  footRise?: number;
  footInset?: number;
  /**
   * The whole foot is being carried between this homepage and the app (`AppRoot`), and the homepage's own pill is
   * not drawn meanwhile
   */
  footCarried?: boolean;
  /** The homepage */
  children: React.ReactNode;
};

/**
 * Pushes a fund's page over a mutual funds homepage, with the foot's bar carried across as one thing
 * (`MutualFundFoot`): the homepage's advisor pill becomes the fund page's bar as the page comes in, and goes back
 * with it; while the page is dragged back from its leading edge, the bar follows the finger.
 *
 * At rest on the homepage the bar is `AdvisorBar`'s own, which is the one that opens the composer. The carried
 * bar takes its place, looking the same, only while a fund's page is up or on its way.
 */
export function FundPush({
  fund, onBack, size, hidesAdvisor = false, footRise = 100, footInset, footCarried = false, children,
}: FundPushProps) {
  /** The fund whose page is drawn, which stays while its page leaves */
  const [shown, setShown] = useState<MutualFund | null>(fund);
  /**
   * Where the bar is between the homepage's, 0, and the fund page's, 1: how far it has travelled, and how far it
   * has changed size. Opened with a fund's page already up (`EXPO_PUBLIC_MF_FUND=1`), it starts there.
   */
  const move = useSharedValue(fund ? 1 : 0);
  const grow = useSharedValue(fund ? 1 : 0);
  /** The carried bar is up, and the homepage's own is hidden under it */
  const [carries, setCarries] = useState(fund !== null);
  const [hidesOwn, setHidesOwn] = useState(fund !== null);
  /** A fund's page has something up over the whole of it (its pop-up of holdings), and the bar is out of the way */
  const [covered, setCovered] = useState(false);
  const [directCovered, setDirectCovered] = useState(false);
  /**
   * The Direct plan's page that a Regular plan's has pushed over itself ("View Direct Fund"); back from it is the
   * Regular plan's page again
   */
  const [direct, setDirect] = useState<MutualFund | null>(null);
  const [directShown, setDirectShown] = useState<MutualFund | null>(null);

  const latest = useRef({ fund, direct, onBack });
  latest.current = { fund, direct, onBack };
  const id = fund ? fundId(fund) : null;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (fund) {
      setCarries(true);
      setHidesOwn(true);
      setShown(fund);
      // The bar's springs are the chat's, from where it grows out of its icon. Opening: it travels a little ahead
      // of its size, which goes just past and settles. Closing: tighter, with only a small give.
      animate(move, 1, OPEN_MOVE);
      animate(grow, 1, OPEN_GROW);
    } else {
      setDirect(null);
      animate(move, 0, CLOSE_MOVE);
      // Waits for the spring to come fully to rest: the homepage's own bar stands still
      animate(grow, 0, CLOSE_GROW, (finished) => {
        if (!finished || latest.current.fund !== null) return;
        // The homepage's own bar comes back under the carried one, which then goes
        setHidesOwn(false);
        setTimeout(() => {
          if (latest.current.fund === null) setCarries(false);
        }, 250);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Android's own back takes the Direct plan's page away first, then the fund's
  const up = fund !== null;
  useEffect(() => {
    if (!up) return undefined;
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (latest.current.direct) setDirect(null);
      else latest.current.onBack();
      return true;
    });
    return () => handler.remove();
  }, [up]);

  /** Opens a Regular plan's Direct plan: its page is pushed in over the Regular one's, and back from it is the Regular plan's page again */
  const open = (plan: MutualFund) => {
    if (direct !== null) return;
    setDirectShown(plan);
    setDirect(plan);
  };

  /**
   * The page is being dragged back: the bar goes with the finger. When the finger lets go without taking the
   * page back, the page's own spring brings both home.
   */
  const pull = (share: number) => {
    if (share <= 0) {
      animate(move, 1, spring(0.35, 0.9));
      animate(grow, 1, spring(0.35, 0.9));
    } else {
      move.value = 1 - share;
      grow.value = 1 - share;
    }
  };

  const hides = covered || directCovered;
  const seen = useFollowing(hides ? 0 : 1, easeOut(0.2));
  const showing = useAnimatedStyle(() => ({ opacity: seen.value }));
  const drawn = fund ?? shown;
  const directDrawn = direct ?? directShown;

  return (
    <View style={{ flex: 1 }}>
      {/* The advisor stays at the foot of the homepage, as on the other pages. The homepage is under it, so that
          its funds' rows can be held and swiped to the advisor */}
      <AdvisorBar size={size} hidden={hidesOwn || hidesAdvisor} pillRise={footRise} pillInset={footInset} carried={footCarried}>
        <View style={{ flex: 1 }} importantForAccessibility={fund !== null ? 'no-hide-descendants' : 'auto'}>
          {children}
        </View>
      </AdvisorBar>
      {/* iOS push: the fund's page comes in from the trailing edge, over the homepage */}
      <Presence
        show={fund !== null}
        enter={{ x: size.width, motion: PUSH }}
        exit={{ x: size.width, motion: PUSH }}
        onGone={() => {
          setShown(null);
          setCovered(false);
        }}
        style={StyleSheet.absoluteFill}
        pointerEvents="auto"
      >
        {drawn && (
          <MutualFundDetail key={fundId(drawn)} fund={drawn} ownsFoot={false} onPull={pull} onDirect={open} onBack={onBack} onCovered={setCovered} />
        )}
      </Presence>
      {/* 188:13578: a Regular plan's Direct one, pushed in over it the same way. The foot stays as it is under both. */}
      <Presence
        show={direct !== null}
        enter={{ x: size.width, motion: PUSH }}
        exit={{ x: size.width, motion: PUSH }}
        onGone={() => {
          setDirectShown(null);
          setDirectCovered(false);
        }}
        style={StyleSheet.absoluteFill}
        pointerEvents="auto"
      >
        {directDrawn && (
          <MutualFundDetail key={fundId(directDrawn)} fund={directDrawn} ownsFoot={false} onBack={() => setDirect(null)} onCovered={setDirectCovered} />
        )}
      </Presence>
      {carries && (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, showing]}>
          <MutualFundFoot move={move} grow={grow} size={size} homeRise={footRise} homeInset={footInset} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  face: { position: 'absolute', left: 0, top: 0, width: 42.8361, height: 42.8361, transformOrigin: 'left top' },
});
