import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import {
  AgentFace, BorderTokens, ColorScale, Fonts, GapText, Haptics, hex, Img, linear, Presence, shadow, SpacingScale, spring,
} from '../ds';
import { FundHouseLogo, gapStyle, RollingText } from '../mutualfunds/parts';
import { ChatFieldContext } from './ChatWidgets';
import { ShownMark, useFollow } from './parts';

/**
 * The chat's input field (Figma `JhfhiW0p34yxOi0tseCiNE` node 144:1027, "Input field"), 348 across: one pill with
 * a plus at its leading end, the words in the middle, and one round thing at its trailing end, which is what the
 * field can do next. Its states are the component's:
 *
 * - Default (144:947), Typing (144:953), Typing expanded (144:959): "Start typing" and the voice mark; with words
 *   in it, the send arrow; over one line, the corners square off to 26 and the plus and arrow stay at the foot.
 * - Agent responding (144:965), Agent thinking (168:2320), Agent thinking typing (168:2331): while the agent is at
 *   work a stop takes the voice mark's place, and the arrow comes back as soon as something is typed.
 * - Voice hint (144:971), Voice recording (144:983), Voice ready (144:989): a tap on the voice mark says "Hold to
 *   record"; held, it records, with the time, a moving waveform and "Slide to cancel"; let go, the recording is
 *   ready, with a bin, a play, its waveform, its length and the arrow.
 * - With context (144:995): a card over the row with what the message is about.
 * - With attachments (144:1002), Attachments max (144:1016), max images (170:9097), max documents (170:9129):
 *   pictures and files over the row, three at most, at which the plus dims.
 * - Agent entrypoint (176:10856): the advisor's picture and "Ask your advisor", as the pill that opens the chat.
 *
 * `ChatInputLayout` draws any of them; `ChatInputField` is the live one in the chat window. (iOS
 * `ChatInputField.swift`; its gallery of all fifteen, `ChatInputStates`, is not ported.) The frame sets typed
 * words in Outfit; here they are in the app's own face, GT Walsheim, at the frame's sizes.
 *
 * Nothing is recorded: as on iOS, holding the voice mark only times the hold and draws a moving waveform; no
 * microphone is opened.
 */
export const ChatInputParts = {
  ground: hex(0xf9f9f9), // Gap: #F9F9F9, the field's ground, is unbound
  edge: 'rgba(0,0,0,0.22)', // Gap: black 22%, the field's edge, is unbound
  glow: 'rgba(255,255,255,0.63)', // Gap: white 63%, the field's highlight, is unbound
  typed: 'rgba(0,0,0,0.87)', // Gap: black 87%, typed words, is unbound
  asked: 'rgba(0,0,0,0.67)', // Gap: black 67%, the field's prompt, is unbound
  quiet: hex(0x89898d), // Gap: #89898D, the field's small words, is unbound
  length: 'rgba(0,0,0,0.6)', // Gap: black 60%, a recording's length, is unbound
  dark: hex(0x212121), // Gap: #212121, the tooltip and a file's tile, is unbound
  live: hex(0xe5402a), // Gap: #E5402A, the recording dot, is unbound
  /** 144:823: the waveform's twelve bars while recording, as the frame draws them */
  recordingBars: [6, 10, 16, 22, 14, 8, 18, 24, 20, 12, 7, 15],
  /** 144:848: the thirty bars of a recording that is ready */
  readyBars: [6, 10, 16, 22, 14, 8, 18, 24, 20, 12, 7, 15, 22, 26, 18, 10, 14, 20, 12, 6, 9, 16, 11, 7, 5, 4, 8, 12, 6, 4],
} as const;

