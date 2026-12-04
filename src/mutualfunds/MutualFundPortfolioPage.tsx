import MaskedViewClass from '@react-native-masked-view/masked-view';
import { Canvas, Group, LinearGradient as SkiaLinearGradient, Path, Rect, Skia, vec } from '@shopify/react-native-skia';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, useWindowDimensions, View, ViewProps } from 'react-native';
import { GestureDetector, GestureStateManager, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation, scrollTo, SharedValue, useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle,
  useDerivedValue, useReducedMotion, useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path as SvgPath } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import {
  animate, BorderTokens, ColorScale, easeInOut, footLift, GapText, Haptics, hex, Img, RadiusTokens, SpacingScale, spring,
} from '../ds';
import {
  AdvisorComposer, AdvisorField, AdvisorFootBlur, advisoryCard, Askable, SwipeShield, useAskAbout,
} from './AdvisorBar';
import { FundSwitchAdvice, FundSwitchRow, ScreenRect } from './MutualFundCards';
import { FundGlow } from './MutualFundDetail';
import { growthCurve } from './MutualFundGrowthChart';
import { rupees } from './MutualFundPortfolio';
import { PortfolioHistory } from './MutualFundPortfolioHistory';
import { FundSwitchPlan } from './MutualFundSwitchPlan';
import { dsShadow, DsSurface, gapStyle, RollingText } from './parts';

// The masked view's typings are a class React 19 does not take as a component (as in `MutualFundsHomeV2`)
const MaskedView = MaskedViewClass as unknown as React.ComponentType<ViewProps & { maskElement: React.ReactElement }>;

/**
 * Figma "iPhone 14 Plus - 566" (839:7899, file `sub7vIn6sMBlHb4SIWHyek`) and, for its review, "iPhone 14 Plus - 565"
 * (808:14756): the mutual funds' portfolio, a page of its own and not a tab of the explore page's
 * (`MutualFundPortfolio` is that one). A back button and "Mutual funds" stay at the top. Under them a card of what is
 * held: what it is worth, how that has moved, the chart and the stretches it can be over. Under the card, the review:
 * "From Advisor" and "Your Funds", the monthly portfolio reviews, and what the advisor says to do. At the foot, the
 * advisor's field. (iOS `MutualFundPortfolioPage.swift`.)
 *
 * The review is a sheet over the card, and the two frames are its two places. The page opens on the card alone,
 * which the owner asked for: nothing of the review is seen. A moment later the sheet comes up over the chart to where
 * 808:14756 has it, 90 under the card's top, out of nothing as it comes, with its edge and its light; and the card
 * goes back behind it, a little smaller. At the bar's trailing end an eye shows what the portfolio is worth or hides
 * it (`PortfolioAmountEye`). A drag down on the sheet sends it back under the card, where 839:7899 has the review,
 * and the card comes forward again, whole; a drag up brings the sheet over again. With the sheet up the review
 * scrolls inside it, under its tabs, which stay at its top.
 *
 * It is one scroll view: the card is behind it and does not scroll, and the sheet is what scrolls, at rest in one of
 * its two places (`rest`). Once it is up its ground, its top line and its tabs stay where they are and the rest goes
 * up under the tabs.
 *
 * Every figure is the frames' own, as written. The review is 808:14756's throughout ("Monthly portfolio reviews" and
 * "Advisor actions" in H4, the advice on a card with an edge); 839:7899 draws the same things smaller and a little
 * closer together.
 *
 * The advisor's field at the foot opens her composer (`AdvisorField`, `AdvisorComposer`), and the page's three cards
 * are widgets: held to lift them out with questions, swiped right to send them to her (`Askable`; the card of what is
 * held only while the sheet is not over it). A tap on the advice opens "Switch fund plan" (`FundSwitchPlan`), its two
 * rows carried over, as on a fund's page. The stretches, "Your Funds" and "December" do nothing yet, there being no
 * frame of what they open.
 *
 * Here (Android):
 * - The scroll view starts where the sheet's top is when it is up, so the card's top, with its worth, is never under
 *   it: that part of the card takes its own touches (hold, swipe, the drag that hides the worth), as iOS lets it
 *   through the scroll. A drag on the chart, under the scroll, moves the sheet, as on iOS; a hold there does not lift
 *   the card.
 * - The sheet comes to rest at its places by the scroll view's own snapping (`snapToOffsets`, set as each drag
 *   begins from `rest`'s rules), not iOS's soft 0.62 s spring; the first rise is the frame's spring (0.6, 0.88).
 * - What scrolls out under the tabs is covered by a copy of the sheet's ground that fades in over 20, where iOS masks
 *   it away.
 * - Android's back closes "Switch fund plan" (or the composer, or a held card) first, then takes the page away.
 */
export type FundPortfolioPageProps = {
  onBack: () => void;
};

/** How far under the status bar the card's top is (839:7914: 120 in a frame whose status bar is 44) */
const CARD_TOP = 76;
/** How far under the status bar the sheet's top is while it is down: its tabs, 14 under it, are where 839:7907 has them, at 499 */
const DOWN_TOP = 441;
/** And while it is up (808:14866: at 210), 90 under the card's top, where the chart begins */
const UP_TOP = 166;
/** How far the sheet comes up */
const RISE = DOWN_TOP - UP_TOP;

/** How far a drag has to be heading for the sheet to go that way; short of it, it goes to the nearer place */
const THROWN = 24;
/** The sheet's first rise. (iOS settles from under a finger on a soft 0.62 s spring: here the scroll's own snap does.) */
const RISING = spring(0.6, 0.88);
/** How much smaller the card is behind the sheet */
const SET_BACK = 0.06;
/** The tabs' room at the sheet's top: 14 over them and their 53 */
const TABS_ROOM = 67;

// The fund page's pop-ups' springs: it travels a little ahead of its size, which goes just past and settles; closing
// is tighter
const OPEN_MOVE = spring(0.5, 0.78);
const OPEN_GROW = spring(0.58, 0.7);
const CLOSE_MOVE = spring(0.42, 0.84);
const CLOSE_GROW = spring(0.46, 0.76);

