import MaskedViewClass from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, useWindowDimensions, View, ViewProps } from 'react-native';
import Animated, {
  DerivedValue, SharedValue, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useDerivedValue, useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { ColorScale, footLift, GapText, Haptics, hex, ImageName, Img, RadiusTokens, SpacingScale } from '../ds';
import { AdvisorField, AdvisorFootBlur, advisoryCard, Askable } from './AdvisorBar';
import { FundSwitchAdvice, ScreenRect } from './MutualFundCards';
import { FundGlow } from './MutualFundDetail';
import { dsShadow, DsSurface, FundHouseLogo } from './parts';

// The masked view's typings are a class React 19 does not take as a component (as in `MutualFundsHomeV2`)
const MaskedView = MaskedViewClass as unknown as React.ComponentType<ViewProps & { maskElement: React.ReactElement }>;

/**
 * Figma "iPhone 14 Plus - 657" (900:3956, file `sub7vIn6sMBlHb4SIWHyek`, which took the place of 839:7301): "Switch
 * fund plan", the page that "Switch your fund" opens, on a fund's page (`FundSwitchAdvice`) and on the portfolio's
 * (`PortfolioSwitchCard`). A back button and the page's name stay at the top. Under them why, in H3; the fund to
 * sell on a card, "Sell" on a pale red tag, with what is held of it and "Sell Fund"; then, on a sheet with the
 * review's light, "Switch to" over the fund to buy on a card like it, with what to invest and "Buy Fund", and well
 * under it three rows that open: "Advisor comments" twice, as the frame writes it, and "Exit load & tax
 * implications". The page scrolls: it is taller than a screen. (iOS `MutualFundSwitchPlan.swift`.)
 *
 * The two cards are the advice's own two rows, carried over: each starts as its row, where the row is on the page it
 * came from, and goes to its place here while it grows from the row's 63 to the card's 192, what is under the row
 * coming in as it has room. The rest of the page comes in round them. Back is the same the other way, from wherever
 * the page is scrolled to. `move` is how far the two have travelled and `grow` how far they have grown, on the
 * pop-ups' springs (`MutualFundDetail`), so the size goes just past and settles.
 *
 * All of it is the frame's, as written, the same for every fund. The frame has no advisor: her field is at the foot,
 * as on the portfolio's page (`AdvisorField`), which the owner asked for, and each card and row is a widget, held to
 * lift it out with questions and swiped right to send it to her (`Askable`). The back button, the field and the
 * widgets respond; the buttons on the cards and the three rows do not open anything yet, there being no frame of
 * what they open.
 *
 * Here the page is drawn at each step of its opening from Reanimated values (SwiftUI's `Animatable`): `move` and
 * `grow` are shared values the opener animates, or plain numbers. Android's back takes the page away (`onBack`),
 * after anything over it (the composer, a held card) has gone.
 */

/** A fund of the two (Swift `FundSwitchPlanPage.Fund`) */
export type SwitchFund = 'sell' | 'buy';

type FundFacts = {
  word: string;
  ink: string;
  logo: ImageName;
  name: string;
  /** What its pill says (900:4002, 900:3975) */
  action: string;
  /** What its amount is: what is held of the fund to sell, what goes into the fund to buy (900:3999, 900:3972) */
  held: string;
};

const FUND: Record<SwitchFund, FundFacts> = {
  sell: { word: 'Sell', ink: FundSwitchAdvice.sellInk, logo: 'MFHomeKotak', name: 'Kotak Pru Large Cap', action: 'Sell Fund', held: 'Current value' },
  buy: { word: 'Buy', ink: FundSwitchAdvice.buyInk, logo: 'MFHomeAdityaBirla', name: 'Nippon Pru Large Cap', action: 'Buy Fund', held: 'Invest' },
};

/** A card's height, and how far in from the screen's sides it and the rows are */
const CARD_HEIGHT = 192;
const CARD_INSET = 17;

const titleInk = '#000000'; // Gap: #000000, the bar's title, is unbound
const edgeInk = 'rgba(0,0,0,0.18)'; // Gap: black 18%, the sheet's top edge, is unbound
const pillInk = '#000000'; // Gap: #000000, the words on the white pill, is unbound
const sellTag = hex(0xffeae5); // Gap: utility-red/50, behind "Sell", has no semantic token

/** How far along something is: a value that moves (a shared or derived one) or one that stays */
export type Progress = number | SharedValue<number> | DerivedValue<number>;

/** A `Progress` as a value worklets can read, whichever it was given as */
function useProgress(given: Progress): SharedValue<number> | DerivedValue<number> {
  const still = typeof given === 'number' ? given : null;
  const own = useSharedValue(still ?? 0);
  useEffect(() => {
    if (still !== null) own.value = still;
  }, [still, own]);
  return typeof given === 'number' ? own : given;
}

const clamp01 = (value: number) => {
  'worklet';
  return Math.min(Math.max(value, 0), 1);
};

// MARK: The page

export type FundSwitchPlanProps = {
  /** Where the two rows are on the screen */
  sell: ScreenRect;
  buy: ScreenRect;
  /** 0, the rows in their places on the page they are from, to 1, the page */
  move: Progress;
  grow: Progress;
  /** The rows have an edge where they come from (the portfolio page's card), which the cards have not */
  edged?: boolean;
  onBack: () => void;
};

function FundSwitchPlanView(props: FundSwitchPlanProps) {
  return <FundSwitchPlanPage {...props} />;
}

/** "Switch fund plan" (Swift `FundSwitchPlan`): the page, with its `Fund`s and its cards' height */
export const FundSwitchPlan = Object.assign(FundSwitchPlanView, { Fund: FUND, cardHeight: CARD_HEIGHT });

/** The page itself, drawn at each step of its opening (Swift `FundSwitchPlanPage`) */
function FundSwitchPlanPageView({ sell, buy, move, grow, edged = false, onBack }: FundSwitchPlanProps) {
  const insets = useSafeAreaInsets();
  const moved = useProgress(move);
  const grown = useProgress(grow);
  const shown = useDerivedValue(() => clamp01(grown.value));
  // What the page has besides the two funds comes in once they are on their way
  const rest = useDerivedValue(() => clamp01((shown.value - 0.3) / 0.5));
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  /** The cards are in their places, and so are widgets */
  const [settled, setSettled] = useState(false);
  useAnimatedReaction(
    () => shown.value >= 1,
    (now, before) => {
      if (now !== before) scheduleOnRN(setSettled, now);
    },
  );

  // Android's back is the page's back button, once whatever is over the page has gone
  const backRef = useRef(onBack);
  backRef.current = onBack;
  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      backRef.current();
      return true;
    });
    return () => handler.remove();
  }, []);

  const covering = useAnimatedStyle(() => ({ opacity: Math.min(shown.value / 0.35, 1) }));
  const resting = useAnimatedStyle(() => ({ opacity: rest.value }));
  const sheetIn = useAnimatedStyle(() => ({ opacity: rest.value, transform: [{ translateY: (1 - rest.value) * 40 }] }));

  // Where the cards' places are on screen with the page unscrolled, from the frame's numbers (measured once laid out):
  // why starts 90 under the status bar and is two lines of 35
  const sellTop = insets.top + 90 + 70 + 30.5;
  const buyTop = sellTop + CARD_HEIGHT + 20.5 + 18 + 29 + 27;

  const cardProps = { edged, move: moved, grow: grown, shown, rest, scrollY, settled };

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      {/* The page it is over is covered, and is not tapped through it */}
      <Animated.View
        onStartShouldSetResponder={() => true}
        importantForAccessibility="no-hide-descendants"
        style={[StyleSheet.absoluteFill, { backgroundColor: ColorScale.surfaceBase }, covering]}
      />
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        // The two cards come in from where their rows are
        style={{ overflow: 'visible' }}
      >
        {/* 900:3987: H3 on the 35 pt line the frame gives it (the token's line is 39). Gap: Outfit SemiBold in the
            frame; GT Walsheim Medium here, its heaviest, and wider: the lines break where the frame's do.
            Gap: 90 under the status bar, no spacing token */}
        <Animated.View style={[{ alignItems: 'center', marginTop: insets.top + 90 }, resting]}>
          <GapText
            family="walsheim"
            medium
            size={27}
            lineHeight={35}
            color={ColorScale.contentPrimary}
            align="center"
            accessibilityRole="header"
            accessibilityLabel="Switch to a better performing large cap"
          >
            {'Switch to a better\nperforming large cap'}
          </GapText>
        </Animated.View>
        {/* 900:3988. Gap: 30.5 under why, no spacing token */}
        <PlanCard fund="sell" from={sell} estimate={sellTop} style={{ marginTop: 30.5 }} {...cardProps} />
        {/* 900:3957: the sheet, 20.5 under the card, and what is on it. Gap: 20.5, no spacing token */}
        <View style={{ marginTop: 20.5, paddingBottom: SpacingScale.space10xl + SpacingScale.spaceXl + insets.bottom }}>
          {/* As far down as the page is ever seen, however far it is pulled */}
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: 1600 }, sheetIn]}>
            <PlanSheet />
          </Animated.View>
          {/* 900:3976. Gap: Outfit Medium 23/29 in the frame (H4 on a 29 pt line); GT Walsheim Medium here.
              Gap: 18 under the sheet's top, no spacing token */}
          <Animated.View style={[{ alignItems: 'center', marginTop: 18 }, resting]}>
            <GapText family="walsheim" medium size={23} lineHeight={29} color={ColorScale.contentPrimary} numberOfLines={1} accessibilityRole="header">
              Switch to
            </GapText>
          </Animated.View>
          {/* 900:3962. Gap: 27 under "Switch to", no spacing token */}
          <PlanCard fund="buy" from={buy} estimate={buyTop} style={{ marginTop: 27 }} {...cardProps} />
          {/* 900:3977, 900:4072, 900:4075: the three rows that open, well under the card. The frame writes "Advisor
              comments" on two of them. Gap: 81 under the card, and 17 between the first two rows; no spacing tokens */}
          <Animated.View style={[{ paddingHorizontal: CARD_INSET, marginTop: 81 }, resting]}>
            <Askable context={advisoryCard('sellComments', () => <FundSwitchPlanRow title="Advisor comments" />)}>
              <FundSwitchPlanRow title="Advisor comments" />
            </Askable>
            <Askable context={advisoryCard('buyComments', () => <FundSwitchPlanRow title="Advisor comments" quiet />)} style={{ marginTop: 17 }}>
              <FundSwitchPlanRow title="Advisor comments" quiet />
            </Askable>
            <Askable
              context={advisoryCard('exitLoad', () => <FundSwitchPlanRow title="Exit load & tax implications" quiet />)}
              style={{ marginTop: SpacingScale.spaceMdLg }}
            >
              <FundSwitchPlanRow title="Exit load & tax implications" quiet />
            </Askable>
          </Animated.View>
        </View>
      </Animated.ScrollView>

      {/* No frame draws the page scrolled: it goes up under its ground, behind the bar */}
      <Animated.View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        style={[{ position: 'absolute', left: 0, right: 0, top: 0 }, resting]}
      >
        <View style={{ height: insets.top + 67, backgroundColor: ColorScale.surfaceBase }} />
        <LinearGradient colors={[ColorScale.surfaceBase, `${ColorScale.surfaceBase}00`]} style={{ height: 20 }} />
      </Animated.View>
      <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: 0, right: 0, top: insets.top }, resting]}>
        <PlanBar onBack={onBack} />
      </Animated.View>
      {/* Behind the field, what scrolls under it is blurred, more the lower it is (`AdvisorFootBlur`): from 47 over
          the field down to the foot of the screen */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 150 }, resting]}>
        <AdvisorFootBlur style={StyleSheet.absoluteFill} />
      </Animated.View>
      {/* 900:4011: the advisor's field, without her picture here, its foot 55.6 over the screen's: 21.6 over the home
          indicator's room. Gap: 21.6, no spacing token */}
      <Animated.View
        pointerEvents="box-none"
        style={[{ position: 'absolute', left: 0, right: 0, bottom: 55.6 + footLift(insets.bottom), alignItems: 'center' }, resting]}
      >
        <AdvisorField photo={false} />
      </Animated.View>
    </View>
  );
}

