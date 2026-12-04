import { Blur, Canvas, Group, Oval, Rect, vec } from '@shopify/react-native-skia';
import React, { useRef } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { ChatSource, useAppShell } from '../app/AppShell';
import { AgentFace, At, Haptics, hex, images, Img, PressScale } from '../ds';
import { T } from '../onboarding/chat/type';

// What the homepage (`HomeV5View.swift`) takes from the Chats page (`HomeView.swift`), and the backgrounds both
// lie on (`HomeV3Blobs` in `HomeV3View.swift`, `BackgroundBlobs` in `MutualFundScreen.swift`), with
// `HSBCLogoCrop` and `MoreBadge`.

/** Shrinks slightly while pressed (iOS `PressScaleStyle`, which the design system's `PressScale` is) */
export const PressScaleStyle = PressScale;

// MARK: - Backgrounds

type BlobsProps = { width: number; height: number };

/** A filled ellipse `w × h`, turned `degrees` about its middle, in a `frameW × frameH` frame at (x, y) */
function TurnedOval({ x, y, w, h, frameW, frameH, degrees, color }: {
  x: number; y: number; w: number; h: number; frameW: number; frameH: number; degrees: number; color: string;
}) {
  const cx = x + frameW / 2;
  const cy = y + frameH / 2;
  return (
    <Group origin={vec(cx, cy)} transform={[{ rotate: (degrees * Math.PI) / 180 }]}>
      <Oval x={cx - w / 2} y={cy - h / 2} width={w} height={h} color={color} />
    </Group>
  );
}

/**
 * The homepage's ground (1050:28264–28268): four pale ellipses blurred right out, 145, under a 64% white wash.
 * The wash covers the blobs' own frame (up to 558.8 × 749.5 from the top leading corner), as SwiftUI's
 * `.overlay` does; the blur spills past it.
 */
export function HomeV3Blobs({ width, height }: BlobsProps) {
  return (
    <Canvas style={{ position: 'absolute', left: 0, top: 0, width, height }} pointerEvents="none">
      <Group>
        {/* Clamped at the canvas's edges, so the blobs running off the page blur on as if they went on past it */}
        <Blur blur={145} mode="clamp" />
        <Oval x={97} y={118} width={165} height={378} color="#F6F5DF" />
        <TurnedOval x={7} y={559} w={119.377} h={273.036} frameW={279.025} frameH={133.796} degrees={-86.94} color="#BBC5B0" />
        {[{ x: 171, y: -19 }, { x: 75, y: 281 }].map((origin) => (
          <TurnedOval key={origin.y} x={origin.x} y={origin.y} w={359.537} h={446} frameW={387.814} frameH={468.464} degrees={-3.73} color="#F0F0F0" />
        ))}
      </Group>
      <Rect x={0} y={0} width={171 + 387.814} height={281 + 468.464} color="rgba(255,255,255,0.64)" />
    </Canvas>
  );
}

/**
 * Ellipse 3/4/5/6 under a 145 backdrop blur, with a white wash over them: 64% on the fund pages, 87% on the v2
 * home (`BackgroundBlobs`). The wash covers the blobs' frame, 558.8 × 1428.9.
 */
export function BackgroundBlobs({ width, height, wash = 0.64 }: BlobsProps & { wash?: number }) {
  return (
    <Canvas style={{ position: 'absolute', left: 0, top: 0, width, height }} pointerEvents="none">
      <Group>
        {/* Clamped at the canvas's edges, so the blobs running off the page blur on as if they went on past it */}
        <Blur blur={145} mode="clamp" />
        <Oval x={97} y={118} width={165} height={378} color="#F6F5DF" />
        <TurnedOval x={7} y={678.206} w={119.377} h={273.036} frameW={279.025} frameH={133.796} degrees={-86.94} color="#BBC5B0" />
        {[{ x: 171, y: 4.411 }, { x: 75, y: 960.411 }].map((origin) => (
          <TurnedOval key={origin.y} x={origin.x} y={origin.y} w={359.537} h={446} frameW={387.814} frameH={468.464} degrees={-3.73} color="#F0F0F0" />
        ))}
      </Group>
      <Rect x={0} y={0} width={171 + 387.814} height={960.411 + 468.464} color={`rgba(255,255,255,${wash})`} />
    </Canvas>
  );
}

