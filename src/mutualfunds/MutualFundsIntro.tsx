import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tabBarBottom } from '../app/AppFootNav';
import { animate, ColorScale, DsText, GapText, Haptics, hex, Motion, Presence, RadiusTokens, spring } from '../ds';
import { ListedFund, MutualFundCatalogue } from './catalogue';
import { FundDial } from './MutualFundRankBadge';
import { TONES, toneFor } from './MutualFundRow';
import { dsShadow, FundHouseLogo, gapStyle } from './parts';

/**
 * The introduction to mutual funds, over the explore page when it first opens: three pop-ups in one card
 * (Figma `sub7vIn6sMBlHb4SIWHyek` nodes 494:7284, 541:19033 and 541:19881, each 368 × 626). The card has the
 * top of a phone drawn in it, what the pop-up says under that in three lines at most, "Next", and under a rule
 * "by advisory research team". (iOS `MutualFundsIntro.swift`.)
 *
 * 1. "Mutual funds are ranked & scored by advisors": the phone has a list of funds, and once the card is in,
 *    each fund's rating pops in beside it, one after the other.
 * 2. "Look at best rank funds in categories": the phone zooms into the list's first fund, the best of its
 *    kind. The list grows about that fund and is gone, the fund's name goes to the top, and its dial comes out
 *    of its logo, with its rank and no score.
 * 3. "And there fund scores": the dial's "SCORE" and its ring come in, the lime going round as the score rolls
 *    in.
 *
 * The frames draw the second with the score on the dial and the third without; the owner asked for them the
 * other way, the rank first and the score after it. A fourth "Next" takes the card away.
 *
 * The frame's list is one fund four times over. Here it is five funds of the list of active funds
 * (`MutualFundCatalogue`): the best large cap fund by score first, then four of other kinds from further down
 * their rankings, so that the ratings differ.
 */
export type FundsIntroProps = {
  /** The last "Next" */
  onDone?: () => void;
};

const CARD_HEIGHT = 626;

/** What each pop-up says */
const SAYS = ['Mutual funds are ranked & scored by advisors', 'Look at best rank funds in categories', 'And there fund scores'];

let picked: ListedFund[] | null = null;

/**
 * The list's funds: the best large cap fund by score, then one each of four other kinds from further down their
 * rankings (the 7th, 3rd, 12th and 18th that the app has a logo for), the same every time
 */
