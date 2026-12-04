import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChatInputHighlight, ChatInputParts } from '../chat/ChatInputField';
import {
  animate, BorderTokens, ColorScale, DsText, easeOut, footLift, GapText, Haptics, ImageName, Img, Presence, shadow,
  SpacingScale, spring,
} from '../ds';
import { AdvisorComposer } from '../mutualfunds/AdvisorBar';
import { dsShadow } from '../mutualfunds/parts';
import { AppChatsPage } from './AppChats';
import { AppExplorePage } from './AppExplore';
import { AppHomePage } from './AppHome';
import { AppPortfolioPage } from './AppPortfolio';
import { AppShellProvider, AppTab, FootScroll, ScreenRect, useAppShell } from './AppShell';
import { ProfilePage } from './Profile';

// iOS `AppTabs.swift`: `AppTab`, `AppTabsView`, `FootScrollRun`, `AppFoot`, `AppTabBar`, `AppAdvisorField`. Its
// `FloatingTabBar` is in `FloatingTabBar.tsx`, `ProfileButton` and `ProfilePage` in `Profile.tsx`.

/** One of the app's four tabs, in the bar's order (Figma `rN4tByoQwh7z7cbpkByZjC` node 42:3099) */
export const APP_TABS: { key: AppTab; title: string; image: ImageName }[] = [
  // The tab's icon as the frame draws it, 24 × 20, a template drawn in the name's colour
  { key: 'home', title: 'Home', image: 'AppTabHome' },
  { key: 'chats', title: 'Chats', image: 'AppTabChats' },
  { key: 'portfolio', title: 'Portfolio', image: 'AppTabPortfolio' },
  { key: 'explore', title: 'Explore', image: 'AppTabExplore' },
];

export type AppTabsProps = {
  onOpenFund?: () => void;
  /** The advisor's field was tapped: the chat window opens out of where it is on screen */
  onOpenChat?: (field: ScreenRect) => void;
  /** The tab that is up, whenever it changes (iOS `AppTabKey`) */
  onTab?: (tab: AppTab) => void;
  /** The tab it opens on (iOS `-tab chats` / `portfolio` / `explore`) */
  startsOn?: AppTab;
};

const PUSH = spring(0.45, 0.92);

// MARK: The foot's measures (iOS `AppFoot`, `AppTabBar`, `AppAdvisorField`)

/** 42:3099: the bar is 61.4 tall; a tab is 63 across, and two are 17 apart */
const BAR_HEIGHT = 61.365;
const SLOT = 63;
const APART = 17;
/** 84:3789: the advisor's field, 348 × 58 on the frame's 390: as wide as the bar */
const FIELD = { width: 348, height: 58 };

export const AppFoot = Object.assign(AppFootView, {
  /**
   * How far the bar's foot is over the screen's. The frame has it 47.6 over; the owner asked for the bar a bit
   * lower, and it is 34 over, where the home indicator's room starts. The field comes down with it
   */
  rise: 34,
  /** 13 between the field and the bar */
  gap: 13,
  /** Drawn in, the field is this far after the chosen tab's round */
  beside: 9,
  /** All of it, whole: the bar, the gap and the field */
  tall: BAR_HEIGHT + 13 + FIELD.height,
  /**
   * How far above the foot of the screen the field starts when it is beside the chosen tab, its middle level with
   * the round's
   */
  fieldRiseBeside: 34 + (BAR_HEIGHT + FIELD.height) / 2,
  /**
   * How the foot goes between whole and drawn in: its parts' places, and their sizes a little after, with a slight
   * give. Quiet, as the bars are when the app's give way to the mutual funds' (`AppFootNav`)
   */
  moving: spring(0.4, 0.88),
  growing: spring(0.48, 0.8),
  /** With motion reduced, one short ease for both */
  plain: easeOut(0.2),
  /** How wide the field is whole, on a screen `across`: the bar's width, 348 on the frame's 390 */
  fieldWhole: (across: number) => across - 2 * SpacingScale.spaceXl,
  /** How wide the field is beside the chosen tab, on a screen `across` */
  fieldBeside: (across: number) => across - 2 * SpacingScale.spaceXl - BAR_HEIGHT - 9,
  /**
   * Where the bar's foot is over the screen's foot here: the frames' 34 over iOS's home indicator (or Android's
   * gesture bar), and over Android's taller three buttons 9 above them, as every foot is (`footLift`)
   */
  bottom: (insetsBottom: number) => (footLift(insetsBottom) > 0 ? SpacingScale.spaceXl + footLift(insetsBottom) : 34),
});

