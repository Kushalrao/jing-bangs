import React from 'react';
import { Platform, StyleProp, Text, TextProps, TextStyle } from 'react-native';

import { ColorScale, ColorToken, TextStyleSpec, TypographyScale, TypographyVariant } from './tokens.generated';

/**
 * The faces the app ships (assets/fonts, linked by the expo-font plugin in app.json). Android names a font by
 * its file; iOS by its PostScript name.
 *
 * TODO(licensing): all of them are TRIAL cuts, as in the iOS prototype.
 */
const face = (android: string, ios: string) => Platform.select({ android, default: ios }) as string;

export const Fonts = {
  walsheimRegular: face('GTWalsheim-Regular', 'GTWalsheimTrial-Rg'),
  walsheimMedium: face('GTWalsheim-Medium', 'GTWalsheimTrial-Md'),
  recklessRegular: face('Reckless-Regular', 'RecklessStandardS-TRIAL-Regular'),
  recklessRegularItalic: face('Reckless-RegularItalic', 'RecklessStandardS-TRIAL-RegularItalic'),
  recklessMedium: face('Reckless-Medium', 'RecklessStandardS-TRIAL-Medium'),
  recklessMediumItalic: face('Reckless-MediumItalic', 'RecklessStandardS-TRIAL-MediumItalic'),
  recklessSemiBold: face('Reckless-SemiBold', 'RecklessStandardS-TRIAL-SemiBold'),
  recklessCondensedSemiBold: face('RecklessCondensed-SemiBold', 'RecklessCondensedS-TRIAL-SemiBold'),
  superMedium: face('GTSuperText-Medium', 'GTSuperTxtTrial-Md'),
} as const;

/** Figma family + style name -> the bundled face */
const FACES: Record<string, Record<string, string>> = {
  'Reckless Standard S-TRIAL': { Regular: Fonts.recklessRegular, Medium: Fonts.recklessMedium },
  'GT Walsheim Trial': { Rg: Fonts.walsheimRegular, Md: Fonts.walsheimMedium },
};

/** A Figma text style as a React Native one. Sizes are fixed, as the design states them. */
export function textStyle(spec: TextStyleSpec): TextStyle {
  const fontFamily = FACES[spec.family]?.[spec.weight];
  if (!fontFamily && __DEV__) console.warn(`No bundled face for ${spec.family} ${spec.weight}`);
  return {
    fontFamily,
    fontSize: spec.size,
    lineHeight: spec.lineHeight,
    // Figma letter spacing is a percent of the font size
    letterSpacing: (spec.size * spec.trackingPercent) / 100,
    includeFontPadding: false,
  };
}

type BaseProps = Omit<TextProps, 'style'> & {
  /** Layout only: width, alignment, position. Never type or colour. */
  style?: StyleProp<TextStyle>;
  align?: TextStyle['textAlign'];
};

export type DsTextProps = BaseProps & {
  children: React.ReactNode;
  /** Which text style to render; names match the Figma text styles (d1 ... n6) */
  variant: TypographyVariant;
  /** Text colour token. Defaults to contentPrimary. */
  color?: ColorToken;
};

/** Text in a design-system text style and colour token */
export function DsText({ children, variant, color = 'contentPrimary', align, style, ...rest }: DsTextProps) {
  return (
    <Text
      allowFontScaling={false}
      {...rest}
      style={[textStyle(TypographyScale[variant]), { color: ColorScale[color], textAlign: align }, style]}
    >
      {children}
    </Text>
  );
}

export type GapTextProps = BaseProps & {
  children: React.ReactNode;
  family: 'reckless' | 'walsheim';
  medium?: boolean;
  size: number;
  lineHeight: number;
  trackingPercent?: number;
  color: string;
};

/**
 * Text whose type or colour is drawn in the frame without a text style or colour token. Each use is a gap, kept
 * at the frame's exact values until it is bound in Figma (as `GapText` in the iOS prototype).
 */
export function GapText({
  children, family, medium = false, size, lineHeight, trackingPercent = 0, color, align, style, ...rest
}: GapTextProps) {
  const spec: TextStyleSpec = {
    family: family === 'reckless' ? 'Reckless Standard S-TRIAL' : 'GT Walsheim Trial',
    weight: family === 'reckless' ? (medium ? 'Medium' : 'Regular') : medium ? 'Md' : 'Rg',
    size, lineHeight, trackingPercent,
  };
  return (
    <Text allowFontScaling={false} {...rest} style={[textStyle(spec), { color, textAlign: align }, style]}>
      {children}
    </Text>
  );
}
