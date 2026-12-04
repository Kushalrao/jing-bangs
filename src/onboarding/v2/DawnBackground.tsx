import { Blur, Canvas, Fill, Group, LinearGradient, Mask, Oval, Rect, vec } from '@shopify/react-native-skia';
import React from 'react';
import { StyleSheet } from 'react-native';
import { SharedValue, useDerivedValue } from 'react-native-reanimated';

/** How deep the rising edge's feather is */
const FLOW_EDGE = 220;

export type DawnBackgroundProps = {
  width: number;
  height: number;
  /**
   * How far up the ground has flowed, 0 to 1. It is opaque from the bottom up to the rising edge, feathered so
   * the ground seeps in rather than wipes. Left out, the whole of it is there.
   */
  flow?: SharedValue<number>;
};

/**
 * The ground the advisor screens share (1027:11565): near white, with three pale shapes blurred right out behind
 * it, a green-yellow down the middle, a grey-green low on the right and a grey high on the right. They are laid
 * out on the frame's 390 × 844, centred across the screen.
 */
export function DawnBackground({ width, height, flow }: DawnBackgroundProps) {
  const side = (width - 390) / 2;
  const travel = height + FLOW_EDGE;
  const edge = useDerivedValue(() => [{ translateY: height - (flow ? flow.value : 1) * travel }]);

  const ground = (
    <Group>
      <Fill color="#FCFCFC" />
      <Group transform={[{ translateX: side }]}>
        <Blur blur={72} />
        <Oval x={97} y={118} width={165} height={378} color="#F0F6DF" />
        {/* 119.377 × 273.036, turned -86.94° about its middle, in a 279.025 × 133.796 frame at 166.38, 486.38 */}
        <Group origin={vec(166.38 + 279.025 / 2, 486.38 + 133.796 / 2)} transform={[{ rotate: (-86.94 * Math.PI) / 180 }]}>
          <Oval
            x={166.38 + 279.025 / 2 - 119.377 / 2}
            y={486.38 + 133.796 / 2 - 273.036 / 2}
            width={119.377}
            height={273.036}
            color="#D8E0DB"
          />
        </Group>
        {/* 359.537 × 446, turned -3.73°, in a 387.814 × 468.464 frame at 171, -19 */}
        <Group origin={vec(171 + 387.814 / 2, -19 + 468.464 / 2)} transform={[{ rotate: (-3.73 * Math.PI) / 180 }]}>
          <Oval
            x={171 + 387.814 / 2 - 359.537 / 2}
            y={-19 + 468.464 / 2 - 446 / 2}
            width={359.537}
            height={446}
            color="#F0F0F0"
          />
        </Group>
      </Group>
      <Fill color="rgba(255,255,255,0.09)" />
    </Group>
  );

  return (
    <Canvas style={[StyleSheet.absoluteFill, { width, height }]} pointerEvents="none">
      {flow ? (
        <Mask
          mask={
            <Group transform={edge}>
              <Rect x={0} y={0} width={width} height={FLOW_EDGE}>
                <LinearGradient start={vec(0, 0)} end={vec(0, FLOW_EDGE)} colors={['rgba(0,0,0,0)', 'rgba(0,0,0,1)']} />
              </Rect>
              <Rect x={0} y={FLOW_EDGE} width={width} height={height} color="black" />
            </Group>
          }
        >
          {ground}
        </Mask>
      ) : (
        ground
      )}
    </Canvas>
  );
}