/**
 * How far above the foot of the screen the advisor's field starts: the bar's foot is `AppFoot.rise` above the
 * screen's, the bar 61.4 tall, and the field, 58 tall, 13 above the bar (iOS `AppTabsView.fieldRise`)
 */
export const APP_FIELD_RISE = AppFoot.rise + BAR_HEIGHT + AppFoot.gap + FIELD.height;

// MARK: Which way a page has been scrolled

/**
 * Which way a page has been scrolled, for the foot (iOS `FootScrollRun`): it draws in once the page has gone `far`
 * down in one go, and opens once it has come that far back up, or is at its top. Past either end, where the page
 * only gives, counts for nothing.
 */
export class FootScrollRun {
  static far = 16;
  /** At the top, or this near it, the foot is whole */
  static top = 4;

  private last: number | null = null;
  private run = 0;

  reset() {
    this.last = null;
    this.run = 0;
  }

  /** The page is at `spot`: true to draw the foot in, false to open it, null to leave it */
  turned(spot: FootScroll): boolean | null {
    const down = Math.min(Math.max(spot.down, 0), Math.max(spot.most, 0));
    const last = this.last;
    this.last = down;
    if (last === null) return null;
    if (down <= FootScrollRun.top) {
      this.run = 0;
      return false;
    }
    const moved = down - last;
    // Turned round: the run starts again
    if (moved * this.run < 0) this.run = 0;
    this.run += moved;
    if (Math.abs(this.run) < FootScrollRun.far) return null;
    // Far enough one way: the foot is told once, and the run starts again
    const drawIn = this.run > 0;
    this.run = 0;
    return drawIn;
  }
}

/** What a scroll view's event says, as where the page is scrolled to (iOS `onScrollGeometryChange` → `FootScroll`) */
export const footScrollOf = (event: {
  nativeEvent: { contentOffset: { y: number }; contentSize: { height: number }; layoutMeasurement: { height: number } };
}): FootScroll => ({
  down: event.nativeEvent.contentOffset.y,
  most: event.nativeEvent.contentSize.height - event.nativeEvent.layoutMeasurement.height,
});

// MARK: The tabs

/**
 * The app under its four tabs (iOS `AppTabsView`): the homepage (`AppHomePage`), the chats (`AppChatsPage`), the
 * portfolio (`AppPortfolioPage`: a card each for the mutual funds and the fixed deposits, which open
 * their own pages over the tabs) and explore (`AppExplorePage`, a list of ways into the mutual funds and the fixed
 * deposits). The profile, also a placeholder, is behind the homepage's greeting, and is pushed in over the tabs.
 * The foot is node 42:3098: the bar (`AppTabBar`) floats over the foot of whichever page is up, and the advisor's
 * field ("Ask your advisor", `AppAdvisorField`), black, 13 over the bar, on every tab. A page keeps its place
 * while another is up: each is made when its tab is first chosen and stays.
 */
