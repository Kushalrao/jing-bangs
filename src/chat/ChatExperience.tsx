import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing, SharedValue, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withRepeat, withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { animate, ColorScale, Haptics, hex, Img, Motion, Presence, shadow, spring } from '../ds';
import { ChatHeader, Rect } from './ChatHeader';
import { ChatInputField, clock, Sent } from './ChatInputField';
import { GoToQuotedProvider, QuoteInBubble, quoteOf, ReplyingBar, ReplySwipe } from './ChatReply';
import { CHAT_WIDGETS_IN_TURN, ChatWidget, ChatWidgetView, widgetContext } from './ChatWidgets';
import {
  AGENT_REPLIES, ChatMessage, chatName, ChatQuote, fundWidget, message, OPENING, seedMessages,
} from './messages';
import { figma, useFollow, XMarkGlyph } from './parts';
import { ChatWidgetPlaceProvider } from './widgetSurface';

/**
 * The chat window (Figma `JhfhiW0p34yxOi0tseCiNE` node 10:655, which took the place of "iPhone 14 Plus - 228",
 * 717:11319): a chat with the agent under its header (`ChatHeader`). You type; the agent answers with a canned
 * reply after a short typing indicator, and a widget after that. The keyboard stays up when a message is sent and
 * goes down when the answer's widget comes. The header's squares stand for the widgets so far, and a tap on them
 * opens those over the chat (`OpenedWidgets`). (iOS `ChatExperienceView` in `ChatExperience.swift`.)
 *
 * It fills the screen, under the status bar and the navigation bar too, as a plain page; whoever shows it scales
 * and clips it as it grows out of what was tapped.
 */
export type ChatExperienceProps = {
  /** A brand-new conversation: it starts empty, and is called "New chat" */
  fresh?: boolean;
  /**
   * In a brand-new conversation the agent thinks for a moment and then opens with a message. Without it the chat
   * stays empty until something is typed (the one the app's tabs open from the advisor's pill)
   */
  greets?: boolean;
  /** The field is being typed in as soon as the window is open */
  focuses?: boolean;
  /** Back, or Android's own back (Swift's `@Environment(\.goBack)`) */
  onBack: () => void;
};

/** How long the agent "types" before replying */
const TYPING_DURATION = 3;
/** How long the agent thinks before its opening message lands */
const OPENING_DELAY = 4;
/** How long after an answer its widget comes */
const WIDGET_DELAY = 1.4;

/** A message comes in, or the agent's dots go */
const ARRIVE = spring(0.42, 0.8);
/** The agent's dots come in */
const DOTS_IN = spring(0.35, 0.85);
const REPLYING = spring(0.38, 0.86);
// The keyboard's own pace, near enough
const KEYBOARD = spring(0.4, 0.92);
const OPEN = spring(0.5, 0.84);
const LEAVING = spring(0.42, 0.9);

/**
 * How long after the first widget the one at `place` starts out of the squares: 0.17 s for the second, and each
 * wait after that 0.72 of the one before, so they come quicker and quicker
 */
export function arrivalWait(place: number) {
  let wait = 0;
  for (let each = 0; each < Math.max(0, place); each += 1) wait += 0.17 * 0.72 ** each;
  return wait;
}

/** A widget's way out of the squares: after its wait, and each a little quicker than the one before it */
const arrival = (place: number): Motion => spring(Math.max(0.3, 0.52 * 0.9 ** place), 0.84, arrivalWait(place));

