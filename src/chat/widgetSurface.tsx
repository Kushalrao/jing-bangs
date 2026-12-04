import React, { createContext, useContext } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { BorderTokens, ColorScale, hex, shadow } from '../ds';

// iOS `ChatWidgetPlace`, `chatWidgetSurface` and `WidgetInk` in `ChatWidgets.swift`, apart so that
// `FundReturnsWidget` and the other three can share them.

/**
 * Where a widget of the chat's is drawn: in the chat, 299 across on the agent's ground, as the frames have it; or
 * opened out of the header's squares, as wide as it is given and on white, which no frame draws
 */
export type ChatWidgetPlace = {
  width: number;
  opened: boolean;
  /** On white with the chat's own faint shadow, as the Chats tab draws a chat's widgets under it (70:1907) */
  onWhite?: boolean;
};

export const CHAT_PLACE: ChatWidgetPlace = { width: 299, opened: false };

const PlaceContext = createContext<ChatWidgetPlace>(CHAT_PLACE);

/** Where the widgets inside are drawn (SwiftUI's `.environment(\.chatWidgetPlace, …)`) */
export const ChatWidgetPlaceProvider = PlaceContext.Provider;

/** Where this widget is drawn (SwiftUI's `@Environment(\.chatWidgetPlace)`) */
export const useChatWidgetPlace = () => useContext(PlaceContext);

/** The widgets' own colours and measures that have no token */
export const WidgetInk = {
  ground: hex(0xf5f5f2), // Gap: #F5F5F2, the chat's agent ground, is unbound
  edge: 'rgba(0,0,0,0.05)', // Gap: black 5%, the widget's edge, is unbound
  rise: hex(0x3fd519), // Gap: utility-green/400 has no semantic token
  score: hex(0x043300), // Gap: utility-green/900 has no semantic token
  dotEdge: hex(0xd2cecc), // Gap: #D2CECC, the edge of a dot not earned, is unbound
} as const;

/**
 * 20:1425, 34:578, 34:732, 34:787: a widget's ground, with corners of 17, its 0.7 edge and its far, faint
 * shadow. Opened, the ground is white and the shadow nearer, so it stands off the blurred chat.
 */
export function ChatWidgetSurface({ place, style, children }: { place: ChatWidgetPlace; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  // Gap: 0 2 100 at 3%; opened, 0 8 48 at 8%, which no frame draws
  const cast = place.opened ? shadow(0.08, 48, 8) : shadow(0.03, 100, 2);
  return (
    <View style={[{ borderRadius: 17 }, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 17 }, cast]} />
      {/* Gap: radius 17 has no radius token */}
      <View style={{ borderRadius: 17, overflow: 'hidden', backgroundColor: place.opened || place.onWhite ? ColorScale.surfaceWidget : WidgetInk.ground }}>
        {children}
      </View>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: 17, borderWidth: BorderTokens.hairline, borderColor: WidgetInk.edge }]}
      />
    </View>
  );
}
