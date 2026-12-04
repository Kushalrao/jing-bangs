import React from 'react';
import { StyleProp, Text, TextProps, TextStyle } from 'react-native';

import { Fonts } from '../../ds';

/** The faces the iOS sources name through `FigmaFont` (`reckless` is its Medium, as there) */
const FACES = {
  walsheim: Fonts.walsheimRegular,
  walsheimMedium: Fonts.walsheimMedium,
  reckless: Fonts.recklessMedium,
} as const;

export type FigmaTextProps = Omit<TextProps, 'style'> & {
  face: keyof typeof FACES;
  size: number;
  color: string;
  /** Letter spacing, points */
  tracking?: number;
  /** Left out, the face's own */
  lineHeight?: number;
  /** Layout only */
  style?: StyleProp<TextStyle>;
};

/** Text in a bundled face at a fixed size, as `Text(...).font(FigmaFont.walsheim(15))` is in the iOS sources */
export function FigmaText({ face, size, color, tracking, lineHeight, style, ...rest }: FigmaTextProps) {
  return (
    <Text
      allowFontScaling={false}
      {...rest}
      style={[
        { fontFamily: FACES[face], fontSize: size, color, letterSpacing: tracking, lineHeight, includeFontPadding: false },
        style,
      ]}
    />
  );
}

/**
 * How far a block of text set with a line height sits below where SwiftUI draws it. There, `lineSpacing` only
 * opens the lines apart and the first keeps its place; here every line, the first too, is centred in its line
 * height. GT Walsheim's own line is 1.145 of its size (900 up, 245 down).
 */
export const walsheimLead = (size: number, lineHeight: number) => (lineHeight - size * 1.145) / 2;
