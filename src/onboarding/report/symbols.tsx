import React from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

// The iOS sources draw these with SF Symbols, which Android doesn't have: each is redrawn here to the size and
// weight the symbol comes out at, as near as a hand-drawn path gets.

/** `xmark`, at `.system(size: 13, weight: .semibold)` */
export function XMark({ color }: { color: string }) {
  return (
    <Svg width={11} height={11} viewBox="0 0 11 11">
      <Path d="M1.2 1.2 L9.8 9.8 M9.8 1.2 L1.2 9.8" stroke={color} strokeWidth={1.9} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/** `hand.thumbsup.fill`, or `hand.thumbsdown.fill` when `down`, at the symbol's point size */
export function Thumb({ size, color, down = false }: { size: number; color: string; down?: boolean }) {
  // the symbol stands about a fifth wider than its point size
  const side = size * 1.2;
  return (
    <Svg width={side} height={side} viewBox="0 0 24 24" style={down ? { transform: [{ scaleY: -1 }] } : undefined}>
      <Path
        fill={color}
        d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"
      />
    </Svg>
  );
}

/** `chart.bar`, at `.system(size: 17)`: three columns in outline, each taller than the last */
export function ChartBar({ color }: { color: string }) {
  return (
    <Svg width={21} height={17} viewBox="0 0 21 17">
      <Rect x={0.75} y={8.75} width={4.5} height={7.5} rx={1.2} stroke={color} strokeWidth={1.5} fill="none" />
      <Rect x={8.25} y={4.75} width={4.5} height={11.5} rx={1.2} stroke={color} strokeWidth={1.5} fill="none" />
      <Rect x={15.75} y={0.75} width={4.5} height={15.5} rx={1.2} stroke={color} strokeWidth={1.5} fill="none" />
    </Svg>
  );
}
