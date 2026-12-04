import React, { useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, ScrollView, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useAppShell } from '../app/AppShell';
import { ProfileButton } from '../app/Profile';
import { animate, AppUser, At, hex, Haptics, Presence, springConfig } from '../ds';
import { PencilGlyph } from '../onboarding/intro/parts';
import { T } from '../onboarding/chat/type';
import { ADVISORY_ACTIONS, ADVISORY_SETTLE, AdvisoryAction, AdvisoryActions } from './HomeAdvisory';
import { DotSphereCard, LineGearCard, RingStackCard, ThreadTunnelCard } from './HomePatterns';
import { CHAT_PREVIEWS, ChatRow, HomeNavBar, HomeV3Blobs, MoreBadge, PressScaleStyle } from './parts';
import { QUICK_SEARCH_THRESHOLD, QuickSearchOverlay } from './QuickSearch';

// iOS `HomeV5View.swift`.

const PAGE_PADDING = 15;
const COLUMN_GAP = 15;
const ROW_GAP = 19;
const CAPTION_GAP = 8;
const CAPTION_HEIGHT = 19;

const SETTLE_SCALE = 0.9;
const SETTLE_TOP = 96;
/** Opening and closing search: `.timingCurve(0.3, 0, 0.2, 1)` */
const SEARCH_CURVE = Easing.bezier(0.3, 0, 0.2, 1);

/** A card plus its caption */
const tileHeight = (width: number) => (width * 192) / 186 + CAPTION_GAP + CAPTION_HEIGHT;

/** How far the content eases back while being pulled */
const pullScale = (pull: number) => {
  'worklet';
  return 1 - 0.06 * Math.min(1, pull / QUICK_SEARCH_THRESHOLD);
};

/**
 * How far a scroll view's content follows a finger dragging it past its top: iOS's rubber band, which gives less
 * and less the further it goes, against the height of the view
 */
const rubberBand = (distance: number, dimension: number) => {
  'worklet';
  return (1 - 1 / ((distance * 0.55) / dimension + 1)) * dimension;
};

/** A pattern card scaled to the column width, with its caption underneath (Figma 1173:33884) */
function Widget({ caption, width, badge = false, onPress, children }: {
  caption: string; width: number; badge?: boolean; onPress: () => void; children: React.ReactNode;
}) {
  const scale = width / 186;
  return (
    <PressScaleStyle
      onPress={() => {
        Haptics.tap();
        onPress();
      }}
      accessibilityLabel={caption}
      style={{ width, gap: CAPTION_GAP }}
    >
      {/* The patterns are drawn for a 186 × 192 card, so the whole card scales to fit the column */}
      <View style={{ width, height: 192 * scale }}>
        <View style={{ width: 186, height: 192, transform: [{ scale }], transformOrigin: [0, 0, 0] }}>{children}</View>
        {badge && (
          <At x={width - 28} y={-4}>
            <MoreBadge />
          </At>
        )}
      </View>
      <View style={{ width, height: CAPTION_HEIGHT, justifyContent: 'center' }}>
        <T size={15} color={hex(0x8c8c8c)} align="center" numberOfLines={1}>{caption}</T>
      </View>
    </PressScaleStyle>
  );
}

/**
 * Shown for now: rotating dot sphere, ring stack, loop tunnel and line gear. Two columns that fit the screen:
 * 15pt page padding, 15pt between columns, 19pt between rows.
 */
function WidgetGrid({ cardWidth, onOpenFund }: { cardWidth: number; onOpenFund: () => void }) {
  return (
    <View style={{ gap: ROW_GAP }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: COLUMN_GAP }}>
        <Widget caption="Market effects" width={cardWidth} onPress={onOpenFund}><DotSphereCard /></Widget>
        <Widget caption="Portfolio performance" width={cardWidth} onPress={onOpenFund}><RingStackCard /></Widget>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: COLUMN_GAP }}>
        <Widget caption="Personal goals" width={cardWidth} onPress={onOpenFund}><ThreadTunnelCard /></Widget>
        <Widget caption="Portfolio strength" width={cardWidth} onPress={onOpenFund}><LineGearCard /></Widget>
      </View>
    </View>
  );
}

/**
 * Figma: "iPhone 14 Plus - 292" (node 1080:31224) — the fifth home page, now the Homepage tab. Under the app's
 * tabs the advisor's actions have the pinned widgets' place: cards that can be put away, with what is under them
 * closing up. Away from the tabs the pinned widgets are living data art: a sphere of dots rippling like a sound
 * wave, a stack of turning dials, a tunnel of hand-drawn loops and a gear driven by a worm screw.
 *
 * Pulling the page down past the top and letting go opens a search over it (`QuickSearchOverlay`).
 */
/** A short pull let go springs back (made here: a worklet cannot build it) */
const PULL_BACK = springConfig(0.45, 1);