const titleInk = '#000000'; // Gap: #000000, the bar's title, is unbound
const restingInk = 'rgba(0,0,0,0.67)'; // Gap: black 67%, the tab not chosen, is unbound
const edgeInk = 'rgba(0,0,0,0.18)'; // Gap: black 18%, the sheet's top edge, is unbound
const footWash = (opacity: number) => hex(0xf3f6f3, opacity); // Gap: #F3F6F3, the wash under the field, is unbound

/**
 * Where the page comes to rest, as how far it is scrolled: 0 with the sheet down, `RISE` with it up, more with the
 * review scrolled inside it. `started` is where it was when the finger came down and `aimed` where it would run on to
 * if left alone.
 *
 * From inside the review it goes no lower than up: the sheet stays over the card, and a second drag sends it down.
 * From under its place it goes no higher than up. Between the two it goes the way it was heading, or to the nearer
 * when it was hardly moved. (The scroll view's snapping is set from these rules as each drag begins.)
 */
function rest(started: number, aimed: number): number {
  if (started > RISE + 1) return Math.max(aimed, RISE);
  if (aimed >= RISE) return started < RISE - 1 ? RISE : aimed;
  const moved = aimed - started;
  if (moved > THROWN) return RISE;
  if (moved < -THROWN) return 0;
  return aimed > RISE / 2 ? RISE : 0;
}

/** What the page's sheet rests at (Swift `FundPortfolioPage.rest(from:aimed:)` and its places) */
const SheetRest = { rest, cardTop: CARD_TOP, downTop: DOWN_TOP, upTop: UP_TOP, rise: RISE };

function FundPortfolioPageView({ onBack }: FundPortfolioPageProps) {
  const window = useWindowDimensions();
  /** The screen's height as first laid out: the keyboard may shorten the window, and nothing here moves for it */
  const [tall, setTall] = useState<number | null>(null);
  const size = { width: window.width, height: tall ?? window.height };
  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: ColorScale.surfaceBase }]}
      onLayout={(event) => {
        const { height } = event.nativeEvent.layout;
        setTall((before) => Math.max(before ?? 0, height));
      }}
    >
      {/* The advisor's composer comes out of her field, 104 above the foot of the screen, and a held card is lifted
          over everything */}
      <AdvisorComposer size={size} pillRise={104}>
        <PortfolioPage onBack={onBack} size={size} />
      </AdvisorComposer>
    </View>
  );
}

export const FundPortfolioPage = Object.assign(FundPortfolioPageView, SheetRest);

/** "Switch fund plan" is up, or on its way there or back: where the advice's two rows were on screen when it opened */
type SwitchRows = { sell: ScreenRect; buy: ScreenRect };