function introFunds(): ListedFund[] {
  if (picked) return picked;
  const ranked = (category: string) =>
    MutualFundCatalogue.filtered({ category })
      .filter((fund) => fund.logo !== undefined)
      // The higher score first, then the higher return, then by name
      .sort((a, b) => b.score - a.score || b.headline - a.headline || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const funds: ListedFund[] = [];
  const best = ranked('Large Cap Fund')[0];
  if (best) funds.push(best);
  for (const [category, place] of [['Small Cap Fund', 6], ['Mid Cap Fund', 2], ['Flexi Cap Fund', 11], ['ELSS', 17]] as const) {
    const all = ranked(category).filter((fund) => !funds.some((other) => other.amc === fund.amc));
    if (all.length > 0) funds.push(all[Math.min(place, all.length - 1)]);
  }
  picked = funds;
  return funds;
}

/** What a score is called beside it: "Great fund" from 4.5, "Good fund" from 3.5, "Fair fund" from 2.5 */
export function verdict(score: number): string {
  return score >= 4.5 ? 'Great fund' : score >= 3.5 ? 'Good fund' : score >= 2.5 ? 'Fair fund' : 'Weak fund';
}

const CARD_IN = spring(0.5, 0.8);
const POP = spring(0.36, 0.58);
const ZOOM = spring(0.7, 0.84);
const THIRD = spring(0.45, 0.86);
/** How long after the card comes in the first rating pops, and how long after one the next does */
const LOAD_TIME = 0.75;
const POP_GAP = 0.2;

const shade = 'rgba(0,0,0,0.18)'; // Gap: black 18%, the shade over the page behind the card, is unbound
const outline = hex(0xc6c6c6); // Gap: #C6C6C6, the phone's outline, is unbound
const ruleInk = '#000000'; // Gap: #000000, the rule over the last line, is unbound
const greatInk = hex(0x00a800); // Gap: utility-green/500 has no semantic token

/** The phone's screen */
const SCREEN_WIDTH = 271.393;
const SCREEN_HEIGHT = 506.423;
/** Where the first fund's logo is on the screen, and where the dial's own 200 starts once it is zoomed into */
const LOGO_MIDDLE = { x: 18.7 + 23.12, y: 25.39 + 23.12 };
const DIAL_PLACE = { x: 34.84, y: 78.7 };
/** The first fund's name, 183 across: in its place in the list, and then in the middle over its dial */
const NAME_WIDTH = 183;

const clamp01 = (value: number) => {
  'worklet';
  return Math.min(Math.max(value, 0), 1);
};

export function FundsIntro({ onDone = () => {} }: FundsIntroProps) {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const funds = introFunds();

  /** Which pop-up is up: 0, 1 or 2 */
  const [step, setStep] = useState(0);
  /** How many of the list's funds have their rating, and on which spring the last of them came */
  const [rated, setRated] = useState(reduceMotion ? funds.length : 0);
  const [ratedMotion, setRatedMotion] = useState<Motion>(POP);
  /** The dial has its score */
  const [scored, setScored] = useState(false);
  const now = useRef({ step, rated });
  now.current = { step, rated };

  /** The card is in */
  const shown = useSharedValue(0);
  /** The phone has zoomed into the first fund */
  const zoomed = useSharedValue(0);

  // The card comes in, and the ratings, one after the other, once the list is in
  useEffect(() => {
    animate(shown, 1, CARD_IN);
    // With Reduce Motion the ratings are all there from the start
    if (reduceMotion) return undefined;
    Haptics.prepare();
    const timers = funds.map((_, place) =>
      setTimeout(() => {
        if (now.current.step !== 0 || now.current.rated > place) return;
        Haptics.beat(0.3);
        setRatedMotion(POP);
        setRated(place + 1);
      }, (LOAD_TIME + POP_GAP * place) * 1000));
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const next = () => {
    Haptics.tap();
    switch (step) {
      case 0:
        // Into the first fund: its dial, with its rank
        setRatedMotion(ZOOM);
        setRated(funds.length);
        setStep(1);
        animate(zoomed, 1, ZOOM);
        break;
      case 1:
        // The score: the ring, and the lime going round as the figure rolls in (`FundDial.Still` brings it in)
        setStep(2);
        setScored(true);
        break;
      default:
        onDone();
    }
  };

  const shadeLook = useAnimatedStyle(() => ({ opacity: clamp01(shown.value) }));
  const cardLook = useAnimatedStyle(() => ({
    opacity: clamp01(shown.value),
    transform: [{ scale: 0.94 + 0.06 * shown.value }],
  }));

  const cardWidth = Math.min(window.width - 22, 420);
  /** The pop-up's words come and go on the spring of the step they come with */
  const sayMotion = step === 2 ? THIRD : ZOOM;

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      {/* The explore page stays in sight behind the card, under a light shade: the card is on top of it, not in
          its place. A tap outside the card is not a tap on the page behind it */}
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: shade }, shadeLook]}>
        <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={() => {}} />
      </Animated.View>
      {/* The card is at the foot of the screen, its foot where the page's bar of tabs has its own (21 up), over
          that bar and the advisor's pill */}
      <Animated.View
        style={[
          {
            position: 'absolute', left: (window.width - cardWidth) / 2, width: cardWidth, height: CARD_HEIGHT,
            bottom: tabBarBottom(insets.bottom), transformOrigin: 'center bottom',
          },
          cardLook,
        ]}
      >
        <View
          style={[
            { flex: 1, alignItems: 'center', borderRadius: RadiusTokens.radius27, backgroundColor: ColorScale.surfaceWidget },
            dsShadow('shadow3'),
          ]}
        >
          {/* 541:18160: the top of a phone, 298 across, from 33.3 down to where the words start, 328 down.
              Gap: 33.3 over the phone, no spacing token */}
          <View style={{ marginTop: 33.3 }}>
            <Phone funds={funds} rated={rated} ratedMotion={ratedMotion} zoomed={zoomed} zoomedIn={step > 0} scored={scored} />
          </View>
          {/* 494:7285, 541:19042, 541:19890: what the pop-up says, 29 under the phone.
              Gap: Reckless Medium 35/43 has no text style; 29 under the phone, no spacing token */}
          <View style={{ height: 140, marginTop: 29, alignSelf: 'stretch' }}>
            {SAYS.map((says, place) => (
              <Presence
                key={place}
                show={step === place}
                enter={{ opacity: 0, blur: 8, scale: 0.9, motion: sayMotion }}
                exit={{ opacity: 0, blur: 8, scale: 0.9, motion: sayMotion }}
                style={[StyleSheet.absoluteFill, { alignItems: 'center' }]}
              >
                <GapText
                  family="reckless" medium size={35} lineHeight={43} color={ColorScale.contentPrimary} align="center"
                  accessibilityRole="header"
                  style={{ width: place === 0 ? 332 : 318 }}
                >
                  {says}
                </GapText>
              </Presence>
            ))}
          </View>
          {/* 541:18157: "Next", 251 × 47 */}
          <Pressable
            onPress={next}
            accessibilityRole="button"
            accessibilityLabel="Next"
            style={[
              { width: 251, height: 47, alignItems: 'center', justifyContent: 'center', borderRadius: RadiusTokens.radius27, backgroundColor: ColorScale.surfaceInverse },
              dsShadow('shadow1'),
            ]}
          >
            {/* P4 on the 21 pt line the frame gives it */}
            <View style={{ height: 21, justifyContent: 'center' }}>
              <DsText variant="p4" color="contentOnColor" numberOfLines={1}>Next</DsText>
            </View>
          </Pressable>
          {/* Gap: the rule is 23 under "Next", no spacing token */}
          <View style={{ alignSelf: 'stretch', height: 1, marginTop: 22.5, backgroundColor: ruleInk }} />
          {/* 541:16468. Gap: Merriweather Medium 17/25 in the frame; Reckless Medium 17/25 here, which has no text
              style. 17 under the rule, no spacing token */}
          <GapText family="reckless" medium size={17} lineHeight={25} color={ColorScale.contentPrimary} numberOfLines={1} style={{ marginTop: 17 }}>
            by advisory research team
          </GapText>
        </View>
      </Animated.View>
    </View>
  );
}

