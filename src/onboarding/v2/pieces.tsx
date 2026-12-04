import { Canvas, Group, LinearGradient as SkiaLinearGradient, Path, Skia, vec } from '@shopify/react-native-skia';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import {
  animate, At, ColorScale, easeIn, easeInOut, easeOut, Edge, GapText, hex, Img, ImageName, shadow, spring, springConfig,
} from '../../ds';

/** The phones' outline (1277:19454) */
export const OUTLINE = '#C6C6C6';

/** How the words change over: the old ones lift away as they blur out, the new come up into focus after them */
export const WORDS: { enter: Edge; exit: Edge } = {
  enter: { y: 14, opacity: 0, blur: 6, motion: easeOut(0.6, 0.25) },
  exit: { y: -10, opacity: 0, blur: 6, motion: easeIn(0.3) },
};

/**
 * The prompts' washes of colour, left to right, read off the frames (their gradients don't export cleanly):
 * yellow to peach, mauve to lavender, the same paler, sage, and two that are barely there. The first frames'
 * phone (1267:12887) shows four of them down it; the last one's (1277:16357) six, in two columns.
 */
export const WASHES: number[][] = [
  [0xffcb43, 0xfec855, 0xffc669, 0xfec27c, 0xfbc18e],
  [0xd2bbb3, 0xc3b8c0, 0xb6b7cd, 0xb5b9cf, 0xb4bad0],
  [0xe2d3ce, 0xd9d2d7, 0xd1d2df, 0xd0d2e0, 0xcfd3e1],
  [0xdfdecf, 0xd5e0d6, 0xd0dfd6, 0xd0dcce, 0xd0dbc9],
  [0xf7f2e1, 0xf5f1e3, 0xf2efe6, 0xf1ede9, 0xf0eaeb],
  [0xf8f4de, 0xf3f2e4, 0xeef0e9, 0xe9efef, 0xe4edf5],
];

/** A wash of colour, left to right */
export function Wash({ colors, style }: { colors: number[]; style?: StyleProp<ViewStyle> }) {
  const stops = colors.map((c) => hex(c)) as [string, string, ...string[]];
  return <LinearGradient colors={stops} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={style} />;
}

/**
 * A rounded rectangle with an outline along its top and sides and none along its foot, as the frames draw the
 * phones (a border on three sides): the line thins away round the bottom corners. It fills what it's put in.
 */
export function OpenFrame({ radius, line, fill, style }: { radius: number; line: number; fill: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          position: 'absolute', left: 0, top: 0, right: 0, bottom: 0,
          borderRadius: radius, backgroundColor: fill, borderColor: OUTLINE,
          borderTopWidth: line, borderLeftWidth: line, borderRightWidth: line, borderBottomWidth: 0,
        },
        style,
      ]}
    />
  );
}

/** The phone's screen (1249:6255), 312 × 641, 12 in: white, outlined as the phone is */
export function ScreenFace() {
  return (
    <At x={12} y={12} style={{ width: 312, height: 641 }} pointerEvents="none">
      <OpenFrame radius={49} line={3} fill="#FFFFFF" />
    </At>
  );
}

/** 1249:6257 */
export function Island() {
  return <At x={124} y={25} pointerEvents="none" style={{ width: 89, height: 26, borderRadius: 13, backgroundColor: '#000000' }} />;
}

// MARK: - Welcome

/** What the advisory promises, on a card (1267:15780): under a cube in one of three tints */
export type Promise_ = {
  promise: string;
  cube: ImageName;
  /** The frame draws each cube at its own size; this is how far across */
  cubeWidth: number;
};

/** The frame's four cards, a row each (1267:15779) */
export const PROMISES: Promise_[][] = [
  [
    { promise: 'Advice backed by real research', cube: 'TopicCubeGreen', cubeWidth: 56.719 },
    { promise: 'Advice built around your goals only', cube: 'TopicCubeAmber', cubeWidth: 63.695 },
  ],
  [
    { promise: 'Always active, we spot things before you do', cube: 'TopicCubePink', cubeWidth: 59.813 },
    { promise: 'Recommendations from SEBI-registered advisors', cube: 'TopicCubeGreen', cubeWidth: 56.719 },
  ],
];

/** How much smaller than the frame's the cards are drawn, so two of them and the space between fit the 352
 *  between the frame's margins */
export const PROMISE_SCALE = 352.0 / (186 * 2 + 17);

