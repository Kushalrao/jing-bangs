import React from 'react';
import { Image, ImageStyle, Pressable, PressableProps, StyleProp, View, ViewProps, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { images, ImageName } from '../assets/images';
import { springConfig } from './motion';

export type AtProps = ViewProps & { x: number; y: number };

/**
 * Places what's inside with its top left corner at (x, y) in its parent, as the iOS sources' `.at(x, y)` does
 * inside a top-leading ZStack. It takes no room itself and lets touches through to what's around it.
 */
export function At({ x, y, style, pointerEvents = 'box-none', ...rest }: AtProps) {
  return <View pointerEvents={pointerEvents} {...rest} style={[{ position: 'absolute', left: x, top: y }, style]} />;
}

export type ImgProps = {
  name: ImageName;
  /** Drawn at this size; left out, at the drawing's own */
  width?: number;
  height?: number;
  style?: StyleProp<ImageStyle>;
  /** What it is, for a screen reader. Left out, it is decoration. */
  label?: string;
};

/** A picture from the asset catalog, at its own size unless told otherwise (SwiftUI's `Image("Name")`) */
export function Img({ name, width, height, style, label }: ImgProps) {
  const asset = images[name];
  return (
    <Image
      source={asset.source}
      fadeDuration={0}
      accessible={!!label}
      accessibilityLabel={label}
      importantForAccessibility={label ? 'yes' : 'no'}
      style={[{ width: width ?? asset.width, height: height ?? asset.height }, style]}
    />
  );
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const PRESS = springConfig(0.3, 0.7);

export type PressScaleProps = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; children: React.ReactNode };

/** A button that shrinks slightly while pressed (the iOS sources' `PressScaleStyle`) */
export function PressScale({ style, children, onPressIn, onPressOut, ...rest }: PressScaleProps) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      onPressIn={(event) => {
        scale.value = withSpring(0.95, PRESS);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        scale.value = withSpring(1, PRESS);
        onPressOut?.(event);
      }}
      style={[style, animated]}
    >
      {children}
    </AnimatedPressable>
  );
}

/**
 * How far the things at the foot of a page (a bar of tabs, the advisor's pill, a foot bar) sit above where the frames
 * put them. The frames are drawn over iOS's home indicator, 34 tall, which the bar of tabs overlaps. A device with no
 * more than that at its foot (iOS, Android's gesture bar) keeps the frames' places. Android's three buttons are a bar
 * that takes touches and hides what is under it, so over one the foot is lifted to sit 9 above it, the gap the pill
 * keeps over the bar of tabs: 21 from the foot of the screen becomes the buttons' height plus 9.
 */
export const footLift = (insetsBottom: number) => (insetsBottom > 34 ? insetsBottom + 9 - 21 : 0);