// MARK: The phone

/**
 * 541:18161 … 541:18163: the phone's two outlines, rounded at the top, and what is on its screen, cut off 294.7
 * down where the pop-up's words start
 */
function Phone(props: ScreenProps) {
  return (
    <View style={{ width: 298, height: 294.7, overflow: 'hidden' }}>
      {/* Gap: radius 52.33 has no radius token; the outer outline is 1.77, not the hairline */}
      <View
        style={{
          position: 'absolute', left: 0, top: 0, width: 298, height: 522.387,
          borderTopLeftRadius: 52.327, borderTopRightRadius: 52.327, borderWidth: 1.774, borderColor: outline,
        }}
      />
      {/* Gap: radius 43.46 has no radius token; the inner outline is 2.66, not the hairline */}
      <View
        style={{
          position: 'absolute', left: 10.643, top: 10.643, width: 276.714, height: 511.744,
          borderTopLeftRadius: 43.458, borderTopRightRadius: 43.458, borderWidth: 2.661, borderColor: outline,
          backgroundColor: ColorScale.surfaceWidget,
        }}
      />
      {/* Gap: radius 40.8 has no radius token */}
      <View
        style={{
          position: 'absolute', left: 13.304, top: 13.303, width: SCREEN_WIDTH, height: SCREEN_HEIGHT,
          borderRadius: 40.798, overflow: 'hidden',
        }}
      >
        <Screen {...props} />
      </View>
    </View>
  );
}

