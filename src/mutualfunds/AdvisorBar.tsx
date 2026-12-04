import { LinearGradient } from 'expo-linear-gradient';
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Keyboard, Pressable, StyleProp, StyleSheet, TextInput, View, ViewProps, ViewStyle } from 'react-native';
import {
  GestureDetector, GestureStateManager, useCompetingGestures, useLongPressGesture, usePanGesture,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChatInputEnd, ChatInputLayout, ChatInputParts } from '../chat/ChatInputField';
import { animate, easeOut, footLift, GapText, Haptics, spring } from '../ds';
import type { ImageName } from '../ds';
import { AnimatedComposeProgress, ComposerContext, ComposerLayer } from '../onboarding/gestures/Composer';
import { HeldWidgetLayer, Rect } from '../onboarding/gestures/HeldWidget';
import type { ListedFund } from './catalogue';
import { logoOf, MutualFund } from './data';

/**
 * The fund page's "Ask your advisor" pill and mic, pinned to the foot of any page: a tap grows it into the
 * composer above the keyboard. With no tabs under it here, the pill rests just above the home indicator.
 * (iOS `AdvisorBar.swift`.)
 *
 * It also carries the fund page's two ways of asking about a widget, for any view wrapped in `Askable` inside
 * the page: hold it to lift it out with questions, or swipe it right to send it to the composer as context. A
 * page that has such widgets is given to the bar as its children, so that they can reach it (`useAskAbout`);
 * with none, the bar is laid over the page as it was.
 *
 * On iOS a page can also have its own button beside the pill ("View plans") and stack the two at its end. Those
 * belong to the fixed deposits pages, which are not in the clone, and are not here.
 */
export type AdvisorBarProps = {
  /** The whole screen, under the status bar and the navigation bar too */
  size: { width: number; height: number };
  /**
   * The pill is drawn at rest. A mutual fund's page has a bar of its own ("Ask advisor" and "Start SIP") and
   * borrows only the composer, which then comes out of that bar's pill, and the hold.
   */
  restingPill?: boolean;
  /**
   * How far above the foot of the screen the pill's top is: the pill is 53 tall and sits 13 above the home
   * indicator's 34
   */
  pillRise?: number;
  /**
   * How far in from the screen's sides the pill and its mic rest, where they share their edges with the app's
   * tabs. Without it the pill is the fund page's 294, 17 in from the 390 frame the pill is drawn in.
   */
  pillInset?: number;
  /**
   * A tap on the pill at rest does this instead of bringing up the composer; it is told where the pill is on
   * screen, in points from the screen's top leading corner (the status bar included). The app's tabs open the
   * chat window out of it.
   */
  onPillTap?: (frame: { x: number; y: number; width: number; height: number }) => void;
  /**
   * The foot is being carried from one page to another, a likeness of this pill with it, and this one is not
   * drawn meanwhile: it goes and comes back at once, under the likeness
   */
  carried?: boolean;
  /** A layer of the page has taken over the screen, so the pill steps out of its way (iOS `AdvisorBarHiddenKey`) */
  hidden?: boolean;
  /** The composer has come up, or gone: a fund's page takes its own bar out of the way meanwhile */
  onComposing?: (composing: boolean) => void;
  /** The page, where it has widgets to ask about */
  children?: React.ReactNode;
};

// MARK: Widgets as chat context

/** The cards on a mutual fund's page (iOS `FundContext.FundSection`) */
export type FundSection = 'growth' | 'basics' | 'holdings' | 'sectors' | 'charges' | 'managers';

/** Each card's title, and the questions suggested when it is held */
export const FUND_SECTIONS: Record<FundSection, { title: string; questions: string[] }> = {
  growth: { title: 'Fund performance', questions: ['Why did it dip here?', 'Is this return steady?'] },
  basics: { title: 'Fund basics', questions: ['Explain me the terms', 'Is the expense ratio high?'] },
  holdings: { title: 'Fund holdings', questions: ['Why these companies?', 'Is it too concentrated?'] },
  sectors: { title: 'Sectors exposure', questions: ['Why so much in one sector?', 'Which sector is risky?'] },
  charges: { title: 'Fund charges', questions: ['What will I pay in a year?', 'What is exit load?'] },
  managers: { title: 'Fund managers', questions: ['How long have they run it?', 'What else do they manage?'] },
};