export function ChatExperience({ fresh = false, greets = true, focuses = false, onBack }: ChatExperienceProps) {
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const root = useRef<React.ComponentRef<typeof View>>(null);

  const [messages, setMessages] = useState<ChatMessage[]>(() => (fresh ? [] : seedMessages()));
  /** Those there from the first are simply there; every one after comes in */
  const [initialIds] = useState(() => new Set(messages.map((each) => each.id)));
  const [draft, setDraft] = useState('');
  const draftRef = useRef(draft);
  draftRef.current = draft;
  /** The message being replied to, quoted over the field until the reply is sent or let go */
  const [replyingTo, setReplyingTo] = useState<ChatQuote | null>(null);
  /** The message a tap on a quote has gone back to, which pops once it is in view */
  const [popped, setPopped] = useState<string | null>(null);
  const [agentTyping, setAgentTyping] = useState(false);
  const replyIndex = useRef(0);
  const pendingReplies = useRef(0);
  const [busyReplies, setBusyReplies] = useState(0);
  /** Counts up each time the agent is stopped: an answer on its way from before that is not sent */
  const answerRun = useRef(0);
  /** The field has the keyboard */
  const [inputFocused, setInputFocused] = useState(false);
  /** The chat's widgets so far are open over it, out of the header's squares */
  const [showsWidgets, setShowsWidgets] = useState(false);
  const showsWidgetsRef = useRef(showsWidgets);
  showsWidgetsRef.current = showsWidgets;
  /** What a new chat is called once its first message is sent */
  const [name, setName] = useState<string | null>(null);

  // 10:951: the chat's name in the header. A new chat is "New chat" until something is sent in it, and is then
  // named after that first message (`chatName`)
  const title = name ?? (fresh ? 'New chat' : 'Starting Liquid funds');

  // MARK: Timers

  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const after = useCallback((seconds: number, work: () => void) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      work();
    }, seconds * 1000);
    timers.current.add(timer);
  }, []);
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach((timer) => clearTimeout(timer));
  }, []);

  // MARK: The keyboard

  /**
   * How much of the screen the keyboard has: the window makes way for the keyboard itself, since the app's pages
   * don't move for it. Android gives the keyboard's height less the navigation bar it covers, so that goes back on.
   */
  const keyboard = useSharedValue(0);
  const [keyboardUp, setKeyboardUp] = useState(false);
  const bottomRef = useRef(insets.bottom);
  bottomRef.current = insets.bottom;
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      animate(keyboard, Math.max(0, event.endCoordinates.height + bottomRef.current), KEYBOARD);
      setKeyboardUp(true);
    });
    const gone = Keyboard.addListener('keyboardDidHide', () => {
      animate(keyboard, 0, KEYBOARD);
      setKeyboardUp(false);
      // Put away some other way (Android's own back): the field no longer has it
      setInputFocused(false);
    });
    return () => {
      shown.remove();
      gone.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 10:658: 23 over the home indicator; 8 over the keyboard, as it was
  const footPad = useFollow(keyboardUp ? 8 : 23, KEYBOARD);
  const bottom = insets.bottom;
  const foot = useAnimatedStyle(() => ({ height: Math.max(0, keyboard.value - bottom) + bottom + footPad.value }));

  // MARK: Scrolling to the end

  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  /** Until when a change of the chat's height keeps its end in view */
  const wantsEndUntil = useRef(0);
  const layouts = useRef(new Map<string, { y: number; height: number }>());
  const viewport = useRef(0);
  const scrollToEnd = useCallback(() => {
    wantsEndUntil.current = Date.now() + 600;
    scroll.current?.scrollToEnd({ animated: true });
  }, []);
  const keepEnd = () => {
    if (Date.now() < wantsEndUntil.current) scroll.current?.scrollToEnd({ animated: true });
  };

  useEffect(() => {
    if (messages.length === 0) return;
    scrollToEnd();
    // Once a tall message (the widget) has its height, again, so the whole of it is in view
    after(0.25, scrollToEnd);
  }, [messages.length, scrollToEnd, after]);
  const firstTyping = useRef(true);
  useEffect(() => {
    if (firstTyping.current) {
      firstTyping.current = false;
      return;
    }
    scrollToEnd();
  }, [agentTyping, inputFocused, keyboardUp, scrollToEnd]);

  // MARK: Opening

  /** New chat: the agent's thinking dots come in once the page has opened, and its first message replaces them */
  useEffect(() => {
    if (focuses) {
      // Once the window has grown to its place
      after(0.45, () => setInputFocused(true));
    }
    if (!(fresh && greets && messages.length === 0)) return;
    const run = answerRun.current;
    after(0.6, () => {
      if (run === answerRun.current) setAgentTyping(true);
    });
    after(OPENING_DELAY, () => {
      if (run !== answerRun.current) return;
      setAgentTyping(false);
      setMessages((all) => [...all, message(OPENING, true)]);
      Haptics.thresholdCrossed();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // MARK: The widgets so far, out of the header's squares

  /** The messages that are widgets, in the order they came */
  const widgetsSoFar = messages.filter((each) => each.widget !== undefined);
  const opened = useFollow(showsWidgets ? 1 : 0, showsWidgets ? OPEN : LEAVING);
  const squaresX = useSharedValue(0);
  const squaresY = useSharedValue(0);

  /** A tap on the header's squares: the widgets open out of them, or close back into them */
  const toggleWidgets = () => {
    if (widgetsSoFar.length === 0) return;
    if (showsWidgets) return closeWidgets();
    // The keyboard goes first
    setInputFocused(false);
    Keyboard.dismiss();
    Haptics.expand();
    setShowsWidgets(true);
  };
  const closeWidgets = () => {
    if (!showsWidgetsRef.current) return;
    Haptics.settle();
    setShowsWidgets(false);
  };

  // MARK: Back

  const goBack = () => {
    // With the widgets open, back closes them
    if (showsWidgetsRef.current) return closeWidgets();
    // The keyboard goes first, so the window doesn't leave with it up
    setInputFocused(false);
    Keyboard.dismiss();
    onBack();
  };
  const latestBack = useRef(goBack);
  latestBack.current = goBack;
  // Android's own back does what the header's does
  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      latestBack.current();
      return true;
    });
    return () => handler.remove();
  }, []);

  // MARK: Replying

  /**
   * A quote is tapped: the chat scrolls back to the message it quotes, and once it is in view the message pops,
   * a little larger and back, with a light tick
   */
  const goTo = (quote: ChatQuote) => {
    if (!messages.some((each) => each.id === quote.id)) return;
    const place = layouts.current.get(quote.id);
    if (place) scroll.current?.scrollTo({ y: Math.max(0, place.y + place.height / 2 - viewport.current / 2), animated: true });
    after(0.42, () => {
      Haptics.tabInner();
      setPopped(quote.id);
      after(0.2, () => setPopped((now) => (now === quote.id ? null : now)));
    });
  };

  /** A message is swiped: it is quoted over the field, and the field is typed in */
  const reply = (to: ChatMessage) => {
    setReplyingTo(quoteOf(to));
    setInputFocused(true);
  };

  // MARK: Sending

  /**
   * The field's arrow, or return: what was typed is sent, or a recording, which goes as words saying how long it
   * is, since no frame draws a recording once sent (nor what was attached, which goes with nothing to show)
   */
  const send = (sent: Sent) => {
    const text = sent.voiceSeconds !== undefined ? `Voice message · ${clock(sent.voiceSeconds)}` : sent.text;
    if (text.length === 0) return;
    Haptics.tap();
    // A new chat takes its name from the first message sent in it
    if (fresh && name === null) setName(chatName(text));
    // The keyboard stays as it is after a message is sent; it goes down when the answer's widget comes. What was
    // being replied to goes with it, as its context, and is let go from over the field
    setMessages((all) => [...all, message(text, false, { replyTo: replyingTo ?? undefined })]);
    setReplyingTo(null);

    // The agent shows the typing dots for ~3s, then answers; unless it is stopped before (`stopAnswering`)
    pendingReplies.current += 1;
    setBusyReplies(pendingReplies.current);
    const run = answerRun.current;
    after(0.5, () => {
      if (run === answerRun.current) setAgentTyping(true);
    });
    const answer = AGENT_REPLIES[replyIndex.current % AGENT_REPLIES.length];
    // The widget that follows this answer: each in its turn
    const widget: ChatWidget = CHAT_WIDGETS_IN_TURN[replyIndex.current % CHAT_WIDGETS_IN_TURN.length];
    replyIndex.current += 1;
    after(0.5 + TYPING_DURATION, () => {
      if (run !== answerRun.current) return;
      setMessages((all) => [...all, message(answer, true)]);
      Haptics.thresholdCrossed();
      // For now every answer is followed by a widget, each in its turn: the dots stay a moment longer, and the
      // widget takes their place
      after(WIDGET_DELAY, () => {
        if (run !== answerRun.current) return;
        pendingReplies.current -= 1;
        setBusyReplies(pendingReplies.current);
        // Keep the dots if another reply is still on its way
        setAgentTyping(pendingReplies.current > 0);
        setMessages((all) => [...all, fundWidget(widget)]);
        // The widget is here: the keyboard goes down, so the whole of it is in view. Not while another answer is
        // on its way, or while the next message is being typed
        if (pendingReplies.current === 0 && draftRef.current.length === 0) {
          setInputFocused(false);
          Keyboard.dismiss();
        }
        Haptics.thresholdCrossed();
      });
    });
  };

  /** The field's stop (144:965, 168:2320): whatever the agent was thinking of or still to send is let go, and its dots go */
  const stopAnswering = () => {
    answerRun.current += 1;
    pendingReplies.current = 0;
    setBusyReplies(0);
    setAgentTyping(false);
  };

  // MARK: Drawing

  const lastUserMessageId = [...messages].reverse().find((each) => !each.fromAgent)?.id;
  const headerFoot = insets.top + 63;
  // Behind the widgets when they are open: blurred, under a veil, and not to be touched
  const behind = useAnimatedStyle(() => {
    const blur = 28 * Math.max(0, opened.value);
    return { filter: blur > 0.05 ? [{ blur }] : [] };
  });
  // A veil, so my own dark bubbles are soft greys behind the white widgets and not dark bands
  const veil = useAnimatedStyle(() => ({ opacity: 0.6 * Math.min(1, Math.max(0, opened.value)) }));
  const lastQuote = useRef<ChatQuote | null>(null);
  if (replyingTo && !replyingTo.widget) lastQuote.current = replyingTo;

  return (
    <View ref={root} collapsable={false} style={{ flex: 1, backgroundColor: '#FFFFFF', overflow: 'hidden' }}>
      {/* Header (10:946: back, and the pill with the chat's name). Its shadow falls over the messages */}
      <View style={{ paddingTop: insets.top, backgroundColor: '#FFFFFF', zIndex: 1 }}>
        <ChatHeader
          title={title}
          widgets={widgetsSoFar.length}
          widgetsOpen={showsWidgets}
          onWidgets={toggleWidgets}
          onSquaresPlaced={(frame: Rect) => {
            squaresX.value = frame.x + frame.width / 2;
            squaresY.value = frame.y + frame.height / 2;
          }}
          within={root}
          onBack={goBack}
        />
      </View>

      <Animated.View pointerEvents={showsWidgets ? 'none' : 'auto'} importantForAccessibility={showsWidgets ? 'no-hide-descendants' : 'auto'} style={[{ flex: 1 }, behind]}>
        {/* The messages, in a scroll that keeps its end in view */}
        <GoToQuotedProvider value={goTo}>
          <ScrollView
            ref={scroll}
            style={{ flex: 1 }}
            showsVerticalScrollIndicator={false}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={keepEnd}
            onLayout={(event) => {
              viewport.current = event.nativeEvent.layout.height;
              keepEnd();
            }}
            // 10:747: the first message is 33 under the header
            contentContainerStyle={{ width: 390, alignSelf: 'center', paddingTop: 33, paddingBottom: 24, gap: 19 }}
          >
            {messages.map((each) => (
              <MessageRow
                key={each.id}
                message={each}
                arrives={!initialIds.has(each.id)}
                popped={popped === each.id}
                showsRead={each.id === lastUserMessageId}
                onReply={() => reply(each)}
                onPlaced={(y, height) => layouts.current.set(each.id, { y, height })}
              />
            ))}
            <TypingRow shown={agentTyping} />
            {/* The end of the chat, which it scrolls to: under whatever came last, however tall */}
            <View style={{ height: 1 }} />
          </ScrollView>
        </GoToQuotedProvider>

        {/* Input (10:658 + mic 10:662) */}
        <View style={{ alignItems: 'center', paddingTop: 10, gap: 8 }}>
          {/* What is being replied to, over the field and as wide as it. A widget replied to is not here: it is in
              the field, as its context (144:995) */}
          <Presence
            show={replyingTo !== null && replyingTo.widget === undefined}
            enter={{ opacity: 0, y: 44, scale: 0.96, motion: REPLYING }}
            exit={{ opacity: 0, y: 44, scale: 0.96, motion: REPLYING }}
            style={{ width: 348, transformOrigin: 'center bottom' }}
          >
            {lastQuote.current && <ReplyingBar quote={lastQuote.current} onCancel={() => setReplyingTo(null)} />}
          </Presence>
          {/* 144:1027, in whichever of its states it is in */}
          <ChatInputField
            text={draft}
            onChangeText={setDraft}
            focused={inputFocused}
            onFocused={setInputFocused}
            busy={agentTyping || busyReplies > 0}
            context={replyingTo?.widget ? widgetContext(replyingTo.widget) : null}
            onRemoveContext={() => setReplyingTo(null)}
            onSend={send}
            onStop={stopAnswering}
            // Not while the widgets are open over it
            live={!showsWidgets}
          />
        </View>
        <Animated.View style={foot} />
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', left: 0, right: 0, top: headerFoot, bottom: 0, backgroundColor: hex(0xecebe8) }, veil]}
      />
      <OpenedWidgets
        widgets={widgetsSoFar}
        open={showsWidgets}
        top={headerFoot}
        width={Math.max(299, screen.width - 32)}
        squaresX={squaresX}
        squaresY={squaresY}
        onClose={closeWidgets}
      />
      <CloseWidgetsButton open={showsWidgets} opened={opened} bottom={insets.bottom + 23} onClose={closeWidgets} />
    </View>
  );
}

