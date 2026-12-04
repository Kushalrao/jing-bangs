import { LinearGradient } from 'expo-linear-gradient';
import React, { createContext, useContext, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { animate, At, Fonts, hex, ImageName, Img, shadow, spring, AgentFace } from '../../ds';
import { FigmaText } from './FigmaText';
import { XMark } from './Glyphs';

// MARK: - Animated compose progress (0 = "Ask anything" pill in the bar, 1 = composer card above the keyboard)

const ComposeProgress = createContext<SharedValue<number> | null>(null);

/**
 * Hands the compose progress down to everything inside it. It is a shared value, so the pill → card morph is
 * evaluated every frame on the UI thread as the value is animated.
 */
export function AnimatedComposeProgress({ progress, children }: { progress: SharedValue<number>; children: React.ReactNode }) {
  return <ComposeProgress.Provider value={progress}>{children}</ComposeProgress.Provider>;
}

/** The compose progress around this view; 0 where none has been given */
export function useComposeProgress(): SharedValue<number> {
  const none = useSharedValue(0);
  return useContext(ComposeProgress) ?? none;
}

// MARK: - Widgets as chat context

/** What the composer's chip says of a widget: its icon, its title and what's under it */
export type ComposerContext = {
  /** Left out, the fund page's own icon */
  icon?: ImageName;
  /** The icon is a square logo, which the chip fits to its slot; the fund page's own icon is drawn at its size */
  hasLogo?: boolean;
  title: string;
  subtitle: string;
};

/**
 * A page widget attached to the composer as context (the chip in 717:10770). The onboarding attaches one, by
 * name; a card on a mutual fund's page says what it is itself (iOS `FundContext.fundCard`, in `AdvisorBar.tsx`).
 */
export type FundContext = 'msftChart' | ComposerContext;

const CONTEXTS: Record<'msftChart', ComposerContext> = {
  /** The chip's icon in the composer, its title and what's under it */
  msftChart: { icon: 'MetaIcon', title: 'Parag Parikh price chart', subtitle: 'Flexi Cap · 3Y' },
};

// MARK: - Composer (717:10766): the "Ask anything" pill expanded into a card above the keyboard

export type ComposerLayerProps = {
  /** The field itself, for whoever minds its focus */
  inputRef?: React.Ref<React.ComponentRef<typeof TextInput>>;
  text: string;
  onChangeText: (text: string) => void;
  viewport: { width: number; height: number };
  keyboardHeight: number;
  isComposing: boolean;
  /** Widget attached by swiping it right; null for a plain tap on the input */
  context: FundContext | null;
  /** Onboarding: no keyboard — the card sits at the bottom of the screen, and there is no pill at rest */
  bottomAligned?: boolean;
  /** With `bottomAligned`: y the card should float above (e.g. the top of a button); defaults to the home indicator */
  floatAbove?: number;
  /** Top of the pill at rest; defaults to the fund page's place above its tabs */
  pillTop?: number;
  /**
   * How far in from the screen's sides the pill and its mic rest, where they share their edges with something
   * else at the foot (the app's tabs); the fund page's 294 pill, 17 in (and centred in the 390 frame), without it
   */
  restInset?: number;
  /** How far in from the screen's leading edge the 390 pt frame the pill and the card are drawn in starts */
  side?: number;
  onOpen: () => void;
  onClose: () => void;
};

// "Ask your advisor" pill floating above the tabs (865:13542)
const PILL_SIZE = { width: 294, height: 53 };
// Card (717:10768): 368 × 323, 17pt above the keyboard; the scrim starts at y 64.
// Without a context chip the card loses the chip's row (the text field moves up to y 79).
const CARD_SIZE = { width: 368, height: 323 };
const CHIP_ROW_HEIGHT = 171 - 79;
const CARD_KEYBOARD_GAP = 17;
const SCRIM_TOP = 64;
const FALLBACK_KEYBOARD_HEIGHT = 336;
/** Where the avatar and the prompt rest in the pill: after the plus */
const AVATAR_X = 41;
const PROMPT_X = 78;
/** The mic rests 9 beside the pill (303 across the fund page's bar) */
const MIC_REST_X = 303;
/**
 * The pill's place at rest moving (its tabs come up under it, or go): SwiftUI moves it with whatever animation the
 * page's change is in; here with one spring between the search's and the pushes'
 */
const REST_MOVE = spring(0.4, 0.88);

/** A number that follows what it is given, with `REST_MOVE` once it has been given one */
function useRest(target: number) {
  const value = useSharedValue(target);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    animate(value, target, REST_MOVE);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return value;
}

function lerp(a: number, b: number, p: number) {
  'worklet';
  return a + (b - a) * p;
}

/** Card-only content arrives over the second half of the morph */
function detailAt(p: number) {
  'worklet';
  return Math.max(0, (p - 0.55) / 0.45);
}

function promptOutAt(p: number) {
  'worklet';
  return 1 - Math.min(1, p / 0.45);
}

function unit(value: number) {
  'worklet';
  return Math.max(0, Math.min(1, value));
}

/**
 * The composer as the onboarding's swipe uses it. The page's own button beside the pill (659:19931, "View
 * plans"), and the bar stacking for it, belong to pages the onboarding doesn't show and aren't here.
 */
export function ComposerLayer({
  inputRef, text, onChangeText, viewport, keyboardHeight, isComposing, context,
  bottomAligned = false, floatAbove, pillTop, restInset, side = 0, onOpen, onClose,
}: ComposerLayerProps) {
  const p = useComposeProgress();

  const keyboardTop = bottomAligned
    ? floatAbove != null ? floatAbove - 14 + CARD_KEYBOARD_GAP : viewport.height - 34 // 14pt above it
    : viewport.height - (keyboardHeight > 0 ? keyboardHeight : FALLBACK_KEYBOARD_HEIGHT);
  // The fund page's place for the pill: 156 above the foot of the screen
  const restTop = pillTop ?? viewport.height - 156;
  // Over something else at the foot, the pill is the row less the mic, `restInset` in from the screen's sides
  const restX = restInset ?? 17 + side;
  const restWidth = restInset !== undefined ? viewport.width - 2 * restInset - 62 : PILL_SIZE.width;
  // The mic rests 9 beside the pill (303 across the fund page's bar)
  const restMic = restInset !== undefined ? restWidth + 9 : MIC_REST_X;
  const pillXNow = useRest(restX);
  const pillYNow = useRest(restTop);
  const pillWidthNow = useRest(restWidth);
  const micRestNow = useRest(restMic);
  const pillHeight = PILL_SIZE.height;
  const cardHeight = CARD_SIZE.height - (context == null ? CHIP_ROW_HEIGHT : 0);
  const cardX = 11 + side;
  const cardY = keyboardTop - CARD_KEYBOARD_GAP - cardHeight;
  const cardWidth = CARD_SIZE.width;
  const textY = context == null ? 79 : 171;

  const layer = useAnimatedStyle(() => ({ opacity: bottomAligned ? unit(p.value * 4) : 1 }));
  const scrim = useAnimatedStyle(() => ({ opacity: unit(p.value) }));

  const surface = useAnimatedStyle(() => {
    const t = p.value;
    return {
      left: lerp(pillXNow.value, cardX, t),
      top: lerp(pillYNow.value, cardY, t),
      width: lerp(pillWidthNow.value, cardWidth, t),
      height: lerp(pillHeight, cardHeight, t),
      borderRadius: lerp(100, 23, t),
      boxShadow: [{
        offsetX: 0, offsetY: 3, blurRadius: Math.max(1, 2 * lerp(15, 7.5, t)), spreadDistance: 0,
        color: `rgba(0,0,0,${unit(lerp(0.03, 0.23, t))})`,
      }],
    };
  });
  const outline = useAnimatedStyle(() => {
    const t = p.value;
    return { borderRadius: lerp(100, 23, t) + 0.35, borderColor: `rgba(0,0,0,${unit(lerp(0.31, 0.04, t))})` };
  });

  const chip = useAnimatedStyle(() => {
    const t = p.value;
    const detail = detailAt(t);
    return {
      left: lerp(pillXNow.value, cardX, t) + 13,
      top: lerp(pillYNow.value, cardY, t) + 79,
      opacity: unit(detail),
      transform: [{ translateY: (1 - detail) * 10 }],
    };
  });
  const advisor = useAnimatedStyle(() => {
    const t = p.value;
    return { left: lerp(pillXNow.value, cardX, t) + 17, top: lerp(pillYNow.value, cardY, t) - 19, opacity: unit(detailAt(t)) };
  });
  const close = useAnimatedStyle(() => {
    const t = p.value;
    return {
      left: lerp(pillXNow.value, cardX, t) + 324 + 11.5 - 22,
      top: lerp(pillYNow.value, cardY, t) + 19 + 13.5 - 22,
      opacity: unit(detailAt(t)),
    };
  });
  const pillAvatar = useAnimatedStyle(() => {
    const t = p.value;
    return {
      left: lerp(pillXNow.value, cardX, t) + AVATAR_X - 1.475,
      top: lerp(pillYNow.value, cardY, t) + 12 - 1.475,
      opacity: unit(promptOutAt(t)),
    };
  });
  const field = useAnimatedStyle(() => {
    const t = p.value;
    return {
      left: lerp(pillXNow.value, cardX, t) + lerp(PROMPT_X, 17, t),
      top: lerp(pillYNow.value, cardY, t) + lerp(15, textY, t),
      width: lerp(pillWidthNow.value - PROMPT_X - 12, cardWidth - 34, t),
    };
  });
  const promptAtRest = useAnimatedStyle(() => ({ opacity: unit(promptOutAt(p.value)) }));
  const promptOpen = useAnimatedStyle(() => ({ opacity: unit(1 - promptOutAt(p.value)) }));
  const plus = useAnimatedStyle(() => {
    const t = p.value;
    return {
      left: lerp(pillXNow.value, cardX, t) + lerp(20.5 - 6.51, 17, t),
      top: lerp(pillYNow.value, cardY, t) + lerp(27.33 - 6.51, cardHeight - 18.46 - 13.0156, t),
    };
  });
  const mic = useAnimatedStyle(() => {
    const t = p.value;
    return {
      left: lerp(pillXNow.value, cardX, t) + lerp(micRestNow.value, 300, t) - 38,
      top: lerp(pillYNow.value, cardY, t) + lerp(0, cardHeight - 14.3 - 53, t) - 35,
    };
  });
  const micAtRest = useAnimatedStyle(() => ({ opacity: p.value < 0.5 ? 1 : 0 }));
  const micOpen = useAnimatedStyle(() => ({ opacity: p.value < 0.5 ? 0 : 1 }));

  return (
    <Animated.View
      pointerEvents={!bottomAligned || isComposing ? 'box-none' : 'none'}
      style={[{ position: 'absolute', left: 0, top: 0, width: viewport.width, height: viewport.height }, layer]}
    >
      {/* Scrim (717:10767): transparent at the top → 18% black at the keyboard */}
      <Animated.View
        pointerEvents={isComposing ? 'auto' : 'none'}
        style={[
          { position: 'absolute', left: 0, top: SCRIM_TOP, width: viewport.width, height: Math.max(1, keyboardTop - SCRIM_TOP) },
          scrim,
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false}>
          <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.18)']} style={StyleSheet.absoluteFill} />
        </Pressable>
      </Animated.View>

      {/* Surface */}
      <Animated.View style={[{ position: 'absolute', backgroundColor: hex(0xf9f9f9) }, surface]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            if (!isComposing) onOpen();
          }}
        />
        <Animated.View
          pointerEvents="none"
          style={[{ position: 'absolute', left: -0.35, top: -0.35, right: -0.35, bottom: -0.35, borderWidth: 0.7 }, outline]}
        />
      </Animated.View>

      {/* Context chip (717:10770) — only when a widget was swiped in */}
      {context != null && (
        <Animated.View pointerEvents="none" style={[{ position: 'absolute' }, chip]}>
          <ContextChip context={context} />
        </Animated.View>
      )}

      {/* Avatar + name (717:10791) */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: 76, height: 87 }, advisor]}>
        <At x={5} y={-3}>
          {/* Her round is 61 in the picture's 67 */}
          <AgentFace picture="ChatAvatarLarge" face={61 / 67} width={67} height={67} />
        </At>
        <At x={0} y={62}>
          <FigmaText face="reckless" size={19} lineHeight={25} color={hex(0x212121, 0.74)} style={{ width: 76, height: 25, textAlign: 'center' }}>
            Akshima
          </FigmaText>
        </At>
      </Animated.View>

      {/* Close (717:10790) */}
      <Animated.View pointerEvents={isComposing ? 'auto' : 'none'} style={[{ position: 'absolute' }, close]}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <XMark pointSize={23} color="rgba(0,0,0,0.6)" />
        </Pressable>
      </Animated.View>

      {/* Advisor avatar inside the pill (865:13546); the composer's large avatar takes over as it opens */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute' }, pillAvatar]}>
        <AgentFace picture="PillAvatar" face={30 / 32.9508} width={32.9508} height={32.9508} />
      </Animated.View>

      {/* Text field: pill (78, 15) → card (17, 171) */}
      <Animated.View pointerEvents={isComposing ? 'auto' : 'none'} style={[{ position: 'absolute', height: 23 }, field]}>
        {text.length === 0 && (
          <>
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, promptAtRest]}>
              <FigmaText face="walsheim" size={17} lineHeight={23} color="rgba(0,0,0,0.67)">Ask your advisor</FigmaText>
            </Animated.View>
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, promptOpen]}>
              <FigmaText face="walsheim" size={17} lineHeight={23} color="rgba(0,0,0,0.67)">Start typing</FigmaText>
            </Animated.View>
          </>
        )}
        <TextInput
          ref={inputRef}
          value={text}
          onChangeText={onChangeText}
          allowFontScaling={false}
          returnKeyType="send"
          underlineColorAndroid="transparent"
          style={{
            height: 23, padding: 0, margin: 0,
            fontFamily: Fonts.walsheimRegular, fontSize: 17, color: 'rgba(0,0,0,0.83)',
            includeFontPadding: false, textAlignVertical: 'center',
          }}
        />
      </Animated.View>

      {/* Plus: pill centre (20.5, 27.3) → card (17, 290.8) */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute' }, plus]}>
        <Img name="PlusIcon" width={13.0239} height={13.0156} />
      </Animated.View>

      {/* Mic: beside the pill (303, 0 of the bar row) → inside the card (300, 255). The picture carries its shadow (129 × 129). */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: 129, height: 129 }, mic]}>
        <Animated.View style={[StyleSheet.absoluteFill, micAtRest]}>
          <Img name="MicButton" width={129} height={129} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, micOpen]}>
          <Img name="MicButtonComposer" width={129} height={129} />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