export const FundSwitchPlanPage = Object.assign(FundSwitchPlanPageView, {
  Fund: FUND,
  cardHeight: CARD_HEIGHT,
  cardInset: CARD_INSET,
});

type PlanCardProps = {
  fund: SwitchFund;
  /** Where the row it comes from is on screen */
  from: ScreenRect;
  /** How far down the screen its place is with the page unscrolled, until that is measured */
  estimate: number;
  edged: boolean;
  move: SharedValue<number> | DerivedValue<number>;
  grow: SharedValue<number> | DerivedValue<number>;
  shown: DerivedValue<number>;
  rest: DerivedValue<number>;
  scrollY: SharedValue<number>;
  /** It is in its place, and a widget */
  settled: boolean;
  style?: object;
};

/**
 * A fund's card in its place on the page, 192 tall, and on its way there: the row's size and place at 0, the card's
 * at 1. Its place is where the page has it now, scrolled or not.
 */
function PlanCard({ fund, from, estimate, edged, move, grow, shown, rest, scrollY, settled, style }: PlanCardProps) {
  const window = useWindowDimensions();
  const place = useRef<React.ComponentRef<typeof View>>(null);
  /** The card's place on screen with the page unscrolled */
  const to = useSharedValue<ScreenRect>({ x: CARD_INSET, y: estimate, width: window.width - 2 * CARD_INSET, height: CARD_HEIGHT });

  const moving = useAnimatedStyle(() => {
    const t = to.value;
    const g = grow.value;
    const m = move.value;
    return {
      width: Math.max(from.width + (t.width - from.width) * g, 1),
      height: Math.max(from.height + (t.height - from.height) * g, 1),
      transform: [
        { translateX: (from.x - t.x) * (1 - m) },
        { translateY: (from.y - (t.y - scrollY.value)) * (1 - m) },
      ],
    };
  });
  // 839:7439: Shadow/2 under the card, which the row has none of
  const shadowed = useAnimatedStyle(() => ({ opacity: shown.value }));
  const rowEdge = useAnimatedStyle(() => ({ opacity: 1 - shown.value }));

  return (
    <View
      ref={place}
      collapsable={false}
      onLayout={() => {
        place.current?.measureInWindow((x, y, width, height) => {
          if (width > 0) to.value = { x, y: y + scrollY.value, width, height };
        });
      }}
      // Over the rows and the sheet, which it passes on its way
      style={[{ height: CARD_HEIGHT, marginHorizontal: CARD_INSET, zIndex: 1 }, style]}
    >
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, moving]}>
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius23, backgroundColor: ColorScale.surfaceWidget }, dsShadow('shadow2'), shadowed]}
        />
        {/* A widget once it is in its place: held, or swiped to the advisor */}
        <Askable
          context={advisoryCard(fund === 'sell' ? 'sellFund' : 'buyFund', () => FundSwitchPlanCard.whole(fund))}
          enabled={settled}
          style={StyleSheet.absoluteFill}
        >
          <View style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius23, overflow: 'hidden', backgroundColor: ColorScale.surfaceWidget }]}>
            <FundSwitchPlanCard fund={fund} rest={rest} named={shown} />
          </View>
        </Askable>
        {edged && (
          // Gap: a 1 pt edge, not the hairline
          <Animated.View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius23, borderWidth: 1, borderColor: ColorScale.borderSubtle }, rowEdge]}
          />
        )}
      </Animated.View>
    </View>
  );
}