// MARK: - A message in the chat

/**
 * A message, or a widget at the agent's side of the chat (20:1425, 34:578, 34:732 or 34:787). A swipe to the
 * right on any of them, mine or the advisor's, replies to it. Gone back to from a quote, it pops slightly, from
 * the side it is on. It comes in a little small and low from the corner of its side.
 */
function MessageRow({ message: each, arrives, popped, showsRead, onReply, onPlaced }: {
  message: ChatMessage;
  arrives: boolean;
  popped: boolean;
  showsRead: boolean;
  onReply: () => void;
  onPlaced: (y: number, height: number) => void;
}) {
  const side = each.fromAgent ? 'left' : 'right';
  const pop = useFollow(popped ? 1.04 : 1, popped ? spring(0.22, 0.55) : spring(0.35, 0.7));
  const popping = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <View onLayout={(event) => onPlaced(event.nativeEvent.layout.y, event.nativeEvent.layout.height)}>
      <Presence
        show
        animateOnMount={arrives}
        enter={{ opacity: 0, scale: 0.9, y: 12, motion: ARRIVE }}
        style={{ transformOrigin: `${side} bottom` }}
      >
        <Animated.View style={[{ transformOrigin: `${side} center` }, popping]}>
          <ReplySwipe onReply={onReply}>
            {each.widget ? (
              <View style={{ paddingHorizontal: 15, alignItems: 'flex-start' }}>
                <ChatWidgetView kind={each.widget} />
              </View>
            ) : (
              <ChatBubble message={each} showsRead={showsRead} pale />
            )}
          </ReplySwipe>
        </Animated.View>
      </Presence>
    </View>
  );
}