/** A length in seconds as the field writes it: "0:07" */
export const clock = (seconds: number) => {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

/** The round thing at the field's trailing end */
export type End = 'voice' | 'send' | 'stop' | 'recording';

/**
 * Which it is: the recording mark while recording; the arrow with a recording ready or words typed; the stop
 * while the agent is at work and nothing is typed; else the voice mark
 */
export function endOf(typed: boolean, busy: boolean, recording: boolean, ready: boolean): End {
  if (recording) return 'recording';
  if (ready || typed) return 'send';
  return busy ? 'stop' : 'voice';
}

const CHANGE = spring(0.34, 0.86);

// MARK: Attachments

/** A picture or a file attached to a message being written */
export type AttachmentKind =
  /** A picture, which the frames draw as a wash from one colour to another */
  | { image: { from: number; to: number } }
  | { file: { name: string; about: string } };

export type ChatAttachment = { id: string; kind: AttachmentKind };

/** 144:1016, "max of 3" */
const MOST = 3;
const CORAL: AttachmentKind = { image: { from: 0xfe8d68, to: 0xffd6aa } };
const TEAL: AttachmentKind = { image: { from: 0x00ad93, to: 0x0084ad } };
const STATEMENT: AttachmentKind = { file: { name: 'Statement.pdf', about: 'PDF · 1.2 MB' } };
/** What the plus attaches, one at a time, there being no picker drawn: the frames' picture, file and picture */
const SAMPLES: AttachmentKind[] = [CORAL, STATEMENT, TEAL];

const isImage = (each: ChatAttachment) => 'image' in each.kind;
/** How wide it is in the field: a picture 64, a file 168 */
const widthOf = (each: ChatAttachment) => (isImage(each) ? 64 : 168);
/** As the field lays them out: the pictures first, then the files (144:1016) */
const inOrder = <T extends { attachment: ChatAttachment }>(all: T[]) =>
  [...all.filter((each) => isImage(each.attachment)), ...all.filter((each) => !isImage(each.attachment))];

let attachmentCount = 0;

// MARK: - The field, in any of its states

export type Leading = 'plus' | 'plusSpent' | 'discard' | 'none';

export type ChatInputLayoutProps = {
  leading?: Leading;
  /** Over one line, or with something over the row: corners of 26 where the pill's are round */
  squared?: boolean;
  /** Over one line: the plus and the trailing end stay at the foot */
  atFoot?: boolean;
  /** "Hold to record", over the trailing end */
  hint?: boolean;
  /** 176:10865: the advisor's picture before the words */
  advisor?: boolean;
  context?: ChatFieldContext | null;
  /** What is attached, with those on their way out still drawn as they go */
  attachments?: { attachment: ChatAttachment; leaving: boolean }[];
  onLeading?: () => void;
  onRemoveContext?: () => void;
  onRemoveAttachment?: (attachment: ChatAttachment) => void;
  onAttachmentGone?: (attachment: ChatAttachment) => void;
  words: React.ReactNode;
  end: React.ReactNode;
};

/**
 * The field drawn: its surface, what is over the row (a context, attachments), the row, and the hint over its
 * trailing end. The words and the trailing end are the caller's, so the live field can put its own in.
 */
export function ChatInputLayout({
  leading = 'plus', squared = false, atFoot = false, hint = false, advisor = false, context = null, attachments = [],
  onLeading = () => {}, onRemoveContext = () => {}, onRemoveAttachment = () => {}, onAttachmentGone = () => {}, words, end,
}: ChatInputLayoutProps) {
  // The pill's "100" is half its 54.4; squared, the frame's 26. Gap: the field's radius has no radius token
  const radius = squared ? 26 : 27.2;
  const [size, setSize] = useState({ width: 348, height: 54.4 });
  // What is being let go is still drawn as it goes
  const lastContext = useRef(context);
  if (context) lastContext.current = context;

  return (
    <View
      onLayout={(event) => setSize({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}
      style={{ width: 348, borderRadius: radius }}
    >
      {/* Gap: 0 2 42.5 at 11%, the field's shadow, is not a Shadow style */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius }, shadow(0.11, 42.5, 2)]} />
      <View style={{ borderRadius: radius, overflow: 'hidden', backgroundColor: ChatInputParts.ground, padding: BorderTokens.hairline }}>
        {/* 144:952: a band of light along the top and the foot, just inside the edge */}
        <ChatInputHighlight width={size.width} height={size.height} radius={squared ? 24 : 37} />
        <Presence
          show={context !== null}
          enter={{ opacity: 0, scale: 0.96, motion: CHANGE }}
          exit={{ opacity: 0, scale: 0.96, motion: CHANGE }}
          style={{ transformOrigin: 'center bottom' }}
        >
          {/* Gap: 12 over and beside the card, no spacing token */}
          <View style={{ paddingTop: 12, paddingHorizontal: 12 }}>
            {lastContext.current && <ContextCard context={lastContext.current} onRemove={onRemoveContext} />}
          </View>
        </Presence>
        {attachments.length > 0 && <AttachmentsRow all={attachments} onRemove={onRemoveAttachment} onGone={onAttachmentGone} />}
        {/* 144:948: the plus, the words, the trailing end; 12 between them, 14 before, 12 after, 12 over and under.
            Gap: none of these has a spacing token */}
        <View
          style={{
            flexDirection: 'row', alignItems: atFoot ? 'flex-end' : 'center', gap: 12,
            paddingLeft: 14, paddingRight: 12, paddingVertical: 12,
          }}
        >
          {(leading === 'plus' || leading === 'plusSpent') && (
            <Pressable
              onPress={onLeading}
              disabled={leading === 'plusSpent'}
              accessibilityRole="button"
              accessibilityLabel={leading === 'plusSpent' ? 'Attach, three at most' : 'Attach'}
              // The tap target is 44 across and the row's height, around the plus
              style={{
                width: 13.024 + 2 * 15.488, height: 29 + 2 * SpacingScale.spaceMd,
                marginHorizontal: -15.488, marginVertical: -SpacingScale.spaceMd,
                alignItems: 'center', justifyContent: 'center',
              }}
            >
              <Img name="PlusIcon" width={13.0239} height={13.0156} style={{ opacity: leading === 'plusSpent' ? 0.3 : 1 }} />
            </Pressable>
          )}
          {leading === 'discard' && (
            <Pressable
              onPress={onLeading}
              accessibilityRole="button"
              accessibilityLabel="Discard the recording"
              style={{
                width: 20 + 2 * SpacingScale.spaceMd, height: 29 + 2 * SpacingScale.spaceMd,
                margin: -SpacingScale.spaceMd, alignItems: 'center', justifyContent: 'center',
              }}
            >
              <Img name="ChatFieldDiscard" />
            </Pressable>
          )}
          {advisor && (
            // 176:10865
            <AgentFace picture="ChatFieldAdvisor" round width={29} height={29} />
          )}
          <View style={{ flex: 1, minHeight: 29, justifyContent: 'center' }}>{words}</View>
          {end}
        </View>
      </View>
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: BorderTokens.hairline, borderColor: ChatInputParts.edge }]}
      />
      <Presence
        show={hint}
        enter={{ opacity: 0, scale: 0.85, motion: CHANGE }}
        exit={{ opacity: 0, scale: 0.85, motion: CHANGE }}
        style={{ position: 'absolute', right: 5.3, top: -37.7, transformOrigin: 'right bottom' }}
        pointerEvents="none"
      >
        <Tooltip />
      </Presence>
    </View>
  );
}

