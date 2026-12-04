import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { animate, delayed, easeOut, Haptics, Presence, SpacingScale, spring } from '../ds';
import { ChatExperience } from '../chat/ChatExperience';
import { MoodDialSheet } from '../home/MoodDial';
import type { FundCategory } from '../mutualfunds/MutualFundCategory';
import { MutualFundFoot } from '../mutualfunds/MutualFundDetail';
import { FundPortfolioPage } from '../mutualfunds/MutualFundPortfolioPage';
import { FundsIntro } from '../mutualfunds/MutualFundsIntro';
import { MutualFundsHomeV2 } from '../mutualfunds/MutualFundsHomeV2';
import { AppFootNav, FundsTab } from './AppFootNav';
import { AppArea, AppShellProvider, AppTab, ChatSource } from './AppShell';
import { AppTabs } from './AppTabs';
import { ChatZoom } from './ChatZoom';

export type AppRootProps = {
  /** The mutual funds' homepage is up from the start (iOS `opensOnMutualFunds`: `-mf` or any `-mf…` flag) */
  opensOnMutualFunds?: boolean;
  /** The drawn fund's page is pushed over the mutual funds' homepage from the start (`-mfFund`) */
  opensFund?: boolean;
  /** The tab the app opens on (`-tab chats` / `portfolio` / `explore`) */
  startsOn?: AppTab;
  /**
   * The introduction to mutual funds is still to be seen (`FundsIntro`): it is up over the explore page the first
   * time that page is. A launch into a page of the mutual funds' other than the explore page has none, and nor has
   * `-mfNoIntro` (iOS `fundsIntro`, worked out from the launch in `App.tsx`)
   */
  introducesFunds?: boolean;
  /** The mutual funds' portfolio page is up from the start (iOS `opensOnFundPortfolio`: `-portfolioPage`) */
  opensOnFundPortfolio?: boolean;
};

const PUSH = spring(0.45, 0.92);
/** How far above the foot of the screen the pill's top is over the mutual funds' bar of tabs */
const FUNDS_PILL_RISE = 147;
// What goes draws in quickly and with no give; what comes grows a moment later with only a slight one. Both
// quiet: the owner found a bigger move too evident
const SHRINK = spring(0.32, 1);
const GROW = delayed(spring(0.42, 0.86), 0.06);
// Opening: the page travels up a little ahead of its size, which swells just past full screen and settles back.
// Closing: tighter, so it tucks into the icon with only a small give.
const OPEN_MOVE = spring(0.5, 0.78);
const OPEN_GROW = spring(0.58, 0.7);
const CLOSE_MOVE = spring(0.42, 0.84);
const CLOSE_GROW = spring(0.46, 0.76);

/**
 * The app, and the parts of it that are pushed in over it (iOS `AppRoot` and `RootView`). The app is its four tabs
 * (`AppTabs`); the mutual funds' homepage comes in over them from the trailing edge, from the Explore tab's
 * "Explore mutual funds", and goes back by its home button, which puts the tabs on the homepage. The first time it
 * is up, the introduction to mutual funds is over it and its foot (`FundsIntro`). The Explore tab's kinds of fund
 * push the mutual funds' page with that kind's page already up (`opening`), with no introduction and no carried
 * foot, and back from it comes back to the tabs (`onLeave`). The Portfolio tab's "Mutual Funds" pushes the mutual
 * funds' portfolio page (`FundPortfolioPage`), whose back button comes back to the tabs. Each is up from the start
 * when the app opens on it.
 *
 * The foot does not come in with the mutual funds' page. Under the advisor's pill the app's foot (its bar and black
 * field) minimises into its middle and the mutual funds' bar comes out of its middle and scales up to its size
 * (`AppFootNav`), and back to the homepage the other way; the mutual funds' pill comes and goes with their bar. While
 * they change, the pages' own feet are not drawn (`footCarried`): the two feet and a likeness of the pill are over
 * both.
 *
 * A tap on the advisor's field over the tabs, or on a chat, grows the chat window out of what was tapped
 * (`ChatZoom`), with the page under it settling back a little.
 *
 * Not in the clone: the fixed deposits' pages (the Portfolio tab's second card, the Explore tab's deposit rows) and
 * the older fund page a home or chats entry opens on iOS (`FundExperienceView`). Those taps do nothing here.
 */