/** When a message was read: now, as the frame writes it ("h:mm") */
let readTime: string | null = null;
function readAt() {
  if (readTime === null) {
    const now = new Date();
    readTime = `${now.getHours() % 12 === 0 ? 12 : now.getHours() % 12}:${String(now.getMinutes()).padStart(2, '0')}`;
  }
  return readTime;
}

export type ChatBubbleProps = {
  message: ChatMessage;
  showsRead: boolean;
  /** When it was sent, shown under it on its own side */
  timestamp?: string;
  /**
   * The chat window's agent bubble (10:665): on #F5F5F2, and 299 across like the user's. The onboardings keep
   * theirs, on #EDECEC
   */
  pale?: boolean;
};

const READ_INK = hex(0x89898d);

export function ChatBubble({ message: each, showsRead, timestamp, pale = false }: ChatBubbleProps) {
  const agent = each.fromAgent;
  return (
    <View style={{ paddingHorizontal: 15, alignItems: agent ? 'flex-start' : 'flex-end', gap: 7 }}>
      <View
        style={[
          {
            borderRadius: 25,
            backgroundColor: agent ? hex(pale ? 0xf5f5f2 : 0xedecec) : hex(0x212121),
            padding: agent ? 15 : 17,
            paddingBottom: agent ? 15 + 6 : 17,
            paddingRight: agent ? 15 + (pale ? 4 : 0) : 17,
          },
          shadow(0.03, 15, 3),
        ]}
      >
        {/* 2 pt more than the frame's 265, so lines break where they do on iOS */}
        <View style={{ maxWidth: 267, width: each.replyTo ? 267 : undefined, gap: 9 }}>
          {/* What it replies to, at its top, as its context */}
          {each.replyTo && <QuoteInBubble quote={each.replyTo} onDark={!agent} />}
          <Text allowFontScaling={false} style={figma('walsheim', 17, agent ? 'rgba(0,0,0,0.71)' : 'rgba(255,255,255,0.87)', 2)}>
            {each.text}
          </Text>
        </View>
        <Tail agent={agent} pale={pale} />
      </View>
      {timestamp !== undefined && (
        // 10pt under the bubble, just clear of its tail, as under every message in the chat
        <View style={{ height: 19, justifyContent: 'center', marginTop: 10 - 7, [agent ? 'paddingLeft' : 'paddingRight']: 4 }}>
          <Text allowFontScaling={false} style={figma('walsheim', 13, READ_INK)}>{timestamp}</Text>
        </View>
      )}
      {showsRead && (
        <View style={{ flexDirection: 'row', gap: 4, paddingRight: 23 }}>
          <Text allowFontScaling={false} style={figma('walsheimMedium', 13, READ_INK)}>Read</Text>
          <Text allowFontScaling={false} style={figma('walsheim', 13, READ_INK)}>{readAt()}</Text>
        </View>
      )}
    </View>
  );
}

