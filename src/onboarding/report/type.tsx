import React from 'react';
import { StyleProp, Text, TextProps, TextStyle } from 'react-native';

import { Fonts } from '../../ds';

/** The iOS sources' `FigmaFont`: `walsheim`, `walsheimMedium`, `reckless` (its Medium) and `recklessRegular` */
export type Face = 'walsheim' | 'walsheimMedium' | 'reckless' | 'recklessRegular';

const FAMILY: Record<Face, string> = {
  walsheim: Fonts.walsheimRegular,
  walsheimMedium: Fonts.walsheimMedium,
  reckless: Fonts.recklessMedium,
  recklessRegular: Fonts.recklessRegular,
};

/**
 * How tall each face sets a line by itself, as a share of its size (the fonts' own ascent and descent; neither
 * has a line gap). SwiftUI lays its text out from these, so they're needed to put a line where it puts it.
 */
const NATURAL: Record<Face, number> = { walsheim: 1.145, walsheimMedium: 1.145, reckless: 1.095, recklessRegular: 1.095 };

type Common = Omit<TextProps, 'style'> & {
  face: Face;
  size: number;
  color: string;
  /** SwiftUI's `.tracking`, points */
  tracking?: number;
  width?: number;
  align?: TextStyle['textAlign'];
  /** Layout only */
  style?: StyleProp<TextStyle>;
  children: React.ReactNode;
};

/**
 * Text that runs to more than one line, as SwiftUI sets it with `.lineSpacing(leading - size * 1.2)`: the space
 * goes between the lines only, none of it over the first or under the last. React Native's line height puts
 * half of it at either end, so that much is taken back off the top and the bottom.
 */
export function Para({ face, size, leading, color, tracking, width, align, style, children, ...rest }: Common & {
  /** The line height the frame asks for; left out, the lines are as the face sets them */
  leading?: number;
}) {
  // SwiftUI ignores a line spacing below zero
  const spacing = leading === undefined ? 0 : Math.max(0, leading - size * 1.2);
  return (
    <Text
      allowFontScaling={false}
      {...rest}
      style={[
        {
          fontFamily: FAMILY[face],
          fontSize: size,
          lineHeight: NATURAL[face] * size + spacing,
          marginVertical: -spacing / 2,
          letterSpacing: tracking,
          color,
          width,
          textAlign: align,
          includeFontPadding: false,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/**
 * One line of text in a frame of a set height, where SwiftUI centres it (`.frame(height:)`). A frame shorter
 * than the line (display type set closer than the face sets it) is kept as the frame, the line running over it
 * equally above and below.
 */
export function Line({ face, size, height, color, tracking, width, align, style, children, ...rest }: Common & { height: number }) {
  const natural = NATURAL[face] * size;
  const lineHeight = Math.max(height, Math.ceil(natural));
  return (
    <Text
      allowFontScaling={false}
      numberOfLines={1}
      {...rest}
      style={[
        {
          fontFamily: FAMILY[face],
          fontSize: size,
          lineHeight,
          marginVertical: (height - lineHeight) / 2,
          letterSpacing: tracking,
          color,
          width,
          textAlign: align,
          includeFontPadding: false,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