/** The back button's drawing at 49.9 across its 54: it carries its own soft shadow, 262 × 261 around its 54 × 53 */
const BACK = { width: (262 * 49.925) / 54, height: (261 * 49) / 53 };

/** 839:7433: the bar, 67 tall under the status bar: the back button, 50 across, and the page's name */
function PlanBar({ onBack }: { onBack: () => void }) {
  return (
    <View pointerEvents="box-none" style={{ height: 67, justifyContent: 'center' }}>
      {/* 839:7436. Gap: Rg 19/25 has no text style (H5 is Medium, on a 27 pt line) */}
      <View pointerEvents="none" style={{ ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' }}>
        <GapText family="walsheim" size={19} lineHeight={25} color={titleInk} numberOfLines={1} accessibilityRole="header">
          Switch fund plan
        </GapText>
      </View>
      {/* 839:7434: the category pages' back button at 49.9 */}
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
    </View>
  );
}

/** 839:7328: the sheet the fund to buy is on: the review's light (`FundGlow`) under a line along its top */
function PlanSheet() {
  const corners = { borderTopLeftRadius: RadiusTokens.radius27, borderTopRightRadius: RadiusTokens.radius27 };
  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, corners, { overflow: 'hidden', backgroundColor: ColorScale.surfaceBase }]}>
        {/* The light is drawn 146 further down in the fund's page than it is in the sheet */}
        <View style={{ position: 'absolute', left: 0, right: 0, top: -146, height: 1000 }}>
          <FundGlow tint="review" />
        </View>
      </View>
      {/* A line along its top, which thins out round the corners. Gap: a 1 pt edge, not the hairline */}
      <MaskedView
        style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 54 }}
        maskElement={<LinearGradient colors={['#000000', '#00000000']} locations={[0, 0.5]} style={StyleSheet.absoluteFill} />}
      >
        <View style={[StyleSheet.absoluteFill, corners, { borderWidth: 1, borderBottomWidth: 0, borderColor: edgeInk }]} />
      </MaskedView>
    </View>
  );
}