function Tail({ agent, pale }: { agent: boolean; pale: boolean }) {
  if (agent) {
    // 717:11331 + 717:11333
    return (
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: -8.45, width: 30, height: 17 }}>
        <Img
          name={pale ? 'ChatTailPale' : 'BubbleTail'}
          width={24.3238}
          height={14.976}
          style={{ position: 'absolute', left: 1.97, top: 0, transform: [{ rotate: '7.22deg' }] }}
        />
        <Img
          name={pale ? 'ChatTailPaleInner' : 'Vector83Grey'}
          width={15.4967}
          height={8.07787}
          style={{ position: 'absolute', left: 14.85, top: 0.08, transform: [{ rotate: '7.34deg' }] }}
        />
      </View>
    );
  }
  // 717:11336
  return <Img name="UserBubbleTail" width={24} height={14} style={{ position: 'absolute', right: 0, bottom: -6 }} />;
}

// MARK: - The agent's dots

/**
 * The dots while the agent types, where its next message will be. As they go they stay where they were, under
 * what takes their place, rather than holding the chat open until they have gone.
 */
function TypingRow({ shown }: { shown: boolean }) {
  /** Where it was in the chat while it was there */
  const [y, setY] = useState(0);
  return (
    // Out of the chat's run while it is not there, so it takes no room (and no spacing) as it goes or once gone
    <View
      pointerEvents="none"
      onLayout={(event) => {
        if (shown) setY(event.nativeEvent.layout.y);
      }}
      style={shown ? null : { position: 'absolute', left: 0, right: 0, top: y }}
    >
      <Presence
        show={shown}
        enter={{ opacity: 0, scale: 0.8, motion: DOTS_IN }}
        exit={{ opacity: 0, scale: 0.8, motion: ARRIVE }}
        style={{ transformOrigin: 'left bottom' }}
      >
        <TypingBubble pale />
      </Presence>
    </View>
  );
}