function PortfolioPage({ onBack, size }: FundPortfolioPageProps & { size: { width: number; height: number } }) {
  const insets = useSafeAreaInsets();
  const top = insets.top;
  /** How far the sheet's scroll is scrolled */
  const scrolled = useSharedValue(0);
  /** How far up the sheet is, 0 down to 1 up */
  const raised = useDerivedValue(() => Math.min(Math.max(scrolled.value / RISE, 0), 1));
  /** The sheet has come up once. Until it has, it is as much there as it is up */
  const arrived = useSharedValue(0);
  /** The sheet is all but down, and the card of what is held is a widget */
  const [down, setDown] = useState(true);
  /** How many of the digits of what the portfolio is worth are hidden on the card, from its trailing end */
  const [hiddenDigits, setHiddenDigits] = useState(0);
  /** Where the worth is written on screen */
  const worthPlace = useRef<ScreenRect>({ x: 0, y: 0, width: 0, height: 0 });
  /** A finger is dragging across the worth: how many digits were hidden when it came down, and how far it has to go for one more */
  const hiding = useRef<{ from: number; step: number } | null>(null);
  const [switchPlan, setSwitchPlan] = useState<SwitchRows | null>(null);
  /** How far the two rows have travelled to their places on that page, and how far they have grown */
  const switchMove = useSharedValue(0);
  const switchGrow = useSharedValue(0);
  /** The drag under way began from inside the review, past the sheet's upper place */
  const [inside, setInside] = useState(false);

  const scroll = useAnimatedRef<Animated.ScrollView>();
  /** The sheet's first rise, followed by the scroll while it runs; -1 when it is not running */
  const rising = useSharedValue(-1);
  useAnimatedReaction(
    () => rising.value,
    (y) => {
      if (y >= 0) scrollTo(scroll, 0, y, false);
    },
  );

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrolled.value = event.contentOffset.y;
    },
    onBeginDrag: (event) => {
      // A finger has the sheet: the first rise gives way to it
      cancelAnimation(rising);
      rising.value = -1;
      scheduleOnRN(setInside, event.contentOffset.y > RISE + 1);
    },
  });

  // The sheet passes halfway, and once it is all the way up it is there for good
  useAnimatedReaction(
    () => raised.value > 0.5,
    (now, before) => {
      if (before !== null && now !== before) scheduleOnRN(Haptics.settle);
    },
  );
  useAnimatedReaction(
    () => raised.value >= 0.999,
    (up) => {
      if (up) arrived.value = 1;
    },
  );
  useAnimatedReaction(
    () => raised.value < 0.05,
    (now, before) => {
      if (now !== before) scheduleOnRN(setDown, now);
    },
  );

  // The card first, then the sheet over it, unless a finger has already moved it. The sheet sets off 0.4 s before the
  // card's figures have run and its chart is drawn (`PortfolioWorthCard`), which the owner asked for
  useEffect(() => {
    const held = setTimeout(() => {
      if (scrolled.value >= 1) return;
      rising.value = scrolled.value;
      animate(rising, RISE, RISING, () => {
        rising.value = -1;
      });
    }, (PORTFOLIO_LEAD + PORTFOLIO_RUN - 0.4) * 1000);
    return () => clearTimeout(held);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // MARK: Switch fund plan

  const openSwitchPlan = (rows: SwitchRows) => {
    if (switchPlan !== null) return;
    switchMove.value = 0;
    switchGrow.value = 0;
    setSwitchPlan(rows);
    animate(switchMove, 1, OPEN_MOVE);
    animate(switchGrow, 1, OPEN_GROW);
  };

  /** Back: the two cards go back into their rows, and the page goes once they are there */
  const closeSwitchPlan = () => {
    if (switchPlan === null || switchGrow.value <= 0) return;
    animate(switchMove, 0, CLOSE_MOVE);
    animate(switchGrow, 0, CLOSE_GROW, (finished) => {
      if (finished) setSwitchPlan(null);
    });
  };

  // Android's back takes the page away; "Switch fund plan" takes it first while it is up (its own handler)
  const backRef = useRef(onBack);
  backRef.current = onBack;
  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      backRef.current();
      return true;
    });
    return () => handler.remove();
  }, []);

  // MARK: Hiding the worth

  const hideTo = (now: number) => {
    setHiddenDigits((before) => {
      if (now === before) return before;
      Haptics.meterTick(0.5);
      return now;
    });
  };

  /**
   * A drag across what the portfolio is worth hides it digit by digit, which the owner asked for: leftwards, one more
   * digit is hidden for each digit's width the finger goes, from the trailing end; rightwards, they come back the same
   * way. A soft tick goes with each. It counts only where it began on the worth, and set off sideways.
   */
  const latest = useRef({ hiddenDigits, hideTo });
  latest.current = { hiddenDigits, hideTo };
  const hideDrag = usePanGesture(
    useMemo(
      () => ({
        runOnJS: true,
        activeOffsetX: [-6, 6] as [number, number],
        failOffsetY: [-6, 6] as [number, number],
        onBegin: (event: { absoluteX: number; absoluteY: number; handlerTag: number }) => {
          const place = worthPlace.current;
          const inside = event.absoluteX >= place.x - 22 && event.absoluteX <= place.x + place.width + 22
            && event.absoluteY >= place.y - 14 && event.absoluteY <= place.y + place.height + 14;
          if (!inside || place.width === 0) GestureStateManager.fail(event.handlerTag);
        },
        onActivate: () => {
          hiding.current = { from: latest.current.hiddenDigits, step: Math.max(worthPlace.current.width / PORTFOLIO_DIGITS, 12) };
        },
        onUpdate: (event: { translationX: number }) => {
          const drag = hiding.current;
          if (!drag) return;
          const more = Math.round(-event.translationX / drag.step);
          latest.current.hideTo(Math.min(Math.max(drag.from + more, 0), PORTFOLIO_DIGITS));
        },
        onFinalize: () => {
          hiding.current = null;
        },
      }),
      [],
    ),
  );

  // MARK: Layout

  /** How tall the sheet's scroll is: from the sheet's upper place to the foot of the screen */
  const viewport = size.height - (top + UP_TOP);
  // The card goes back behind the sheet as it comes up: smaller, about the line where its chart begins, which is
  // where the sheet's edge comes to, so that none of the chart shows over the edge
  const setBack = useAnimatedStyle(() => ({ transform: [{ scale: 1 - SET_BACK * raised.value }] }));

  return (
    <View style={{ flex: 1, backgroundColor: ColorScale.surfaceBase }}>
      {/* 839:7912: the card, and under it the day its figures are of */}
      <GestureDetector gesture={hideDrag}>
        <Animated.View
          collapsable={false}
          style={[
            {
              position: 'absolute', left: SpacingScale.spaceMdLg, right: SpacingScale.spaceMdLg, top: top + CARD_TOP,
              alignItems: 'center', transformOrigin: ['50%', UP_TOP - CARD_TOP, 0],
            },
            setBack,
          ]}
        >
          {/* Behind the page's scroll, and a widget only while the sheet is not over it */}
          <Askable
            context={advisoryCard('portfolioWorth', () => <PortfolioWorthCard />)}
            enabled={down && switchPlan === null}
            style={{ alignSelf: 'stretch' }}
          >
            <PortfolioWorthCard
              runs
              hidden={hiddenDigits}
              onWorthPlace={(place) => {
                worthPlace.current = place;
              }}
            />
          </Askable>
          {/* 839:7913. Gap: Outfit Regular 13/19 in the frame (P5 on a 19 pt line); GT Walsheim here. Gap: 15 under
              the card, no spacing token */}
          <GapText family="walsheim" size={13} lineHeight={19} color={ColorScale.contentSecondary} numberOfLines={1} style={{ marginTop: 15 }}>
            Mutual fund data is refreshed 27 days ago
          </GapText>
        </Animated.View>
      </GestureDetector>

      <Animated.ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        // Its two places: from under up, a throw stops at up; from inside the review, at up on its way down
        snapToOffsets={inside ? [RISE] : [0, RISE]}
        snapToStart={!inside}
        snapToEnd={false}
        style={{ position: 'absolute', left: 0, right: 0, top: top + UP_TOP, bottom: 0 }}
        contentContainerStyle={{ paddingTop: RISE }}
      >
        <Sheet
          scrolled={scrolled}
          raised={raised}
          arrived={arrived}
          viewport={viewport}
          carried={switchPlan !== null}
          onDetails={(sell, buy) => openSwitchPlan({ sell, buy })}
        />
      </Animated.ScrollView>

      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top }}>
        <Bar onBack={onBack} hidden={hiddenDigits} onHidden={setHiddenDigits} />
      </View>
      <Foot />

      {switchPlan !== null && (
        // 839:7301: "Switch fund plan", over the whole page, the advice's two rows carried into it
        <FundSwitchPlan sell={switchPlan.sell} buy={switchPlan.buy} move={switchMove} grow={switchGrow} edged onBack={closeSwitchPlan} />
      )}
    </View>
  );
}

// MARK: The top bar

/** The back button's drawing at 49.9 across its 54: it carries its own soft shadow, 262 × 261 around its 54 × 53 */
const BACK = { width: (262 * 49.925) / 54, height: (261 * 49) / 53 };

/**
 * 839:7903, 808:14763: the bar, 67 tall under the status bar: the back button, 50 across, "Mutual funds" a point
 * before its middle, and at its trailing end the eye (`PortfolioAmountEye`)
 */