export function AppTabs({ onOpenFund = () => {}, onOpenChat = () => {}, onTab, startsOn = 'home' }: AppTabsProps) {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { homeAsked, footCarried } = useAppShell();
  const reduceMotion = useReducedMotion();
  const [tab, setTab] = useState<AppTab>(startsOn);
  /** The tabs whose pages have been made */
  const [made, setMade] = useState<Set<AppTab>>(() => new Set([startsOn]));
  /** The profile is pushed over the tabs */
  const [showsProfile, setShowsProfile] = useState(false);
  /** The screen's height as first laid out: the keyboard may shorten the window, and nothing here moves for it */
  const [tall, setTall] = useState<number | null>(null);
  const size = { width: window.width, height: tall ?? window.height };
  /** The advisor's composer is up: the field is out of the way meanwhile (iOS `AskAbout.composing`) */
  const [composing, setComposing] = useState(false);

  /**
   * The foot is drawn in: the page has been scrolled down. `footMove` and `footGrow` are how far its parts have gone
   * and changed size, 0 whole to 1 drawn in (`AppFoot`)
   */
  const [footIn, setFootIn] = useState(false);
  const footInNow = useRef(false);
  const footMove = useSharedValue(0);
  const footGrow = useSharedValue(0);
  /** How far the page has been scrolled one way since it last turned, kept without redrawing the tabs as it scrolls */
  const scrollRun = useRef(new FootScrollRun());

  const onTabRef = useRef(onTab);
  onTabRef.current = onTab;
  useEffect(() => {
    onTabRef.current?.(tab);
  }, [tab]);

  // A page over the tabs has asked for the homepage (the mutual funds' house button)
  const askedBefore = useRef(homeAsked);
  useEffect(() => {
    if (askedBefore.current === homeAsked) return;
    askedBefore.current = homeAsked;
    setMade((before) => new Set(before).add('home'));
    setTab('home');
  }, [homeAsked]);

  // Android's own back takes the profile away
  useEffect(() => {
    if (!showsProfile) return undefined;
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      setShowsProfile(false);
      return true;
    });
    return () => handler.remove();
  }, [showsProfile]);

  /** The foot draws in or opens: its parts go to their places, and change size a little after */
  const drawFoot = (drawIn: boolean) => {
    if (drawIn === footInNow.current) return;
    footInNow.current = drawIn;
    setFootIn(drawIn);
    animate(footMove, drawIn ? 1 : 0, reduceMotion ? AppFoot.plain : AppFoot.moving);
    animate(footGrow, drawIn ? 1 : 0, reduceMotion ? AppFoot.plain : AppFoot.growing);
  };

  const choose = (each: AppTab) => {
    if (each === tab) return;
    Haptics.tabTop();
    setMade((before) => new Set(before).add(each));
    setTab(each);
    // Another page starts with the foot whole
    scrollRun.current.reset();
    drawFoot(false);
  };

  /**
   * The page that is up has been scrolled: down far enough, the foot draws in; up, or back at the top, it is whole
   * again. One function for the pages to hold, which reads the latest of this
   */
  const latestDrawFoot = useRef(drawFoot);
  latestDrawFoot.current = drawFoot;
  const footScrolled = useCallback((spot: FootScroll) => {
    const drawIn = scrollRun.current.turned(spot);
    if (drawIn !== null) latestDrawFoot.current(drawIn);
  }, []);

  const page = (each: AppTab) => {
    switch (each) {
      case 'home': return <AppHomePage onOpenFund={onOpenFund} />;
      case 'chats': return <AppChatsPage />;
      case 'portfolio': return <AppPortfolioPage />;
      case 'explore': return <AppExplorePage />;
    }
  };

  // The composer for a widget swiped to the advisor comes out of where the field is (iOS
  // `advisorComposer(pillRise: footIn ? AppFoot.fieldRiseBeside : Self.fieldRise)`); the composer lifts itself by
  // `footLift`, and the foot here sits by `AppFoot.bottom`
  const footShift = AppFoot.bottom(insets.bottom) - AppFoot.rise - footLift(insets.bottom);
  const composerRise = (footIn ? AppFoot.fieldRiseBeside : APP_FIELD_RISE) + footShift;

  return (
    <View
      style={{ flex: 1 }}
      onLayout={(event) => {
        const { height } = event.nativeEvent.layout;
        setTall((before) => Math.max(before ?? 0, height));
      }}
    >
      <AppShellProvider
        value={{
          // The pages draw no bar of their own under the tabs
          underAppTabs: true,
          openProfile: () => setShowsProfile(true),
          footScrolled,
        }}
      >
        {/* The pages' widgets can be held and swiped to the advisor: the composer comes out of where the field is */}
        <AdvisorComposer size={size} pillRise={composerRise} onComposing={setComposing}>
          <View style={StyleSheet.absoluteFill} importantForAccessibility={showsProfile ? 'no-hide-descendants' : 'auto'}>
            {APP_TABS.map(({ key: each }) => made.has(each) && (
              <View
                key={each}
                pointerEvents={each === tab ? 'auto' : 'none'}
                importantForAccessibility={each === tab ? 'auto' : 'no-hide-descendants'}
                style={[StyleSheet.absoluteFill, { opacity: each === tab ? 1 : 0 }]}
              >
                {page(each)}
              </View>
            ))}

            {/* Behind the foot iOS has the page go soft by degrees (`ProgressiveBlur`, the system's variable backdrop
                blur), from nothing a little over the foot's top to the most at the screen's foot, with no tint.
                Android has no backdrop blur without a native module, and a veil would be the tint the owner did
                not want: nothing is drawn there */}

            {/* The foot: the advisor's field over the bar of tabs, on every one of them. A tap on the field opens a
                new chat in the chat window, out of the field. While the foot is carried to or from the mutual
                funds' (`AppFootNav`) this one is not drawn */}
            <View
              pointerEvents={footCarried ? 'none' : 'box-none'}
              importantForAccessibility={showsProfile ? 'no-hide-descendants' : 'auto'}
              style={[StyleSheet.absoluteFill, { opacity: footCarried ? 0 : 1 }]}
            >
              <AppFoot
                tab={tab}
                choose={choose}
                onField={(frame) => {
                  Haptics.tap();
                  onOpenChat(frame);
                }}
                onOpen={() => {
                  Haptics.tap();
                  drawFoot(false);
                }}
                move={footMove}
                grow={footGrow}
                drawnIn={footIn}
                composing={composing}
              />
            </View>
          </View>
        </AdvisorComposer>

        {/* iOS push: the profile comes in from the trailing edge, over the page and the bar, from the homepage's
            greeting */}
        <Presence
          show={showsProfile}
          enter={{ x: size.width, motion: PUSH }}
          exit={{ x: size.width, motion: PUSH }}
          style={StyleSheet.absoluteFill}
          pointerEvents="auto"
        >
          <ProfilePage onBack={() => setShowsProfile(false)} />
        </Presence>
      </AppShellProvider>
    </View>
  );
}

