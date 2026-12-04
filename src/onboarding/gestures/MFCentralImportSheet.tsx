import React from 'react';
import { Pressable, View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle, useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { At, Haptics, hex, ImageName, Img, PressScale, shadow } from '../../ds';
import { FigmaText, walsheimLead } from './FigmaText';
import { KeyHorizontal } from './Glyphs';

const HEIGHT = 740;

const POINTS = [
  'MFCentral is SEBI and AMFI-regulated platform',
  'Secure import with one time password sent on your registered mobile number',
];

export type MFCentralImportSheetProps = {
  onContinue: () => void;
  onUpload: () => void;
  onClose: () => void;
};

/**
 * "We will import mutual funds via MFCentral" (952:13599), 368 × 740: "Personal Advisory" and a close over a rule,
 * the fund houses' tiles, the heading, two reassurances in a box, "Lets connect", and the way round it
 */
export function MFCentralImportSheet({ onContinue, onUpload, onClose }: MFCentralImportSheetProps) {
  return (
    <View
      // The whole of it is the sheet: a tap on it isn't one behind it
      onStartShouldSetResponder={() => true}
      style={[
        { width: 368, height: HEIGHT, borderRadius: 27, backgroundColor: '#FFFFFF' },
        // 0 4 130 +15 at 9%; drawn without the spread, as SwiftUI draws it
        shadow(0.09, 130, 4),
      ]}
    >
      <View style={{ width: 368, height: HEIGHT, borderRadius: 27, overflow: 'hidden' }}>
        <At x={20} y={11} style={{ height: 29, flexDirection: 'row', alignItems: 'center' }}>
          <View importantForAccessibility="no-hide-descendants">
            <KeyHorizontal color="#000000" />
          </View>
          <FigmaText face="walsheimMedium" size={19} color="#000000" style={{ marginLeft: 11 }}>Personal Advisory</FigmaText>
        </At>

        <At x={322 - 8} y={12 - 8}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={() => {
              Haptics.tap();
              onClose();
            }}
            style={{ padding: 8 }}
          >
            {/* The frame's own cross, which is the symbol the iOS sources set at 17 in its 27 */}
            <Img name="ReportClose" width={27} height={27} />
          </Pressable>
        </At>

        <At x={9} y={48} style={{ width: 350, height: 1, backgroundColor: 'rgba(0,0,0,0.57)' }} />

        {/* The same tiles the import shows next, 50 lower here */}
        <At x={0} y={50}>
          <MFHouseTiles />
        </At>

        <At x={13} y={283 - walsheimLead(33, 41)}>
          <FigmaText
            face="walsheimMedium"
            size={33}
            lineHeight={41}
            color="rgba(0,0,0,0.93)"
            accessibilityLabel="We will import mutual funds via MFCentral"
            style={{ width: 342, textAlign: 'center' }}
          >
            {'We will import mutual\nfunds via MFCentral'}
          </FigmaText>
        </At>

        <At x={19} y={404}>
          <Points />
        </At>

        <At x={23} y={616}>
          <PressScale
            onPress={() => {
              Haptics.tap();
              onContinue();
            }}
            style={[
              { width: 322, height: 49, borderRadius: 24.5, backgroundColor: hex(0x1f1513), alignItems: 'center', justifyContent: 'center' },
              shadow(0.05, 100, 4),
            ]}
          >
            <FigmaText face="walsheimMedium" size={17} color="#FFFFFF">Lets connect</FigmaText>
          </PressScale>
        </At>

        <At x={0.5} y={682} style={{ width: 368, alignItems: 'center' }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              Haptics.tap();
              onUpload();
            }}
            style={{ height: 41, paddingVertical: 10, flexDirection: 'row', alignItems: 'center' }}
          >
            <FigmaText face="walsheim" size={15} color="rgba(0,0,0,0.7)">I will upload myself</FigmaText>
            <Img name="ImportChevron" width={21} height={21} style={{ marginLeft: 1, opacity: 0.7 }} />
          </Pressable>
        </At>
      </View>
    </View>
  );
}

/** 952:13741: 330 × 175, the regulator's line over the one-time password's, a rule between */
function Points() {
  return (
    <View style={{ width: 330, height: 175, borderRadius: 15, overflow: 'hidden' }}>
      <At x={14} y={17} importantForAccessibility="no-hide-descendants">
        {/* The frame's shield, which the iOS sources set as a symbol in the same blue (2F80ED) */}
        <Img name="MFShield" width={25} height={25} />
      </At>
      <At x={50} y={14}><Point>{POINTS[0]}</Point></At>

      <At x={0} y={74} style={{ width: 329, height: 1, backgroundColor: hex(0xebebeb) }} />

      {/* 952:13755: five green dots, the shape of a code being keyed in */}
      <At x={14} y={93} style={{ width: 25, height: 25 }} importantForAccessibility="no-hide-descendants">
        {[[3, 2], [3, 10], [10, 18], [17, 2], [17, 10]].map(([x, y], index) => (
          <At key={index} x={x} y={y} style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: hex(0x19d522) }} />
        ))}
      </At>
      <At x={50} y={90}><Point>{POINTS[1]}</Point></At>

      <View
        pointerEvents="none"
        style={{
          position: 'absolute', left: 0, top: 0, right: 0, bottom: 0,
          borderRadius: 15, borderWidth: 1, borderColor: hex(0xc2c2c2, 0.33),
        }}
      />
    </View>
  );
}