/** A widget of a page as something to ask the advisor about (iOS `FundContext`, for the cases the clone has) */
export type AskContext = {
  /** What tells it from the page's other widgets */
  id: string;
  /** What the composer's chip says of it */
  chip: ComposerContext;
  /** Suggested questions shown when the widget is held (753:12431) */
  questions: string[];
  /** The widget's own view, for drawing a lifted copy above the page */
  widget: () => React.ReactNode;
};

/**
 * A card on a mutual fund's page (iOS `.fundCard(name, section)`): the chip has the fund house's logo, the
 * card's title and, under it, the fund's name. iOS finds the fund again by its name to draw the lifted copy; here
 * the page hands over the card as it draws it, so the copy is the page's own fund on the period it is showing.
 */
export function fundCard(fund: MutualFund, section: FundSection, widget: () => React.ReactNode): AskContext {
  const logo = logoOf(fund);
  return {
    id: `${fund.name}/${section}`,
    chip: { icon: logo, hasLogo: logo !== undefined, title: FUND_SECTIONS[section].title, subtitle: fund.name },
    questions: FUND_SECTIONS[section].questions,
    widget,
  };
}

/**
 * A fund's row in the mutual funds marketplace (iOS `.listed(ListedFund)`): the homepage's lists, search, the
 * category pages. The chip has the house's logo, the fund's name and its kind; the lifted copy is the row on a card
 * of its own, as wide as the margin it is held by (`ListedFundRow`'s `holdable`).
 */
export function listedFund(fund: ListedFund, widget: () => React.ReactNode): AskContext {
  return {
    id: `listed/${fund.id}${fund.regular ? 'R' : ''}`,
    chip: { icon: fund.logo, hasLogo: fund.logo !== undefined, title: fund.name, subtitle: fund.kindLine },
    questions: ['Is this fund right for me?', 'How has it done lately?'],
    widget,
  };
}

/**
 * The advisor's widgets (iOS `FundContext.AdvisoryWidget`): on a fund's page (`FundSwitchAdvice`,
 * `FundYourInvestment`), on "Switch fund plan" (`FundSwitchPlan`'s two cards and its rows that open), on the
 * portfolio's page (`FundPortfolioPage`), the app homepage's cards (`HomeInvestmentCard`, by place) and the
 * Portfolio tab's (`HoldingCard`, by kind)
 */
export type AdvisoryWidget =
  | 'switchAdvice' | 'yourInvestment' | 'sellFund' | 'buyFund' | 'portfolioWorth' | 'monthlyReview' | 'portfolioSwitch'
  | 'sellComments' | 'buyComments' | 'exitLoad'
  | { homeInvestment: number }
  | { holding: 'funds' | 'deposits' };

/** The Switch fund plan's two funds' logos (iOS `FundSwitchPlan.Fund.logo`) */
const SELL_LOGO: ImageName = 'MFHomeKotak';
const BUY_LOGO: ImageName = 'MFHomeAdityaBirla';

