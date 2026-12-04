import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

// The SF Symbols the homepage's search uses, which Android doesn't have, hand-drawn at the size they are set at
// (a symbol's point size is about the height of its capital letters; these are drawn in a box that size and a
// little more).

type GlyphProps = { size: number; color: string };

/** SF Symbols' `magnifyingglass`: a ring with a handle down to the right */
export function MagnifierGlyph({ size, color }: GlyphProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Circle cx={8.4} cy={8.4} r={6.1} stroke={color} strokeWidth={2.1} fill="none" />
      <Path d="M12.9 12.9 18 18" stroke={color} strokeWidth={2.3} strokeLinecap="round" />
    </Svg>
  );
}

/** SF Symbols' `xmark.circle.fill`: a filled round with the cross cut out of it */
export function XMarkCircleFillGlyph({ size, color }: GlyphProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Path
        fillRule="evenodd"
        fill={color}
        d="M10 1a9 9 0 1 1 0 18a9 9 0 1 1 0-18ZM6.9 5.8 5.8 6.9 8.9 10l-3.1 3.1 1.1 1.1 3.1-3.1 3.1 3.1 1.1-1.1-3.1-3.1 3.1-3.1-1.1-1.1-3.1 3.1Z"
      />
    </Svg>
  );
}

/** SF Symbols' `chart.line.uptrend.xyaxis`: two axes and a line climbing between them */
export function ChartUptrendGlyph({ size, color }: GlyphProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Path d="M2.5 2.5v15h15" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M5.5 13.5 9 9.5l2.6 2.4 5.4-6" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** SF Symbols' `bubble.left`: a speech bubble with its tail at the lower leading corner */
export function BubbleGlyph({ size, color }: GlyphProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Path
        d="M10 2.6c4.6 0 8 2.8 8 6.4s-3.4 6.4-8 6.4c-.9 0-1.8-.1-2.6-.4L3.2 17.2l.9-3.4C2.8 12.6 2 11 2 9c0-3.6 3.4-6.4 8-6.4Z"
        stroke={color}
        strokeWidth={1.7}
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

/** SF Symbols' `calendar`: a rounded page with a band across its top and two rings */
export function CalendarGlyph({ size, color }: GlyphProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Rect x={2.3} y={3.6} width={15.4} height={14} rx={3} stroke={color} strokeWidth={1.7} fill="none" />
      <Path d="M2.8 7.8h14.4" stroke={color} strokeWidth={1.7} />
      <Path d="M6.3 1.8v3.4M13.7 1.8v3.4" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

/** SF Symbols' `shield`: a shield's outline, flat on top and pointed below */
export function ShieldGlyph({ size, color }: GlyphProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Path
        d="M10 1.8 3.4 4.3v5.2c0 4 2.8 7.2 6.6 8.7 3.8-1.5 6.6-4.7 6.6-8.7V4.3L10 1.8Z"
        stroke={color}
        strokeWidth={1.7}
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

// The marks of the Explore tab's rows (`AppExplore.tsx`), SF Symbols at 15 pt, medium weight

/** SF Symbols' `building.columns`: a pediment over four columns on a step */
export function BuildingColumnsGlyph({ size, color }: GlyphProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Path d="M10 2 2.6 6.2h14.8L10 2Z" stroke={color} strokeWidth={1.8} strokeLinejoin="round" fill="none" />
      <Path d="M4.6 8.6v6.2M8.2 8.6v6.2M11.8 8.6v6.2M15.4 8.6v6.2M2.6 17.6h14.8" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

/** SF Symbols' `circle.lefthalf.filled`: a ring whose leading half is filled */
export function CircleLeftHalfFilledGlyph({ size, color }: GlyphProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Circle cx={10} cy={10} r={7.6} stroke={color} strokeWidth={1.8} fill="none" />
      <Path d="M10 2.4a7.6 7.6 0 0 0 0 15.2Z" fill={color} />
    </Svg>
  );
}

/** SF Symbols' `list.number`: three lines, each after a small figure */
export function ListNumberGlyph({ size, color }: GlyphProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Path d="M8 4.6h9.4M8 10h9.4M8 15.4h9.4" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      {/* 1, 2, 3, drawn small before the lines */}
      <Path d="M2.6 3.4 3.8 2.6v4M2.4 8.4c.3-.6.9-.9 1.5-.8.7.1 1.1.7.9 1.4-.2.6-2.4 2.4-2.4 2.4h2.6" stroke={color} strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M2.5 13.4h2.2l-1.3 1.5c.9 0 1.5.4 1.5 1.1s-.6 1.2-1.4 1.2c-.5 0-.9-.2-1.1-.5" stroke={color} strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** SF Symbols' `safari`: a ring with a compass needle across it */
export function SafariGlyph({ size, color }: GlyphProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Circle cx={10} cy={10} r={7.6} stroke={color} strokeWidth={1.8} fill="none" />
      <Path d="M13.4 6.6 11.1 11.1 6.6 13.4 8.9 8.9Z" stroke={color} strokeWidth={1.3} strokeLinejoin="round" fill="none" />
      <Path d="M13.4 6.6 11.1 11.1 8.9 8.9Z" fill={color} />
    </Svg>
  );
}

/** SF Symbols' `hourglass`: two bulbs between a top and a foot */
export function HourglassGlyph({ size, color }: GlyphProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Path d="M4.6 2.4h10.8M4.6 17.6h10.8" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M6 2.6c0 3.4 1.6 5.4 4 7.4 2.4-2 4-4 4-7.4M6 17.4c0-3.4 1.6-5.4 4-7.4 2.4 2 4 4 4 7.4" stroke={color} strokeWidth={1.8} strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** SF Symbols' `chevron.right`, semibold, drawn in its own box (`width` × `height`, the frame's 8 × 13 or 7 × 11) */
export function ChevronRightGlyph({ width, height, color }: { width: number; height: number; color: string }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 8 13">
      <Path d="M1.6 1.4 6.4 6.5 1.6 11.6" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