function Bar({ onBack, hidden, onHidden }: { onBack: () => void; hidden: number; onHidden: (hidden: number) => void }) {
  return (
    <View pointerEvents="box-none" style={{ height: 67, flexDirection: 'row', alignItems: 'center' }}>
      {/* Gap: Rg 19/25 has no text style (H5 is Medium, on a 27 pt line) */}
      <View pointerEvents="none" style={{ ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' }}>
        <GapText family="walsheim" size={19} lineHeight={25} color={titleInk} numberOfLines={1} accessibilityRole="header" style={{ transform: [{ translateX: -1 }] }}>
          Mutual funds
        </GapText>
      </View>
      {/* 839:7904: the category pages' back button at 49.9 */}
      <Pressable
        onPress={() => {
          Haptics.tap();
          onBack();
        }}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={{ marginLeft: SpacingScale.spaceMdLg, width: 49.925, height: 49 }}
      >
        <Img
          name="MFCatBack"
          width={BACK.width}
          height={BACK.height}
          style={{ position: 'absolute', left: (49.925 - BACK.width) / 2, top: (49 - BACK.height) / 2 + (4 * 49) / 53 }}
        />
      </Pressable>
      <View style={{ flex: 1 }} />
      {/* Not the frame's: it has the stretches here while the sheet is up (839:7727, "All 5Y"). The owner asked for an
          eye in their place. The eye's own mark ends 15 from the screen's edge, 9 inside its tap target.
          Gap: 6 from the tap target to the screen's edge, no spacing token */}
      <View style={{ marginRight: 6 }}>
        <PortfolioAmountEye hidden={hidden} onHidden={onHidden} />
      </View>
    </View>
  );
}

/**
 * The eye at the bar's trailing end, which the owner asked for and no frame draws (it was a black switch first):
 * open, what the portfolio is worth is written on its card; struck through, it is hidden. A tap changes it over.
 * (Swift's `@Binding var hidden` is `hidden` and `onHidden`.)
 */
function PortfolioAmountEye({ hidden, onHidden }: { hidden: number; onHidden: (hidden: number) => void }) {
  /** All of it is hidden: a drag across the worth can hide some */
  const shut = hidden >= PORTFOLIO_DIGITS;
  return (
    <Pressable
      onPress={() => {
        Haptics.tap();
        // Some of it showing, it is all hidden; all hidden, it is all shown
        onHidden(shut ? 0 : PORTFOLIO_DIGITS);
      }}
      accessibilityRole="button"
      accessibilityLabel={shut ? 'Show portfolio amount' : 'Hide portfolio amount'}
      // The eye is about 26 across; its tap target is 44
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
    >
      <EyeGlyph shut={shut} color={ColorScale.surfaceInverse} />
    </Pressable>
  );
}

/** SF Symbols' "eye" and "eye.slash" at 20 pt, medium, drawn by hand */
function EyeGlyph({ shut, color }: { shut: boolean; color: string }) {
  return (
    <Svg width={27} height={19} viewBox="0 0 27 19">
      <SvgPath
        d="M13.5 2.2C7.9 2.2 3.6 6.1 1.8 9.5c1.8 3.4 6.1 7.3 11.7 7.3s9.9-3.9 11.7-7.3C23.4 6.1 19.1 2.2 13.5 2.2Z"
        fill="none"
        stroke={color}
        strokeWidth={1.9}
        strokeLinejoin="round"
      />
      <Circle cx={13.5} cy={9.5} r={4.4} fill={color} />
      <Circle cx={13.5} cy={9.5} r={1.6} fill={ColorScale.surfaceBase} />
      {shut && (
        <>
          {/* The page's ground either side of the stroke, so it reads as cut through the eye */}
          <SvgPath d="M4.2 0.6L22.8 18.4" stroke={ColorScale.surfaceBase} strokeWidth={4.6} strokeLinecap="round" />
          <SvgPath d="M4.2 0.6L22.8 18.4" stroke={color} strokeWidth={1.9} strokeLinecap="round" />
        </>
      )}
    </Svg>
  );
}

// MARK: The review

type SheetProps = {
  scrolled: SharedValue<number>;
  raised: Readonly<SharedValue<number>>;
  arrived: SharedValue<number>;
  /** How tall the scroll is */
  viewport: number;
  /** The advice's two rows are away, on "Switch fund plan" */
  carried: boolean;
  onDetails: (sell: ScreenRect, buy: ScreenRect) => void;
};

/**
 * 808:14866: the sheet. Its ground, its top edge and its tabs stop at the scroll's top, as far down the screen as the
 * sheet's top is when it is up, while what is in it scrolls on under the tabs.
 */
function Sheet({ scrolled, raised, arrived, viewport, carried, onDetails }: SheetProps) {
  const pinned = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, scrolled.value - RISE) }] }));
  const lit = useAnimatedStyle(() => ({ opacity: raised.value }));
  const seen = useAnimatedStyle(() => ({ opacity: arrived.value > 0 ? 1 : raised.value }));
  // Gap: the sheet's top corners are rounded by 33, which has no radius token
  const corners = { borderTopLeftRadius: 33, borderTopRightRadius: 33 };

  return (
    // Room to scroll the last card clear of the field. It is at least as tall as the scroll, so that it always comes up
    <Animated.View style={[{ minHeight: viewport, paddingBottom: SpacingScale.space10xl + SpacingScale.spaceMdLg }, seen]}>
      {/* The sheet's ground. Down, it is the page's own and has no edge, as 839:7899 has it; coming up it takes the
          light of 808:14757 … 808:14760 (the fund page's, in two yellows: `FundGlow`) */}
      <Animated.View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: viewport }, pinned]}
      >
        <SheetGround corners={corners} lit={lit} />
      </Animated.View>

      {/* The tabs' room: they are over this, and stay at the sheet's top */}
      <View style={{ height: TABS_ROOM }} />
      {/* 839:7888 */}
      <Heading words="Monthly portfolio reviews" style={{ marginTop: SpacingScale.space4xl }} />
      {/* (The frame had "View previous reports" small under the heading, 839:7898, and took it away.)
          Gap: 23 over the card, no spacing token */}
      <Askable context={advisoryCard('monthlyReview', () => <PortfolioMonthCard />)} style={{ marginHorizontal: SpacingScale.spaceMdLg, marginTop: 23 }}>
        <PortfolioMonthCard />
      </Askable>
      {/* 839:7889. Gap: 37 under the card, no spacing token */}
      <Heading words="Advisor actions" style={{ marginTop: 37 }} />
      {/* Gap: 23 under the heading, no spacing token */}
      <Askable
        context={advisoryCard('portfolioSwitch', () => <PortfolioSwitchCard />)}
        radius={RadiusTokens.radius27}
        style={{ marginHorizontal: SpacingScale.spaceMdLg, marginTop: 23 }}
      >
        <PortfolioSwitchCard carried={carried} onDetails={onDetails} />
      </Askable>

      {/* What scrolls goes out under the tabs: gone by their foot. (iOS masks it away; here a copy of the ground,
          fading out over 20, covers it.) */}
      <Animated.View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: TABS_ROOM - 12 + 20 }, pinned]}
      >
        <MaskedView
          style={StyleSheet.absoluteFill}
          maskElement={(
            <View style={StyleSheet.absoluteFill}>
              <View style={{ height: TABS_ROOM - 12, backgroundColor: '#000000' }} />
              <LinearGradient colors={['#000000', '#00000000']} style={{ height: 20 }} />
            </View>
          )}
        >
          <SheetGround corners={corners} lit={lit} />
        </MaskedView>
      </Animated.View>

      {/* 839:7907, 808:14867. Gap: 14 under the sheet's top, no spacing token */}
      <Animated.View style={[{ position: 'absolute', left: SpacingScale.spaceLg, right: SpacingScale.spaceLg, top: 14 }, pinned]}>
        <SheetTabs lit={lit} />
      </Animated.View>

      {/* 808:14866: a line along the sheet's top, which thins out round the corners. Gap: a 1 pt edge, not the hairline */}
      <Animated.View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: 66 }, pinned, lit]}
      >
        <MaskedView
          style={StyleSheet.absoluteFill}
          maskElement={<LinearGradient colors={['#000000', '#00000000']} locations={[0, 0.5]} style={StyleSheet.absoluteFill} />}
        >
          <View style={[StyleSheet.absoluteFill, corners, { borderWidth: 1, borderBottomWidth: 0, borderColor: edgeInk }]} />
        </MaskedView>
      </Animated.View>
    </Animated.View>
  );
}