function advisoryWords(widget: AdvisoryWidget): { title: string; subtitle: string; questions: string[]; logo?: ImageName } {
  if (typeof widget === 'object') {
    if ('homeInvestment' in widget) {
      return { title: 'Your investment', subtitle: 'Your accounts look in control', questions: ['How is it doing?', 'Should I add more?'], logo: 'MFDetailTabMarket' };
    }
    return {
      title: widget.holding === 'funds' ? 'Mutual Funds' : 'Fixed Deposits',
      // The frame writes the mutual funds' figure on both
      subtitle: '₹8,30,280',
      questions: ['How is it doing?', 'Should I add more?'],
      logo: 'MFDetailTabMarket',
    };
  }
  switch (widget) {
    case 'switchAdvice': case 'portfolioSwitch':
      return { title: 'Switch your fund', subtitle: 'Sell Kotak, buy Nippon', questions: ['Why should I switch?', 'What will it cost me?'], logo: SELL_LOGO };
    case 'yourInvestment':
      return { title: 'Your investment', subtitle: 'Rs3,84,508 · up 38.32%', questions: ['How is it doing?', 'Should I add more?'], logo: SELL_LOGO };
    case 'sellFund':
      return { title: 'Kotak Pru Large Cap', subtitle: 'Sell · Full · Rs2,50,000', questions: ['Why sell this fund?', 'What is the exit load?'], logo: SELL_LOGO };
    case 'buyFund':
      return { title: 'Nippon Pru Large Cap', subtitle: 'Buy · Full · Rs2,50,000', questions: ['Why this fund instead?', 'How has it done lately?'], logo: BUY_LOGO };
    case 'portfolioWorth':
      return { title: 'Mutual funds portfolio', subtitle: '₹8,30,280 · up 13.8%', questions: ['Why did it jump here?', 'Am I on track?'], logo: 'MFDetailTabMarket' };
    case 'monthlyReview':
      return { title: 'December review', subtitle: 'Monthly portfolio review', questions: ['What changed this month?', 'What should I do next?'], logo: 'MFPortfolioMonth' };
    case 'sellComments':
      return { title: 'Advisor comments', subtitle: 'Kotak Pru Large Cap', questions: ["What does the advisor say?", 'Why this call?'], logo: SELL_LOGO };
    case 'buyComments':
      return { title: 'Advisor comments', subtitle: 'Nippon Pru Large Cap', questions: ["What does the advisor say?", 'Why this call?'], logo: BUY_LOGO };
    case 'exitLoad':
      return { title: 'Exit load & tax implications', subtitle: 'Kotak Pru Large Cap', questions: ['How much exit load will I pay?', 'What tax applies?'], logo: SELL_LOGO };
  }
}

/**
 * One of the advisor's widgets as something to ask about (iOS `.advisory(widget)`). The page hands over the widget
 * as it draws it, for the lifted copy, as `fundCard` does: the Swift draws the same view for it (`FundSwitchAdvice()`,
 * `HomeInvestmentCard()`, `HoldingCard(kind:)` …)
 */
export function advisoryCard(widget: AdvisoryWidget, view: () => React.ReactNode): AskContext {
  const words = advisoryWords(widget);
  return {
    id: `advisory/${typeof widget === 'object' ? JSON.stringify(widget) : widget}`,
    chip: { icon: words.logo, hasLogo: words.logo !== undefined, title: words.title, subtitle: words.subtitle },
    questions: words.questions,
    widget: view,
  };
}

/** What a page under an advisor bar can do with one of its widgets */
export type AskAbout = {
  /** The widget lifted out by a hold, if any, by its id */
  held: string | null;
  /** The composer is up */
  composing: boolean;
  hold: (context: AskContext, frame: Rect) => void;
  send: (context: AskContext) => void;
  /** Opens the composer with nothing attached */
  open: () => void;
};

const AskAboutContext = createContext<AskAbout>({ held: null, composing: false, hold: () => {}, send: () => {}, open: () => {} });

/** The advisor bar this view is under (SwiftUI's `@Environment(\.askAbout)`) */
export const useAskAbout = () => useContext(AskAboutContext);

const TRANSITION = spring(0.5, 0.86);

