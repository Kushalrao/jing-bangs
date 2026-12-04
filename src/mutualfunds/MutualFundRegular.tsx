import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { animate, BorderTokens, ColorScale, DsText, easeInOut, GapText, Haptics, hex, Img, RadiusTokens, SpacingScale, spring } from '../ds';
import { useTask } from '../onboarding/gestures/task';
import { dsShadow, gapStyle } from './parts';

// A Regular plan's name at the top of its page, and the card that comes out of it (iOS `MutualFundRegular.swift`).

const paint = hex(0xec452d); // Gap: brand/500, the word's red, has no semantic token
const availableInk = hex(0xb47e00); // Gap: accent-yellow/500 has no semantic token

/** The page's push is in after about half a second; the paint starts a moment later, and takes this long */
const ARRIVAL = 0.7;
const PAINTING = 0.5;
// The springs the page's pop-ups open out and go back on (`MutualFundDetail`)
const OPEN_MOVE = spring(0.5, 0.78);
const OPEN_GROW = spring(0.58, 0.7);
const CLOSE_MOVE = spring(0.42, 0.84);
const CLOSE_GROW = spring(0.46, 0.76);
/** Room for the letters that reach past the word's own box */
const ROOM = 6;

type Box = { x: number; y: number; width: number; height: number };

export type RegularFundTitleProps = {
  /** The fund's name without its plan: "Kotak Flexi Cap Fund" */
  name: string;
  /** "View Direct Fund" was tapped */
  onDirect: () => void;
};

/**
 * A Regular plan's name at the top of its page (Figma 188:13175, on the page 188:13171): "Kotak Flexi Cap Fund -
 * Regular Plan", in the middle, with "Regular" in red, and under it the card that says what that costs
 * (`RegularFundNotice`).
 *
 * The name arrives all in its own ink. Once the page is in, red is painted across "Regular" from its leading
 * end, and halfway through that the card comes out of the word: from the middle of the word's foot, at the word's
 * width, moving down to its place 13 under the name and growing to its own size, on the springs the page's
 * pop-ups open on. Its cross sends it back into the word the same way; the word stays red.
 *
 * The card reaches over what is under the name, so the name wants to be in front of what follows it (`zIndex`).
 *
 * iOS sets the name as one text and paints the word as it draws it. Here each word of the name is its own text,
 * wrapped as a line of words is, so that "Regular" has a box of its own: the red is a second copy of the word
 * over it, uncovered from its leading end.
 */
export function RegularFundTitle({ name, onDirect }: RegularFundTitleProps) {
  /** How much of "Regular" is painted red, 0 to 1 */
  const painted = useSharedValue(0);
  /** The card is up, or on its way out of the word or back into it */
  const [noticed, setNoticed] = useState(false);
  /**
   * How far the card has come from the word's foot, 0, to its place, 1, and how far it has grown from the word's
   * width to its own: each on its own spring, as a card of the page opens out
   */
  const move = useSharedValue(0);
  const grow = useSharedValue(0);
  /** The name's box, and where "Regular" is in it */
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const [word, setWord] = useState<Box | null>(null);
  /** How wide the face's space is, which is what parts the name's words */
  const [space, setSpace] = useState(8);
  const closing = useRef(false);

  useTask(async (sleep) => {
    await sleep(ARRIVAL);
    animate(painted, 1, easeInOut(PAINTING));
    // The card starts out halfway through the paint, not after it
    await sleep(PAINTING / 2);
    closing.current = false;
    setNoticed(true);
    move.value = 0;
    grow.value = 0;
    animate(move, 1, OPEN_MOVE);
    animate(grow, 1, OPEN_GROW);
  }, []);

  /** Sends the card back into the word, and takes it away once it is there */
  const close = () => {
    if (!noticed || closing.current) return;
    closing.current = true;
    Haptics.tap();
    animate(grow, 0, CLOSE_GROW);
    animate(move, 0, CLOSE_MOVE, (finished) => {
      if (finished) setNoticed(false);
    });
  };

  // Gap: Reckless Medium 35/43 has no text style (H2 is Regular 35/51)
  const type = gapStyle('reckless', true, 35, 43, ColorScale.contentPrimary);
  const words = [...name.split(' ').filter((each) => each.length > 0), '-', 'Regular', 'Plan'];
  const plan = words.length - 2;

  const reached = useAnimatedStyle(() => ({
    width: ((word?.width ?? 0) + 2 * ROOM) * Math.min(1, Math.max(0, painted.value)),
  }));

  // 188:13572: 23 from the screen's leading edge and 22 from its trailing, where the name is 29 from both, and 13
  // under the name
  const lead = -6;
  const width = (box?.width ?? 0) + 13;
  const rest = (box?.height ?? 0) + 13;
  const wordFoot = word ? word.y + word.height : 0;
  // At the word: as wide as it is, its top at the word's foot
  const small = word && width > 0 ? Math.min(1, word.width / width) : 1;
  const out = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(grow.value, 0) / 0.3),
    transform: [{ translateY: wordFoot + (rest - wordFoot) * move.value }, { scale: small + (1 - small) * grow.value }],
  }));

  return (
    <View
      onLayout={(event) => setBox({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}
      style={{ alignSelf: 'stretch' }}
    >
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={`${name}, Regular plan`}
        style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: space }}
      >
        {words.map((each, place) => (
          <View
            key={place}
            onLayout={place === plan ? (event) => setWord(event.nativeEvent.layout) : undefined}
          >
            <Text allowFontScaling={false} numberOfLines={1} style={type}>{each}</Text>
            {place === plan && word !== null && (
              <Animated.View
                pointerEvents="none"
                style={[{ position: 'absolute', left: -ROOM, top: -ROOM, height: word.height + 2 * ROOM, overflow: 'hidden' }, reached]}
              >
                <Text allowFontScaling={false} numberOfLines={1} style={[type, { position: 'absolute', left: ROOM, top: ROOM, width: word.width, color: paint }]}>
                  {each}
                </Text>
              </Animated.View>
            )}
          </View>
        ))}
      </View>
      {/* A space of the name's face, measured where it can't be seen */}
      <Text
        allowFontScaling={false}
        onLayout={(event) => {
          const measured = event.nativeEvent.layout.width;
          if (measured > 0 && Math.abs(measured - space) > 0.25) setSpace(measured);
        }}
        style={[type, { position: 'absolute', left: 0, top: 0, opacity: 0 }]}
      >
        {' '}
      </Text>
      {noticed && box !== null && word !== null && (
        <Animated.View
          style={[
            { position: 'absolute', left: lead, top: 0, width, transformOrigin: [word.x + word.width / 2 - lead, 0, 0] },
            out,
          ]}
        >
          <RegularFundNotice onClose={close} onDirect={onDirect} />
        </Animated.View>
      )}
    </View>
  );
}

