import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { At, ColorScale, DsText, GapText, Haptics, Img, PressScale, hex, shadow } from '../../ds';
import { IdentityCard } from './IdentityCard';
import { PlainButton, SLACK, walsheim, walsheimMedium } from './parts';

/** "Edit details" (952:11169), 96 × 31: an outlined chip with a pencil */
function EditDetailsButton() {
  return (
    <PressScale
      onPress={() => Haptics.tap()}
      style={{
        width: 96,
        height: 31,
        borderRadius: 15.5,
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: ColorScale.borderDefault,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        // Inside the 1pt border, which iOS draws over the chip rather than around its label
        paddingLeft: 9 - 1,
        paddingRight: 9 - 1,
      }}
    >
      <Text allowFontScaling={false} style={walsheim(13, hex(0x212121, 0.93))}>Edit details</Text>
      <Img name="EditPencil" />
    </PressScale>
  );
}

/** "Gender" over its field (1114:16004), 330 × 91: the field opens the choices and then shows the one picked */
function GenderField({ gender, onOpen }: { gender: string | null; onOpen: () => void }) {
  return (
    <View style={{ gap: 13 }}>
      <Text allowFontScaling={false} style={[walsheimMedium(17, ColorScale.contentPrimary, 23), { height: 23 }]}>
        Gender
      </Text>
      <PlainButton
        onPress={() => {
          Haptics.tap();
          onOpen();
        }}
        accessibilityLabel="Gender"
        accessibilityValue={{ text: gender ?? 'Select your gender' }}
        style={{
          width: 330,
          height: 55,
          borderRadius: 15,
          borderCurve: 'continuous',
          borderWidth: 1,
          borderColor: ColorScale.borderDefault,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingLeft: 15 - 1,
          paddingRight: 13 - 1,
        }}
      >
        <Text allowFontScaling={false} style={walsheim(15, ColorScale.contentPrimary)}>
          {gender ?? 'Select your gender'}
        </Text>
        <Img name="GenderChevron" />
      </PlainButton>
    </View>
  );
}

/** The choices (952:11175), 364 × 237: three rows in an outlined box, the one picked ticked */
export function GenderSheet({ gender, onPick }: { gender: string | null; onPick: (option: string) => void }) {
  return (
    // Gap: Shadow/3 (0 2 85 +7 at 11%); iOS draws it without the spread, and so does this
    <View style={[{ width: 364, height: 237, borderRadius: 23, borderCurve: 'continuous' }, shadow(0.11, 84, 2)]}>
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: '#FFFFFF', borderRadius: 23, borderCurve: 'continuous', overflow: 'hidden' },
        ]}
      >
        <At x={17} y={17}>
          <Text allowFontScaling={false} style={[walsheimMedium(17, ColorScale.contentPrimary, 23), { height: 23 }]}>
            Select your gender
          </Text>
        </At>
        <At x={17} y={55} style={{ width: 330, height: 165, borderRadius: 15, borderCurve: 'continuous', overflow: 'hidden' }}>
          {['Female', 'Male', 'Other'].map((option, index) => (
            <React.Fragment key={option}>
              <PlainButton
                onPress={() => {
                  Haptics.tap();
                  onPick(option);
                }}
                accessibilityState={{ selected: gender === option }}
                style={{
                  position: 'absolute',
                  left: 0,
                  top: index * 55,
                  width: 330,
                  height: 55,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingLeft: 15,
                  paddingRight: 13,
                }}
              >
                <Text allowFontScaling={false} style={walsheim(15, ColorScale.contentPrimary)}>{option}</Text>
                {gender === option ? <Img name="GenderCheck" /> : null}
              </PlainButton>
              {index < 2 ? (
                // Gap: Figma #C2C2C2 at 33%, unbound
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: (index + 1) * 55 - 0.5,
                    width: 330,
                    height: 1,
                    backgroundColor: hex(0xc2c2c2, 0.33),
                  }}
                />
              ) : null}
            </React.Fragment>
          ))}
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { borderRadius: 15, borderCurve: 'continuous', borderWidth: 1, borderColor: hex(0xc2c2c2, 0.33) },
            ]}
          />
        </At>
      </View>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: 23, borderCurve: 'continuous', borderWidth: 0.7, borderColor: ColorScale.borderSubtle },
        ]}
      />
    </View>
  );
}

