import React, { useEffect, useRef } from 'react';
import { TextStyle } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';

import { animate, ImageName, Img, Motion } from '../ds';
import { FigmaFont, ownLine } from '../onboarding/chat/type';

// What the chat window's files share: a value that follows its target with a motion (SwiftUI state changed inside
// `withAnimation`), the SF Symbols the chat uses, drawn, and its faces as the iOS sources name them.

/**
 * A value that follows `target` with `motion` whenever the target changes (SwiftUI's `.animation(_, value:)`, or
 * a state changed under `withAnimation`). The motion is read when the target changes, so one target can be gone
 * to one way and left another. It starts at its target, unanimated.
 */
export function useFollow(target: number, motion: Motion): SharedValue<number> {
  const value = useSharedValue(target);
  const latest = useRef(motion);
  latest.current = motion;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    animate(value, target, latest.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return value;
}

/** A face at a size on its own line, as iOS sets `Text(...).font(FigmaFont.x(size))` with no line height given */
export function figma(face: 'walsheim' | 'walsheimMedium', size: number, color: string, extraLine = 0): TextStyle {
  return {
    fontFamily: FigmaFont[face], fontSize: size, color, includeFontPadding: false,
    lineHeight: ownLine(face, size) + extraLine,
  };
}

/** One of the four marks at the field's trailing end, shown at full size or shrunk to 0.6 and gone */
export function ShownMark({ name, shown, motion, size, frame }: {
  name: ImageName; shown: boolean; motion: Motion; size: number; frame: number;
}) {
  const on = useFollow(shown ? 1 : 0, motion);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, on.value)),
    transform: [{ scale: 0.6 + 0.4 * on.value }],
  }));
  const at = (frame - size) / 2;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: at, top: at, width: size, height: size }, style]}>
      <Img name={name} />
    </Animated.View>
  );
}

// MARK: SF Symbols, drawn

/** `xmark` at a point size, semibold: its two strokes a little heavier than the medium one elsewhere in the app */
export function XMarkGlyph({ pointSize, color }: { pointSize: number; color: string }) {
  const across = pointSize * 0.74;
  const line = pointSize * 0.13;
  const inset = line / 2;
  return (
    <Svg width={across} height={across} viewBox={`0 0 ${across} ${across}`}>
      <Line x1={inset} y1={inset} x2={across - inset} y2={across - inset} stroke={color} strokeWidth={line} strokeLinecap="round" />
      <Line x1={across - inset} y1={inset} x2={inset} y2={across - inset} stroke={color} strokeWidth={line} strokeLinecap="round" />
    </Svg>
  );
}

/** `arrow.up.right` at a point size, semibold: a stroke from the foot's leading corner to the top's trailing one, and its head */
export function ArrowUpRightGlyph({ pointSize, color }: { pointSize: number; color: string }) {
  const across = pointSize * 0.78;
  const line = pointSize * 0.13;
  const inset = line / 2;
  const head = across * 0.62;
  return (
    <Svg width={across} height={across} viewBox={`0 0 ${across} ${across}`}>
      <Path
        d={`M ${inset} ${across - inset} L ${across - inset} ${inset} M ${across - head} ${inset} L ${across - inset} ${inset} L ${across - inset} ${head}`}
        stroke={color}
        strokeWidth={line}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

/** `arrowshape.turn.up.left.fill` at a point size: a head pointing to the leading side, its tail curving down behind it */
export function ReplyArrowGlyph({ pointSize, color }: { pointSize: number; color: string }) {
  const width = pointSize * 1.18;
  const height = pointSize * 0.98;
  return (
    <Svg width={width} height={height} viewBox="0 0 18 15">
      <Path
        d="M 7.6 0.9 C 7.6 0.25 6.9 -0.05 6.4 0.4 L 0.45 5.6 C 0.05 5.95 0.05 6.55 0.45 6.9 L 6.4 12.1 C 6.9 12.55 7.6 12.25 7.6 11.6 L 7.6 8.75 C 11.9 8.75 14.6 10.1 16.6 13.9 C 16.85 14.35 17.55 14.25 17.5 13.7 C 17 7.7 13.6 4 7.6 3.75 Z"
        fill={color}
      />
    </Svg>
  );
}