/** The sheet's ground: the page's own, with the review's light coming in as the sheet comes up */
function SheetGround({ corners, lit }: { corners: object; lit: ReturnType<typeof useAnimatedStyle> }) {
  return (
    <View style={[StyleSheet.absoluteFill, corners, { overflow: 'hidden', backgroundColor: ColorScale.surfaceBase }]}>
      {/* The light is drawn 146 further down in the fund's page than it is in the sheet */}
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: -146, height: 1000 }, lit]}>
        <FundGlow tint="review" />
      </Animated.View>
    </View>
  );
}

/**
 * 839:7907, 808:14867: "From Advisor", chosen, on a black pill, and "Your Funds". Their ground is the sunken one on
 * the page and white on the sheet
 */
function SheetTabs({ lit }: { lit: ReturnType<typeof useAnimatedStyle> }) {
  return (
    // Gap: 3 inside the tabs' ground and 2 between the two halves, no spacing tokens
    <View style={{ height: 53, padding: 3, flexDirection: 'row', gap: 2 }}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius27, backgroundColor: ColorScale.surfaceSunken2 }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius27, backgroundColor: ColorScale.surfaceWidget }, lit]} />
      {/* 839:7911: P4 on the 21 pt line the frame gives it (the token's line is 23) */}
      <View
        accessible
        accessibilityRole="tab"
        accessibilityState={{ selected: true }}
        style={{ flex: 1, borderRadius: 999, backgroundColor: ColorScale.surfaceInverse, alignItems: 'center', justifyContent: 'center' }}
      >
        <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentOnColor} numberOfLines={1}>From Advisor</GapText>
      </View>
      {/* 839:7909. Gap: Rg 17/23 at black 67% (P3's face on a 23 pt line), 38 into its half */}
      <View accessible accessibilityRole="tab" style={{ flex: 1, justifyContent: 'center', paddingLeft: 38 }}>
        <GapText family="walsheim" size={17} lineHeight={23} color={restingInk} numberOfLines={1}>Your Funds</GapText>
      </View>
    </View>
  );
}

/**
 * A heading of the review's (839:7888, 839:7889): H4 on the 29 pt line the frame gives it (the token's line is 35).
 * Gap: Outfit Medium in the frame; GT Walsheim here.
 */
function Heading({ words, style }: { words: string; style?: object }) {
  return (
    <GapText
      family="walsheim"
      medium
      size={23}
      lineHeight={29}
      color={ColorScale.contentPrimary}
      numberOfLines={1}
      accessibilityRole="header"
      style={[{ marginLeft: SpacingScale.spaceLg }, style]}
    >
      {words}
    </GapText>
  );
}

// MARK: The foot

/**
 * 839:7948: the foot, 125 tall with the home indicator's room: the page fades into a pale wash, and on it the
 * advisor's field (839:7951, the chat's input as the agent's entrypoint), its foot 49 over the screen's
 */
function Foot() {
  const insets = useSafeAreaInsets();
  return (
    <>
      {/* Behind the field, what scrolls under it is blurred, more the lower it is (`AdvisorFootBlur`), which the owner
          asked for; the frame's pale wash is over the blur, thinner than drawn so the blur shows */}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 150 + footLift(insets.bottom) }}>
        <AdvisorFootBlur style={StyleSheet.absoluteFill} />
        <LinearGradient colors={[footWash(0), footWash(0.5)]} style={StyleSheet.absoluteFill} />
      </View>
      {/* Gap: the field's foot is 49 over the screen's, no spacing token */}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 49 + footLift(insets.bottom), alignItems: 'center' }}>
        <AdvisorField />
      </View>
    </>
  );
}

// MARK: What is held

/** 839:7928: the stretches, and where the frame has each one's middle in the row, 327 across */
const STRETCHES: { name: string; middle: number }[] = [
  { name: '1M', middle: 20.5 }, { name: '6M', middle: 71 }, { name: '1Y', middle: 130.5 },
  { name: '3Y', middle: 188 }, { name: '5Y', middle: 247 }, { name: 'All', middle: 307 },
];
/**
 * The history as far up the chart as it goes, 0 at the base line and 1 at the top: the explore page's chart is 198
 * tall, and the readings are heights in it
 */