/**
 * 144:952: the field's highlight, a band 5 deep along the top and along the foot, 2 inside the field's edge, and
 * nothing down the sides: the room between a rounded shape and the same one 5 shorter at each end. The app's
 * black advisor field over its tabs has it too, in its own light (`AppAdvisorField`)
 */
export function ChatInputHighlight({ width, height, radius, fill = ChatInputParts.glow }: {
  width: number;
  height: number;
  radius: number;
  fill?: string;
}) {
  const outer = { x: 0, y: 2, width: width - 1, height: height - 4 };
  const round = Math.min(radius, outer.height / 2);
  const d = `${roundedRect(outer.x, outer.y, outer.width, outer.height, round, round)} ${roundedRect(outer.x, outer.y + 5, outer.width, outer.height - 10, round, Math.max(0, round - 5))}`;
  return (
    <Svg pointerEvents="none" width={width} height={height} style={{ position: 'absolute', left: 0, top: 0 }}>
      <Path d={d} fill={fill} fillRule="evenodd" />
    </Svg>
  );
}

/** A rectangle with rounded corners as an SVG path, each corner `rx` across and `ry` down */
function roundedRect(x: number, y: number, width: number, height: number, rx: number, ry: number) {
  const a = Math.max(0, Math.min(rx, width / 2));
  const b = Math.max(0, Math.min(ry, height / 2));
  return [
    `M ${x + a} ${y}`, `H ${x + width - a}`, `A ${a} ${b} 0 0 1 ${x + width} ${y + b}`,
    `V ${y + height - b}`, `A ${a} ${b} 0 0 1 ${x + width - a} ${y + height}`,
    `H ${x + a}`, `A ${a} ${b} 0 0 1 ${x} ${y + height - b}`,
    `V ${y + b}`, `A ${a} ${b} 0 0 1 ${x + a} ${y}`, 'Z',
  ].join(' ');
}

// MARK: With context (176:10180)

/** A white card: the logo on its tile, 43 across, the name over a line about it, and a cross that lets it go */
function ContextCard({ context, onRemove }: { context: ChatFieldContext; onRemove: () => void }) {
  return (
    <View style={{ borderRadius: 15 }}>
      {/* Gap: 0 3 76 at 3% */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 15 }, shadow(0.03, 76, 3)]} />
      <View
        style={{
          flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceMd,
          padding: 13, // Gap: 13 inside the card, no spacing token
          borderRadius: 15, // Gap: radius 15 has no radius token
          backgroundColor: ColorScale.surfaceWidget,
        }}
      >
        <View>
          <FundHouseLogo name={context.logo} side={43} bordered={false} house={context.house} />
          {/* Gap: the tile's 9.275 radius and 0.59 edge have no tokens */}
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 9.275, borderWidth: 0.59, borderColor: ColorScale.borderDefault }]} />
        </View>
        <View style={{ flex: 1, gap: 1 /* Gap: 1 under the name, no spacing token */ }}>
          {/* Gap: GT Walsheim Rg 15/19, which has no text style */}
          <GapText family="walsheim" size={15} lineHeight={19} color={ColorScale.contentPrimary} numberOfLines={1}>{context.title}</GapText>
          {/* Gap: GT Walsheim Rg 14/17, which has no text style */}
          <GapText family="walsheim" size={14} lineHeight={17} color={ColorScale.contentTertiary} numberOfLines={1}>{context.about}</GapText>
        </View>
        <Remove label={`Remove ${context.title}`} onPress={onRemove} />
      </View>
      {/* Gap: the card's edge, black 5% and 1 thick, has no tokens */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 15, borderWidth: 1, borderColor: 'rgba(0,0,0,0.05)' }]} />
    </View>
  );
}