// MARK: The foot

export type AppFootProps = {
  tab: AppTab;
  choose?: (tab: AppTab) => void;
  /** The field was tapped; it says where it is on screen, for the chat that opens out of it */
  onField?: (frame: ScreenRect) => void;
  /** The chosen tab, alone, was tapped: the bar opens again */
  onOpen?: () => void;
  /** How far the parts have gone to their places drawn in, 0 whole to 1 drawn in */
  move?: SharedValue<number>;
  /** How far they have changed size, 0 to 1 */
  grow?: SharedValue<number>;
  /**
   * The foot is drawn in, or going to be: the one tab left opens the bar, and the others take no touches (iOS reads
   * `grow > 0.5` at the tap)
   */
  drawnIn?: boolean;
  /** The advisor's composer is up: the field is out of the way meanwhile */
  composing?: boolean;
};

/**
 * 42:3098: the foot of the app's tabs (iOS `AppFoot`). The advisor's field, as wide as the bar, is 13 over it, which
 * is 21 in from the screen's sides with its foot `rise` over the screen's. It lays itself out over the whole screen.
 *
 * Drawn in, which the owner asked for as the page is scrolled down and no frame draws: the bar is the chosen tab
 * alone, a round at the leading side, and the field has come down beside it, on its row, as wide as the room left.
 * `move` is how far the parts have gone to their places there and `grow` how far they have changed size, each 0
 * whole to 1 drawn in and each on its own spring, as the foot's parts go between a homepage and a fund's page
 * (`MutualFundFoot`): a part arrives a little ahead of its size.
 */
function AppFootView({
  tab, choose = () => {}, onField = () => {}, onOpen = () => {}, move, grow, drawnIn = false, composing = false,
}: AppFootProps) {
  const across = useWindowDimensions().width;
  const insets = useSafeAreaInsets();
  const still = useSharedValue(0);
  const moved = move ?? still;
  const grown = grow ?? still;
  const side = SpacingScale.spaceXl;
  const narrow = AppFoot.fieldBeside(across);
  // Whole, the field is as wide as the bar
  const whole = AppFoot.fieldWhole(across);
  // Read here: `AppFoot` is a component, and its members do not reach the UI thread with it
  const beside = AppFoot.beside;
  const gap = AppFoot.gap;

  const field = useAnimatedStyle(() => {
    const fieldWide = whole + (narrow - whole) * grown.value;
    // The field's middle: the screen's, then the middle of the room after the round
    const middle = across / 2 + (side + BAR_HEIGHT + beside + narrow / 2 - across / 2) * moved.value;
    // Its foot over the bar's foot: over the bar and the gap, then level with the round
    const up = (BAR_HEIGHT + gap) * (1 - moved.value) + ((BAR_HEIGHT - FIELD.height) / 2) * moved.value;
    return { width: fieldWide, left: middle - fieldWide / 2, bottom: up };
  });

  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, width: across, bottom: AppFoot.bottom(insets.bottom), height: AppFoot.tall }}
    >
      <View pointerEvents="box-none" style={{ position: 'absolute', left: side, bottom: 0, width: across - 2 * side, height: BAR_HEIGHT }}>
        <AppTabBar tab={tab} choose={choose} onOpen={onOpen} move={moved} grow={grown} whole={across - 2 * side} drawnIn={drawnIn} />
      </View>
      <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', height: FIELD.height }, field]}>
        <AppAdvisorField onTap={onField} composing={composing} />
      </Animated.View>
    </View>
  );
}

