import React, { useEffect, useRef, useState } from 'react';
import { Image, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import {
  animate, BorderTokens, ColorScale, hex, ImageName, images, Motion, shadow, ShadowScale, ShadowToken, textStyle,
} from '../ds';

// What the mutual funds pages share (iOS: the design system's `Surface` and `dsShadow`, `FundHouseLogo`, and
// SwiftUI's `.contentTransition(.numericText)`).

/**
 * The drop shadow for a `ShadowScale` level, as iOS draws it (`dsShadow`): colour, opacity, offset and blur as
 * designed, the spread left out because SwiftUI can't draw it.
 */
export function dsShadow(token: ShadowToken) {
  const spec = ShadowScale[token];
  return shadow(spec.opacity, spec.blur, spec.offsetY);
}

export type DsSurfaceProps = {
  /** The fill. Left out, there is none, and no shadow either. */
  fill?: string;
  /** A radius token, or `'capsule'` for fully rounded ends */
  radius?: number | 'capsule';
  /** Draws the hairline border in this colour, inside the outline */
  border?: string;
  /**
   * The shadow. Left out, the one designed for the fill: Shadow/1 for the widget and raised surfaces, none for
   * the others. `null` for none.
   */
  shadowed?: ShadowToken | null;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
};

/** Each surface's designed elevation (the Figma Surfaces section): Shadow/1 for the widget and raised surfaces */
const designed = (fill: string | undefined): ShadowToken | undefined =>
  fill === ColorScale.surfaceWidget || fill === ColorScale.surfaceRaised ? 'shadow1' : undefined;

/**
 * A container with the Figma "Container styles": surface fill, corner radius, hairline border and drop shadow
 * (the iOS design system's `Surface`). What is inside is clipped to its outline.
 */
export function DsSurface({ fill, radius = 0, border, shadowed, style, children }: DsSurfaceProps) {
  // A capsule's ends are half its height round, so the height is measured and the radius is exactly that
  const [tall, setTall] = useState(0);
  const round = radius === 'capsule' ? tall / 2 : radius;
  const cast = shadowed === undefined ? designed(fill) : shadowed ?? undefined;
  return (
    <View
      onLayout={radius === 'capsule' ? (event) => setTall(event.nativeEvent.layout.height) : undefined}
      style={[{ borderRadius: round, backgroundColor: fill }, cast ? dsShadow(cast) : null, style]}
    >
      {/* The content fills a surface given a size; otherwise it is the surface's size. Growing into a surface with
          no size of its own, inside a scroll, Yoga stretched it thousands of points tall */}
      <View style={[{ borderRadius: round, overflow: 'hidden' }, style ? { flexGrow: 1 } : null]}>{children}</View>
      {border !== undefined && (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: round, borderWidth: BorderTokens.hairline, borderColor: border }]} />
      )}
    </View>
  );
}

/** Gap: #212121, the titles' colour, is unbound */
export const titleInk = hex(0x212121);
/** Gap: utility-green/500 has no semantic token */
export const upInk = hex(0x00a800);
/** Gap: utility-red/500 has no semantic token */
export const downInk = hex(0xf0453a);

/** A type style and colour the frame draws without a text style, as one React Native style (`GapText`'s) */
export function gapStyle(
  family: 'reckless' | 'walsheim', medium: boolean, size: number, lineHeight: number, color: string, trackingPercent = 0,
): TextStyle {
  return {
    ...textStyle({
      family: family === 'reckless' ? 'Reckless Standard S-TRIAL' : 'GT Walsheim Trial',
      weight: family === 'reckless' ? (medium ? 'Medium' : 'Regular') : medium ? 'Md' : 'Rg',
      size, lineHeight, trackingPercent,
    }),
    color,
  };
}

export type FundHouseLogoProps = {
  /** The logo */
  name?: ImageName;
  /** The fund house's name, whose first letter stands in where the app has no logo for it */
  house?: string;
  /** How wide the tile is */
  side: number;
  /** Draws the tile's outline, as in the rows and cards */
  bordered?: boolean;
};

/**
 * Figma "Logo" on its white tile (13:5780): one component, drawn 41 across in a row, 23 on a card and 33 down to
 * 13 in the map. Its radii and stroke are scaled with it, so none of them is a token. In the map the tile has no
 * stroke.
 */