export function AdvisorBar({
  size, restingPill = true, pillRise = 100, pillInset, onPillTap, carried = false, hidden = false, onComposing, children,
}: AdvisorBarProps) {
  const insets = useSafeAreaInsets();
  const [isComposing, setComposing] = useState(false);
  const composing = useRef(false);
  const progress = useSharedValue(0);
  const [text, setText] = useState('');
  const [composerContext, setComposerContext] = useState<ComposerContext | null>(null);
  /** Last known keyboard height; kept after the keyboard hides so the card has a target while morphing out */
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);

  const [heldWidget, setHeldWidget] = useState<{ context: AskContext; frame: Rect } | null>(null);
  const held = useRef(false);
  const holdProgress = useSharedValue(0);
  const [holdChipsOut, setHoldChipsOut] = useState(false);
  /** Where the bar's own layer is on the screen, which a held widget's place is counted from */
  const layer = useRef<React.ComponentRef<typeof View>>(null);

  const open = (context: AskContext | null) => {
    if (composing.current || held.current) return;
    Haptics.tap();
    setComposerContext(context ? context.chip : null);
    composing.current = true;
    setComposing(true);
    input.current?.focus();
    animate(progress, 1, TRANSITION);
  };

  const close = () => {
    if (!composing.current) return;
    Haptics.settle();
    composing.current = false;
    setComposing(false);
    input.current?.blur();
    Keyboard.dismiss();
    animate(progress, 0, TRANSITION);
    // Drop the attached context once the card has folded back into the pill
    setTimeout(() => {
      if (!composing.current) setComposerContext(null);
    }, 500);
  };

  const hold = (context: AskContext, frame: Rect) => {
    if (held.current || composing.current) return;
    held.current = true;
    Haptics.lift();
    const lift = (origin: { x: number; y: number }) => {
      setHeldWidget({ context, frame: { ...frame, x: frame.x - origin.x, y: frame.y - origin.y } });
      holdProgress.value = 0;
      setHoldChipsOut(false);
      animate(holdProgress, 1, spring(0.45, 0.78));
      setTimeout(() => setHoldChipsOut(true), 0);
    };
    if (layer.current) layer.current.measureInWindow((x, y) => lift({ x, y }));
    else lift({ x: 0, y: 0 });
  };

  const release = () => {
    if (!held.current) return;
    Haptics.settle();
    setHoldChipsOut(false);
    animate(holdProgress, 0, spring(0.35, 0.9), (finished) => {
      if (!finished) return;
      held.current = false;
      setHeldWidget(null);
    });
  };

  const latest = useRef({ open, close, hold, release, onComposing, onPillTap });
  latest.current = { open, close, hold, release, onComposing, onPillTap };
  const bottomRef = useRef(insets.bottom);
  bottomRef.current = insets.bottom;

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      // Android gives the keyboard's height less the navigation bar it covers, so that goes back on
      const taken = event.endCoordinates.height + bottomRef.current;
      if (taken > 0) setKeyboardHeight(taken);
    });
    // Keyboard put away some other way: fold the card back into the pill
    const gone = Keyboard.addListener('keyboardDidHide', () => latest.current.close());
    return () => {
      shown.remove();
      gone.remove();
    };
  }, []);

  // A fund's page takes its own bar out of the way while the composer is up
  useEffect(() => {
    latest.current.onComposing?.(isComposing);
  }, [isComposing]);

  // Android's own back puts a held widget back, or folds the composer away, before it takes the page
  const up = isComposing || heldWidget !== null;
  useEffect(() => {
    if (!up) return undefined;
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (held.current) latest.current.release();
      else latest.current.close();
      return true;
    });
    return () => handler.remove();
  }, [up]);

  /** The page has taken the screen over: the bar goes, and comes back, in a fifth of a second */
  const seen = useSharedValue(hidden ? 0 : 1);
  useEffect(() => {
    animate(seen, hidden ? 0 : 1, easeOut(0.2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hidden]);
  const showing = useAnimatedStyle(() => ({ opacity: seen.value }));
  // With no pill of its own at rest, the composer is seen only once it is on its way out of the page's pill
  const emerging = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, progress.value * 5)) }));

  // The pill is 53 tall and sits 13 above the home indicator's 34; a taller navigation bar lifts it clear
  const pillTop = size.height - pillRise - footLift(insets.bottom);

  const heldId = heldWidget?.context.id ?? null;
  const ask = useMemo<AskAbout>(() => ({
    held: heldId,
    composing: isComposing,
    hold: (context, frame) => latest.current.hold(context, frame),
    send: (context) => latest.current.open(context),
    open: () => latest.current.open(null),
  }), [heldId, isComposing]);

  const layers = (
    // Carried, it goes and comes back at once, with no animation
    <View pointerEvents={carried ? 'none' : 'box-none'} style={[StyleSheet.absoluteFill, { opacity: carried ? 0 : 1 }]}>
      <Animated.View ref={layer} collapsable={false} pointerEvents={hidden ? 'none' : 'box-none'} style={[StyleSheet.absoluteFill, showing]}>
        <AnimatedComposeProgress progress={progress}>
          <Animated.View
            pointerEvents={restingPill || isComposing ? 'box-none' : 'none'}
            style={[StyleSheet.absoluteFill, restingPill ? null : emerging]}
          >
            <ComposerLayer
              inputRef={input}
              text={text}
              onChangeText={setText}
              viewport={size}
              keyboardHeight={keyboardHeight}
              isComposing={isComposing}
              context={composerContext}
              pillTop={pillTop}
              restInset={pillInset}
              // The pill and the card are drawn for a 390 pt screen: centred on a wider or narrower one
              side={(size.width - 390) / 2}
              onOpen={() => {
                const tapped = latest.current.onPillTap;
                if (!tapped) return open(null);
                Haptics.tap();
                tapped({
                  x: pillInset ?? 17 + (size.width - 390) / 2,
                  y: pillTop,
                  width: pillInset === undefined ? 294 : size.width - 2 * pillInset - 62,
                  height: 53,
                });
              }}
              onClose={close}
            />
          </Animated.View>
          {/* Above everything: while a widget is held, a tap anywhere else puts it back */}
          <HeldWidgetLayer
            frame={heldWidget?.frame ?? null}
            questions={heldWidget?.context.questions ?? []}
            progress={holdProgress}
            chipsOut={holdChipsOut}
            onDismiss={release}
          >
            {/* The copy is the widget as it rests; it is put back before anything in it is used */}
            <View pointerEvents="none">{heldWidget?.context.widget()}</View>
          </HeldWidgetLayer>
        </AnimatedComposeProgress>
      </Animated.View>
    </View>
  );

  if (children === undefined) return layers;
  return (
    <View style={{ flex: 1 }}>
      <AskAboutContext.Provider value={ask}>{children}</AskAboutContext.Provider>
      {layers}
    </View>
  );
}