// MARK: The bar of tabs

const BAR_EDGE = 'rgba(0,0,0,0.05)'; // Gap: black 5%, the bar's edge, is unbound
// Gap: 0 2.5 25.2 6.7 at 3%, the bar's shadow, is not a Shadow style; drawn without its spread
const BAR_SHADE = shadow(0.03, 2 * 12.619, 2.524);

/** How much of the others is left, for how far the bar has drawn in: gone by halfway */
const others = (grow: number) => {
  'worklet';
  return Math.min(Math.max(1 - grow * 2, 0), 1);
};

/**
 * 42:3099: the app's bar of tabs (iOS `AppTabBar`): a white capsule 61.4 tall with a pale edge and a soft shadow,
 * its four tabs each 63 across and 17 apart in its middle. A tab is its icon, 24 × 20, over its name (Lb2), in the
 * primary ink when it is the one chosen and the quaternary when it is not: nothing else marks it.
 *
 * Drawn in (`AppFoot`), it is a round as wide as it is tall at its leading end, with the chosen tab alone in it: the
 * capsule narrows to the round (`grow`) while the tabs gather to the chosen one's place in it (`move`), the others
 * fading as they go. A tap on the round opens the bar again.
 */
function AppTabBar({ tab, choose, onOpen, move, grow, whole, drawnIn }: {
  tab: AppTab;
  choose: (tab: AppTab) => void;
  onOpen: () => void;
  move: SharedValue<number>;
  grow: SharedValue<number>;
  /** How wide the bar is, whole */
  whole: number;
  drawnIn: boolean;
}) {
  const bar = useAnimatedStyle(() => {
    const wide = whole + (BAR_HEIGHT - whole) * Math.min(Math.max(grow.value, 0), 1.2);
    return { width: Math.max(wide, BAR_HEIGHT) };
  });
  // The tabs' places in the whole bar, in its middle, and the one place in the round
  const first = (whole - APP_TABS.length * SLOT - (APP_TABS.length - 1) * APART) / 2;
  const alone = (BAR_HEIGHT - SLOT) / 2;
  const capsule = { position: 'absolute' as const, left: 0, top: 0, height: BAR_HEIGHT, borderRadius: BAR_HEIGHT / 2 };

  return (
    <View accessibilityRole="tablist" accessibilityLabel="Tabs" pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Animated.View pointerEvents="none" style={[capsule, { backgroundColor: ColorScale.surfaceWidget }, BAR_SHADE, bar]} />
      <Animated.View pointerEvents="box-none" style={[capsule, { overflow: 'hidden' }, bar]}>
        {APP_TABS.map((each, place) => (
          <TabSlot
            key={each.key}
            each={each}
            chosen={each.key === tab}
            at={first + place * (SLOT + APART)}
            alone={alone}
            move={move}
            grow={grow}
            // Drawn in, the one tab left opens the bar; whole, a tab is chosen
            onPress={() => (drawnIn ? onOpen() : choose(each.key))}
            touchable={each.key === tab || !drawnIn}
          />
        ))}
      </Animated.View>
      {/* Gap: the bar's edge is 1.68, not the hairline */}
      <Animated.View pointerEvents="none" style={[capsule, { borderWidth: 1.683, borderColor: BAR_EDGE }, bar]} />
    </View>
  );
}