// MARK: With attachments (144:1003)

/**
 * The pictures, then the files, 8 apart, 12 from the top and the sides. More than fit go off the trailing edge,
 * under a fade, and are scrolled to (170:9177)
 */
function AttachmentsRow({ all, onRemove, onGone }: {
  all: { attachment: ChatAttachment; leaving: boolean }[];
  onRemove: (attachment: ChatAttachment) => void;
  onGone: (attachment: ChatAttachment) => void;
}) {
  const shown = inOrder(all);
  const across = shown.reduce((sum, each) => sum + widthOf(each.attachment), 0) + Math.max(0, shown.length - 1) * 8 + 24;
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" overScrollMode="never">
        {/* Gap: 8 between two attachments, 12 over and beside them, no spacing tokens */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingTop: 12, paddingHorizontal: 12 }}>
          {shown.map(({ attachment, leaving }) => (
            <Presence
              key={attachment.id}
              show={!leaving}
              animateOnMount
              enter={{ opacity: 0, scale: 0.6, motion: CHANGE }}
              exit={{ opacity: 0, scale: 0.6, motion: CHANGE }}
              onGone={() => onGone(attachment)}
            >
              <Attachment attachment={attachment} onRemove={() => onRemove(attachment)} />
            </Presence>
          ))}
        </View>
      </ScrollView>
      {across > 346.6 && (
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(249,249,249,0)', ChatInputParts.ground]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 40 }}
        />
      )}
    </View>
  );
}

function Attachment({ attachment, onRemove }: { attachment: ChatAttachment; onRemove: () => void }) {
  const { kind } = attachment;
  if ('image' in kind) {
    // 144:892: 64 square, the wash going down and across, ended at 71% of the way
    return (
      <View accessible accessibilityLabel="Picture" style={{ width: 64, height: 64 }}>
        {/* Gap: radius 14 has no radius token; a picture's wash is unbound */}
        <LinearGradient
          colors={[hex(kind.image.from), hex(kind.image.to)]}
          locations={[0, 0.714]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ width: 64, height: 64, borderRadius: 14 }}
        />
        {/* Gap: a picture's edge, black 6% and 1 thick, has no tokens */}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 14, borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)' }]} />
        <View style={{ position: 'absolute', left: 49, top: -7 }}>
          <Remove label="Remove the picture" onPress={onRemove} />
        </View>
      </View>
    );
  }
  // 144:896: 168 × 64, a dark tile with the file mark, the name over its kind and size
  return (
    <View style={{ width: 168, height: 64 }}>
      <View
        style={{
          width: 168, height: 64, flexDirection: 'row', alignItems: 'center',
          gap: 10, paddingLeft: 10, paddingRight: 12, // Gap: 10 from the tile to the name, 10 before, 12 after, no spacing tokens
          borderRadius: 14, backgroundColor: ColorScale.surfaceWidget,
        }}
      >
        {/* Gap: radius 10 has no radius token */}
        <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: ChatInputParts.dark, alignItems: 'center', justifyContent: 'center' }}>
          <Img name="ChatFieldFile" />
        </View>
        <View style={{ flex: 1, gap: 1 /* Gap: 1 under the name, no spacing token */ }}>
          {/* Gap: GT Walsheim Md 14/18 (the frame's is Outfit Md), which has no text style */}
          <GapText family="walsheim" medium size={14} lineHeight={18} color={ChatInputParts.typed} numberOfLines={1}>{kind.file.name}</GapText>
          {/* Gap: GT Walsheim Rg 12/16 (the frame's is Outfit), which has no text style */}
          <GapText family="walsheim" size={12} lineHeight={16} color={ChatInputParts.quiet} numberOfLines={1}>{kind.file.about}</GapText>
        </View>
      </View>
      {/* Gap: a file's edge, black 10% and 1 thick, has no tokens */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 14, borderWidth: 1, borderColor: 'rgba(0,0,0,0.1)' }]} />
      <View style={{ position: 'absolute', left: 153, top: -7 }}>
        <Remove label={`Remove ${kind.file.name}`} onPress={onRemove} />
      </View>
    </View>
  );
}