/** One card (1267:15780), 186 × 192 on #FEFEFE in the frame, and everything on it, drawn at `PROMISE_SCALE` */
export function PromiseCard({ card }: { card: Promise_ }) {
  const k = PROMISE_SCALE;
  return (
    <View
      accessible
      accessibilityLabel={card.promise}
      style={{ width: 186 * k, height: 192 * k, borderRadius: 33 * k, backgroundColor: '#FEFEFE', overflow: 'hidden' }}
    >
      {/* 1267:15916: the cube, its front face tinted and an arrow rising across it; 91.354 × 88.242 as drawn */}
      <At x={15 * k} y={15 * k}>
        <Img name={card.cube} width={card.cubeWidth * k} height={((card.cubeWidth * 88.242) / 91.354) * k} />
      </At>
      {/* Gap: GT Walsheim Regular 19/21 has no text style. Its top is half way down the card. The frame's 156
          across is a hair short of "Recommendations", which would break in two, so it has 160 (and 2 more here:
          Android sets it a hair wider again). */}
      <At x={15 * k} y={96 * k}>
        <GapText family="walsheim" size={19 * k} lineHeight={21 * k} color="#000000" style={{ width: 160 * k + 2 }}>
          {card.promise}
        </GapText>
      </At>
    </View>
  );
}

/** "Verified data source: Morningstar", with its mark */
export function VerifiedSource() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3.55 }}>
      <Img name="ReportMorningstar" width={12.776} height={12.103} style={{ borderRadius: 2.133 }} />
      {/* Gap: Reckless Regular 13.507/19.193; the colour is content/tertiary */}
      <GapText family="reckless" size={13.507} lineHeight={19.193} color={ColorScale.contentTertiary} numberOfLines={1}>
        Verified data source: Morningstar
      </GapText>
    </View>
  );
}

// MARK: - The advisor's phone

/** A prompt on a phone (1267:12888, 1277:16358): what it's about, and the question, on a wash of colour */
export function PromptCard({ wash, width, height }: { wash: number[]; width: number; height: number }) {
  return (
    // 0 1.64 46.731 +4.099 at 7%
    <View style={[{ width, height, borderRadius: 19 }, shadow(0.07, 46.731, 1.64, 4.099)]}>
      <View style={{ width, height, borderRadius: 19, overflow: 'hidden' }}>
        <Wash colors={wash} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} />
        {/* Gap: GT Walsheim Regular 12.298/15.577 and 13.937/17.217 have no text style (the 15 and 17 of the app's
            own prompt card, at the phone's scale) */}
        <At x={12.3} y={height / 2 - 68.27}>
          <GapText family="walsheim" size={12.298} lineHeight={15.577} color="rgba(0,0,0,0.61)" numberOfLines={1}>
            Mutual funds market
          </GapText>
        </At>
        <At x={12.3} y={height - 66.67}>
          <GapText family="walsheim" size={13.937} lineHeight={17.217} color="#000000" style={{ width: 127.896 }}>
            How mutual funds performed in the last 6 months?
          </GapText>
        </At>
      </View>
    </View>
  );
}

/** "Ask your advisor" (1249:6260), 272 × 53: the plus, her picture, and the words */
export function AskPill({ pictured }: { pictured: boolean }) {
  // 1249:6261: a lighter band along its top and foot
  const band = (edge: 'top' | 'bottom') => (
    <View style={{ position: 'absolute', left: 0, right: 0, [edge]: 1.3, height: 5, overflow: 'hidden' }}>
      <View
        style={{
          position: 'absolute', left: 0, right: 0, height: 50.4, [edge]: 0,
          borderRadius: 37, borderWidth: 5, borderColor: 'rgba(255,255,255,0.63)',
        }}
      />
    </View>
  );
  return (
    <View style={[{ width: 272, height: 53, borderRadius: 26.5, backgroundColor: '#F9F9F9' }, shadow(0.03, 15, 3)]}>
      {band('top')}
      {band('bottom')}
      <View
        style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: 26.5, borderWidth: 0.7, borderColor: 'rgba(0,0,0,0.31)' }}
      />
      <At x={13.3} y={26.5 + 0.83 - 6.51}>
        <Img name="PlusIcon" width={13.0239} height={13.0156} />
      </At>
      {/* 30 across, in a 32.95 frame. Gone at once, as the one over the phone takes its place */}
      <At x={36.3 - 1.475} y={26.5 + 0.5 - 16.475} style={{ opacity: pictured ? 1 : 0 }}>
        <Img name="PillAvatar" width={32.9508} height={32.9508} />
      </At>
      {/* Gap: black at 67% is not a content token */}
      <At x={75.3} y={15}>
        <GapText family="walsheim" size={17} lineHeight={23} color="rgba(0,0,0,0.67)" numberOfLines={1}>
          Ask your advisor
        </GapText>
      </At>
    </View>
  );
}