function Point({ children }: { children: string }) {
  return (
    <FigmaText
      face="walsheim"
      size={17}
      lineHeight={23}
      color="rgba(0,0,0,0.61)"
      style={{ width: 258, marginTop: -walsheimLead(17, 23) }}
    >
      {children}
    </FigmaText>
  );
}

/** Each house's tile: its mark, where its centre sits across the card, and its top */
const HOUSES: [logo: ImageName, centre: number, top: number][] = [
  // The fund houses themselves: HDFC, PPFAS, ICICI Prudential, SBI, Kotak, Axis, Quant, Nippon India, HSBC
  ['ImportFund3', 80.5, 28], ['FundPPFAS', 180.5, 21], ['ImportFund1', 264.5, 21],
  ['FDGrowthSBI', 80.5, 110], ['ImportFund4', 150.5, 86], ['ImportFund2', 220.5, 86],
  ['FundQuant', 286.5, 92], ['FundNippon', 158.5, 158], ['ImportHouseHSBC', 246.5, 158],
];
/** The cluster's middle, which they turn about */
const MIDDLE = { x: 184, y: 115 };
/** How flat the disc looks: its depth drawn at this much of its width */
const TILT = 0.62;
/** Seconds for one turn */
const PERIOD = 46.0;

/**
 * The fund houses' nine tiles (952:14376 onwards, with the houses' own logos), in a 368 × 220 band. They rest where
 * the frames scatter them and turn slowly as one, as if set on a tilted disc: round the back they shrink a little
 * and slip behind, at the front they come forward, each breathing on its own beat. The loader over the MFCentral
 * screens.
 */
export function MFHouseTiles({
  still = false,
}: {
  /** Held still (and with Reduce Motion) */
  still?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  /** Seconds since it began */
  const elapsed = useSharedValue(0);
  useFrameCallback((frame) => {
    'worklet';
    elapsed.value = frame.timeSinceFirstFrame / 1000;
  }, !(reduceMotion || still));

  return (
    <View style={{ width: 368, height: 220 }} pointerEvents="none" importantForAccessibility="no-hide-descendants">
      {HOUSES.map(([logo, centre, top], index) => (
        <HouseTile key={index} logo={logo} centre={centre} top={top} index={index} elapsed={elapsed} />
      ))}
    </View>
  );
}

/** A 51 tile (952:14376): white, hairline border, the mark 37 across inside */
function HouseTile({
  logo, centre, top, index, elapsed,
}: {
  logo: ImageName;
  centre: number;
  top: number;
  index: number;
  elapsed: SharedValue<number>;
}) {
  // On the disc: the frame's place about the middle, its depth stretched back out
  const px = centre - MIDDLE.x;
  const py = (top + 25.5 - MIDDLE.y) / TILT;

  const turning = useAnimatedStyle(() => {
    const seconds = elapsed.value;
    const turn = (seconds / PERIOD) * 2 * Math.PI;
    const x = px * Math.cos(turn) - py * Math.sin(turn);
    const depth = px * Math.sin(turn) + py * Math.cos(turn);
    // -1 at the back, 1 at the front
    const near = Math.max(-1, Math.min(1, depth / 140));
    const breath = 1 + 0.03 * Math.sin(seconds * 0.9 + index * 1.7);
    return {
      zIndex: Math.round(depth),
      transform: [{ translateX: x }, { translateY: depth * TILT }, { scale: (1 + 0.09 * near) * breath }],
    };
  });

  return (
    <Animated.View
      style={[
        {
          position: 'absolute', left: MIDDLE.x - 25.5, top: MIDDLE.y - 25.5, width: 51, height: 51,
          borderRadius: 15, backgroundColor: '#FFFFFF', overflow: 'hidden',
          alignItems: 'center', justifyContent: 'center',
        },
        turning,
      ]}
    >
      {/* Whole, whatever its shape: some marks are square, some wide */}
      <View style={{ width: 37, height: 37, borderRadius: 5, overflow: 'hidden' }}>
        <Img name={logo} width={37} height={37} style={{ resizeMode: 'contain' }} />
      </View>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute', left: 0, top: 0, right: 0, bottom: 0,
          borderRadius: 15, borderWidth: 0.7, borderColor: hex(0xebe9e8),
        }}
      />
    </Animated.View>
  );
}