const WORTH = PortfolioHistory.worth.map((height) => height / 198);
const INVESTED = PortfolioHistory.invested.map((height) => height / 198);

const labelInk = hex(0x212121, 0.8); // Gap: #212121 80%, "Current value", is unbound
const gainInk = hex(0x3fd519); // Gap: utility-green/400 has no semantic token
const baseInk = 'rgba(0,0,0,0.33)'; // Gap: black 33%, the chart's base line, is unbound
const stretchInk = 'rgba(0,0,0,0.6)'; // Gap: black 60%, the stretches not chosen, is unbound

/** What the portfolio is worth, in rupees, and how that has moved, in percent (839:7937, 839:7941) */
const WORTH_NOW = 830_280;
const MOVED_NOW = 13.8;
/** How long after the card appears its figures start to run, how long they run for, and in how many steps */
const PORTFOLIO_LEAD = 0.35;
const PORTFOLIO_RUN = 1.6;
const STEPS = 20;
/** The worth, hidden: its rupee sign and a dot for each digit, grouped as the digits are */
const PORTFOLIO_DIGITS = 6;
/** Each step's digits roll over to the next's (SwiftUI's `.snappy(duration: 0.22)`); a digit hidden or shown, 0.25 */
const ROLL = spring(0.22, 0.85);
const HIDE_ROLL = spring(0.25, 0.85);

/** An amount as the card writes one: "₹8,30,280", its digits in threes and then twos */
function written(amount: number): string {
  return rupees(amount).replace('Rs', '₹');
}

/** The same with its last `hidden` digits as dots: "₹8,30,•••" with three hidden */
function writtenHiding(amount: number, hidden: number): string {
  let left = hidden;
  const figures = written(amount).split('');
  for (let place = figures.length - 1; place >= 0 && left > 0; place -= 1) {
    if (figures[place] >= '0' && figures[place] <= '9') {
      figures[place] = '•';
      left -= 1;
    }
  }
  return figures.join('');
}

/** How far along something is that starts and ends gently, as the chart's drawing does */
function eased(part: number): number {
  const t = Math.min(Math.max(part, 0), 1);
  return t * t * (3 - 2 * t);
}

export type PortfolioWorthCardProps = {
  /** The figures run and the chart is drawn in when the card appears */
  runs?: boolean;
  /** How many of the worth's digits are hidden, from its trailing end, as dots (the page's eye, and a drag across the worth) */
  hidden?: number;
  /** Told where the worth is written on screen */
  onWorthPlace?: (place: ScreenRect) => void;
};

/**
 * 839:7914, 808:14873: what is held, 322 tall. "Current value" and what it comes to, with how that has moved under
 * the figure; the chart, what the portfolio is worth in green over what was put into it in grey, with the gain
 * between the two washed green; and the stretches, "All" ringed.
 *
 * The chart is the portfolio's history as the explore page's card draws it (`PortfolioHistory`), 170 tall here where
 * it is 198 there. It is the frame's one state: the stretches and the arrow after the figure do nothing.
 *
 * On the page the card comes in with nothing counted yet (`runs`), which the owner asked for: a moment after it
 * appears (`lead`) its worth and how that has moved run up from nothing to the frame's figures, their digits rolling
 * (`RollingText`), while the chart is drawn in from its leading end, the two keeping together, over `run`. A copy of
 * the card drawn elsewhere (a held widget's) has it all from the start.
 */