// MARK: Voice hint (144:976)

/** "Hold to record" on a dark pill, with a caret under it, 14 in from the pill's trailing end */
function Tooltip() {
  return (
    <View importantForAccessibility="no-hide-descendants" style={{ alignItems: 'flex-end' }}>
      {/* Gap: 10 beside and 6 over and under the words, radius 10, no tokens */}
      <View style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: ChatInputParts.dark }}>
        {/* Gap: GT Walsheim Md 13/17 (the frame's is Outfit Md), which has no text style */}
        <GapText family="walsheim" medium size={13} lineHeight={17} color={ColorScale.contentOnColor} numberOfLines={1}>Hold to record</GapText>
      </View>
      {/* Gap: the caret is 14 in from the pill's end, no spacing token */}
      <Svg width={12} height={6} style={{ marginRight: 14 }}>
        <Path d="M 0 0 L 12 0 L 6 6 Z" fill={ChatInputParts.dark} />
      </Svg>
    </View>
  );
}

/**
 * 144:893, 176:10187: the cross that removes a context or an attachment, a white round 20 across with a faint
 * edge and a faint shadow. The tap target is 36 across, around the cross.
 */
function Remove({ label, onPress }: { label: string; onPress: () => void }) {
  const room = SpacingScale.spaceSm + 1; // Gap: the tap target's room around the cross, no spacing token
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ width: 20 + 2 * room, height: 20 + 2 * room, margin: -room, alignItems: 'center', justifyContent: 'center' }}
    >
      <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}>
        {/* Gap: 0 2 8 at 6% */}
        <View style={[{ width: 18.5, height: 18.5, borderRadius: 9.25, backgroundColor: ColorScale.surfaceWidget }, shadow(0.06, 8, 2)]} />
        {/* Gap: the cross's edge, black 12% and 1.5 thick about the round's rim, has no tokens */}
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: 'rgba(0,0,0,0.12)' }} />
        {/* Gap: the cross is black and 1.5 thick, which have no tokens */}
        <Svg width={20} height={20} style={{ position: 'absolute', left: 0, top: 0 }}>
          <Path d="M 7.2 7.2 L 12.8 12.8 M 12.8 7.2 L 7.2 12.8" stroke="#000000" strokeWidth={1.5} strokeLinecap="round" />
        </Svg>
      </View>
    </Pressable>
  );
}

/**
 * The round thing at the field's trailing end, 29 across: the voice mark, the send arrow, the stop, or the
 * recording mark on its halo, which is 47 across and overhangs the 29. All four are there, and the one it is
 * shows.
 */
export function ChatInputEnd({ kind }: { kind: End }) {
  return (
    <View pointerEvents="none" style={{ width: 29, height: 29 }}>
      <ShownMark name="ChatFieldVoice" shown={kind === 'voice'} motion={CHANGE} size={29} frame={29} />
      <ShownMark name="ChatFieldSend" shown={kind === 'send'} motion={CHANGE} size={29} frame={29} />
      <ShownMark name="ChatFieldStop" shown={kind === 'stop'} motion={CHANGE} size={29} frame={29} />
      <ShownMark name="ChatFieldRecording" shown={kind === 'recording'} motion={CHANGE} size={47} frame={29} />
    </View>
  );
}

/** A waveform: bars 3 across and 2 apart, as tall as they are given; while recording, each moves to its next height */
export function ChatInputWaveform({ bars, moving = false }: { bars: readonly number[]; moving?: boolean }) {
  return (
    <View importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', alignItems: 'center', gap: SpacingScale.space2xs }}>
      {bars.map((tall, place) => (moving ? <MovingBar key={place} tall={tall} /> : <View key={place} style={[BAR, { height: tall }]} />))}
    </View>
  );
}

// Gap: radius 1.5 has no radius token
const BAR = { width: 3, borderRadius: 1.5, backgroundColor: ChatInputParts.typed } as const;

function MovingBar({ tall }: { tall: number }) {
  const height = useFollow(tall, linear(0.1));
  const style = useAnimatedStyle(() => ({ height: height.value }));
  return <Animated.View style={[BAR, style]} />;
}