function TabSlot({ each, chosen, at, alone, move, grow, onPress, touchable }: {
  each: (typeof APP_TABS)[number];
  chosen: boolean;
  at: number;
  alone: number;
  move: SharedValue<number>;
  grow: SharedValue<number>;
  onPress: () => void;
  touchable: boolean;
}) {
  const placed = useAnimatedStyle(() => ({
    left: at + (alone - at) * move.value,
    opacity: chosen ? 1 : others(grow.value),
  }));
  const ink = chosen ? ColorScale.contentPrimary : ColorScale.contentQuaternary;
  return (
    <Animated.View pointerEvents={touchable ? 'auto' : 'none'} style={[{ position: 'absolute', top: 0, width: SLOT, height: BAR_HEIGHT }, placed]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="tab"
        accessibilityLabel={each.title}
        accessibilityState={{ selected: chosen }}
        // Gap: 7 over the icon, 3 under the name, 5 between them, no spacing tokens
        style={{ flex: 1, paddingTop: 7, paddingBottom: 3, alignItems: 'center', justifyContent: 'center', gap: 5 }}
      >
        <Img name={each.image} width={24} height={20} style={{ tintColor: ink }} />
        <DsText variant="lb2" color={chosen ? 'contentPrimary' : 'contentQuaternary'} numberOfLines={1}>{each.title}</DsText>
      </Pressable>
    </Animated.View>
  );
}

// MARK: The advisor's field

const FIELD_GLOW = 'rgba(255,255,255,0.11)'; // Gap: white 11%, the field's highlight, is unbound
/** The highlight's rounded ends: the band's corners are 27 round, so each end is drawn in a piece this wide */
const CAP = FIELD.height / 2 - 2;

/**
 * 84:3789: the advisor's field over the app's tabs (iOS `AppAdvisorField`), the chat's input as the agent's
 * entrypoint in black: 348 × 58 on the frame's 390, with a hairline edge, a band of light inside its top and foot,
 * and Shadow/3. In it the agent's icon (51:5058), 7 before "Ask your advisor" in white, and a white plus at its
 * trailing end. All of it is one thing to tap, which opens a new chat out of it; it is out of the way while the
 * advisor's composer is up. It is as wide as its parent: the bar's width, or less beside the chosen tab when the
 * foot is drawn in (`AppFoot`).
 */
export function AppAdvisorField({ onTap = () => {}, composing = false }: {
  onTap?: (frame: ScreenRect) => void;
  composing?: boolean;
}) {
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const seen = useSharedValue(composing ? 0 : 1);
  useEffect(() => {
    animate(seen, composing ? 0 : 1, easeOut(0.2));
  }, [composing, seen]);
  const showing = useAnimatedStyle(() => ({ opacity: seen.value }));
  const round = FIELD.height / 2;

  return (
    <Animated.View
      ref={box}
      collapsable={false}
      pointerEvents={composing ? 'none' : 'auto'}
      style={[{ flex: 1, borderRadius: round, backgroundColor: ColorScale.surfaceInverse }, dsShadow('shadow3'), showing]}
    >
      <Pressable
        onPress={() => box.current?.measureInWindow((x, y, width, height) => onTap({ x, y, width, height }))}
        accessibilityRole="button"
        accessibilityLabel="Ask your advisor"
        style={{ flex: 1, borderRadius: round, overflow: 'hidden' }}
      >
        {/* 42:3120: a band of light along the top and the foot, just inside the edge. The field changes width, so
            its two rounded ends are drawn apart and the straight bands between them */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={{ position: 'absolute', left: 0, top: 0, width: CAP, height: FIELD.height, overflow: 'hidden' }}>
            <ChatInputHighlight width={2 * CAP + 1} height={FIELD.height} radius={37} fill={FIELD_GLOW} />
          </View>
          <View style={{ position: 'absolute', right: 0, top: 0, width: CAP, height: FIELD.height, overflow: 'hidden' }}>
            <View style={{ position: 'absolute', left: -CAP - 1, top: 0 }}>
              <ChatInputHighlight width={2 * CAP + 1} height={FIELD.height} radius={37} fill={FIELD_GLOW} />
            </View>
          </View>
          <View style={{ position: 'absolute', left: CAP, right: CAP, top: 2, height: 5, backgroundColor: FIELD_GLOW }} />
          <View style={{ position: 'absolute', left: CAP, right: CAP, bottom: 2, height: 5, backgroundColor: FIELD_GLOW }} />
        </View>
        {/* Gap: 14 before the icon, 12 after the plus, no spacing tokens */}
        <View
          style={{
            flex: 1, flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceSm,
            paddingLeft: 14 + BorderTokens.hairline, paddingRight: 12 + BorderTokens.hairline,
          }}
        >
          {/* 84:3792: the agent's icon, which took her picture's place here: a face in profile, 29 × 29 */}
          <Img name="AppAgentIcon" width={29} height={29} />
          <View style={{ flex: 1, overflow: 'hidden' }}>
            {/* Gap: GT Walsheim Rg 17/23, which has no text style */}
            <GapText family="walsheim" size={17} lineHeight={23} color={ColorScale.contentOnColor} numberOfLines={1}>
              Ask your advisor
            </GapText>
          </View>
          {/* 84:3804: the plus, in white */}
          <Img name="PlusIcon" width={13.0239} height={13.0156} style={{ tintColor: ColorScale.contentOnColor }} />
        </View>
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { borderRadius: round, borderWidth: BorderTokens.hairline, borderColor: ChatInputParts.edge }]}
        />
      </Pressable>
    </Animated.View>
  );
}