type ScreenProps = {
  funds: ListedFund[];
  /** How many of the list's funds have their rating, and the spring the last of them came on */
  rated: number;
  ratedMotion: Motion;
  /** How far the phone has zoomed into the first fund, 0 to 1, and that it has been asked to */
  zoomed: SharedValue<number>;
  zoomedIn: boolean;
  /** The dial has its score */
  scored: boolean;
};

/** What is on the phone's screen: the list, and over it the first fund's name and its dial */
function Screen({ funds, rated, ratedMotion, zoomed, zoomedIn, scored }: ScreenProps) {
  const first = funds[0];
  /** How wide the first fund's name is set, to bring it to the middle of its 183 */
  const [nameWidth, setNameWidth] = useState(NAME_WIDTH);

  // 541:20236 …: the list grows about the first fund's logo and is gone, zoomed into
  const listLook = useAnimatedStyle(() => {
    const z = zoomed.value;
    return {
      opacity: 1 - clamp01(z),
      transform: [{ scale: 1 + 1.6 * z }],
      filter: [{ blur: 6 * clamp01(z) }],
    };
  });
  // 541:19947: the first fund's dial, out of its logo
  const dialLook = useAnimatedStyle(() => {
    const z = zoomed.value;
    return {
      opacity: clamp01(z),
      left: LOGO_MIDDLE.x - 100 + (DIAL_PLACE.x - (LOGO_MIDDLE.x - 100)) * z,
      top: LOGO_MIDDLE.y - 100 + (DIAL_PLACE.y - (LOGO_MIDDLE.y - 100)) * z,
      transform: [{ scale: 0.2 + 0.8 * z }],
    };
  });
  // 541:20237, 541:20303: its name, in its place in the list and then in the middle over its dial
  const centred = (SCREEN_WIDTH - NAME_WIDTH) / 2 + Math.max(0, (NAME_WIDTH - nameWidth) / 2);
  const nameLook = useAnimatedStyle(() => {
    const z = zoomed.value;
    return { left: 78.54 + (centred - 78.54) * z, top: 25.39 + (36.39 - 25.39) * z };
  });

  return (
    <View style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT }}>
      {/* The funds, 76 from one to the next, from 18.7 in and 25.4 down. Gap: 19 between the funds, no spacing
          token */}
      <Animated.View
        importantForAccessibility={zoomedIn ? 'no-hide-descendants' : 'auto'}
        style={[
          StyleSheet.absoluteFill,
          { paddingLeft: 18.7, paddingTop: 25.39, gap: 19, transformOrigin: [LOGO_MIDDLE.x, LOGO_MIDDLE.y, 0] },
          listLook,
        ]}
      >
        {funds.map((fund, place) => (
          <Row key={fund.id} fund={fund} rated={place < rated} motion={ratedMotion} named={place > 0} />
        ))}
      </Animated.View>
      {first && (
        <>
          {/* The frame has the dial as it was; this is the fund page's dial as it is now (917:6334) */}
          <Animated.View
            accessible
            accessibilityLabel={scored ? `Rank 1, score ${first.score.toFixed(1)} of 5` : 'Rank 1'}
            importantForAccessibility={zoomedIn ? 'auto' : 'no-hide-descendants'}
            style={[{ position: 'absolute', width: 200, height: 200 }, dialLook]}
          >
            <FundDial.Still rank="1" score={first.score} worded scored={scored} />
          </Animated.View>
          {/* Gap: Rg 15.41/20.85, the explore page's P3 at the phone's size, has no text style */}
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: NAME_WIDTH }, nameLook]}>
            <Text
              allowFontScaling={false}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              onLayout={(event) => setNameWidth(event.nativeEvent.layout.width)}
              style={[gapStyle('walsheim', false, 15.414, 20.854, ColorScale.contentPrimary), { alignSelf: 'flex-start', maxWidth: NAME_WIDTH }]}
            >
              {first.name}
            </Text>
          </Animated.View>
        </>
      )}
    </View>
  );
}