// MARK: - HSBC logo, the "+3" badge

/**
 * "image 18": the HSBC logo PNG as Figma crops it. The image is scaled by (scaleW, scaleH) relative to the slot and
 * offset by (leftPct, topPct) of the slot, then clipped to the slot.
 */
export function HSBCLogoCrop({ slot, scaleW, scaleH, leftPct, topPct }: {
  slot: { width: number; height: number }; scaleW: number; scaleH: number; leftPct: number; topPct: number;
}) {
  return (
    <View style={{ width: slot.width, height: slot.height, overflow: 'hidden' }} importantForAccessibility="no-hide-descendants">
      <Image
        source={images.HSBCLogo.source}
        fadeDuration={0}
        resizeMethod="resize"
        style={{
          position: 'absolute',
          left: slot.width * leftPct,
          top: slot.height * topPct,
          width: slot.width * scaleW,
          height: slot.height * scaleH,
        }}
      />
    </View>
  );
}

/** "+3" bubble with its little tail dot (1050:28556) */
export function MoreBadge() {
  return (
    <View style={{ width: 34, height: 30 }} pointerEvents="none">
      <At x={2} y={0} style={{ width: 32, height: 27, borderRadius: 13.5, backgroundColor: 'white', overflow: 'hidden' }}>
        <At x={5} y={3}>
          <T face="walsheimMedium" size={17} line={23} color="rgba(0,0,0,0.58)" numberOfLines={1}>+3</T>
        </At>
      </At>
      <At x={2} y={27} style={{ width: 6, height: 5, borderRadius: 2.5, backgroundColor: 'rgba(255,255,255,0.77)' }} />
    </View>
  );
}

// MARK: - Chats (928:18464 / 18538 / 18610)

export type ChatPreview = { id: string; time: string; period: string; preview: string };

export const CHAT_PREVIEWS: ChatPreview[] = [
  { id: 'SBI Mutual fund discussion', time: '9:14', period: 'AM', preview: 'Have you heard of Calathea? It’s a patterned tropical houseplant…' },
  { id: 'Term insurance', time: '11:05', period: 'AM', preview: 'I just got a Monstera deliciosa, also known as the Swiss cheese plant. It’s amazing!' },
  { id: 'Leela', time: '2:45', period: 'PM', preview: 'Did you know snake plants can improve indoor air quality significantly?' },
];

/** Advisor avatar with the HSBC badge (928:18465), 50 × 50 */
export function AdvisorBadgeAvatar() {
  return (
    <View style={{ width: 50, height: 50 }} importantForAccessibility="no-hide-descendants">
      <AgentFace picture="AdvisorAvatar" width={47} height={47} />
      <At x={31} y={31} style={{ borderRadius: 5.625, overflow: 'hidden', backgroundColor: 'white' }}>
        <HSBCLogoCrop slot={{ width: 18, height: 18 }} scaleW={3.4151} scaleH={1.9428} leftPct={-0.4348} topPct={-0.4714} />
      </At>
    </View>
  );
}

/** GT Walsheim's own line is 1.145 of its size; SwiftUI's `.lineSpacing(3)` adds 3 between lines */
const PREVIEW_LINE = 15 * 1.145 + 3;

/** One chat in the list: the advisor, the chat's name and time, and its last message under them */
export function ChatRow({ chat, width = 360, onPress }: {
  chat: ChatPreview;
  /** How wide the row is: the frames' 360, or, `null`, as wide as it is given room for */
  width?: number | null;
  onPress: () => void;
}) {
  return (
    <PressScaleStyle
      onPress={() => {
        Haptics.tap();
        onPress();
      }}
      accessibilityLabel={`${chat.id}, ${chat.time} ${chat.period}. ${chat.preview}`}
      style={{
        ...(width === null ? { alignSelf: 'stretch' as const } : { width }),
        paddingHorizontal: 20, paddingVertical: 16, borderRadius: 30, backgroundColor: 'white',
        flexDirection: 'row', alignItems: 'center', gap: 14,
      }}
    >
      <AdvisorBadgeAvatar />
      <View style={{ flex: 1, gap: 2 }}>
        {/* Long titles run under the time, as in Figma, rather than truncating */}
        <View style={{ height: 19, justifyContent: 'center' }}>
          <View style={{ position: 'absolute', left: 0, top: 0, width: 400, height: 19, justifyContent: 'center' }}>
            <T size={17} color="black" numberOfLines={1}>{chat.id}</T>
          </View>
          <View style={{ flexDirection: 'row', gap: 1, alignSelf: 'flex-end' }}>
            <Text allowFontScaling={false} style={styles.time}>{chat.time}</Text>
            <Text allowFontScaling={false} style={styles.time}>{chat.period}</Text>
          </View>
        </View>
        <T size={15} line={PREVIEW_LINE} color={hex(0x8c8c8c)}>{chat.preview}</T>
      </View>
    </PressScaleStyle>
  );
}