/** 144:985: what the field says while it records: the dot, the time so far, the waveform, and "Slide to cancel" */
export function ChatInputRecording({ seconds, bars }: { seconds: number; bars: readonly number[] }) {
  return (
    <View
      accessible
      accessibilityLabel={`Recording, ${seconds} seconds. Slide to cancel`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10 /* Gap: 10 between the recording's parts, no spacing token */ }}
    >
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: ChatInputParts.live }} />
      {/* Gap: GT Walsheim Md 17/23 (the frame's is Outfit Md), which has no text style */}
      <RollingText text={clock(seconds)} value={seconds} motion={CHANGE} style={gapStyle('walsheim', true, 17, 23, ChatInputParts.typed)} />
      <View style={{ height: 23, justifyContent: 'center' }}>
        <ChatInputWaveform bars={bars} moving />
      </View>
      <View style={{ flex: 1 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 /* Gap: 3 from the chevron to the words, no spacing token */ }}>
        {/* Gap: the chevron is 1.4 thick, not the hairline */}
        <Svg width={10} height={10}>
          <Path d="M 6.5 2 L 3.5 5 L 6.5 8" stroke={ChatInputParts.quiet} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </Svg>
        {/* Gap: GT Walsheim Rg 13/17 (the frame's is Outfit), which has no text style */}
        <GapText family="walsheim" size={13} lineHeight={17} color={ChatInputParts.quiet} numberOfLines={1}>Slide to cancel</GapText>
      </View>
    </View>
  );
}

/** 144:992: a recording that is ready: a play, its waveform, and its length */
export function ChatInputRecorded({ seconds, onPlay = () => {} }: { seconds: number; onPlay?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 /* Gap: 10 between the recording's parts, no spacing token */ }}>
      <Pressable onPress={onPlay} accessibilityRole="button" accessibilityLabel="Play the recording" style={{ width: 29, height: 29 }}>
        <Img name="ChatFieldPlay" />
      </Pressable>
      <View style={{ height: 29, justifyContent: 'center' }}>
        <ChatInputWaveform bars={ChatInputParts.readyBars} />
      </View>
      <View style={{ flex: 1 }} />
      {/* Gap: GT Walsheim Rg 13/19 (the frame's is Outfit), which has no text style */}
      <GapText family="walsheim" size={13} lineHeight={19} color={ChatInputParts.length} numberOfLines={1} accessibilityLabel={`${seconds} seconds`}>
        {clock(seconds)}
      </GapText>
    </View>
  );
}

/** The waveform while recording: the frame's twelve bars, each rising and falling about its own height */
export function movingBars(seconds: number): number[] {
  return ChatInputParts.recordingBars.map((tall, place) => {
    const sway = Math.sin(seconds * 7.3 + place * 1.9) * 0.32 + Math.sin(seconds * 12.1 + place * 0.7) * 0.18;
    return Math.min(24, Math.max(4, tall * (1 + sway)));
  });
}

// MARK: - The live field

/** What the field hands over when the arrow is tapped, or return pressed */
export type Sent = {
  text: string;
  /** A recording's length, when it is one */
  voiceSeconds?: number;
  attachments: ChatAttachment[];
};

type Voice = { kind: 'idle' } | { kind: 'recording'; since: number } | { kind: 'ready'; seconds: number };

/** How long the voice mark is held before it records, and how far to the leading side a slide cancels */
const HOLD_FOR = 0.28;
const CANCEL_AT = -90;

/** The words' lines: 23 each, up to six; past that they scroll */
const LINE = 23;
const LINES = 6;

export type ChatInputFieldProps = {
  text: string;
  onChangeText: (text: string) => void;
  /** The field has the keyboard (Swift's `@Binding var focused`) */
  focused: boolean;
  onFocused: (focused: boolean) => void;
  /** The agent is thinking or answering */
  busy?: boolean;
  context?: ChatFieldContext | null;
  onRemoveContext?: () => void;
  onSend: (sent: Sent) => void;
  onStop?: () => void;
  /** It can be touched: put out while something is drawn over it (the widgets, opened) */
  live?: boolean;
};

/**
 * The field in the chat window. Typing in it, sending from it, stopping the agent, recording by holding the voice
 * mark, attaching with the plus (there being no picker drawn, the frames' own picture, file and picture, one at a
 * time) and letting a context go are all here; what is sent goes to `onSend`.
 *
 * The words are a multiline field whose return sends and nothing else, keeping the keyboard, as iOS's
 * `ChatFieldEditor` does. It is as tall as its lines, 23 each, up to six; past that it scrolls.
 */
