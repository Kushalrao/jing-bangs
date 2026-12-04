import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Blur, Canvas, Group, Oval, Paint, vec } from '@shopify/react-native-skia';
import Animated, { SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { ColorScale, hex } from '../../ds';

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** An ellipse of the frame's size, turned about its middle, with that middle at (x, y) */
function Blob({ x, y, width, height, turn = 0, color }: {
  x: number; y: number; width: number; height: number; turn?: number; color: string;
}) {
  return (
    <Group origin={vec(x, y)} transform={[{ rotate: radians(turn) }]}>
      <Oval x={x - width / 2} y={y - height / 2} width={width} height={height} color={color} />
    </Group>
  );
}

/**
 * Dusk gradient (17:833) fading to the pale page (31:801): four soft ellipses under a frosted white sheet.
 *
 * `side` is what's left of the screen either side of the 390-wide frame the ellipses are placed in; `base` is the
 * welcome's and the phone card's surface/base over them, 1 to 0, giving way to the blobs once the OTP card lands.
 */
export function IntroBackground({ side, base }: { side: number; base: SharedValue<number> }) {
  const surface = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, base.value)) }));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: hex(0xfcfcfc) }]}>
      <Canvas style={StyleSheet.absoluteFill}>
        <Group layer={<Paint><Blur blur={72} /></Paint>} transform={[{ translateX: side }]}>
          <Blob x={97 + 82.5} y={118 + 189} width={165} height={378} color={hex(0xf6f5df)} />
          <Blob x={146.5} y={625.9} width={119.377} height={273.036} turn={-86.94} color={hex(0xbbc5b0)} />
          <Blob x={364.9} y={215.2} width={359.537} height={446} turn={-3.73} color={hex(0xf0f0f0)} />
          <Blob x={268.9} y={513.2} width={359.537} height={446} turn={-3.73} color={hex(0xf0f0f0)} />
        </Group>
      </Canvas>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.87)' }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: ColorScale.surfaceBase }, surface]} />
    </View>
  );
}
