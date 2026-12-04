import React from 'react';
import { StyleProp, Text, TextProps, TextStyle } from 'react-native';

import { Fonts } from '../../ds';

/** The faces by the names the iOS sources give them (`FigmaFont`); `reckless` there is the Medium */
export const FigmaFont = {
  walsheim: Fonts.walsheimRegular,
  walsheimMedium: Fonts.walsheimMedium,
  reckless: Fonts.recklessMedium,
  recklessRegular: Fonts.recklessRegular,
} as const;
export type Face = keyof typeof FigmaFont;

/**
 * A face's own line height at a size, which is what iOS sets a line on when it's given none: the font's ascent
 * and descent (GT Walsheim 900 + 245, Reckless 883 + 212, to 1000 an em)
 */
export const ownLine = (face: Face, size: number) =>
  size * (face === 'reckless' || face === 'recklessRegular' ? 1.095 : 1.145);

export type TProps = Omit<TextProps, 'style'> & {
  face?: Face;
  size: number;
  color: string;
  /** The line's height: SwiftUI's `.frame(height:)` on one line, which centres it there. Left out, the font's own. */
  line?: number;
  /** Letter spacing in points, as SwiftUI's `.tracking` */
  tracking?: number;
  align?: TextStyle['textAlign'];
  style?: StyleProp<TextStyle>;
  children: React.ReactNode;
};

/** Text in one of the bundled faces at a fixed size: the iOS sources' `Text(...).font(FigmaFont.x(size))` */
export function T({ face = 'walsheim', size, color, line, tracking, align, style, children, ...rest }: TProps) {
  return (
    <Text
      allowFontScaling={false}
      {...rest}
      style={[
        {
          fontFamily: FigmaFont[face], fontSize: size, color, lineHeight: line, letterSpacing: tracking,
          textAlign: align, includeFontPadding: false,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
