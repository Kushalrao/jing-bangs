import React, { createContext, useContext, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { animate, Haptics, hex, spring } from '../ds';
import { widgetQuoted } from './ChatWidgets';
import { ADVISOR, ChatMessage, ChatQuote, whoOf } from './messages';
import { figma, ReplyArrowGlyph, XMarkGlyph } from './parts';

// iOS `ChatReply.swift`: replying to a message by swiping it, the quote it then carries, and the bar over the field.

/** The quote of a message replied to (Swift's `ChatQuote(message)`) */
export function quoteOf(message: ChatMessage): ChatQuote {
  return {
    id: message.id,
    text: message.widget ? widgetQuoted(message.widget) : message.text,
    fromAgent: message.fromAgent,
    widget: message.widget,
  };
}

// MARK: Going back to what is quoted

const GoToQuotedContext = createContext<(quote: ChatQuote) => void>(() => {});

/** A tap on a quote: the chat scrolls back to the message quoted, and that message pops (`\.goToQuoted`) */
export const GoToQuotedProvider = GoToQuotedContext.Provider;

// MARK: The swipe

/** How far the message goes before letting go replies */
const MARK = 60;

/**
 * A swipe to the right on a message, mine or the advisor's, replies to it. The message follows the finger, a
 * reply arrow comes up behind its leading edge, and past the mark there is a tick; let go past the mark and the
 * message is quoted over the field. A drag up or down is the chat's scroll's. (Swift's `.replySwipe`, whose
 * recogniser begins only for a rightward drag more across than 1.5 times up or down.)
 */
export function ReplySwipe({ onReply, children }: { onReply: () => void; children: React.ReactNode }) {
  const dragX = useSharedValue(0);
  const dragging = useRef(false);
  const past = useRef(false);

  const changed = (dx: number) => {
    if (!dragging.current) {
      dragging.current = true;
      Haptics.prepare();
    }
    const x = Math.max(0, dx);
    // With the finger up to the mark, then only a little further
    dragX.value = x <= MARK ? x : MARK + (x - MARK) * 0.25;
    const nowPast = x > MARK;
    if (nowPast !== past.current) {
      past.current = nowPast;
      if (nowPast) Haptics.tabInner();
    }
  };
  const ended = () => {
    if (!dragging.current) return;
    dragging.current = false;
    const reply = past.current;
    past.current = false;
    animate(dragX, 0, spring(0.38, 0.82));
    if (reply) onReply();
  };
  // The gesture is made once and reads what it calls from here, so a render while a finger is down leaves it be
  const latest = useRef({ changed, ended });
  latest.current = { changed, ended };

  const pan = usePanGesture(
    useMemo(
      () => ({
        runOnJS: true,
        // Rightward, and more across than up or down: anything else is the chat's, to scroll
        activeOffsetX: 10,
        failOffsetX: [-10, 10_000] as [number, number],
        failOffsetY: [-7, 7] as [number, number],
        onUpdate: (event: { translationX: number }) => latest.current.changed(event.translationX),
        onFinalize: () => latest.current.ended(),
      }),
      [],
    ),
  );

  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: dragX.value }] }));
  const arrow = useAnimatedStyle(() => {
    const shown = Math.min(1, dragX.value / MARK);
    return { opacity: Math.max(0, shown), transform: [{ scale: 0.6 + 0.4 * shown }] };
  });

  return (
    <GestureDetector gesture={pan}>
      <View collapsable={false}>
        <Animated.View style={moved}>{children}</Animated.View>
        {/* The arrow, behind where the message's leading edge was */}
        <View pointerEvents="none" style={{ position: 'absolute', left: 18, top: 0, bottom: 0, justifyContent: 'center' }}>
          <Animated.View
            style={[{ width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.06)', alignItems: 'center', justifyContent: 'center' }, arrow]}
          >
            <ReplyArrowGlyph pointSize={15} color="rgba(0,0,0,0.55)" />
          </Animated.View>
        </View>
      </View>
    </GestureDetector>
  );
}

// MARK: The quote in a bubble

/**
 * The quote at the top of a message that replies to another: a bar at its leading edge, whose it was, and the
 * first two lines of it. On my own dark bubble it is drawn in white; on the advisor's pale one, in black. A tap on
 * it goes back to the message it quotes.
 */
export function QuoteInBubble({ quote, onDark }: { quote: ChatQuote; onDark: boolean }) {
  const goToQuoted = useContext(GoToQuotedContext);
  const ink = onDark ? '255,255,255' : '0,0,0';
  return (
    <Pressable
      onPress={() => {
        Haptics.tap();
        goToQuoted(quote);
      }}
      accessibilityRole="button"
      accessibilityLabel={`Replying to ${whoOf(quote)}: ${quote.text}`}
      accessibilityHint="Goes to the message it replies to"
      style={{
        flexDirection: 'row', alignItems: 'stretch', gap: 9, paddingVertical: 8, paddingHorizontal: 10,
        borderRadius: 14, backgroundColor: `rgba(${ink},${onDark ? 0.1 : 0.05})`,
      }}
    >
      <View style={{ width: 3, borderRadius: 1.5, backgroundColor: `rgba(${ink},0.45)` }} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text allowFontScaling={false} style={figma('walsheimMedium', 13, `rgba(${ink},0.75)`)}>{whoOf(quote)}</Text>
        <Text allowFontScaling={false} numberOfLines={2} style={figma('walsheim', 15, `rgba(${ink},0.62)`)}>{quote.text}</Text>
      </View>
    </Pressable>
  );
}

// MARK: Over the field

/** Over the field while a reply is being written: "Replying to" whom, the message in one line, and a cross that lets it go */
export function ReplyingBar({ quote, onCancel }: { quote: ChatQuote; onCancel: () => void }) {
  return (
    <View
      style={{
        flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, paddingVertical: 2,
        borderRadius: 20, backgroundColor: hex(0xf9f9f9),
      }}
    >
      <View style={{ width: 3, height: 34, borderRadius: 1.5, backgroundColor: 'rgba(0,0,0,0.35)' }} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text allowFontScaling={false} numberOfLines={1} style={figma('walsheimMedium', 13, 'rgba(0,0,0,0.7)')}>
          {quote.fromAgent ? `Replying to ${ADVISOR}` : 'Replying to yourself'}
        </Text>
        <Text allowFontScaling={false} numberOfLines={1} style={figma('walsheim', 15, 'rgba(0,0,0,0.55)')}>{quote.text}</Text>
      </View>
      <Pressable
        onPress={() => {
          Haptics.tap();
          onCancel();
        }}
        accessibilityRole="button"
        accessibilityLabel="Cancel reply"
        style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
      >
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.06)', alignItems: 'center', justifyContent: 'center' }}>
          <XMarkGlyph pointSize={13} color="rgba(0,0,0,0.55)" />
        </View>
      </Pressable>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: 20, borderWidth: 0.7, borderColor: 'rgba(0,0,0,0.1)' }]}
      />
    </View>
  );
}