const range = (from: number, through: number, by: number) => {
  const out: number[] = [];
  for (let x = from; x <= through + 1e-6; x += by) out.push(x);
  return out;
};

/** x, y, width; all 32 tall */
const KEYS: [number, number, number][] = [
  ...range(12.3, 244.3, 29).map((x): [number, number, number] => [x, 12.3, 24]),
  ...range(19.3, 236.3, 31).map((x): [number, number, number] => [x, 53.3, 24]),
  [12.3, 94.3, 45],
  ...range(65.3, 189.3, 31).map((x): [number, number, number] => [x, 94.3, 24]),
  [224.3, 94.3, 46],
  [8.3, 135.3, 34], [49.3, 135.3, 180], [236.3, 135.3, 34],
];

/** The keyboard as the frame draws it (1251:6800), 284 × 186: blank keys, each where it is there */
export function Keyboard() {
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={[
        { width: 284, height: 186, borderRadius: 19, backgroundColor: '#F9F9F9', borderWidth: 0.7, borderColor: 'rgba(0,0,0,0.11)' },
        shadow(0.03, 15, 3),
      ]}
    >
      {KEYS.map(([x, y, width], index) => (
        <View
          key={index}
          style={{
            // inside the keyboard's own 0.7 of border
            position: 'absolute', left: x - 0.7, top: y - 0.7, width, height: 32,
            borderRadius: 3, backgroundColor: '#EAEBE9', borderWidth: 0.7, borderColor: 'rgba(0,0,0,0.07)',
          }}
        />
      ))}
    </View>
  );
}

/**
 * The hint's line again, once the pill it pointed at has been tapped: the same 3 of yellow, with no arrowhead,
 * running once round the pill from where the arrow touched it, its 3 lying against the pill (1 of them over the
 * pill's own 0.7 of border, with nothing between the two). It's laid over the pill, so it rides up with it.
 */
export function InputRing() {
  const reduceMotion = useReducedMotion();
  const drawn = useSharedValue(reduceMotion ? 1 : 0);
  // The line's middle runs 0.5 out from the pill's edge: round a 273 × 54 capsule, in a canvas 2 out all round
  const path = useMemo(() => {
    const x = 1.5, y = 1.5, w = 273, h = 54, r = 27;
    // the arrow came down onto the pill 55 along it
    const start = x + Math.max(r, 55.5);
    return Skia.Path.MakeFromSVGString(
      `M${start} ${y} L${x + w - r} ${y} A${r} ${r} 0 0 1 ${x + w - r} ${y + h} L${x + r} ${y + h} A${r} ${r} 0 0 1 ${x + r} ${y} L${start} ${y}`,
    )!;
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    animate(drawn, 1, easeInOut(0.8, 0.12));
  }, [drawn, reduceMotion]);

  return (
    <Canvas style={{ position: 'absolute', left: -2, top: -2, width: 276, height: 57 }} pointerEvents="none">
      <Path path={path} style="stroke" strokeWidth={3} strokeCap="round" strokeJoin="round" start={0} end={drawn}>
        {/* the arrow's own colours, top to bottom (1267:13002) */}
        <SkiaLinearGradient start={vec(0, 0)} end={vec(0, 57)} colors={['#F7BD89', '#FFCA4B']} />
      </Path>
    </Canvas>
  );
}

type Arrow = {
  width: number;
  height: number;
  /** From the words' end to the tip */
  shaft: string;
  tip: { x: number; y: number };
  /** Top to bottom across its frame */
  colors: string[];
  positions: number[];
};

/** How far each side of the arrowhead reaches back from the tip, across and up */
const REACH = 9.546;

export const ARROWS = {
  /** "Tap to try!" down to the pill (1267:13002), 93.046 × 89: down from under the words, round to the left, and down */
  tryIt: {
    width: 93.046, height: 89,
    shaft: 'M91.546 0 L91.546 43 A12 12 0 0 1 79.546 55 L23.046 55 A12 12 0 0 0 11.046 67 L11.046 87.5',
    tip: { x: 11.046, y: 87.5 },
    colors: ['#F7BD89', '#FFCA4B'], positions: [0, 87.5 / 89],
  },
  /** "Select any topic" down to the prompts (1267:13005, which the frame mirrors), 101.046 × 133.5: out to the
   *  right from the words, round, and down */
  topic: {
    width: 101.046, height: 133.5,
    shaft: 'M0 1.5 L78 1.5 A12 12 0 0 1 90 13.5 L90 132',
    tip: { x: 90, y: 132 },
    colors: ['#B4BAD1', '#CFBAB5'], positions: [19 / 133.5, 132 / 133.5],
  },
} satisfies Record<string, Arrow>;

