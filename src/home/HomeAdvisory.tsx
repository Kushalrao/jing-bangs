import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import {
  animate, BorderTokens, ColorScale, DsText, easeOut, Haptics, ImageName, images, Img, Presence, RadiusTokens,
  SpacingScale, spring,
} from '../ds';
import { dsShadow } from '../mutualfunds/parts';

// iOS `HomeAdvisory.swift`: the advisor's actions on the homepage, in the place its pinned widgets had.

/** One thing the advisor suggests doing, as a card on the homepage */
export type AdvisoryAction = {
  id: string;
  /** The card's picture, and how wide it is drawn: each drawing has a different amount of air around its object */
  art: ImageName;
  artWidth: number;
  title: string;
  line: string;
  /** What the card's button says; a card that only reports has none */
  button?: string;
  /** How far something the advisor is doing has got, 0 to 1: the card has a bar for it where the button would be */
  progress?: number;
};

/**
 * No frame draws these yet: the three are samples, in the app's own areas. The first reports on the portfolio's
 * analysis, which is under way, and has a bar in place of a button
 */
export const ADVISORY_ACTIONS: AdvisoryAction[] = [
  {
    id: 'analysis', art: 'HomePlant', artWidth: 196, title: 'Portfolio analysis in progress',
    line: 'Your advisor is going through the funds you hold. You’ll hear as soon as it’s done.', progress: 0.64,
  },
  {
    id: 'cover', art: 'HomeUmbrella', artWidth: 116, title: 'Check your life cover',
    line: 'See whether your cover is enough for the people who depend on you.', button: 'Check cover',
  },
  {
    id: 'deposits', art: 'HomeBank', artWidth: 310, title: 'Compare fixed deposit rates',
    line: 'Some banks pay more than yours for the same term. See what your deposits could earn.', button: 'Compare',
  },
];

/** A card going, and what is under it closing up */
export const ADVISORY_SETTLE = spring(0.42, 0.86);

type Shown = { action: AdvisoryAction; gone: boolean };

export type AdvisoryActionsProps = {
  actions: AdvisoryAction[];
  /** The cross on a card was tapped: the card is to be put away */
  onDismiss: (id: string) => void;
  width: number;
  /** How tall the column is, once every card has been measured, and again each time a card goes */
  onHeight?: (height: number) => void;
};

/**
 * The homepage's advisory actions: a column of cards, each with a picture, a title, a line on why, a button and a
 * cross at its top trailing corner. The cross puts the card away and the ones under it close up. The buttons do
 * nothing yet: no frame says what each opens. A card that reports on something under way (the portfolio's
 * analysis) has a bar in the button's place, which fills to where the work has got as the page comes up, and
 * stays there.
 *
 * SwiftUI's VStack closes up under a card going while the card fades where it was; here each card is placed at
 * its own height in the column and springs there, and a card going keeps the place it had.
 */
export function AdvisoryActions({ actions, onDismiss, width, onHeight }: AdvisoryActionsProps) {
  const [shown, setShown] = useState<Shown[]>(() => actions.map((action) => ({ action, gone: false })));
  const [heights, setHeights] = useState<Record<string, number>>({});
  /** Where each card was last placed, so one going stays there */
  const placed = useRef<Record<string, number>>({});

  // A card no longer asked for goes; one newly asked for comes in at its place
  let now = shown;
  const ids = actions.map((action) => action.id).join('|');
  const shownIds = shown.filter((each) => !each.gone).map((each) => each.action.id).join('|');
  if (ids !== shownIds) {
    const asked = new Set(actions.map((action) => action.id));
    const known = new Set(shown.map((each) => each.action.id));
    now = [
      ...shown.map((each) => ({ ...each, gone: !asked.has(each.action.id) })),
      ...actions.filter((action) => !known.has(action.id)).map((action) => ({ action, gone: false })),
    ];
    setShown(now);
  }

  const gap = SpacingScale.spaceLg;
  const present = now.filter((each) => !each.gone);
  const measured = present.every((each) => heights[each.action.id] !== undefined);
  let y = 0;
  const tops: Record<string, number> = {};
  for (const each of now) {
    if (each.gone) {
      tops[each.action.id] = placed.current[each.action.id] ?? 0;
      continue;
    }
    tops[each.action.id] = y;
    y += (heights[each.action.id] ?? 0) + gap;
  }
  const total = present.length === 0 ? 0 : y - gap;
  useEffect(() => {
    for (const each of now) if (!each.gone) placed.current[each.action.id] = tops[each.action.id];
  });

  const reported = useRef(onHeight);
  reported.current = onHeight;
  useEffect(() => {
    if (measured) reported.current?.(total);
  }, [measured, total]);

  return (
    <View style={{ width, height: total }} pointerEvents="box-none">
      {now.map((each) => (
        <CardSlot
          key={each.action.id}
          y={tops[each.action.id]}
          ready={measured}
          onHeight={(height) => setHeights((all) => (all[each.action.id] === height ? all : { ...all, [each.action.id]: height }))}
        >
          <Presence
            show={!each.gone}
            exit={{ opacity: 0, scale: 0.96, motion: ADVISORY_SETTLE }}
            onGone={() => setShown((all) => all.filter((other) => other.action.id !== each.action.id))}
          >
            <AdvisoryActionCard
              action={each.action}
              width={width}
              onClose={() => {
                Haptics.tap();
                onDismiss(each.action.id);
              }}
            />
          </Presence>
        </CardSlot>
      ))}
    </View>
  );
}

