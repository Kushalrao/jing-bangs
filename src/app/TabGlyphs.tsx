import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

// The SF Symbols the app's bars of tabs use, drawn here to the symbol's outline at 20 pt, regular weight, in a
// 28 × 26 box as the bar sets them. Android has no SF Symbols.

type GlyphProps = { color: string };

const STROKE = 1.6;

/** `house` */
export function HouseGlyph({ color }: GlyphProps) {
  return (
    <Svg width={28} height={26} viewBox="0 0 28 26">
      <Path
        d="M5.2 11.6 L14 4.4 L22.8 11.6 M7.4 10 V20.4 Q7.4 21.6 8.6 21.6 H12 V15.8 H16 V21.6 H19.4 Q20.6 21.6 20.6 20.4 V10"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

/** `chart.pie` */
export function ChartPieGlyph({ color }: GlyphProps) {
  return (
    <Svg width={28} height={26} viewBox="0 0 28 26">
      {/* The pie, open at its top right where the slice stands out */}
      <Path
        d="M12.6 5.6 A8 8 0 1 0 20.4 14.4 H12.6 Z"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinejoin="round"
        fill="none"
      />
      <Path d="M15 3.4 A8 8 0 0 1 22.6 11 H15 Z" stroke={color} strokeWidth={STROKE} strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** `bubble.left` */
export function BubbleLeftGlyph({ color }: GlyphProps) {
  return (
    <Svg width={28} height={26} viewBox="0 0 28 26">
      <Path
        d="M14 4.6 C19.3 4.6 23 7.8 23 12 C23 16.2 19.3 19.4 14 19.4 C12.9 19.4 11.9 19.3 10.9 19 L6.4 21.4 L7.4 17.4 C5.9 16 5 14.1 5 12 C5 7.8 8.7 4.6 14 4.6 Z"
        stroke={color}
        strokeWidth={STROKE}
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

/** `person`, for where a profile has no picture */
export function PersonGlyph({ color }: GlyphProps) {
  return (
    <Svg width={28} height={26} viewBox="0 0 28 26">
      <Circle cx={14} cy={8.6} r={4} stroke={color} strokeWidth={STROKE} fill="none" />
      <Path d="M6.4 21.4 C6.4 16.8 9.8 14.6 14 14.6 C18.2 14.6 21.6 16.8 21.6 21.4 Z" stroke={color} strokeWidth={STROKE} strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** `square.grid.2x2` */
export function GridGlyph({ color }: GlyphProps) {
  return (
    <Svg width={28} height={26} viewBox="0 0 28 26">
      {[[5.6, 4.6], [15.2, 4.6], [5.6, 14.2], [15.2, 14.2]].map(([x, y]) => (
        <Path
          key={`${x}-${y}`}
          d={`M${x + 1.6} ${y} H${x + 5.6} Q${x + 7.2} ${y} ${x + 7.2} ${y + 1.6} V${y + 5.6} Q${x + 7.2} ${y + 7.2} ${x + 5.6} ${y + 7.2} H${x + 1.6} Q${x} ${y + 7.2} ${x} ${y + 5.6} V${y + 1.6} Q${x} ${y} ${x + 1.6} ${y} Z`}
          stroke={color}
          strokeWidth={STROKE}
          fill="none"
        />
      ))}
    </Svg>
  );
}

/** `sparkles`: a large four-pointed star with two small ones above it */
export function SparklesGlyph({ color }: GlyphProps) {
  const star = (cx: number, cy: number, r: number) =>
    `M${cx} ${cy - r} Q${cx + r * 0.18} ${cy - r * 0.18} ${cx + r} ${cy} Q${cx + r * 0.18} ${cy + r * 0.18} ${cx} ${cy + r} Q${cx - r * 0.18} ${cy + r * 0.18} ${cx - r} ${cy} Q${cx - r * 0.18} ${cy - r * 0.18} ${cx} ${cy - r} Z`;
  return (
    <Svg width={28} height={26} viewBox="0 0 28 26">
      <Path d={star(12.4, 14.6, 7.4)} stroke={color} strokeWidth={STROKE} strokeLinejoin="round" fill="none" />
      <Path d={star(20.6, 6.6, 3)} fill={color} />
      <Path d={star(22.4, 13.2, 1.8)} fill={color} />
    </Svg>
  );
}