/**
 * The line from a hint to what it points at (1267:13002, 1267:13005): 3 thick, round a corner of 12, ending in an
 * arrowhead. It isn't there when its frame arrives; once what it points at has settled it runs out from the
 * words' end along its path, and the arrowhead opens at its tip as it gets there.
 */
export function DrawnArrow({ arrow }: { arrow: Arrow }) {
  const reduceMotion = useReducedMotion();
  const line = useSharedValue(reduceMotion ? 1 : 0);
  const head = useSharedValue(reduceMotion ? 1 : 0);
  const paths = useMemo(() => {
    const { tip } = arrow;
    const side = (direction: number) =>
      Skia.Path.MakeFromSVGString(`M${tip.x} ${tip.y} L${tip.x + REACH * direction} ${tip.y - REACH}`)!;
    return { shaft: Skia.Path.MakeFromSVGString(arrow.shaft)!, left: side(-1), right: side(1) };
  }, [arrow]);

  useEffect(() => {
    if (reduceMotion) return;
    // after the words it runs from
    animate(line, 1, easeInOut(0.7, 1.0));
    animate(head, 1, easeOut(0.25, 1.62));
  }, [head, line, reduceMotion]);

  // The head's round caps, and the line's 1.5 either side, need a little room past the frame
  const pad = 3;
  return (
    <Canvas
      style={{ width: arrow.width + pad * 2, height: arrow.height + pad * 2, marginLeft: -pad, marginTop: -pad }}
      pointerEvents="none"
    >
      <Group transform={[{ translateX: pad }, { translateY: pad }]}>
        <SkiaLinearGradient start={vec(0, 0)} end={vec(0, arrow.height)} colors={arrow.colors} positions={arrow.positions} />
        <Path path={paths.shaft} style="stroke" strokeWidth={3} strokeCap="butt" strokeJoin="round" start={0} end={line} />
        <Path path={paths.left} style="stroke" strokeWidth={3} strokeCap="round" start={0} end={head} />
        <Path path={paths.right} style="stroke" strokeWidth={3} strokeCap="round" start={0} end={head} />
      </Group>
    </Canvas>
  );
}

/**
 * The tick that takes the heading's place once the hold's been done (1251:6831), 72 across: the disc springs up
 * out of nothing, and then the tick is drawn through it, from its short stroke's start round to its long one's
 * end. The tick is the drawing's own, cut out of the disc; what forms it is a cover in the disc's colour laid
 * along it, which draws back.
 */
export function DoneTick({ tint = '#282424' }: {
  /** Its disc: content/primary's near-black as the frames first had it (1251:6831) */
  tint?: string;
}) {
  const reduceMotion = useReducedMotion();
  const disc = useSharedValue(reduceMotion ? 1 : 0);
  const drawn = useSharedValue(reduceMotion ? 1 : 0);
  // Down the middle of the cut-out tick, and 5 on past each of its ends, which the cover's square ends clear
  const stroke = useMemo(() => Skia.Path.MakeFromSVGString('M19.4 34.7 L32.1 49.8 L51.8 19.5')!, []);

  useEffect(() => {
    if (reduceMotion) return;
    // after the heading's gone
    animate(disc, 1, spring(0.45, 0.68, 0.15));
    animate(drawn, 1, easeInOut(0.35, 0.35));
  }, [disc, drawn, reduceMotion]);

  const up = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, disc.value)),
    transform: [{ scale: 0.4 + 0.6 * disc.value }],
  }));

  return (
    <Animated.View accessible accessibilityRole="image" accessibilityLabel="Done" style={[{ width: 72, height: 72 }, up]}>
      <Img name="V2HoldTick" width={72} height={72} style={{ tintColor: tint }} />
      <Canvas style={{ position: 'absolute', left: 0, top: 0, width: 72, height: 72 }} pointerEvents="none">
        {/* wider than the tick, so none of it shows until it's drawn */}
        <Path path={stroke} style="stroke" strokeWidth={10} strokeCap="butt" strokeJoin="round" color={tint} start={drawn} end={1} />
      </Canvas>
    </Animated.View>
  );
}