// MARK: A row that opens

export type FundSwitchPlanRowProps = {
  title: string;
  /** The chevron is in the secondary ink (900:4074, 900:4077), where the first row's is in the primary */
  quiet?: boolean;
};

/**
 * 872:18202, 872:18210, 872:18207: a row that opens, 59 tall on a white card with a hairline edge: its name and a
 * chevron pointing down. Nothing opens yet: no frame draws it open.
 */
export function FundSwitchPlanRow({ title, quiet = false }: FundSwitchPlanRowProps) {
  return (
    <DsSurface fill={ColorScale.surfaceWidget} radius={RadiusTokens.radius23} border={ColorScale.borderSubtle} shadowed={null}>
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={title}
        // Gap: 19 inside the row, no spacing token
        style={{ height: 59, flexDirection: 'row', alignItems: 'center', paddingLeft: 19, paddingRight: SpacingScale.spaceXl }}
      >
        {/* P4 on the 21 pt line the frame gives it (the token's line is 23). Gap: Outfit in the frame; GT Walsheim here */}
        <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentPrimary} numberOfLines={1} style={{ flexShrink: 1 }}>
          {title}
        </GapText>
        <View style={{ flex: 1, minWidth: SpacingScale.spaceXs }} />
        {/* 872:18206: 13 × 8 */}
        <Img name="MFSwitchChevronDown" style={{ tintColor: quiet ? ColorScale.contentSecondary : ColorScale.contentPrimary }} />
      </View>
    </DsSurface>
  );
}