export type KycCardProps = {
  /** When the sphere card landed (as `Date.now()`); its reveal runs from here */
  start: number;
  /** The sphere card has turned into the PAN card */
  revealed: boolean;
  /** The same, 0 to 1, as the rest of the card comes in around the PAN card */
  grown: SharedValue<number>;
  /** The gender picked, and what opens its choices */
  gender: string | null;
  onOpenGender: () => void;
};

/**
 * KYC card (679:23697 → 679:23799), 364 × 512 growing to 364 × 612.
 *
 * "Confirm kyc" over a rule, the heading, and the box the sphere turns in. Once the PAN card is found the heading
 * changes, "Personal details" and "Edit details" come in over the box and "Gender" under it, and the card grows to fit.
 */
export function KycCard({ start, revealed, grown, gender, onOpenGender }: KycCardProps) {
  const frame = useAnimatedStyle(() => ({ height: 512 + 100 * grown.value }));
  // Gap: Shadow/1 (0 4 100 +12 at 5%) then Shadow/2 (0 4 97 +7 at 7%); iOS draws them without the spread, and so
  // does this
  const lift = useAnimatedStyle(() => ({ opacity: (0.05 + 0.02 * grown.value) / 0.07 }));
  const before = useAnimatedStyle(() => ({ opacity: 1 - grown.value }));
  const after = useAnimatedStyle(() => ({ opacity: grown.value }));

  return (
    <Animated.View style={[{ width: 364 }, frame]}>
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: 27, borderCurve: 'continuous' }, shadow(0.07, 100, 4), lift]}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: '#FFFFFF', borderRadius: 27, borderCurve: 'continuous', overflow: 'hidden' },
        ]}
      >
        <At x={17} y={16}>
          <Img name="OnboardingKycCard" />
        </At>
        {/* Gap: Md 19/29 in black has no text style */}
        <At x={53} y={12}>
          <GapText family="walsheim" medium size={19} lineHeight={29} color="#000000">Confirm kyc</GapText>
        </At>

        {/* Gap: Figma black 57%, 1 pt, no token */}
        <At x={18} y={52}>
          <View style={{ width: 328, height: 1, backgroundColor: 'rgba(0,0,0,0.57)' }} />
        </At>

        {/* Gap: Reckless Medium 45/49 in #33302D; H1 is Regular and the colour is unbound. Broken as in the frame:
            left alone, iOS evens the two lines out */}
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 17, top: 76 }, before]}>
          <GapText family="reckless" medium size={45} lineHeight={49} color={hex(0x33302d)} style={{ width: 318 + SLACK }}>
            {'Verify your pan\ndetails'}
          </GapText>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 17, top: 76 }, after]}>
          <GapText family="reckless" medium size={45} lineHeight={49} color={hex(0x33302d)} style={{ width: 318 + SLACK }}>
            {'Confirm your\ndetails'}
          </GapText>
        </Animated.View>

        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 17, top: 199 }, after]}>
          <DsText variant="h4">Personal details</DsText>
        </Animated.View>

        {/* 802:5818 / 802:5673: the earlier 364 × 255 card, drawn at 330 wide */}
        <At x={17} y={245}>
          <IdentityCard start={start} revealed={revealed} />
        </At>

        {/* 952:11169: beside "Personal details" */}
        <Animated.View
          pointerEvents={revealed ? 'box-none' : 'none'}
          style={[{ position: 'absolute', left: 249, top: 195 }, after]}
        >
          <EditDetailsButton />
        </Animated.View>

        {/* 1114:16004: under the PAN card */}
        <Animated.View
          pointerEvents={revealed ? 'box-none' : 'none'}
          style={[{ position: 'absolute', left: 17, top: 498 }, after]}
        >
          <GenderField gender={gender} onOpen={onOpenGender} />
        </Animated.View>
      </View>
    </Animated.View>
  );
}