/**
 * 541:20236: a fund in the list: its house's logo, its name, how it is classed, and its rating, which pops in
 * once the list has loaded. The first fund's name is drawn over the list, to go with its dial
 */
function Row({ fund, rated, motion, named }: { fund: ListedFund; rated: boolean; motion: Motion; named: boolean }) {
  const tone = toneFor(fund.score);
  const dot = TONES[tone].dot;
  const ink = tone === 'green' ? greatInk : dot;
  const shown = useSharedValue(rated ? 1 : 0);
  useEffect(() => {
    animate(shown, rated ? 1 : 0, motion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rated]);
  const ratingLook = useAnimatedStyle(() => ({
    opacity: clamp01(shown.value),
    transform: [{ scale: 0.5 + 0.5 * shown.value }],
  }));
  const filled = Math.round(fund.score);
  const said = verdict(fund.score);
  return (
    // Gap: 13.6 from the logo to the words, no spacing token
    <View
      accessible
      accessibilityLabel={`${fund.name}, ${fund.kindLine}, ${said}, ${fund.score.toFixed(1)} of 5`}
      style={{ height: 57, flexDirection: 'row', alignItems: 'flex-start', gap: 13.6 }}
    >
      <FundHouseLogo name={fund.logo} side={46.241} house={fund.house} />
      <View>
        {/* Gap: Rg 15.41/20.85 has no text style */}
        <View style={{ width: NAME_WIDTH, opacity: named ? 1 : 0 }}>
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            style={gapStyle('walsheim', false, 15.414, 20.854, ColorScale.contentPrimary)}
          >
            {fund.name}
          </Text>
        </View>
        {/* Gap: Rg 10.88/15.41, in the quaternary ink, has no text style; 0.9 under the name, no spacing token */}
        <GapText family="walsheim" size={10.88} lineHeight={15.414} color={ColorScale.contentQuaternary} numberOfLines={1} style={{ marginTop: 0.9 }}>
          {fund.kindLine}
        </GapText>
        {/* 541:20244: what the score is called, the score and its dots. Gap: 5.5 between the three, 4.5 under
            how it is classed, no spacing tokens */}
        <Animated.View
          style={[
            { height: 15.414, marginTop: 4.5, flexDirection: 'row', alignItems: 'center', gap: 5.5, alignSelf: 'flex-start', transformOrigin: 'left center' },
            ratingLook,
          ]}
        >
          {/* Gap: Md 10.88 at 3% tracking, in capitals, has no text style */}
          <GapText family="walsheim" medium size={10.88} lineHeight={13.6} trackingPercent={3} color={ink} numberOfLines={1}>
            {said.toUpperCase()}
          </GapText>
          {/* Gap: Md 11.79 at 3% tracking has no text style */}
          <GapText family="walsheim" medium size={11.787} lineHeight={15.414} trackingPercent={3} color={ink} numberOfLines={1}>
            {fund.score.toFixed(1)}
          </GapText>
          {/* Gap: 2.72 between the dots, no spacing token */}
          <View style={{ flexDirection: 'row', gap: 2.72 }}>
            {[0, 1, 2, 3, 4].map((place) => (
              <View
                key={place}
                style={[
                  { width: 10.664, height: 10.664, borderRadius: 5.332 },
                  place < filled
                    ? { backgroundColor: dot }
                    // Gap: a 0.82 pt ring, not the hairline
                    : { borderWidth: 0.82, borderColor: ColorScale.borderDefault },
                ]}
              />
            ))}
          </View>
        </Animated.View>
      </View>
    </View>
  );
}