/** Three dots pulsing in an agent bubble */
export function TypingBubble({ pale = false }: { pale?: boolean }) {
  const time = useSharedValue(0);
  useEffect(() => {
    // sin(t × 5) goes round once in 2π / 5 seconds
    time.value = withRepeat(withTiming(2 * Math.PI, { duration: ((2 * Math.PI) / 5) * 1000, easing: Easing.linear }), -1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={{ paddingHorizontal: 15, alignItems: 'flex-start' }}>
      <View
        style={{
          flexDirection: 'row', gap: 6, paddingHorizontal: 20, paddingVertical: 18, borderRadius: 25,
          backgroundColor: hex(pale ? 0xf5f5f2 : 0xedecec),
        }}
      >
        {[0, 1, 2].map((index) => <Dot key={index} index={index} time={time} />)}
      </View>
    </View>
  );
}

function Dot({ index, time }: { index: number; time: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const phase = (Math.sin(time.value - index * 0.8) + 1) / 2;
    return { backgroundColor: `rgba(0,0,0,${0.25 + 0.35 * phase})`, transform: [{ translateY: -3 * phase }] };
  });
  return <Animated.View style={[{ width: 8, height: 8, borderRadius: 4 }, style]} />;
}

// MARK: - The widgets so far, opened

/**
 * The chat's widgets so far, one under another, over the chat while it is blurred and under the header, which
 * stays as it is. Here they are as wide as the screen but for 16 at each side, and on white (`ChatWidgetPlace`).
 * They open out of the header's squares one by one, from the first: each grows from where the squares are to its
 * place, the next sooner after it than it was after the one before, and a little quicker (`arrivalWait`,
 * `arrival`). They close back into the squares together. The cross under them closes them
 * (`CloseWidgetsButton`), as does a tap between them or on the squares' place.
 */
function OpenedWidgets({ widgets, open, top, width, squaresX, squaresY, onClose }: {
  widgets: ChatMessage[];
  open: boolean;
  top: number;
  width: number;
  squaresX: SharedValue<number>;
  squaresY: SharedValue<number>;
  onClose: () => void;
}) {
  const scroll = useRef<React.ComponentRef<typeof Animated.ScrollView>>(null);
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });
  const [height, setHeight] = useState(0);
  // They come from the first, so the first is what is in view as they open
  useEffect(() => {
    if (open) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [open]);

  return (
    <View
      pointerEvents={open ? 'auto' : 'none'}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      style={{ position: 'absolute', left: 0, right: 0, top, bottom: 0 }}
    >
      <Animated.ScrollView ref={scroll} onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false}>
        <ChatWidgetPlaceProvider value={{ width, opened: true }}>
          <Pressable
            onPress={onClose}
            accessible={false}
            // Room for the cross under the last one
            style={{ minHeight: height, paddingTop: 24, paddingBottom: 150, alignItems: 'center', gap: 16 }}
          >
            {widgets.map((each, place) => (
              <OpenedWidget
                key={each.id}
                kind={each.widget as ChatWidget}
                place={place}
                open={open}
                top={top}
                scrollY={scrollY}
                squaresX={squaresX}
                squaresY={squaresY}
              />
            ))}
          </Pressable>
        </ChatWidgetPlaceProvider>
      </Animated.ScrollView>
    </View>
  );
}