const FLIGHT_SMALL = 30.0 / 201;
const FLIGHT_LARGE = 59.346 / 186;

export const FLIGHT = {
  /** Where the drawing's corner is with the picture in the pill (the pill at 17, 337 on the screen's 15, 15; its
   *  picture's 30 at 34.825 + 1.475, 10.525 + 1.475 on that), */
  pill: { x: 15 + 17 + 34.825 + 1.475 - 97 * FLIGHT_SMALL, y: 15 + 337 + 10.525 + 1.475 - 93 * FLIGHT_SMALL },
  /** and with the portrait at the head of the phone (59.346 × 61.26 at 138, 17, the drawing's middle on its own) */
  head: { x: 138 + 59.346 / 2 - 197 * FLIGHT_LARGE, y: 17 + 61.26 / 2 - 200 * FLIGHT_LARGE },
};

/**
 * Her picture on its way from the pill to the head of the phone. The pill's round one and the portrait are one
 * drawing (the round one is its 97 to 298 across at 30 / 201), so it's the portrait throughout: cut round and at
 * the pill's size while it's down, and opened out to its own card and size as it goes up. The pill's own lies
 * over it while it's down, for the hair's breadth more that one shows at its rim, and fades as it leaves.
 *
 * It takes no room; it's placed by the drawing's top left corner. `up` runs 0 (in the pill) to 1 (at the head).
 */
export function AdvisorFlight({ up }: { up: SharedValue<number> }) {
  const mix = (a: number, b: number, t: number) => {
    'worklet';
    return a + (b - a) * t;
  };
  const scaled = useAnimatedStyle(() => ({
    transform: [{ scale: mix(FLIGHT_SMALL, FLIGHT_LARGE, up.value) }],
  }));
  // its own card (186 × 192 at 104, 100, cornered 73), or the round of the pill's
  const mask = useAnimatedStyle(() => ({
    left: mix(97, 104, up.value),
    top: mix(93, 100, up.value),
    width: mix(201, 186, up.value),
    height: mix(201, 192, up.value),
    borderRadius: mix(100.5, 73, up.value),
  }));
  const portrait = useAnimatedStyle(() => ({
    left: -mix(97, 104, up.value),
    top: -mix(93, 100, up.value),
  }));
  const rim = useAnimatedStyle(() => ({ opacity: 1 - Math.max(0, Math.min(1, up.value)) }));

  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={[{ position: 'absolute', left: 0, top: 0, width: 394, height: 400, transformOrigin: 'left top' }, scaled]}
    >
      <Animated.View style={[{ position: 'absolute', overflow: 'hidden' }, mask]}>
        <Animated.View style={[{ position: 'absolute' }, portrait]}>
          <Img name="MeetAdvisorPortrait" width={394} height={400} />
        </Animated.View>
      </Animated.View>
      <Animated.View
        style={[
          {
            position: 'absolute', left: 97 - 1.475 / FLIGHT_SMALL, top: 93 - 1.475 / FLIGHT_SMALL,
            width: 32.9508, height: 32.9508, transformOrigin: 'left top', transform: [{ scale: 1 / FLIGHT_SMALL }],
          },
          rim,
        ]}
      >
        <Img name="PillAvatar" width={32.9508} height={32.9508} />
      </Animated.View>
    </Animated.View>
  );
}

/** Her portrait as the frames place it: the 394 × 400 drawing centred on its 186 × 192 card, at a scale */
export function Portrait({ scale = 1 }: { scale?: number }) {
  const width = 186 * scale;
  const height = 192 * scale;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Your advisor" style={{ width, height }}>
      {/* Shadow/2 (0 4 97 +7 at 7%), cast by the card */}
      <View style={[{ position: 'absolute', left: 0, top: 0, width, height, borderRadius: 73 * scale }, shadow(0.07, 97 * scale, 4 * scale, 7 * scale)]} />
      <Img
        name="MeetAdvisorPortrait"
        width={394 * scale}
        height={400 * scale}
        style={{ position: 'absolute', left: (width - 394 * scale) / 2, top: (height - 400 * scale) / 2 }}
      />
    </View>
  );
}

/** A value that follows a target with a spring, as a SwiftUI value changed inside `withAnimation(.spring)` does */
export function useSprung(target: number, response = 0.6, damping = 0.84): SharedValue<number> {
  const value = useSharedValue(target);
  const [first] = useState(target);
  useEffect(() => {
    if (value.value === target && target === first) return;
    value.value = withSpring(target, springConfig(response, damping));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  return value;
}