export function AppRoot({
  opensOnMutualFunds = false, opensFund = false, startsOn = 'home', introducesFunds = true, opensOnFundPortfolio = false,
}: AppRootProps) {
  const window = useWindowDimensions();
  /** The screen's size as first laid out: the keyboard may shorten the window */
  const [screen, setScreen] = useState<{ width: number; height: number } | null>(null);
  const size = screen ?? { width: window.width, height: window.height };

  const [showsMutualFunds, setShowsMutualFunds] = useState(opensOnMutualFunds);
  /** The mutual funds open on what is held ("Portfolio") when they are opened from the Portfolio tab */
  const [fundsHeld, setFundsHeld] = useState(false);
  /** The introduction to mutual funds is still to be seen; gone for good once it has been gone through */
  const [fundsIntro, setFundsIntro] = useState(introducesFunds);
  /** What the app's Explore tab opened the mutual funds for: a kind of fund */
  const [fundsOpening, setFundsOpening] = useState<FundCategory | null>(null);
  /** The mutual funds' portfolio page is up (the Portfolio tab's "Mutual Funds" card opens it) */
  const [showsFundPortfolio, setShowsFundPortfolio] = useState(opensOnFundPortfolio);
  /** How often a page over the tabs has asked for the homepage */
  const [homeAsked, setHomeAsked] = useState(0);

  /** The tab that is up at each end, for the bar that is carried between them */
  const [appTab, setAppTab] = useState<AppTab>(startsOn);
  const [fundsTab, setFundsTab] = useState<FundsTab>('all');
  /** How far each bar is in, 0 minimised into its middle to 1 at its size */
  const appNavShown = useSharedValue(opensOnMutualFunds ? 0 : 1);
  const fundsNavShown = useSharedValue(opensOnMutualFunds ? 1 : 0);
  /** The carried bar is up, and the pages' own are not drawn under it */
  const [carrying, setCarrying] = useState(false);
  const [carried, setCarried] = useState(false);
  const carriedRef = useRef(false);
  carriedRef.current = carried;
  const carryingRef = useRef(false);
  carryingRef.current = carrying;
  /** The likeness of the pill sits where it does over a bar of tabs */
  const footStill = useSharedValue(0);

  /** The chat page and the icon it grew out of; `chatMove` and `chatGrow` run 0 (in the icon) → 1 (full screen) */
  const [chatSource, setChatSource] = useState<ChatSource | null>(null);
  const chatMove = useSharedValue(0);
  const chatGrow = useSharedValue(0);
  /** The + button's market-mood dial */
  const [showsMoodDial, setShowsMoodDial] = useState(false);

  /** The page that is up draws its own bar again, under the one drawn over it, which then goes */
  const settle = () => {
    Haptics.settle();
    setCarried(false);
    carriedRef.current = false;
    setTimeout(() => {
      if (!carriedRef.current) setCarrying(false);
    }, 120);
  };

  /** The bar coming starts to grow a moment after the one going has started drawing in: a soft swell with it */
  const growing = () => setTimeout(() => Haptics.expand(), 60);

  const open = (area: AppArea) => {
    if (showsMutualFunds || showsFundPortfolio || carryingRef.current) return;
    if (area.kind === 'fundPortfolio') {
      setShowsFundPortfolio(true);
      return;
    }
    if (area.kind === 'fundCategory') {
      // The kind's page covers the mutual funds' own foot, so nothing of the foot is carried: the page comes in over
      // the tabs and their foot
      setFundsHeld(false);
      setFundsOpening(area.category);
      setShowsMutualFunds(true);
      return;
    }
    // The fixed deposits' pages are not in the clone
    if (area.kind !== 'mutualFunds') return;
    setFundsHeld(area.held);
    setFundsOpening(null);
    setFundsTab(area.held ? 'portfolio' : 'all');
    // The bars take the app's own bar's place as it is, and change from the next frame
    appNavShown.value = 1;
    fundsNavShown.value = 0;
    setCarried(true);
    carriedRef.current = true;
    setCarrying(true);
    requestAnimationFrame(() => {
      setShowsMutualFunds(true);
      animate(appNavShown, 0, SHRINK);
      growing();
      animate(fundsNavShown, 1, GROW, () => settle());
    });
  };

  /**
   * The mutual funds' page goes back, its bar minimises and the app's comes back out; its home button puts the
   * tabs on the homepage as well
   */
  const closeFunds = (home: boolean) => {
    if (!showsMutualFunds || carryingRef.current) return;
    if (home) {
      setHomeAsked((count) => count + 1);
      setAppTab('home');
    }
    appNavShown.value = 0;
    fundsNavShown.value = 1;
    setCarried(true);
    carriedRef.current = true;
    setCarrying(true);
    requestAnimationFrame(() => {
      setShowsMutualFunds(false);
      animate(fundsNavShown, 0, SHRINK);
      growing();
      animate(appNavShown, 1, GROW, () => settle());
    });
  };
  const closeFundsRef = useRef(closeFunds);
  closeFundsRef.current = closeFunds;

  /** Grows the chat page out of the tapped icon */
  const openChat = (source: ChatSource) => {
    if (chatSource !== null) return;
    chatMove.value = 0;
    chatGrow.value = 0;
    setChatSource(source);
    // Inserted at the icon first, then opened on the next frame
    requestAnimationFrame(() => {
      animate(chatMove, 1, OPEN_MOVE);
      animate(chatGrow, 1, OPEN_GROW);
    });
  };

  /** Shrinks the chat back into the icon it came from */
  const closeChat = () => {
    animate(chatMove, 0, CLOSE_MOVE);
    animate(chatGrow, 0, CLOSE_GROW, () => setChatSource(null));
  };

  /** Back from a kind's page that the Explore tab opened: the tabs are as they were under it */
  const leaveFunds = () => setShowsMutualFunds(false);
  const leaveFundsRef = useRef(leaveFunds);
  leaveFundsRef.current = leaveFunds;

  // Android's back: the mood dial, then the mutual funds' portfolio page, then the mutual funds' page. Android asks the latest handler first, and React
  // runs a parent's effects after its children's, so this one is added while the first render is under way, before
  // any page's own: the pages' handlers (the chat window, a fund's page, a picker) take the press first. It reads
  // the state through a ref.
  const backState = useRef({ showsMoodDial, showsMutualFunds, showsFundPortfolio, cameForKind: fundsOpening !== null });
  backState.current = { showsMoodDial, showsMutualFunds, showsFundPortfolio, cameForKind: fundsOpening !== null };
  const backHandler = useRef<{ remove: () => void } | null>(null);
  backHandler.current ??= BackHandler.addEventListener('hardwareBackPress', () => {
    if (backState.current.showsMoodDial) {
      setShowsMoodDial(false);
      return true;
    }
    if (backState.current.showsFundPortfolio) {
      setShowsFundPortfolio(false);
      return true;
    }
    if (backState.current.showsMutualFunds) {
      if (backState.current.cameForKind) leaveFundsRef.current();
      else closeFundsRef.current(false);
      return true;
    }
    return false;
  });
  useEffect(() => () => {
    backHandler.current?.remove();
    backHandler.current = null;
  }, []);

  // The page under the chat settles back a little while the chat is open over it
  const fundsPillSeen = useAnimatedStyle(() => ({ opacity: Math.min(Math.max(fundsNavShown.value, 0), 1) }));
  const underChat = useAnimatedStyle(() => ({ opacity: 0.12 * Math.min(1, Math.max(0, chatGrow.value)) }));

  return (
    <View
      style={{ flex: 1 }}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setScreen((before) => (before && before.height >= height ? before : { width, height }));
      }}
    >
      <AppShellProvider
        value={{
          openArea: open,
          homeAsked,
          footCarried: carried,
          openChat,
          openMoodDial: () => setShowsMoodDial(true),
        }}
      >
        <View
          style={StyleSheet.absoluteFill}
          pointerEvents={chatSource === null ? 'auto' : 'none'}
          importantForAccessibility={showsMutualFunds || showsFundPortfolio || chatSource !== null ? 'no-hide-descendants' : 'auto'}
        >
          <AppTabs
            startsOn={startsOn}
            onTab={setAppTab}
            // The older fund page a home or chats entry opens on iOS is not in the clone
            onOpenFund={() => {}}
            // The advisor's field opens a new chat, with nothing in it, out of itself, black as the field is
            onOpenChat={(field) => openChat({ frame: field, fill: '#000000', fresh: true, greets: false, focuses: true })}
          />
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, underChat]} />
        </View>

        <Presence
          show={showsMutualFunds}
          enter={{ x: size.width, motion: PUSH }}
          exit={{ x: size.width, motion: PUSH }}
          style={StyleSheet.absoluteFill}
          pointerEvents="auto"
        >
          <MutualFundsHomeV2
            opensFund={opensFund && opensOnMutualFunds}
            startsOn={fundsHeld ? 'portfolio' : undefined}
            opening={fundsOpening ?? undefined}
            onHome={() => closeFunds(true)}
            onLeave={leaveFunds}
            onTab={setFundsTab}
          />
        </Presence>

        <Presence
          show={showsFundPortfolio}
          enter={{ x: size.width, motion: PUSH }}
          exit={{ x: size.width, motion: PUSH }}
          style={StyleSheet.absoluteFill}
          pointerEvents="auto"
        >
          <FundPortfolioPage onBack={() => setShowsFundPortfolio(false)} />
        </Presence>

        {carrying && (
          // The foot, over both pages: the pill as it is on both, and the bar between the two
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {/* The mutual funds' pill comes and goes with their bar: the app's tabs have a field of their own */}
            <Animated.View style={[StyleSheet.absoluteFill, fundsPillSeen]}>
              <MutualFundFoot move={footStill} grow={footStill} size={size} homeRise={FUNDS_PILL_RISE} homeInset={SpacingScale.spaceXl} />
            </Animated.View>
            <AppFootNav appShown={appNavShown} fundsShown={fundsNavShown} appTab={appTab} fundsTab={fundsTab} />
          </View>
        )}

        {/* 494:7284 …: the introduction, over the explore page and its foot */}
        <Presence
          show={showsMutualFunds && fundsIntro && fundsOpening === null}
          enter={{ opacity: 0, motion: PUSH }}
          exit={{ opacity: 0, motion: easeOut(0.28) }}
          style={StyleSheet.absoluteFill}
          pointerEvents="auto"
        >
          <FundsIntro onDone={() => setFundsIntro(false)} />
        </Presence>

        {chatSource !== null && (
          <ChatZoom move={chatMove} grow={chatGrow} source={chatSource} screen={size}>
            <ChatExperience
              fresh={chatSource.fresh ?? false}
              greets={chatSource.greets ?? true}
              focuses={chatSource.focuses ?? false}
              onBack={closeChat}
            />
          </ChatZoom>
        )}

        {showsMoodDial && <MoodDialSheet onClose={() => setShowsMoodDial(false)} />}
      </AppShellProvider>
    </View>
  );
}