function PortfolioWorthCardView({ runs = false, hidden = 0, onWorthPlace }: PortfolioWorthCardProps) {
  const window = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  /** The card is as wide as it is laid out: the page less its two margins, 364 in the frame */
  const [width, setWidth] = useState(window.width - 2 * SpacingScale.spaceMdLg);
  /** How much of the chart is drawn, from its leading end, 0 to 1 */
  const drawn = useSharedValue(runs ? 0 : 1);
  /** The figures as they are written now */
  const [worthShown, setWorthShown] = useState(runs ? 0 : WORTH_NOW);
  const [movedShown, setMovedShown] = useState(runs ? 0 : MOVED_NOW);
  /** The last change was a digit hidden or shown, which rolls a little slower */
  const [hiddenBefore, setHiddenBefore] = useState(hidden);
  const hidingRoll = hiddenBefore !== hidden;
  useEffect(() => {
    const settle = setTimeout(() => setHiddenBefore(hidden), 300);
    return () => clearTimeout(settle);
  }, [hidden]);
  const worth = useRef<React.ComponentRef<typeof View>>(null);
  const placeRef = useRef(onWorthPlace);
  placeRef.current = onWorthPlace;

  // The figures run up and the chart is drawn in, together
  useEffect(() => {
    if (!runs) return undefined;
    if (reduceMotion) {
      drawn.value = 1;
      setWorthShown(WORTH_NOW);
      setMovedShown(MOVED_NOW);
      return undefined;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => animate(drawn, 1, easeInOut(PORTFOLIO_RUN)), PORTFOLIO_LEAD * 1000));
    for (let step = 1; step <= STEPS; step += 1) {
      timers.push(setTimeout(() => {
        const part = eased(step / STEPS);
        setWorthShown(Math.round(WORTH_NOW * part));
        setMovedShown(MOVED_NOW * part);
      }, (PORTFOLIO_LEAD + (PORTFOLIO_RUN * step) / STEPS) * 1000));
    }
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The lines run from 20 in to 10 short of the trailing edge, and from 95 down to the base line at 265
  const plot = { x: 20, y: 95, width: width - 30, height: 170 };
  const curves = useMemo(() => ({
    worthWash: growthCurve(WORTH, plot.width, plot.height, true),
    worthLine: growthCurve(WORTH, plot.width, plot.height, false),
    investedWash: growthCurve(INVESTED, plot.width, plot.height, true),
    investedLine: growthCurve(INVESTED, plot.width, plot.height, false),
  }), [plot.width, plot.height]);
  // As far as the chart is drawn
  const drawnClip = useDerivedValue(() => Skia.XYWHRect(0, -1, Math.max(0, plot.width * drawn.value), plot.height + 2));
  /** The row of stretches is the card less 17 at its leading edge and 20 at its trailing one: 327 in the frame */
  const row = width - 37;

  return (
    <DsSurface
      fill={ColorScale.surfaceWidget}
      radius={RadiusTokens.radius23}
      border={ColorScale.borderSubtle}
      shadowed="shadow1"
      style={{ height: 322 }}
    >
      <View
        accessible
        accessibilityLabel={hidden === 0 ? 'Current value ₹8,30,280, up 13.8% since the start' : 'Current value hidden, up 13.8% since the start'}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={{ height: 322 }}
      >
        {/* 839:7915: the page's ground under the chart, which shows under its foot */}
        <View style={{ position: 'absolute', left: 0, right: 0, top: 256, height: 17, backgroundColor: ColorScale.surfaceBase }} />
        {/* 839:7916: the chart */}
        <Canvas pointerEvents="none" style={{ position: 'absolute', left: plot.x, top: plot.y, width: plot.width, height: plot.height + 2 }}>
          {/* The wash under what it is worth, as far as the chart is drawn */}
          <Group clip={drawnClip}>
            <Path path={curves.worthWash}>
              {/* Gap: #85FF66, under the curve, is unbound */}
              <SkiaLinearGradient start={vec(0, 0)} end={vec(0, plot.height)} colors={['rgba(133,255,102,0.6)', 'rgba(133,255,102,0.04)']} />
            </Path>
          </Group>
          {/* White under what was put in, so the wash is left between the two lines only */}
          <Path path={curves.investedWash} color={ColorScale.surfaceWidget} />
          <Rect x={0} y={plot.height - 1} width={plot.width - 1} height={1} color={baseInk} />
          {/* What was put in. Gap: the line is 1.5 pt, not the hairline */}
          <Path path={curves.investedLine} style="stroke" strokeWidth={1.5} color={ColorScale.borderStrong} start={0} end={drawn} />
          {/* What it is worth. Gap: the curve is 2.5 pt, not the hairline */}
          <Path path={curves.worthLine} style="stroke" strokeWidth={2.5} strokeJoin="round" color={gainInk} start={0} end={drawn} />
        </Canvas>
        {/* 839:7939. Gap: Outfit Medium 19/27 in the frame (H5's line) in an unbound ink; GT Walsheim here */}
        <GapText family="walsheim" medium size={19} lineHeight={27} color={labelInk} numberOfLines={1} style={{ position: 'absolute', left: 19, top: 21 }}>
          Current value
        </GapText>
        {/* 839:7936, 839:7940: the figure, its arrow after it, and under it how it has moved.
            Gap: the figure ends 42 from the card's edge, 17 under its top, and 3 over how it has moved; no spacing tokens */}
        <View style={{ position: 'absolute', right: 42, top: 17, alignItems: 'flex-end', gap: 3 }}>
          {/* A drag across the worth is the worth's, to hide it (the page's), and does not send the card to the advisor */}
          <SwipeShield>
            <View
              ref={worth}
              collapsable={false}
              onLayout={() => worth.current?.measureInWindow((x, y, w, h) => placeRef.current?.({ x, y, width: w, height: h }))}
            >
              {/* Gap: Outfit SemiBold 27/35 in the frame; GT Walsheim Medium 27/35 here, which has no text style */}
              <RollingText
                text={writtenHiding(worthShown, hidden)}
                value={worthShown}
                motion={hidingRoll ? HIDE_ROLL : ROLL}
                style={gapStyle('walsheim', true, 27, 35, ColorScale.contentPrimary)}
              />
            </View>
          </SwipeShield>
          {/* Gap: 3.5 from the arrow to the figure, no spacing token */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3.5 }}>
            <Img name="MFDetailUp" width={9.62} height={9.88} style={{ tintColor: gainInk }} />
            {/* Gap: Md 12.97/16.8 has no text style */}
            <RollingText text={`${movedShown.toFixed(1)}%`} value={movedShown} motion={ROLL} style={gapStyle('walsheim', true, 12.966, 16.807, gainInk)} />
          </View>
        </View>
        {/* 839:7938: 15 × 9, 14 under the figure's top. Gap: 31 under the card's top, no spacing token */}
        <Img name="MFPortfolioChevronDown" style={{ position: 'absolute', right: SpacingScale.spaceXl, top: 31 }} />
        {/* 839:7928: the stretches, each where the frame puts it across the row, 31 tall, with the ring round "All" */}
        <View style={{ position: 'absolute', left: 17, top: 278, width: row, height: 31 }}>
          {STRETCHES.map((each) => (
            <View
              key={each.name}
              style={[
                { position: 'absolute', left: (each.middle * row) / 327 - 20, top: 0, width: 40, height: 31, alignItems: 'center', justifyContent: 'center' },
                each.name === 'All' ? { borderRadius: 15.5, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderStrong } : null,
              ]}
            >
              {/* Gap: Rg 15/21 at 7% tracking has no text style */}
              <GapText family="walsheim" size={15} lineHeight={21} trackingPercent={7} color={each.name === 'All' ? ColorScale.contentPrimary : stretchInk} numberOfLines={1}>
                {each.name}
              </GapText>
            </View>
          ))}
        </View>
      </View>
    </DsSurface>
  );
}

export const PortfolioWorthCard = Object.assign(PortfolioWorthCardView, {
  lead: PORTFOLIO_LEAD,
  run: PORTFOLIO_RUN,
  digits: PORTFOLIO_DIGITS,
  written,
  writtenHiding,
  eased,
});

// MARK: The month's review

