import React from 'react';
import Svg, { Circle, Line } from 'react-native-svg';

// The iOS sources draw these with SF Symbols, which Android doesn't have: each is drawn here to the symbol's
// shape and weight at the size it's used.

/** `xmark` at a point size, medium weight */
export function XMark({ pointSize, color }: { pointSize: number; color: string }) {
  const across = pointSize * 0.76;
  const line = pointSize * 0.113;
  const inset = line / 2;
  return (
    <Svg width={across} height={across} viewBox={`0 0 ${across} ${across}`}>
      <Line x1={inset} y1={inset} x2={across - inset} y2={across - inset} stroke={color} strokeWidth={line} strokeLinecap="round" />
      <Line x1={across - inset} y1={inset} x2={inset} y2={across - inset} stroke={color} strokeWidth={line} strokeLinecap="round" />
    </Svg>
  );
}

/** `key.horizontal` at 17, medium, rounded: 26 × 14, its bow to the left */
export function KeyHorizontal({ color }: { color: string }) {
  return (
    <Svg width={26} height={14} viewBox="0 0 26 14">
      <Circle cx={6.9} cy={7} r={5.4} stroke={color} strokeWidth={1.9} fill="none" />
      <Circle cx={4.9} cy={7} r={1.2} fill={color} />
      <Line x1={12.3} y1={7} x2={25} y2={7} stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Line x1={19.4} y1={7} x2={19.4} y2={10.4} stroke={color} strokeWidth={1.9} strokeLinecap="round" />
      <Line x1={23} y1={7} x2={23} y2={9.6} stroke={color} strokeWidth={1.9} strokeLinecap="round" />
    </Svg>
  );
}
