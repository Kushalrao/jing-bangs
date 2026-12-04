import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import {
  AgentFace, animate, BorderTokens, ColorScale, easeIn, easeOut, GapText, Haptics, hex, Img, RadiusTokens, shadow, SpacingScale, spring, Swap,
} from '../ds';
import { useFollow } from './parts';

/** A box on the screen, in the chat window's own points */
export type Rect = { x: number; y: number; width: number; height: number };

/**
 * The chat window's header (Figma `JhfhiW0p34yxOi0tseCiNE` node 10:946, on the window 10:655), 63 tall under the
 * status bar: a round back button, and a pill with the advisor's picture, the chat's name ("Starting Liquid
 * funds"; "New chat" for one with nothing said in it yet) and two squares, one over the other, at its trailing
 * end. (iOS `ChatHeader.swift`.)
 *
 * The squares stand for the widgets the chat has so far, which no frame draws: there are none until the agent
 * sends a widget, the first comes with the first widget, and every widget after it brings one more, of one more
 * colour, onto the pile, turning a little as it lands. A tap on them opens the widgets out of them over the chat
 * (`onWidgets`); while those are open the squares are not drawn, since they have become them.
 */
export type ChatHeaderProps = {
  title: string;
  /** How many widgets the chat has so far */
  widgets: number;
  /** The widgets are open over the chat */
  widgetsOpen: boolean;
  /** A tap on the squares */
  onWidgets: () => void;
  /** Where the squares are in `within`, for what opens out of them */
  onSquaresPlaced: (frame: Rect) => void;
  /** The view the squares' place is told in: the chat window */
  within: React.RefObject<React.ComponentRef<typeof View> | null>;
  onBack: () => void;
};

/** The squares' colours, in the order they come: the frame's two (10:1025), then four more that no frame draws, and round again */
const SQUARE_HUES = [0x0084ad, 0x00ad93, 0xf2a93b, 0xe8604c, 0x7b61d9, 0x3fb950];
// Gap: the squares' colours are unbound
const hueAt = (place: number) => hex(SQUARE_HUES[place % SQUARE_HUES.length]);

/**
 * How a square lies on the pile: how far round, and how far across and down. The first two are the frame's; the
 * later ones go round the same four ways, each showing a little of those under it
 */
function lieAt(place: number): { turn: number; x: number; y: number } {
  if (place === 0) return { turn: 0, x: 0, y: 0 };
  if (place === 1) return { turn: 3, x: 3.998, y: 1.998 };
  const ways = [[-5, 1.4, 2.9], [7, 4.2, 0.5], [-2, 0.5, 1.2], [4, 3.4, 2.6]];
  const way = ways[(place - 2) % ways.length];
  return { turn: way[0], x: way[1], y: way[2] };
}

// A moment after the widget itself has landed in the chat, and with some give, so the turn is seen settling
const LANDING = spring(0.55, 0.58, 0.3);

// Gap: 0 4 50 at 8%, Shadow/1's shape at a stronger tint
const BAR_SHADOW = shadow(0.08, 50, 4);

export function ChatHeader({ title, widgets, widgetsOpen, onWidgets, onSquaresPlaced, within, onBack }: ChatHeaderProps) {
  return (
    // Gap: 12 from the button to the pill, no spacing token
    <View style={{ height: 63, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: SpacingScale.spaceMdLg }}>
      {/* 10:947: the button, 45 across. Its drawing carries its own soft shadow, 237.3 around the 45, with the
          round 3.7 above the drawing's middle; the tap target is the header's own height */}
      <Pressable
        onPress={() => {
          Haptics.tap();
          onBack();
        }}
        accessibilityRole="button"
        accessibilityLabel="Back"
        style={{ width: 45, height: 57, alignItems: 'center', justifyContent: 'center', overflow: 'visible' }}
      >
        <View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 6, width: 45, height: 45, borderRadius: 22.5 }, BAR_SHADOW]} />
        <Img
          name="ChatBack"
          width={237.302}
          height={237.302}
          style={{ position: 'absolute', left: (45 - 237.302) / 2, top: (57 - 237.302) / 2 + 3.698 }}
        />
      </Pressable>
      <Pill title={title} widgets={widgets} widgetsOpen={widgetsOpen} onWidgets={onWidgets} onSquaresPlaced={onSquaresPlaced} within={within} />
    </View>
  );
}

