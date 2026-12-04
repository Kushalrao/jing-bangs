import React, { useEffect } from 'react';
import { Pressable, PressableProps, StyleProp, TextInput, TextStyle, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Fonts } from '../../ds';

/** GT Walsheim's own line height for a size (ascent 0.9 + descent 0.245), which iOS sets a bare `Text` at */
export const walsheimLine = (size: number) => size * 1.145;

/**
 * Android sets text a hair wider than iOS, so a word that exactly fits a fixed-width box in the design can break
 * early; tight fixed-width text is given this much room to spare
 */
export const SLACK = 2;

/** A raw `Text` in one of the bundled faces at a fixed size, as the iOS sources' `.font(FigmaFont.…(size))` */
export function face(family: string, size: number, color: string, lineHeight?: number): TextStyle {
  return { fontFamily: family, fontSize: size, color, lineHeight, includeFontPadding: false };
}

export const walsheim = (size: number, color: string, lineHeight?: number) =>
  face(Fonts.walsheimRegular, size, color, lineHeight);
export const walsheimMedium = (size: number, color: string, lineHeight?: number) =>
  face(Fonts.walsheimMedium, size, color, lineHeight);

/**
 * SwiftUI's `scaleEffect(scale, anchor:)` on a view that isn't its own frame: the transform that scales something
 * centred on (`centreX`, `centreY`) about the point (`anchorX`, `anchorY`) instead.
 */
export function scaleAbout(scale: number, anchorX: number, anchorY: number, centreX: number, centreY: number) {
  'worklet';
  return [
    { translateX: (1 - scale) * (anchorX - centreX) },
    { translateY: (1 - scale) * (anchorY - centreY) },
    { scale },
  ];
}

/** A text field as a ref holds it */
export type TextField = React.ComponentRef<typeof TextInput>;

export type PlainButtonProps = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; children: React.ReactNode };

/** A button with no chrome of its own, as SwiftUI's `.buttonStyle(.plain)`: its label only dims while it is held */
export function PlainButton({ style, children, ...rest }: PlainButtonProps) {
  return (
    <Pressable accessibilityRole="button" {...rest} style={({ pressed }) => [style, pressed ? { opacity: 0.5 } : null]}>
      {children}
    </Pressable>
  );
}

/**
 * Takes focus the moment it's on screen (for the code field, straight over from the phone field, so the number
 * pad never drops). Mid-transition the field can refuse focus for a frame or two, so it keeps asking briefly.
 */
export function useFocusOnArrival(field: React.RefObject<TextField | null>) {
  useEffect(() => {
    let tries = 12;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const take = () => {
      const input = field.current;
      if (!input || input.isFocused()) return;
      input.focus();
      if (tries > 0) {
        tries -= 1;
        timer = setTimeout(take, 50);
      }
    };
    take();
    return () => clearTimeout(timer);
  }, [field]);
}

/** SF Symbols' `pencil`, which Android doesn't have: the same slanted outline, drawn at the size it is set at */
export function PencilGlyph({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 10 10">
      <Path
        d="M6.95 1.35a.95.95 0 0 1 1.34 0l.36.36a.95.95 0 0 1 0 1.34L3.6 8.1l-2.25.55.55-2.25ZM6.2 2.1l1.7 1.7"
        fill="none"
        stroke={color}
        strokeWidth={0.95}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** SF Symbols' `arrow.clockwise`, which Android doesn't have: three quarters of a ring ending in an arrowhead */
export function ClockwiseGlyph({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 10 10">
      <Path
        d="M8.5 5.4A3.5 3.5 0 1 1 5 1.9h1.7M5.2.3l1.6 1.6-1.6 1.6"
        fill="none"
        stroke={color}
        strokeWidth={0.95}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