/** A card's place in the column: set at once the first time, sprung to after that */
function CardSlot({ y, ready, onHeight, children }: { y: number; ready: boolean; onHeight: (height: number) => void; children: React.ReactNode }) {
  const top = useSharedValue(y);
  const settled = useRef(false);
  useEffect(() => {
    if (!ready) return;
    if (!settled.current) {
      settled.current = true;
      top.value = y;
    } else {
      animate(top, y, ADVISORY_SETTLE);
    }
  }, [y, ready, top]);
  const placed = useAnimatedStyle(() => ({ transform: [{ translateY: top.value }] }));
  return (
    <Animated.View
      onLayout={(event) => onHeight(event.nativeEvent.layout.height)}
      pointerEvents="box-none"
      style={[{ position: 'absolute', left: 0, top: 0, right: 0, opacity: ready ? 1 : 0 }, placed]}
    >
      {children}
    </Animated.View>
  );
}

function AdvisoryActionCard({ action, width, onClose }: { action: AdvisoryAction; width: number; onClose: () => void }) {
  const art = images[action.art];
  const artHeight = (action.artWidth * art.height) / art.width;
  return (
    <View style={[{ width, borderRadius: RadiusTokens.radius27, backgroundColor: ColorScale.surfaceWidget }, dsShadow('shadow1')]}>
      <View style={{ borderRadius: RadiusTokens.radius27, overflow: 'hidden' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceLg, padding: SpacingScale.spaceXl }}>
          <View style={{ width: 72, height: 72 }} pointerEvents="none" importantForAccessibility="no-hide-descendants">
            <Img
              name={action.art}
              width={action.artWidth}
              height={artHeight}
              style={{ position: 'absolute', left: (72 - action.artWidth) / 2, top: (72 - artHeight) / 2 }}
            />
          </View>
          <View style={{ flex: 1, gap: SpacingScale.space2xs, alignItems: 'flex-start' }}>
            {/* Clear of the cross */}
            <DsText variant="h6" style={{ paddingRight: SpacingScale.spaceXl, alignSelf: 'stretch' }}>{action.title}</DsText>
            <DsText variant="p4" color="contentSecondary" style={{ alignSelf: 'stretch' }}>{action.line}</DsText>
            {action.progress !== undefined && (
              <View style={{ alignSelf: 'stretch', paddingTop: SpacingScale.spaceMdLg, paddingBottom: SpacingScale.spaceXs }}>
                <AdvisoryProgress progress={action.progress} />
              </View>
            )}
            {action.button !== undefined && (
              <Pressable
                onPress={() => Haptics.tap()}
                accessibilityRole="button"
                style={{
                  marginTop: SpacingScale.spaceMd, borderRadius: 999, backgroundColor: ColorScale.surfaceInverse,
                  paddingHorizontal: SpacingScale.spaceLg, paddingVertical: SpacingScale.spaceSm,
                }}
              >
                <DsText variant="p4" color="contentOnColor" numberOfLines={1}>{action.button}</DsText>
              </Pressable>
            )}
          </View>
        </View>
        {/* The cross on its pale round, 27 across, 13 in from the top and the trailing edge; its tap target is 44.
            Gap: the 44 pt tap target puts the 27 pt round 13 from the top and the trailing edge, no spacing token */}
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          style={{ position: 'absolute', top: 4.5, right: 4.5, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Img name="MFRegularClose" />
        </Pressable>
      </View>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius27, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]}
      />
    </View>
  );
}

/** How far the advisor has got, as a bar and a figure: the bar fills from nothing to its place as the card comes up */
function AdvisoryProgress({ progress }: { progress: number }) {
  /** How much of the bar is filled so far */
  const filled = useSharedValue(0);
  const barWidth = useSharedValue(0);
  useEffect(() => {
    animate(filled, progress, easeOut(1.1, 0.3));
  }, [filled, progress]);
  const fill = useAnimatedStyle(() => ({ width: Math.max(7, barWidth.value * filled.value) }));
  const percent = Math.round(progress * 100);
  return (
    <View
      accessible
      accessibilityLabel="Progress"
      accessibilityValue={{ text: `${percent} percent` }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceMdLg }}
    >
      <View
        onLayout={(event) => { barWidth.value = event.nativeEvent.layout.width; }}
        style={{ flex: 1, height: 7, borderRadius: 3.5, backgroundColor: ColorScale.surfaceSunken2 }}
      >
        <Animated.View style={[{ height: 7, borderRadius: 3.5, backgroundColor: ColorScale.surfaceInverse }, fill]} />
      </View>
      <DsText variant="p4" numberOfLines={1}>{`${percent}%`}</DsText>
    </View>
  );
}