/**
 * The advisor's composer and the hold for a page that draws its own bar: nothing is drawn at rest, and the
 * composer comes out of where that bar's pill is, `pillRise` above the foot of the screen (iOS
 * `advisorComposer(pillRise:)`)
 */
export function AdvisorComposer(props: Omit<AdvisorBarProps, 'restingPill' | 'pillRise'> & { pillRise: number; children: React.ReactNode }) {
  return <AdvisorBar {...props} restingPill={false} />;
}

/**
 * The layer behind the advisor's field at the foot of a page, which the owner asked for: a blur of what scrolls
 * under the field, none at its top and deepening to its foot. iOS makes it of three of the system's materials,
 * each thicker than the last and each coming in lower down. Gap: Android has no backdrop blur without a native
 * module, so here the page under it is veiled, more the lower it is, in three steps where iOS has its three
 * materials. Placed by its caller, as SwiftUI's is by its frame.
 */
export function AdvisorFootBlur({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={style}>
      <LinearGradient
        colors={[veil(0), veil(0.45), veil(0.72), veil(0.9)]}
        locations={[0, 0.5, 0.8, 1]}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

/** The sunken ground (#F5F3F2) at a share of its strength, for `AdvisorFootBlur`'s veil */
const veil = (strength: number) => `rgba(245,243,242,${strength})`;

/**
 * 839:7951: the advisor's field at the foot of a page (the chat's input as the agent's entrypoint, 176:10856), as
 * something to tap: it opens the advisor's composer, and is out of the way while that is up. Needs an
 * `AdvisorBar` or `AdvisorComposer` above it. (iOS `AdvisorField`.)
 */
export function AdvisorField({ photo = true }: {
  /** Her picture is before the words (176:10865). "Switch fund plan" has the field without it (900:4011) */
  photo?: boolean;
}) {
  const ask = useAskAbout();
  const seen = useSharedValue(ask.composing ? 0 : 1);
  useEffect(() => {
    animate(seen, ask.composing ? 0 : 1, easeOut(0.2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask.composing]);
  const showing = useAnimatedStyle(() => ({ opacity: seen.value }));
  return (
    <Animated.View pointerEvents={ask.composing ? 'none' : 'auto'} style={showing}>
      <Pressable onPress={() => ask.open()} accessibilityRole="button" accessibilityLabel="Ask your advisor">
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
          <ChatInputLayout
            advisor={photo}
            words={(
              // Gap: 3 over and under the words, no spacing token
              <GapText family="walsheim" size={17} lineHeight={23} color={ChatInputParts.asked} numberOfLines={1} style={{ paddingVertical: 3 }}>
                Ask your advisor
              </GapText>
            )}
            end={<ChatInputEnd kind="voice" />}
          />
        </View>
      </Pressable>
    </Animated.View>
  );
}

// MARK: Hold and swipe

/**
 * A page puts its widgets' hold and swipe aside while something of its own covers it (a pop-up). (iOS
 * `WidgetGestures.suspended`, a static there; here the page says so to the widgets inside this.)
 */
const SuspendedContext = createContext(false);

/** The page has put its widgets' hold and swipe aside (iOS `WidgetGestures.suspended`), for other drags of the page's own */
export const useWidgetGesturesSuspended = () => useContext(SuspendedContext);

export function WidgetGestures({ suspended, children }: { suspended: boolean; children: React.ReactNode }) {
  return <SuspendedContext.Provider value={suspended}>{children}</SuspendedContext.Provider>;
}

/** The swipeable widget a shield is inside: where to say what ground it covers */
type Shields = {
  widget: React.RefObject<React.ComponentRef<typeof View> | null>;
  set: (id: number, ground: Rect | null) => void;
};
const ShieldsContext = createContext<Shields | null>(null);
let shieldCount = 0;

/**
 * Marks ground inside a swipeable widget that keeps sideways drags for itself: a chart that is read by dragging
 * across it, or a row that scrolls sideways. A swipe that starts on it does not send the widget. (iOS
 * `SwipeShield`, which is put behind such ground; here it is the ground's own box, or one laid over it.)
 */
export function SwipeShield({ onLayout, ...rest }: ViewProps) {
  const shields = useContext(ShieldsContext);
  const [id] = useState(() => (shieldCount += 1));
  const ground = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => () => shields?.set(id, null), [shields, id]);
  return (
    <View
      ref={ground}
      collapsable={false}
      {...rest}
      onLayout={(event) => {
        onLayout?.(event);
        const widget = shields?.widget.current;
        if (!shields || !widget || !ground.current) return;
        ground.current.measureLayout(widget, (x, y, width, height) => shields.set(id, { x, y, width, height }), () => {});
      }}
    />
  );
}

const SWIPE_THRESHOLD = 70;

function rubberBand(x: number, limit = 90) {
  return (1 - 1 / ((x * 0.55) / limit + 1)) * limit;
}

export type AskableProps = {
  context: AskContext;
  /**
   * The widget can be held and swiped now: one that something of its page's is over (a sheet) cannot (iOS
   * `askable(_:enabled:)`)
   */
  enabled?: boolean;
  /** The widget's corners, for the shadow it casts while it is swiped */
  radius?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
};

/**
 * Hold to lift this widget out with questions; swipe it right to ask about it. Needs an `AdvisorBar` above it.
 * (iOS `askable(_:)`: `widgetHold` and `contextSwipe`.)
 *
 * The hold is a touch kept still for 0.45 s, 12 pt of give. It reports the widget's place on the screen so the
 * lifted copy can be drawn exactly where it was; the original is hidden while held. (iOS also grows the widget a
 * hair while it is pressed, from the moment the hold fires, when it is already hidden: that is left out.)
 *
 * The swipe begins only for a rightward, mostly sideways drag, so a drag up or down scrolls the page as usual.
 * The widget follows the finger, ticks at the threshold, then springs back as the composer opens.
 *
 * A widget is put aside with its page's (`WidgetGestures`), and while it is not `enabled`. One on what covers the
 * page (a sheet over it) is not the page's: such a layer is wrapped in `WidgetGestures suspended={false}` of its
 * own, as iOS listens for it on the window and not on the page's scroll.
 */
export function Askable({ context, enabled = true, radius = 23, style, children }: AskableProps) {
  const ask = useAskAbout();
  const suspended = useContext(SuspendedContext) || !enabled;
  const isHeld = ask.held === context.id;
  const widget = useRef<React.ComponentRef<typeof View>>(null);
  const grounds = useRef(new Map<number, Rect>());
  const shields = useMemo<Shields>(() => ({
    widget,
    set: (id, ground) => {
      if (ground) grounds.current.set(id, ground);
      else grounds.current.delete(id);
    },
  }), []);

  const dragX = useSharedValue(0);
  const dragging = useRef(false);
  const past = useRef(false);

  const hold = () => {
    widget.current?.measureInWindow((x, y, width, height) => ask.hold(context, { x, y, width, height }));
  };
  const changed = (dx: number) => {
    if (!dragging.current) {
      dragging.current = true;
      Haptics.prepare();
    }
    // Follows the finger 1:1 up to the threshold, then eases off
    const x = Math.max(0, dx);
    dragX.value = x <= SWIPE_THRESHOLD ? x : SWIPE_THRESHOLD + rubberBand(x - SWIPE_THRESHOLD);
    const over = x > SWIPE_THRESHOLD;
    if (over !== past.current) {
      past.current = over;
      Haptics.thresholdCrossed();
    }
  };
  const ended = () => {
    if (!dragging.current) return;
    dragging.current = false;
    const send = past.current;
    past.current = false;
    animate(dragX, 0, spring(0.4, 0.8));
    if (send) ask.send(context);
  };

  // The gestures are made once and read what they call from here, so a render while a finger is down leaves them be
  const latest = useRef({ hold, changed, ended });
  latest.current = { hold, changed, ended };

  const press = useLongPressGesture(
    useMemo(
      () => ({
        runOnJS: true,
        enabled: !suspended,
        minDuration: 450,
        maxDistance: 12,
        onActivate: () => latest.current.hold(),
      }),
      [suspended],
    ),
  );
  const swipe = usePanGesture(
    useMemo(
      () => ({
        runOnJS: true,
        enabled: !suspended,
        // Rightward, and more across than up or down: anything else is the page's, to scroll
        activeOffsetX: 14,
        failOffsetX: [-10, 10_000] as [number, number],
        failOffsetY: [-10, 10] as [number, number],
        onBegin: (event: { x: number; y: number; handlerTag: number }) => {
          // A swipe that starts on shielded ground is that ground's own
          for (const ground of grounds.current.values()) {
            const inside = event.x >= ground.x && event.x <= ground.x + ground.width && event.y >= ground.y && event.y <= ground.y + ground.height;
            if (inside) {
              GestureStateManager.fail(event.handlerTag);
              return;
            }
          }
        },
        onUpdate: (event: { translationX: number }) => latest.current.changed(event.translationX),
        onFinalize: () => latest.current.ended(),
      }),
      [suspended],
    ),
  );
  const either = useCompetingGestures(swipe, press);

  // Lifts slightly while being dragged so it reads as the widget being picked up
  const swiped = useAnimatedStyle(() => {
    const lift = Math.min(1, Math.max(0, dragX.value / SWIPE_THRESHOLD));
    return {
      transform: [{ translateX: dragX.value }, { scale: 1 + 0.02 * lift }],
      // (Android won't draw a shadow blurred by less than 1)
      boxShadow: [{ offsetX: 0, offsetY: 8, blurRadius: 36, spreadDistance: 0, color: `rgba(0,0,0,${0.12 * lift})` }],
    };
  });

  return (
    <ShieldsContext.Provider value={shields}>
      <GestureDetector gesture={either}>
        <Animated.View
          ref={widget}
          collapsable={false}
          style={[{ borderRadius: radius, transformOrigin: 'left center', opacity: isHeld ? 0 : 1 }, style, swiped]}
        >
          {children}
        </Animated.View>
      </GestureDetector>
    </ShieldsContext.Provider>
  );
}