/** Closed, a widget is a square's size (27 of a widget's 299) where the squares are */
function OpenedWidget({ kind, place, open, top, scrollY, squaresX, squaresY }: {
  kind: ChatWidget;
  place: number;
  open: boolean;
  top: number;
  scrollY: SharedValue<number>;
  squaresX: SharedValue<number>;
  squaresY: SharedValue<number>;
}) {
  const shown = useFollow(open ? 1 : 0, open ? arrival(place) : LEAVING);
  const midX = useSharedValue(0);
  const midY = useSharedValue(0);
  const style = useAnimatedStyle(() => {
    const size = 0.09 + 0.91 * shown.value;
    return {
      opacity: Math.min(1, Math.max(0, shown.value)),
      transform: [
        { translateX: (1 - size) * (squaresX.value - midX.value) },
        { translateY: (1 - size) * (squaresY.value - (top + midY.value - scrollY.value)) },
        { scale: size },
      ],
    };
  });
  return (
    <Animated.View
      onLayout={(event) => {
        const { x, y, width, height } = event.nativeEvent.layout;
        midX.value = x + width / 2;
        midY.value = y + height / 2;
      }}
      style={style}
    >
      {/* A tap on a widget is its own, and doesn't close them */}
      <Pressable onPress={() => {}} accessible={false}>
        <ChatWidgetView kind={kind} />
      </Pressable>
    </Animated.View>
  );
}

/**
 * The cross at the foot of the opened widgets, in the middle, 23 over the home indicator as the field is: a white
 * round 53 across, which closes them. It comes and goes with them.
 */
function CloseWidgetsButton({ open, opened, bottom, onClose }: {
  open: boolean; opened: SharedValue<number>; bottom: number; onClose: () => void;
}) {
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, opened.value)),
    transform: [{ scale: 0.6 + 0.4 * opened.value }],
  }));
  return (
    <Animated.View
      pointerEvents={open ? 'box-none' : 'none'}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      style={[{ position: 'absolute', left: 0, right: 0, bottom, alignItems: 'center', transformOrigin: 'center bottom' }, style]}
    >
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close the widgets"
        style={[{ width: 53, height: 53, borderRadius: 26.5, backgroundColor: ColorScale.surfaceWidget, alignItems: 'center', justifyContent: 'center' }, shadow(0.12, 30, 5)]}
      >
        <XMarkGlyph pointSize={17} color="rgba(0,0,0,0.78)" />
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 26.5, borderWidth: 0.7, borderColor: 'rgba(0,0,0,0.1)' }]} />
      </Pressable>
    </Animated.View>
  );
}