export function ChatInputField({
  text, onChangeText, focused, onFocused, busy = false, context = null, onRemoveContext = () => {}, onSend, onStop = () => {}, live = true,
}: ChatInputFieldProps) {
  const [voice, setVoiceState] = useState<Voice>({ kind: 'idle' });
  const voiceRef = useRef(voice);
  const setVoice = (next: Voice) => {
    voiceRef.current = next;
    setVoiceState(next);
  };
  const [hint, setHint] = useState(false);
  const [attachments, setAttachments] = useState<{ attachment: ChatAttachment; leaving: boolean }[]>([]);
  /** The words are over one line */
  const [tall, setTall] = useState(false);
  /** What the trailing end was when a finger came down on it, while the finger is down */
  const pressed = useRef<End | null>(null);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hintGone = useRef<ReturnType<typeof setTimeout> | null>(null);
  const from = useRef(0);
  const editor = useRef<React.ComponentRef<typeof TextInput>>(null);
  /** While recording, the time, ticked every tenth of a second */
  const [now, setNow] = useState(0);

  const typed = text.trim().length > 0;
  const recording = voice.kind === 'recording';
  const readySeconds = voice.kind === 'ready' ? voice.seconds : null;
  const endKind = endOf(typed, busy, recording, readySeconds !== null);
  const held = attachments.filter((each) => !each.leaving);

  // The keyboard comes and goes with `focused`, after this pass
  useEffect(() => {
    const field = editor.current;
    if (!field) return;
    if (focused && !field.isFocused()) field.focus();
    else if (!focused && field.isFocused()) field.blur();
  }, [focused]);

  useEffect(() => {
    if (voice.kind !== 'recording') return undefined;
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(tick);
  }, [voice]);

  useEffect(() => () => {
    if (hold.current) clearTimeout(hold.current);
    if (hintGone.current) clearTimeout(hintGone.current);
  }, []);

  // MARK: The plus

  const leadingTapped = () => {
    if (voiceRef.current.kind === 'ready') {
      // The bin: the recording is let go
      Haptics.tap();
      setVoice({ kind: 'idle' });
      return;
    }
    if (held.length >= MOST) return;
    Haptics.tap();
    const next = SAMPLES[held.length % SAMPLES.length];
    attachmentCount += 1;
    setAttachments((all) => [...all, { attachment: { id: `attachment-${attachmentCount}`, kind: next }, leaving: false }]);
  };

  // MARK: The trailing end

  const showHint = () => {
    Haptics.tap();
    if (hintGone.current) clearTimeout(hintGone.current);
    setHint(true);
    hintGone.current = setTimeout(() => setHint(false), 1800);
  };

  const startRecording = () => {
    if (pressed.current !== 'voice' || voiceRef.current.kind !== 'idle') return;
    if (hintGone.current) clearTimeout(hintGone.current);
    setHint(false);
    Haptics.lift();
    setVoice({ kind: 'recording', since: Date.now() });
  };

  /** Slid away: nothing is kept */
  const cancelRecording = () => {
    // The finger is still down, and its coming up is no longer anything
    pressed.current = 'recording';
    Haptics.settle();
    setVoice({ kind: 'idle' });
  };

  /** Let go: the recording is ready, unless it was let go at once */
  const finishRecording = () => {
    const current = voiceRef.current;
    if (current.kind !== 'recording') return;
    const gone = (Date.now() - current.since) / 1000;
    if (gone < 0.6) {
      setVoice({ kind: 'idle' });
      showHint();
      return;
    }
    Haptics.tabInner();
    setVoice({ kind: 'ready', seconds: Math.max(1, Math.round(gone)) });
  };

  const send = () => {
    const current = voiceRef.current;
    if (current.kind === 'ready') {
      onSend({ text: '', voiceSeconds: current.seconds, attachments: [] });
      setVoice({ kind: 'idle' });
      return;
    }
    if (text.trim().length === 0) return;
    onSend({ text: text.trim(), attachments: held.map((each) => each.attachment) });
    onChangeText('');
    setAttachments((all) => all.map((each) => ({ ...each, leaving: true })));
  };

  /**
   * A finger comes down on the trailing end. On the voice mark: let go at once, and the field says "Hold to
   * record"; held, it records until let go, or until the finger slides far enough to the leading side, which
   * cancels. On the arrow or the stop it is a tap.
   */
  const pressDown = (x: number) => {
    from.current = x;
    pressed.current = endKind;
    if (endKind !== 'voice') return;
    hold.current = setTimeout(startRecording, HOLD_FOR * 1000);
  };
  const pressMoved = (x: number) => {
    if (voiceRef.current.kind === 'recording' && x - from.current < CANCEL_AT) cancelRecording();
  };
  const pressUp = () => {
    if (hold.current) clearTimeout(hold.current);
    hold.current = null;
    const was = pressed.current;
    pressed.current = null;
    if (voiceRef.current.kind === 'recording') finishRecording();
    else if (was === 'voice') showHint();
    else if (was === 'send') send();
    else if (was === 'stop') {
      Haptics.tap();
      onStop();
    }
  };

  const latest = useRef({ pressDown, pressMoved, pressUp });
  latest.current = { pressDown, pressMoved, pressUp };

  const endLabel = { voice: 'Hold to record', send: 'Send', stop: 'Stop', recording: 'Recording' }[endKind];
  const room = SpacingScale.spaceSm + 1; // Gap: the tap target's room around the trailing end, no spacing token

  const idle = voice.kind === 'idle';
  const gone = voice.kind === 'recording' ? Math.max(0, (now - voice.since) / 1000) : 0;

  /**
   * The words: what is typed, over the prompt while nothing is; or the recording, going or ready. The editor stays
   * where it is under a recording, so the keyboard does
   */
  const words = (
    <View>
      <View
        pointerEvents={idle ? 'auto' : 'none'}
        importantForAccessibility={idle ? 'auto' : 'no-hide-descendants'}
        style={{ paddingVertical: 3, opacity: idle ? 1 : 0 }}
      >
        <TextInput
          ref={editor}
          value={text}
          onChangeText={onChangeText}
          onFocus={() => onFocused(true)}
          onBlur={() => onFocused(false)}
          multiline
          // Return sends; the field keeps the keyboard
          submitBehavior="submit"
          returnKeyType="send"
          onSubmitEditing={send}
          scrollEnabled
          allowFontScaling={false}
          accessibilityLabel="Message"
          onContentSizeChange={(event) => setTall(event.nativeEvent.contentSize.height > 30)}
          style={{
            fontFamily: Fonts.walsheimRegular, fontSize: 17, lineHeight: LINE, color: ChatInputParts.typed,
            minHeight: LINE, maxHeight: LINE * LINES, padding: 0, margin: 0, includeFontPadding: false, textAlignVertical: 'top',
          }}
        />
        {text.length === 0 && (
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 3 }}>
            {/* Gap: GT Walsheim Rg 17/23 (the frame's typed words are Outfit 17/23), which has no text style */}
            <GapText family="walsheim" size={17} lineHeight={23} color={ChatInputParts.asked} numberOfLines={1}>Start typing</GapText>
          </View>
        )}
      </View>
      <Presence
        show={voice.kind === 'recording'}
        enter={{ opacity: 0, motion: CHANGE }}
        exit={{ opacity: 0, motion: CHANGE }}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center' }}
        pointerEvents="none"
      >
        <ChatInputRecording seconds={Math.floor(gone)} bars={voice.kind === 'recording' ? movingBars(gone) : ChatInputParts.recordingBars} />
      </Presence>
      <Presence
        show={readySeconds !== null}
        enter={{ opacity: 0, motion: CHANGE }}
        exit={{ opacity: 0, motion: CHANGE }}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'center' }}
      >
        <LastReady seconds={readySeconds} />
      </Presence>
    </View>
  );

  return (
    <View pointerEvents={live ? 'auto' : 'none'}>
      <ChatInputLayout
        leading={readySeconds !== null ? 'discard' : recording ? 'none' : held.length >= MOST ? 'plusSpent' : 'plus'}
        squared={tall || context !== null || attachments.length > 0}
        atFoot={tall}
        hint={hint}
        context={context}
        attachments={attachments}
        onLeading={leadingTapped}
        onRemoveContext={onRemoveContext}
        onRemoveAttachment={(gone) => setAttachments((all) => all.map((each) => (each.attachment.id === gone.id ? { ...each, leaving: true } : each)))}
        onAttachmentGone={(gone) => setAttachments((all) => all.filter((each) => each.attachment.id !== gone.id))}
        words={words}
        end={
          // The tap target is 45 across, around the 29. The finger is followed from where it comes down until it
          // comes up, wherever it goes, as iOS's `PressCatcher` does
          <View
            accessible
            accessibilityRole="button"
            accessibilityLabel={endLabel}
            onAccessibilityTap={() => {
              if (endKind === 'send') send();
              else if (endKind === 'stop') onStop();
              else if (endKind === 'voice') showHint();
            }}
            onStartShouldSetResponder={() => true}
            onResponderTerminationRequest={() => false}
            onResponderGrant={(event) => latest.current.pressDown(event.nativeEvent.pageX)}
            onResponderMove={(event) => latest.current.pressMoved(event.nativeEvent.pageX)}
            onResponderRelease={() => latest.current.pressUp()}
            onResponderTerminate={() => latest.current.pressUp()}
            style={{ width: 29 + 2 * room, height: 29 + 2 * room, margin: -room, alignItems: 'center', justifyContent: 'center' }}
          >
            <ChatInputEnd kind={endKind} />
          </View>
        }
      />
    </View>
  );
}

/** The recording that is ready, kept as it was while it fades away */
function LastReady({ seconds }: { seconds: number | null }) {
  const last = useRef(seconds ?? 1);
  if (seconds !== null) last.current = seconds;
  return <ChatInputRecorded seconds={last.current} onPlay={() => Haptics.tap()} />;
}
