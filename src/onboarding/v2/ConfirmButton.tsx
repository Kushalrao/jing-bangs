import React, { useEffect } from 'react';
import { Text } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { animate, easeInOut, Fonts, PressScale, shadow } from '../../ds';

export type ConfirmButtonProps = {
  title?: string;
  enabled?: boolean;
  onPress: () => void;
};

/** Continue (973:17053): 344 × 49, the label centred */
export function ConfirmButton({ title = 'Continue', enabled = true, onPress }: ConfirmButtonProps) {
  const opacity = useSharedValue(enabled ? 1 : 0.3);
  useEffect(() => {
    animate(opacity, enabled ? 1 : 0.3, easeInOut(0.3));
  }, [enabled, opacity]);
  const dimmed = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View style={dimmed}>
      <PressScale
        onPress={onPress}
        disabled={!enabled}
        accessibilityLabel={title}
        style={[
          { width: 344, height: 49, borderRadius: 24.5, backgroundColor: '#1F1513', alignItems: 'center', justifyContent: 'center' },
          // 0 4 100 at 5% (Shadow/1, drawn without its spread, as on iOS)
          shadow(0.05, 100, 4),
        ]}
      >
        <Text
          allowFontScaling={false}
          style={{ fontFamily: Fonts.walsheimMedium, fontSize: 17, color: '#FFFFFF', includeFontPadding: false, transform: [{ translateX: 0.5 }] }}
        >
          {title}
        </Text>
      </PressScale>
    </Animated.View>
  );
}