// MARK: A fund's card

export type FundSwitchPlanCardProps = {
  fund: SwitchFund;
  /** How far what the row has not got is in */
  rest: Progress;
  /** How far the name has gone from the row's Regular to the card's Medium */
  named: Progress;
};

/**
 * 839:7439, 839:7454: a fund's card, 192 tall. Its first 63 are the advice's row (`FundSwitchRow`): the house's logo,
 * whether the fund is to sell or to buy, and its name, here in Medium, with "Full" at the trailing end. Under a line,
 * what is held of it, and a pill: "Sell Fund", black, under the fund to sell, and "Buy Fund", white with a black
 * edge, under the fund to buy.
 *
 * It fills the width it is given, which grows as it opens out of the row.
 */
function FundSwitchPlanCardView({ fund, rest, named }: FundSwitchPlanCardProps) {
  const facts = FUND[fund];
  const resting = useProgress(rest);
  const naming = useProgress(named);
  const restIn = useAnimatedStyle(() => ({ opacity: resting.value }));
  const regular = useAnimatedStyle(() => ({ opacity: 1 - naming.value }));
  const medium = useAnimatedStyle(() => ({ opacity: naming.value }));
  // 9 from the word to the name; "Sell" has a tag behind it on the card (900:3993), 5 wider each side, and the name
  // starts 9 after the tag. Gap: no spacing token
  const nameAt = useAnimatedStyle(() => ({ marginLeft: fund === 'sell' ? 9 + 5 * naming.value : 9 }));

  return (
    <View style={{ height: CARD_HEIGHT }}>
      {/* Gap: the word starts 61 in, no spacing token */}
      <View accessible accessibilityLabel={`${facts.word} ${facts.name}, Full`} style={{ height: 63, flexDirection: 'row', alignItems: 'center', paddingLeft: 61 }}>
        <View>
          {fund === 'sell' && (
            // 900:3993: 37 × 25, which the row it came from has not. Gap: radius 7 has no radius token; the tag is 5
            // wider than the word each side and 1 taller over and under, no spacing tokens
            <Animated.View style={[{ position: 'absolute', left: -5, right: -5, top: -1, bottom: -1, borderRadius: 7, backgroundColor: sellTag }, restIn]} />
          )}
          {/* Gap: Md 17/23 in a colour of its own (H6's own face and line) */}
          <GapText family="walsheim" medium size={17} lineHeight={23} color={facts.ink} numberOfLines={1}>{facts.word}</GapText>
        </View>
        <Animated.View style={nameAt}>
          {/* The row's name, Rg 17/23, gives way to the card's */}
          <Animated.View style={regular}>
            <GapText family="walsheim" size={17} lineHeight={23} color={ColorScale.contentPrimary} numberOfLines={1}>{facts.name}</GapText>
          </Animated.View>
          {/* 839:7440, 839:7455. Gap: Outfit Medium 17/23 in the frame (H6 on a 23 pt line); GT Walsheim here */}
          <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, medium]}>
            <GapText family="walsheim" medium size={17} lineHeight={23} color={ColorScale.contentPrimary} numberOfLines={1}>{facts.name}</GapText>
          </Animated.View>
        </Animated.View>
        {/* Gap: 13 inside the card, no spacing token */}
        <View style={{ position: 'absolute', left: 13, top: 0, bottom: 0, justifyContent: 'center' }}>
          <FundHouseLogo name={facts.logo} side={37} />
        </View>
        {/* 839:7445. Gap: Outfit Regular 13/19 in the frame (P5 on a 19 pt line), in a box of its own: 7 round, with a
            1 pt edge in the words' colour; 1 over and under the word and 17 inside the card, no tokens */}
        <Animated.View style={[{ position: 'absolute', right: 17, top: 0, bottom: 0, justifyContent: 'center' }, restIn]}>
          <View style={{ paddingHorizontal: SpacingScale.spaceXs, paddingVertical: 1, borderRadius: 7, borderWidth: 1, borderColor: ColorScale.contentTertiary }}>
            <GapText family="walsheim" size={13} lineHeight={19} color={ColorScale.contentTertiary} numberOfLines={1}>Full</GapText>
          </View>
        </Animated.View>
        {/* 839:7447. Gap: a 1 pt rule, not the hairline */}
        <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 1, backgroundColor: ColorScale.borderSubtle }, restIn]} />
      </View>
      {/* Gap: 17 inside the card, no spacing token */}
      <Animated.View style={[{ paddingHorizontal: 17 }, restIn]}>
        {/* 839:7448 */}
        <View accessible style={{ height: 23, marginTop: SpacingScale.spaceMdLg, flexDirection: 'row', alignItems: 'center' }}>
          {/* Gap: Outfit Regular 15/21 in the frame (P4 on a 21 pt line); GT Walsheim here */}
          <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentSecondary} numberOfLines={1}>{facts.held}</GapText>
          <View style={{ flex: 1, minWidth: SpacingScale.spaceXs }} />
          {/* 900:4000, 900:3973. Gap: Outfit Medium 17/23 in the frame (H6 on a 23 pt line); GT Walsheim here */}
          <GapText family="walsheim" medium size={17} lineHeight={23} color={ColorScale.contentPrimary} numberOfLines={1}>Rs2,50,000</GapText>
        </View>
        {/* 839:7451, 839:7466: 49 tall; 839:7451 is 21 over the card's foot, 839:7466 19. Gap: Md 15/23 has no text
            style; 23 under what is held, no spacing token */}
        <View
          accessible
          accessibilityRole="button"
          style={{
            height: 49, marginTop: fund === 'sell' ? 23 : SpacingScale.space2xl, borderRadius: 24.5, alignItems: 'center', justifyContent: 'center',
            // Gap: a 1 pt edge, not the hairline
            ...(fund === 'sell' ? { backgroundColor: FundSwitchAdvice.pill } : { borderWidth: 1, borderColor: FundSwitchAdvice.pill }),
          }}
        >
          <GapText family="walsheim" medium size={15} lineHeight={23} color={fund === 'sell' ? ColorScale.contentOnColor : pillInk} numberOfLines={1}>
            {facts.action}
          </GapText>
        </View>
      </Animated.View>
    </View>
  );
}

/** The card whole, on its own ground: a copy of it lifted over the page (Swift `FundSwitchPlanCard.whole`) */
function whole(fund: SwitchFund) {
  return (
    <DsSurface fill={ColorScale.surfaceWidget} radius={RadiusTokens.radius23} shadowed="shadow2">
      <FundSwitchPlanCardView fund={fund} rest={1} named={1} />
    </DsSurface>
  );
}

export const FundSwitchPlanCard = Object.assign(FundSwitchPlanCardView, { whole });
