import React from 'react';
import { Pressable, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { ColorScale, DsText, GapText, Haptics, hex, RadiusTokens } from '../ds';
import { FundDial } from './MutualFundRankBadge';
import { dsShadow } from './parts';

/**
 * The top of the mutual funds explore page (Figma `sub7vIn6sMBlHb4SIWHyek` node 445:8118, 390 × 526 from the top
 * of the screen), under its search field: the fund page's dial (`FundDial.Still`, nine tenths of its size) on a
 * soft ground, "SEBI Registered Wealth Advisors", "Mutual Fund Ranks & Ratings are vetted by wealth advisors" over
 * three lines, and a black pill, "Learn more". (iOS `MutualFundsHomeHero.swift`.)
 *
 * The dial is a picture here: the frame's rank 1 and score 3.7, with nothing to tap or turn. "Learn more" does
 * nothing yet: no frame draws what it opens.
 *
 * The ground (`FundsHomeHeroGround`) is drawn behind the page, not in it, so that it goes up under the status
 * bar as the frame has it.
 */

/** How large the dial is drawn: 179.63 of its 200 */
const DIAL_SCALE = 179.635 / 200;

export function FundsHomeHero() {
  const across = 200 * DIAL_SCALE;
  return (
    <View style={{ width: '100%', alignItems: 'center' }}>
      {/* 437:7139: the dial, 179.63 across, with a deeper shadow than it casts on a fund's page (0 1.79 17.15
          at 28% here, which is 0 2 19.2 at the dial's own size) */}
      <View
        accessible
        accessibilityLabel="A fund's dial: rank 1, score 3.7 of 5"
        style={{ width: across, height: across }}
      >
        <View
          importantForAccessibility="no-hide-descendants"
          style={{
            position: 'absolute', width: 200, height: 200, left: (across - 200) / 2, top: (across - 200) / 2,
            transform: [{ scale: DIAL_SCALE }],
          }}
        >
          <FundDial.Still rank="1" score={3.7} cast={{ shade: 0.28, soft: 9.6 }} />
        </View>
      </View>
      {/* 437:7519. P5, on the 19 pt line the frame gives it; the frame's is in Outfit, which the app does not
          have. Gap: 11.8 under the dial, no spacing token */}
      <View style={{ height: 19, marginTop: 11.8, justifyContent: 'center' }}>
        <DsText variant="p5" numberOfLines={1}>SEBI Registered Wealth Advisors</DsText>
      </View>
      {/* 437:7136. Gap: Merriweather Medium 23/29 in the frame, which the app does not have; Reckless Medium
          23/29 here, which has no text style. Reckless is the narrower, so the lines are broken where the
          frame's break. Gap: 5 under the line over it, no spacing token */}
      <View style={{ height: 87, marginTop: 5, alignItems: 'center' }}>
        <GapText family="reckless" medium size={23} lineHeight={29} color={ColorScale.contentPrimary} align="center" accessibilityRole="header">
          {'Mutual Fund Ranks &\nRatings are vetted by\nwealth advisors'}
        </GapText>
      </View>
      {/* 437:7526: "Learn more", 106 × 43. Gap: 17.4 under the lines, no spacing token */}
      <Pressable
        onPress={() => Haptics.tap()}
        accessibilityRole="button"
        accessibilityLabel="Learn more"
        style={[
          {
            marginTop: 17.4, borderRadius: RadiusTokens.radius27, backgroundColor: ColorScale.surfaceInverse,
            // Gap: 15 inside the pill, and 11 over and under its words, no spacing tokens
            paddingHorizontal: 15, paddingVertical: 11,
          },
          dsShadow('shadow1'),
        ]}
      >
        {/* P4 on the 21 pt line the frame gives it */}
        <View style={{ height: 21, justifyContent: 'center' }}>
          <DsText variant="p4" color="contentOnColor" numberOfLines={1}>Learn more</DsText>
        </View>
      </Pressable>
    </View>
  );
}

/** The frame's 526 less its 44 of status bar */
const GROUND_HEIGHT = 482;
/** How far the ground runs on up over its top, under the status bar and a page pulled down */
const OVER = 600;

const ground = hex(0xffeee5); // Gap: #FFEEE5, the top's ground, is unbound
const light = hex(0xe6e6e6); // Gap: #E6E6E6, the grey light on it, is unbound

/**
 * The ground of the explore page's top (437:7134, 437:7135): #FFEEE5 down to 526 under the top of the frame, and
 * on it a rounded block of #E6E6E6, 361 × 412, blurred until only a grey light is left of it. It is drawn from
 * the foot of the status bar (`top`), behind the page, and goes up and down with the page's scroll; over the
 * status bar, and over that when the page is pulled down, it is the same ground.
 *
 * `scroll` is how far the page is scrolled (iOS `FundsHomeScroll`, kept apart from the page so that only its
 * ground is drawn again as it goes): a shared value here, read on the UI thread.
 */
export function FundsHomeHeroGround({ scroll, top = 0 }: {
  scroll: SharedValue<number>;
  /** Where the status bar's foot is on the screen */
  top?: number;
}) {
  const moves = useAnimatedStyle(() => ({ transform: [{ translateY: -scroll.value }] }));
  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      // The frame cuts the ground, and the light's blur with it, at its foot
      style={[{ position: 'absolute', left: 0, right: 0, top: top - OVER, height: OVER + GROUND_HEIGHT, overflow: 'hidden' }, moves]}
    >
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: ground }} />
      {/* 437:7135: 15 from the sides, from 14 over the foot of the status bar, blurred by 34.5 (32 here comes
          nearest the frame's picture). Gap: radius 34.55 has no radius token; 15 from the screen's sides, no
          spacing token */}
      <View
        style={{
          position: 'absolute', left: 15, right: 15, top: OVER - 14, height: 412, borderRadius: 34.552,
          backgroundColor: light, filter: [{ blur: 32 }],
        }}
      />
    </Animated.View>
  );
}