export type RegularFundNoticeProps = {
  onClose: () => void;
  onDirect: () => void;
};

/**
 * The card under a Regular plan's name (Figma 188:13572), 170 tall: "Regular fund costs more", a line on why,
 * "Direct Fund Available" and a black pill, "View Direct Fund", which opens the same fund's Direct plan. A round
 * cross at its top trailing corner puts it away. The copy is the frame's, as written.
 */
export function RegularFundNotice({ onClose, onDirect }: RegularFundNoticeProps) {
  return (
    <View style={[{ borderRadius: RadiusTokens.radius27, backgroundColor: ColorScale.surfaceWidget }, dsShadow('shadow2')]}>
      {/* A tap on the card is the card's: it doesn't reach the page under it */}
      <Pressable accessible={false} onPress={() => {}} style={StyleSheet.absoluteFill} />
      {/* Gap: 16 under the pill, edge included; no spacing token */}
      <View pointerEvents="box-none" style={{ paddingLeft: SpacingScale.spaceLg, paddingTop: SpacingScale.spaceLg, paddingBottom: 16, alignItems: 'flex-start' }}>
        {/* 188:13577 */}
        <DsText variant="h6" numberOfLines={1}>Regular fund costs more</DsText>
        {/* 188:13575, 288 across; Android sets type a hair wider. Gap: P5 on the 19 pt line this file gives it (the
            token's line is 21). Gap: 1 under the title, no spacing token */}
        <GapText family="walsheim" size={13} lineHeight={19} color={ColorScale.contentTertiary} style={{ width: 290, marginTop: 1 }}>
          Regular plans come with higher exit fee than there direct plans.
        </GapText>
        {/* 188:13588 */}
        <GapText family="walsheim" size={13} lineHeight={19} color={availableInk} numberOfLines={1} style={{ marginTop: SpacingScale.spaceMdLg }}>
          Direct Fund Available
        </GapText>
        {/* 188:13578: the pill, 158 × 39, with Shadow/3. Gap: 6 under "Direct Fund Available", no spacing token */}
        <Pressable
          onPress={() => {
            Haptics.tap();
            onDirect();
          }}
          accessibilityRole="button"
          accessibilityLabel="View Direct Fund"
          style={[
            {
              marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceSm,
              paddingHorizontal: SpacingScale.spaceLg, paddingVertical: SpacingScale.spaceMd,
              borderRadius: 19.5, backgroundColor: ColorScale.surfaceInverse,
            },
            dsShadow('shadow3'),
          ]}
        >
          {/* Gap: P4 on the 21 pt line this file gives it (the token's line is 23) */}
          <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentOnColor} numberOfLines={1}>View Direct Fund</GapText>
          <Img name="MFRegularChevron" />
        </Pressable>
      </View>
      {/* 188:13584: the cross on its pale round, 27 across, 13 in from the top and the trailing edge; its tap target
          is 44. Gap: the 44 pt tap target puts the 27 pt round 13 from the top and the trailing edge, no spacing token */}
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close"
        style={{ position: 'absolute', right: 4.5, top: 4.5, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
      >
        <Img name="MFRegularClose" />
      </Pressable>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius27, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]}
      />
    </View>
  );
}