/** 808:14903: the month's review, 114 tall: the month with its mark, and under a line "View previous reports" */
export function PortfolioMonthCard() {
  return (
    <DsSurface fill={ColorScale.surfaceWidget} radius={RadiusTokens.radius23}>
      <View accessible accessibilityLabel="December, View previous reports">
        {/* Gap: 19 inside the card, no spacing token */}
        <View style={{ height: 56, flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceMdLg, paddingLeft: 19 }}>
          {/* 839:7890 */}
          <Img name="MFPortfolioMonth" />
          {/* 808:14906: P3 on the 23 pt line the frame gives it (the token's line is 25). Gap: Outfit in the frame; GT
              Walsheim here */}
          <GapText family="walsheim" size={17} lineHeight={23} color={ColorScale.contentPrimary} numberOfLines={1}>December</GapText>
        </View>
        {/* 808:14904. Gap: a 1 pt rule, not the hairline */}
        <View style={{ height: 1, backgroundColor: ColorScale.borderSubtle }} />
        {/* 839:7897: P4 on the 21 pt line the frame gives it (the token's line is 23). Gap: Outfit in the frame.
            Gap: 19 inside the card, 17 under the line and 19 over the card's foot, no spacing tokens */}
        <GapText
          family="walsheim"
          size={15}
          lineHeight={21}
          color={ColorScale.contentSecondary}
          numberOfLines={1}
          style={{ marginLeft: 19, marginTop: 17, marginBottom: 19 }}
        >
          View previous reports
        </GapText>
      </View>
    </DsSurface>
  );
}

// MARK: The advice

export type PortfolioSwitchCardProps = {
  /** The two funds' rows are away, on the switch plan's page or on their way there or back */
  carried?: boolean;
  /** The card was tapped: where the fund to sell's row and the fund to buy's are on screen */
  onDetails?: (sell: ScreenRect, buy: ScreenRect) => void;
};

/**
 * 839:8047: the advisor's "Switch your fund" as the portfolio page has it, 351 tall, on a white card with an edge:
 * the title and why, the fund to sell and the fund to buy with a short line joining the two, and a black pill, "View
 * switch details". (A fund's page has the same advice on a ground of its own: `FundSwitchAdvice`.) A tap anywhere on
 * it opens "Switch fund plan" (`FundSwitchPlan`), which the two funds' rows are carried over to: the page is told
 * where the two are on screen, and they are not drawn here while they are away (`carried`). The chevron does nothing
 * of its own.
 */
export function PortfolioSwitchCard({ carried = false, onDetails }: PortfolioSwitchCardProps) {
  const ask = useAskAbout();
  const sellRow = useRef<React.ComponentRef<typeof View>>(null);
  const buyRow = useRef<React.ComponentRef<typeof View>>(null);

  const tapped = () => {
    if (!onDetails || carried || ask.held !== null) return;
    const sell = sellRow.current;
    const buy = buyRow.current;
    if (!sell || !buy) return;
    Haptics.tap();
    sell.measureInWindow((sx, sy, sw, sh) => {
      buy.measureInWindow((bx, by, bw, bh) => {
        onDetails({ x: sx, y: sy, width: sw, height: sh }, { x: bx, y: by, width: bw, height: bh });
      });
    });
  };

  return (
    // A finger lifted after a hold is not a tap: the card is then held, lifted out of the page (`Askable`)
    <Pressable onPress={tapped} disabled={!onDetails}>
      <DsSurface fill={ColorScale.surfaceWidget} radius={RadiusTokens.radius27} border={ColorScale.borderSubtle} shadowed="shadow2">
        {/* Gap: 15 inside the card, 17 over the title and 24 under the pill, no spacing tokens */}
        <View style={{ paddingHorizontal: 15, paddingTop: 17, paddingBottom: 24 }}>
          {/* 839:8051, 839:8052: the title and a chevron at the trailing end, 4 under the title's top */}
          <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            {/* Gap: Outfit Medium 19/27 in the frame (H5's line), in the unbound #212121; GT Walsheim here. The title is
                4 further in than the rows, no spacing token */}
            <GapText family="walsheim" medium size={19} lineHeight={27} color={FundSwitchAdvice.titleInk} numberOfLines={1} accessibilityRole="header" style={{ marginLeft: 4 }}>
              Switch your fund
            </GapText>
            <View style={{ flex: 1 }} />
            {/* Gap: the chevron is 21 from the card's edge, 6 past the rows', and 4 under the title's top; no spacing tokens */}
            <Img name="MFInvestmentChevron" width={9.073} height={15.679} style={{ marginRight: 6, marginTop: 4 }} />
          </View>
          {/* 839:8069. Gap: Outfit Regular 15/21 in the frame (P4 on a 21 pt line); GT Walsheim here. As far in as the
              title and 3 under it, no spacing tokens. (2 more points of room: Android sets text a hair wider.) */}
          <GapText
            family="walsheim"
            size={15}
            lineHeight={21}
            color={ColorScale.contentTertiary}
            style={{ maxWidth: 310, minHeight: 42, marginLeft: 4, marginTop: 3 }}
          >
            You have invested a great amount in the fund but stop for now
          </GapText>
          {/* 839:8053: the two funds, 13 apart, and the line joining them behind. Gap: 13 between the two funds and 25
              under why, no spacing tokens */}
          <View style={{ marginTop: 25, gap: 13 }}>
            {/* 839:8054: 3 across and 24 tall, a point before the rows' middle */}
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
              <View style={{ width: 3, height: 24, backgroundColor: FundSwitchAdvice.join, transform: [{ translateX: -1 }, { translateY: 3.5 }] }} />
            </View>
            <View ref={sellRow} collapsable={false} style={{ opacity: carried ? 0 : 1 }}>
              <FundSwitchRow word="Sell" ink={FundSwitchAdvice.sellInk} logo="MFHomeKotak" name="Kotak Pru Large Cap" edged />
            </View>
            <View ref={buyRow} collapsable={false} style={{ opacity: carried ? 0 : 1 }}>
              <FundSwitchRow word="Buy" ink={FundSwitchAdvice.buyInk} logo="MFHomeAdityaBirla" name="Nippon Pru Large Cap" edged />
            </View>
          </View>
          {/* 839:8070: the pill, 53 tall. Gap: Md 15/23 has no text style; Shadow/1 is drawn without its spread; the
              pill is 17 from the card's edges and 21 under the funds, no spacing tokens */}
          <View
            accessible
            accessibilityRole="button"
            style={[
              { height: 53, borderRadius: 26.5, marginHorizontal: 2, marginTop: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: FundSwitchAdvice.pill },
              dsShadow('shadow1'),
            ]}
          >
            <GapText family="walsheim" medium size={15} lineHeight={23} color={ColorScale.contentOnColor} numberOfLines={1}>View switch details</GapText>
          </View>
        </View>
      </DsSurface>
    </Pressable>
  );
}