const styles = StyleSheet.create({
  // `.font(.system(size: 15))`: the system face, here Android's
  time: { fontSize: 15, color: hex(0xe0e0e2), includeFontPadding: false },
});

// MARK: - Floating nav (928:18827): chats / files / settings, then the advisor + new chat

type NavAction = { kind: 'chat'; fill: string; fresh: boolean } | { kind: 'moodDial' };

/** One button in the nav pills. A chat button measures where its icon sits on screen so the chat can grow out of it. */
function NavTapArea({ width, action }: { width: number; action?: NavAction }) {
  const { openChat, openMoodDial } = useAppShell();
  const area = useRef<React.ComponentRef<typeof View>>(null);
  return (
    <Pressable
      onPress={() => {
        Haptics.tap();
        if (action?.kind === 'chat') {
          const open = (x: number, y: number, w: number, h: number) => {
            // The visible icon is a little inside the tap area
            const source: ChatSource = { frame: { x: x + 6, y: y + 6, width: w - 12, height: h - 12 }, fill: action.fill, fresh: action.fresh };
            openChat(source);
          };
          if (area.current) area.current.measureInWindow(open);
          else open(0, 0, width, 63);
        } else if (action?.kind === 'moodDial') {
          openMoodDial();
        }
      }}
      accessibilityRole="button"
    >
      <View ref={area} collapsable={false} style={{ width, height: 63 }} />
    </Pressable>
  );
}

export type HomeNavBarProps = {
  /** Artwork for the two pills; each carries its own shadow around the 214 × 63 and 120 × 63 pills */
  left?: 'HomeNavLeft' | 'HomeV3NavLeft';
  right?: 'HomeNavRight' | 'HomeV3NavRight';
};

/** Each drawing's size and where the pill sits inside it */
const LEFT_ART = { x: -38, y: -35, width: 290, height: 139 };
const RIGHT_ART = { x: -38, y: -35, width: 196, height: 139 };

/**
 * The page's own floating nav, 356 × 63: chats, files and settings in one pill, the advisor and + in the other.
 * Under the app's tabs (`AppTabsView`) their bar is at the foot of the page, and this one isn't drawn.
 */
export function HomeNavBar({ left = 'HomeNavLeft', right = 'HomeNavRight' }: HomeNavBarProps) {
  const { underAppTabs } = useAppShell();
  if (underAppTabs) return null;
  return (
    <View style={{ width: 356, height: 63 }} pointerEvents="box-none">
      <At x={LEFT_ART.x} y={LEFT_ART.y} pointerEvents="none">
        <Img name={left} width={LEFT_ART.width} height={LEFT_ART.height} />
      </At>
      <At x={236 + RIGHT_ART.x} y={RIGHT_ART.y} pointerEvents="none">
        <Img name={right} width={RIGHT_ART.width} height={RIGHT_ART.height} />
      </At>
      <At x={0} y={0} style={{ flexDirection: 'row' }}>
        {/* The first (chat) tab opens the chat, growing out of its black bubble */}
        <NavTapArea width={214 / 3} action={{ kind: 'chat', fill: 'black', fresh: false }} />
        <NavTapArea width={214 / 3} />
        <NavTapArea width={214 / 3} />
      </At>
      <At x={236} y={0} style={{ flexDirection: 'row' }}>
        {/* The agent's avatar starts a new conversation, which the agent opens */}
        <NavTapArea width={60} action={{ kind: 'chat', fill: '#8CCFD0', fresh: true }} />
        {/* + asks how you feel about the market, on a half-circle dial */}
        <NavTapArea width={60} action={{ kind: 'moodDial' }} />
      </At>
    </View>
  );
}