function ContextChip({ context }: { context: FundContext }) {
  const { icon = 'MetaIcon', hasLogo = false, title, subtitle } = typeof context === 'string' ? CONTEXTS[context] : context;
  return (
    <View style={[{ width: 340, height: 71, backgroundColor: '#FFFFFF' }, shadow(0.03, 76, 3)]}>
      <View style={{ width: 340, height: 71, overflow: 'hidden' }}>
        <At x={13} y={17} style={{ width: 37, height: 37, overflow: 'hidden' }}>
          {hasLogo ? (
            <Img name={icon} width={37} height={37} style={{ resizeMode: 'cover' }} />
          ) : (
            <Img name={icon} width={36} height={39} style={{ position: 'absolute', left: 0.5, top: -1, resizeMode: 'stretch' }} />
          )}
        </At>

        <At x={61} y={17}>
          <FigmaText face="walsheim" size={15} color="rgba(0,0,0,0.83)">{title}</FigmaText>
        </At>

        <At x={61} y={39}>
          {/* A long line (a fund's name) stops short of the sparkline */}
          <FigmaText face="walsheim" size={14} color="rgba(0,0,0,0.56)" numberOfLines={1} style={{ maxWidth: 190 }}>{subtitle}</FigmaText>
        </At>

        <At x={259} y={20}>
          <Img name="Sparkline" width={37.9174} height={31} style={{ resizeMode: 'stretch' }} />
        </At>

        <At x={0} y={70} style={{ width: 340, height: 1, backgroundColor: 'rgba(0,0,0,0.09)' }} />
      </View>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute', left: -0.4725, top: -0.4725, right: -0.4725, bottom: -0.4725,
          borderWidth: 0.945, borderColor: 'rgba(0,0,0,0.05)',
        }}
      />
    </View>
  );
}