export const FundHouseLogo = React.memo(function FundHouseLogo({ name, side, bordered = true, house = '' }: FundHouseLogoProps) {
  const scale = side / 41;
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={{
        width: side, height: side, alignItems: 'center', justifyContent: 'center',
        // Gap: 8.843 at 41, the tile's radius, has no token
        borderRadius: 8.843 * scale, backgroundColor: ColorScale.surfaceWidget,
      }}
    >
      {name !== undefined ? (
        <Image
          source={images[name].source}
          fadeDuration={0}
          resizeMode="contain"
          // The logos come far larger than they are drawn
          resizeMethod="resize"
          // Gap: 5.627 at 41, the logo's radius, has no token
          style={{ width: 32.961 * scale, height: 32.961 * scale, borderRadius: 5.627 * scale }}
        />
      ) : (
        // No frame draws a house without its logo: its first letter on the sunken surface
        <View
          style={{
            width: 32.961 * scale, height: 32.961 * scale, borderRadius: 5.627 * scale, alignItems: 'center', justifyContent: 'center',
            backgroundColor: ColorScale.surfaceSunken1,
          }}
        >
          {/* Gap: Md at 44% of the tile has no text style */}
          <Text allowFontScaling={false} numberOfLines={1} style={gapStyle('walsheim', true, side * 0.44, side * 0.56, ColorScale.contentSecondary)}>
            {house.slice(0, 1).toUpperCase()}
          </Text>
        </View>
      )}
      {bordered && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: 8.843 * scale,
            // Gap: the tile's 0.563 stroke at 41 is not the hairline
            borderWidth: 0.563 * scale, borderColor: ColorScale.borderSubtle,
          }}
        />
      )}
    </View>
  );
});

// MARK: Rolling figures

export type RollingTextProps = {
  text: string;
  /** The number the text stands for: a higher one rolls the digits up, a lower one down */
  value: number;
  /** How a change of text rolls; `null` changes it at once */
  motion: Motion | null;
  style: TextStyle;
};

type Roll = { id: number; from: string; up: boolean; motion: Motion };

/**
 * Text whose digits roll when it changes (SwiftUI's `.contentTransition(.numericText(value:))`): each character
 * that differs slides out as its replacement slides in, up for a rise and down for a fall. At rest it is one
 * plain line of text.
 */
export function RollingText({ text, value, motion, style }: RollingTextProps) {
  const [state, setState] = useState<{ text: string; value: number; roll: Roll | null; count: number }>(
    { text, value, roll: null, count: 0 },
  );
  let now = state;
  if (state.text !== text) {
    // Taken up in the same pass, so the new text is never seen before it has rolled in
    const rolls = motion !== null && motion.kind !== 'none';
    now = {
      text, value, count: state.count + 1,
      roll: rolls ? { id: state.count + 1, from: state.text, up: value >= state.value, motion } : null,
    };
    setState(now);
  }
  const id = now.roll?.id;
  const settle = (finished: number) => setState((latest) => (latest.roll?.id === finished ? { ...latest, roll: null } : latest));

  if (!now.roll || id === undefined) {
    return <Text allowFontScaling={false} numberOfLines={1} style={style}>{now.text}</Text>;
  }
  return <RollRow key={id} from={now.roll.from} to={now.text} up={now.roll.up} motion={now.roll.motion} style={style} onDone={() => settle(id)} />;
}

function RollRow({ from, to, up, motion, style, onDone }: {
  from: string; to: string; up: boolean; motion: Motion; style: TextStyle; onDone: () => void;
}) {
  const progress = useSharedValue(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    animate(progress, 1, motion, () => done.current());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const travel = ((style.lineHeight ?? 16) / 2) * (up ? 1 : -1);
  const arriving = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, progress.value));
    return { opacity: p, transform: [{ translateY: (1 - progress.value) * travel }] };
  });
  const leaving = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, progress.value));
    return { opacity: 1 - p, transform: [{ translateY: -progress.value * travel }] };
  });

  // Matched from the trailing end, as a figure's places are
  const places = Math.max(from.length, to.length);
  const slots: React.ReactNode[] = [];
  for (let place = 0; place < places; place += 1) {
    const was = from[from.length - places + place];
    const is = to[to.length - places + place];
    if (was === is) {
      slots.push(<Text key={place} allowFontScaling={false} style={style}>{is}</Text>);
    } else {
      slots.push(
        <View key={place}>
          <Animated.Text allowFontScaling={false} style={[style, arriving]}>{is ?? ''}</Animated.Text>
          {was !== undefined && (
            <Animated.Text allowFontScaling={false} style={[style, { position: 'absolute', right: 0, top: 0 }, leaving]}>{was}</Animated.Text>
          )}
        </View>,
      );
    }
  }
  return <View style={{ flexDirection: 'row' }} accessible accessibilityLabel={to}>{slots}</View>;
}