export function HomeV5({ onOpenFund }: { onOpenFund: () => void }) {
  const { underAppTabs } = useAppShell();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [size, setSize] = useState({ width: window.width, height: window.height });
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width !== size.width || height !== size.height) setSize({ width, height });
  };
  const width = size.width;
  const cardWidth = (width - 2 * PAGE_PADDING - COLUMN_GAP) / 2;
  /** The frame's 44 of status bar is the device's own */
  const dy = insets.top - 44;

  /** The advisor's actions that haven't been put away, and how tall their column is */
  const [advisories, setAdvisories] = useState<AdvisoryAction[]>(ADVISORY_ACTIONS);
  const [advisoryHeight, setAdvisoryHeight] = useState(0);

  // Where the widgets end, or the advisor's actions under the app's tabs; with every action put away, what is
  // under them starts where their heading was
  const gridBottom = underAppTabs
    ? (advisories.length === 0 ? 99 : 175 + advisoryHeight)
    : 175 + 2 * tileHeight(cardWidth) + ROW_GAP;
  /** `gridBottom` as it is drawn: at once the first time the column is measured, then with the cards' spring */
  const bottom = useSharedValue(gridBottom);
  const measuredOnce = useRef(!underAppTabs);
  useEffect(() => {
    if (!measuredOnce.current) {
      if (advisoryHeight === 0 && advisories.length > 0) return;
      measuredOnce.current = true;
      bottom.value = gridBottom;
      return;
    }
    animate(bottom, gridBottom, ADVISORY_SETTLE);
  }, [gridBottom, advisoryHeight, advisories.length, bottom]);
  /** Under the app's tabs the advisor's pill is over the bar, and the last chat clears both */
  const extra = underAppTabs ? 60 : 0;

  // Pull-down search: how far the page is pulled past the top, and whether search is open. Opening and closing
  // search is one eased move from wherever the page was let go: on release the content is held where it is and
  // keeps its pulled-back scale; the page then eases from there to its spot behind the search, and back again
  // when search closes.
  const pull = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const startScroll = useSharedValue(0);
  const pastThreshold = useSharedValue(false);
  const [searching, setSearching] = useState(false);
  const searchingNow = useSharedValue(false);
  const heldScale = useRef(1);
  const hold = useRef(0);
  const pageScale = useSharedValue(1);
  const pageShift = useSharedValue(0);
  const pageCorner = useSharedValue(0);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const openSearch = (pulled: number) => {
    if (searchingNow.value) return;
    Haptics.lift();
    // Freeze the page exactly where it was let go, so nothing springs back first
    heldScale.current = pullScale(pulled);
    hold.current = pulled;
    searchingNow.value = true;
    setSearching(true);
    // Then one eased move to its spot behind the search: content top at `SETTLE_TOP`, overall scale `SETTLE_SCALE`
    const scale = SETTLE_SCALE / heldScale.current;
    const timing = { duration: 600, easing: SEARCH_CURVE };
    pageScale.value = withTiming(scale, timing);
    pageShift.value = withTiming(SETTLE_TOP - hold.current * scale, timing);
    pageCorner.value = withTiming(44, timing);
  };

  const closeSearch = () => {
    // Ease back to exactly the resting layout (content at the top, full size)...
    const scale = 1 / heldScale.current;
    const timing = { duration: 500, easing: SEARCH_CURVE };
    const settled = () => {
      // ...then swap the held state for the real one, which looks identical
      pull.value = 0;
      pageScale.value = 1;
      pageShift.value = 0;
      hold.current = 0;
      heldScale.current = 1;
      scroller.current?.scrollTo({ y: 0, animated: false });
      searchingNow.value = false;
      setSearching(false);
    };
    pageScale.value = withTiming(scale, timing, (finished) => {
      'worklet';
      if (finished) scheduleOnRN(settled);
    });
    pageShift.value = withTiming(-hold.current * scale, timing);
    pageCorner.value = withTiming(0, timing);
  };

  const crossed = () => Haptics.thresholdCrossed();
  const viewport = size.height;
  // Android's scroll view stops at its top rather than giving past it, so the pull is followed by a drag watching
  // alongside the scroll: once the page is at its top, how far the finger goes on is the pull, given iOS's rubber
  // band. Letting go past the threshold opens search; otherwise the page springs back as iOS's does.
  const drag = usePanGesture({
    enabled: !searching,
    activeOffsetY: 6,
    failOffsetX: [-24, 24],
    onBegin: () => {
      'worklet';
      startScroll.value = scrollY.value;
    },
    onUpdate: (event) => {
      'worklet';
      if (searchingNow.value) return;
      const past = Math.max(0, event.translationY - startScroll.value);
      pull.value = scrollY.value <= 0.5 ? rubberBand(past, viewport) : 0;
      const beyond = pull.value > QUICK_SEARCH_THRESHOLD;
      if (beyond !== pastThreshold.value) {
        pastThreshold.value = beyond;
        if (beyond) scheduleOnRN(crossed);
      }
    },
    onFinalize: () => {
      'worklet';
      if (searchingNow.value) return;
      if (pastThreshold.value) {
        pastThreshold.value = false;
        scheduleOnRN(openSearch, pull.value);
      } else {
        pull.value = withSpring(0, PULL_BACK);
      }
    },
  });

  // While pulling, the content eases back a touch, scaled about its top
  const content = useAnimatedStyle(() => ({
    transform: [{ translateY: pull.value }, { scale: pullScale(pull.value) }],
  }));
  const frame = useAnimatedStyle(() => ({ height: bottom.value + 530 + extra + dy }));
  const belowGrid = useAnimatedStyle(() => ({ transform: [{ translateY: bottom.value }] }));
  // Once search is open the page sits lower and further back
  const page = useAnimatedStyle(() => ({
    borderRadius: pageCorner.value,
    transform: [{ translateY: pageShift.value }, { scale: pageScale.value }],
  }));

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: hex(0xe4e3df) }]} onLayout={onLayout}>
      <Animated.View
        pointerEvents={searching ? 'none' : 'auto'}
        style={[StyleSheet.absoluteFill, { backgroundColor: hex(0xfcfcfc), overflow: 'hidden', transformOrigin: ['50%', 0, 0] }, page]}
      >
        <GestureDetector gesture={drag}>
          <View style={StyleSheet.absoluteFill}>
            <ScrollView
              ref={scroller}
              simultaneousWith={drag}
              showsVerticalScrollIndicator={false}
              overScrollMode="never"
              scrollEventThrottle={16}
              onScroll={(event) => { scrollY.value = event.nativeEvent.contentOffset.y; }}
            >
              <Animated.View style={[{ width, overflow: 'hidden', transformOrigin: ['50%', 0, 0] }, frame, content]}>
                <View style={{ position: 'absolute', left: 0, top: dy, width, height: 2000 }} pointerEvents="box-none">
                  <HomeV3Blobs width={width} height={1200} />

                  <At x={17} y={67}>
                    <T face="reckless" size={31} line={39} color={hex(0x212121)} numberOfLines={1} accessibilityRole="header">
                      {`Hello ${AppUser.name}`}
                    </T>
                  </At>

                  {underAppTabs ? (
                    <>
                      {/* The way to the profile, level with the greeting, at the trailing edge */}
                      <At x={width - PAGE_PADDING - 44} y={65}>
                        <ProfileButton />
                      </At>
                      {/* Under the app's tabs the advisor's actions have the pinned widgets' place: cards that can be
                          put away, with what is under them closing up */}
                      <Presence show={advisories.length > 0} exit={{ opacity: 0, motion: ADVISORY_SETTLE }} style={{ position: 'absolute', left: 15, top: 127 }}>
                        <View style={{ height: 29, justifyContent: 'center' }}>
                          <T face="walsheimMedium" size={23} color="black" numberOfLines={1} accessibilityRole="header">From your advisor</T>
                        </View>
                      </Presence>
                      <At x={PAGE_PADDING} y={175}>
                        <AdvisoryActions
                          actions={advisories}
                          width={width - 2 * PAGE_PADDING}
                          onDismiss={(id) => setAdvisories((all) => all.filter((each) => each.id !== id))}
                          onHeight={setAdvisoryHeight}
                        />
                      </At>
                    </>
                  ) : (
                    <>
                      <At x={15} y={127} style={{ height: 29, justifyContent: 'center' }}>
                        <T face="walsheimMedium" size={23} color="black" numberOfLines={1} accessibilityRole="header">Pinned</T>
                      </At>
                      {/* Figma: U+10020A in SF Compact Display Medium 19 = "pencil" */}
                      <At x={width - PAGE_PADDING - 35} y={124}>
                        <PressScaleStyle
                          onPress={() => Haptics.tap()}
                          accessibilityLabel="Edit"
                          style={{
                            width: 35, height: 35, borderRadius: 17.5, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center',
                            borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.08)', boxShadow: '0px 1px 5.5px 0px rgba(0,0,0,0.04)',
                          }}
                        >
                          <PencilGlyph size={19} color="rgba(0,0,0,0.75)" />
                        </PressScaleStyle>
                      </At>
                      <At x={PAGE_PADDING} y={175}>
                        <WidgetGrid cardWidth={cardWidth} onOpenFund={onOpenFund} />
                      </At>
                    </>
                  )}

                  <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, belowGrid]} pointerEvents="box-none">
                    <At x={15} y={28} style={{ height: 29, justifyContent: 'center' }}>
                      <T face="walsheimMedium" size={23} color="black" numberOfLines={1} accessibilityRole="header">Last week</T>
                    </At>
                    <At x={15} y={74} style={{ gap: 5 }}>
                      {CHAT_PREVIEWS.map((chat) => <ChatRow key={chat.id} chat={chat} onPress={onOpenFund} />)}
                    </At>
                  </Animated.View>
                </View>
              </Animated.View>
            </ScrollView>

            {/* Same spot as the other homes */}
            <At x={17} y={size.height - 94}>
              <HomeNavBar left="HomeV3NavLeft" right="HomeV3NavRight" />
            </At>
          </View>
        </GestureDetector>
      </Animated.View>

      {searching && <QuickSearchOverlay onClose={closeSearch} />}
    </View>
  );
}