/** 10:949: the pill, 57 tall, as wide as the header leaves it (307 of the frame's 390) */
function Pill({ title, widgets, widgetsOpen, onWidgets, onSquaresPlaced, within }: Omit<ChatHeaderProps, 'onBack'>) {
  const radius = RadiusTokens.radius35;
  return (
    <View style={{ flex: 1, height: 57, borderRadius: radius }}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, backgroundColor: ColorScale.surfaceWidget }, BAR_SHADOW]} />
      <View
        style={{
          flex: 1, flexDirection: 'row', alignItems: 'center',
          gap: 14, // Gap: 14 from the picture to the name, no spacing token
          paddingLeft: 8, // Gap: 8 before the picture, no spacing token
          paddingRight: 16.31, // Gap: 16.31 after the squares, no spacing token
        }}
      >
        {/* 10:954 */}
        <AgentFace picture="ChatTitleAvatar" width={43} height={43} />
        {/* 10:951. Gap: P3 on the 23 pt line this file gives it (the token's line is 25). A new chat is named
            once something is sent in it: the name comes in place of "New chat" */}
        <View style={{ flex: 1, height: 23, marginRight: 14 /* the room the Spacer has beside it */ }}>
          <Swap
            id={title}
            enter={{ opacity: 0, blur: 6, scale: 0.8, motion: spring(0.45, 0.9) }}
            exit={{ opacity: 0, blur: 6, scale: 0.8, motion: spring(0.45, 0.9) }}
            style={[StyleSheet.absoluteFill, { transformOrigin: 'left center' }]}
          >
            <GapText family="walsheim" size={17} lineHeight={23} color={ColorScale.contentPrimary} numberOfLines={1} accessibilityRole="header">
              {title}
            </GapText>
          </Swap>
        </View>
        <Squares widgets={widgets} widgetsOpen={widgetsOpen} onWidgets={onWidgets} onSquaresPlaced={onSquaresPlaced} within={within} />
      </View>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]}
      />
    </View>
  );
}

/**
 * 10:1025: a square 27 across, and a second over it, 3 degrees round and a little down and across. There is one
 * for every widget the chat has, each of the next colour and lying a little differently on those under it: the
 * first grows in; every later one comes down onto the pile from 19 degrees the other way round, and settles
 */
function Squares({ widgets, widgetsOpen, onWidgets, onSquaresPlaced, within }: Omit<ChatHeaderProps, 'onBack' | 'title'>) {
  // Gone at once when the widgets open out of them; back as the widgets close into them
  const seen = useFollow(widgetsOpen ? 0 : 1, widgetsOpen ? easeOut(0.12) : easeIn(0.18, 0.22));
  const fading = useAnimatedStyle(() => ({ opacity: seen.value }));
  const pile = useRef<React.ComponentRef<typeof View>>(null);
  /** Those there when the header was first drawn are simply there; every one after comes onto the pile */
  const [initial] = React.useState(widgets);

  const place = () => {
    const host = within.current;
    if (!pile.current || !host) return;
    pile.current.measureLayout(host, (x, y, width, height) => onSquaresPlaced({ x, y, width, height }), () => {});
  };

  return (
    // The tap target is the pill's height and 44 across, around the squares
    <Pressable
      onPress={onWidgets}
      disabled={widgets <= 0}
      accessibilityRole="button"
      accessibilityElementsHidden={widgets <= 0}
      importantForAccessibility={widgets <= 0 ? 'no-hide-descendants' : 'auto'}
      accessibilityLabel={widgetsOpen ? 'Close the widgets' : `Widgets in this chat, ${widgets}`}
      style={{
        width: 31.688 + 2 * 6.156, height: 57, // Gap: the tap target's room beside the squares, no spacing token
        marginHorizontal: -6.156, marginVertical: -(57 - 29.688) / 2,
        alignItems: 'center', justifyContent: 'center',
      }}
    >
      <Animated.View ref={pile} collapsable={false} onLayout={place} style={[{ width: 31.688, height: 29.688 }, fading]}>
        {Array.from({ length: Math.max(0, widgets) }, (_, index) => (
          <Square key={index} place={index} arrives={index >= initial} />
        ))}
      </Animated.View>
    </Pressable>
  );
}

/**
 * A square coming onto the pile: the first grows from small; a later one comes down turned 19 degrees back, a
 * little small and a little above where it lands (Swift's `SquareLanding`)
 */
function Square({ place, arrives }: { place: number; arrives: boolean }) {
  const landed = useSharedValue(arrives ? 0 : 1);
  useEffect(() => {
    if (arrives) animate(landed, 1, LANDING);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const first = place === 0;
  const lie = lieAt(place);
  const landing = useAnimatedStyle(() => {
    const p = landed.value;
    return {
      opacity: Math.min(1, Math.max(0, p)),
      transform: [
        { translateY: first ? 0 : -7 * (1 - p) },
        { scale: first ? 0.4 + 0.6 * p : 0.6 + 0.4 * p },
        { rotate: `${first ? 0 : -19 * (1 - p)}deg` },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: 27, height: 27 }, landing]}>
      {/* Gap: radius 5 has no radius token */}
      <View
        style={{
          width: 27, height: 27, borderRadius: 5, backgroundColor: hueAt(place),
          transform: [{ translateX: lie.x }, { translateY: lie.y }, { rotate: `${lie.turn}deg` }],
        }}
      />
    </Animated.View>
  );
}
