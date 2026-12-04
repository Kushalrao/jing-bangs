import React, { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming,
} from 'react-native-reanimated';

import { Curves, GapText, images, ImageName, Motion, shadow, spring } from '../../ds';

/** The middle of her portrait on the frame (1245:2411): where they're all going */
const CENTRE = { x: 195, y: 344 };
/** Seconds before the first sets off, while the frame before clears */
const LEAD_IN = 0.35;
/** How many times longer their passing takes than when it was first set: when each sets off, how long it's going,
 *  and when she comes */
const PACE = 2;
/** How fast she comes in, of the pace she was first given */
const ADVISOR_PACE = 0.4;
/** A tile's side when it comes in, and when it would be done going away: the frame's seven, and the rest */
const NEAR = 280;
const FAR = 12;
const NEAR_SMALL = 150;
const FAR_SMALL = 7;
/** How far from the middle, of its own distance on the frame, the point each goes away to is */
const APART = 0.45;
/** The light each comes in lost in: how far it spills round it, on an 87 tile, and the seconds it takes to clear */
const SPILL = 7;
const CLEARING = 0.7;
/** Seconds from one to the other, fast at first and slower all the time */
const GOING = 3.2 * PACE;
/** The frame's seven are laid out with their tiles at twice the frame's 87, to be sharp while they're large */
const UNIT = 2;

type Thing = {
  id: number;
  mark: ImageName;
  /** How large the mark is drawn on the tile's 87 */
  markSize: { width: number; height: number };
  /** Where it stands on the frame, and its tile's side there */
  at: { x: number; y: number };
  side: number;
  /** The questions under it, the tile's and their places across, and the first question's down */
  asks: string[];
  tileX: number;
  askX: number;
  askY: number;
  /** Seconds after the first that it sets off, at the pace first set */
  starts: number;
  /** One of the many round the frame's seven: smaller, a tile and no more, laid out at the frame's own size */
  small: boolean;
};

const thing = (given: Pick<Thing, 'id' | 'mark' | 'at' | 'side' | 'starts'> & Partial<Thing>): Thing => ({
  markSize: { width: 106, height: 106 }, asks: [], tileX: 0, askX: 7, askY: 102, small: false, ...given,
});

/** Across and down it all, on an 87 tile */
const sizeOf = (it: Thing) =>
  it.asks.length === 0 ? { width: 87, height: 87 } : { width: 259, height: it.askY + 68 * (it.asks.length - 1) + 57 };
const setsOf = (it: Thing) => it.starts * PACE;

/** Fifty more listed companies and fund houses, from their sites' own icons, and whether each fills its tile or
 *  stands on the tile's white */
const MARKS: [ImageName, boolean][] = [
  ['WorldZee', true], ['WorldWaaree', false], ['WorldVarun', false], ['WorldPVRInox', true],
  ['WorldOberoi', false], ['WorldNivaBupa', false], ['WorldLenskart', true], ['WorldHDFCLife', true],
  ['WorldDixon', false], ['WorldDivis', false], ['WorldCanara', false], ['WorldAUBank', false],
  ['WorldNykaa', true], ['WorldTechMahindra', false], ['WorldSwiggy', true], ['WorldSunPharma', false],
  ['WorldPFC', false], ['WorldNestle', false], ['WorldIxigo', true], ['WorldIndusInd', true],
  ['WorldIndiaMart', false], ['WorldGlenmark', false], ['WorldDMart', false], ['WorldCarTrade', false],
  ['WorldUnitedSpirits', false], ['WorldTata', false], ['WorldShree', false], ['WorldPrestige', false],
  ['WorldPolycab', true], ['WorldNaukri', true], ['WorldMaxHealth', true], ['WorldKFin', false],
  ['WorldBosch', false], ['WorldIndiGo', true], ['WorldIRCTC', false], ['WorldHUL', false],
  ['WorldColgate', false], ['WorldUrban', true], ['WorldSBICard', false], ['WorldVodafone', false],
  ['WorldDelhivery', true], ['WorldLIC', true], ['WorldPowerGrid', false], ['WorldAxisMF', true],
  ['WorldHDFCAMC', false], ['WorldKotakMF', false], ['WorldHSBCMF', false], ['WorldHeliosMF', true],
  ['WorldZerodhaFund', true], ['WorldBandhanMF', false],
];

/**
 * Those fifty, round the frame's seven and under them: each in a cell of its own, six across and nine down the
 * frame, a little off the cell's middle, 36 to 58 across there, setting off one after another through the first
 * second and three quarters. Which cell, how far off, how large and when are shuffled once and kept (the iOS
 * prototype's own shuffle, from the same seed, so they are where they are there).
 */
const MANY: Thing[] = (() => {
  let seed = 0x9e3779b97f4a7c15n;
  const random = () => {
    seed ^= BigInt.asUintN(64, seed << 13n);
    seed ^= seed >> 7n;
    seed ^= BigInt.asUintN(64, seed << 17n);
    return Number(seed % 10_000n) / 10_000;
  };
  const shuffled = (count: number) => {
    const all = Array.from({ length: count }, (_, i) => i);
    for (let i = count - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    return all;
  };
  const cells = shuffled(54);
  const order = shuffled(MARKS.length);
  return MARKS.map(([mark, fills], i) => {
    const side = 36 + random() * 22;
    const cell = { width: 390.0 / 6, height: (800.0 - 60) / 9 };
    const middleX = ((cells[i] % 6) + 0.5 + (random() - 0.5) * 0.5) * cell.width;
    const middleY = 60 + (Math.floor(cells[i] / 6) + 0.5 + (random() - 0.5) * 0.5) * cell.height;
    return thing({
      id: 100 + i, mark,
      markSize: fills ? { width: 87, height: 87 } : { width: 62, height: 62 },
      at: { x: middleX - side / 2, y: middleY - side / 2 }, side,
      starts: (order[i] / (MARKS.length - 1)) * 1.75, small: true,
    });
  });
})();

/** The frame's seven: the smallest on the frame set off first */
const THINGS: Thing[] = [
  // 1349:2759
  thing({ id: 0, mark: 'WorldMicrosoft', at: { x: 60, y: 420 }, side: 50.722, asks: ['Will Microsoft make profits?', 'Will Microsoft make profits?'], starts: 0 }),
  // 1349:2787
  thing({ id: 1, mark: 'WorldPPFAS', at: { x: 3, y: 147 }, side: 87, asks: ['Is Parag Pareikh still a great choice?'], starts: 0.22 }),
  // 1349:2742
  thing({ id: 2, mark: 'WorldMRF', markSize: { width: 87, height: 87 }, at: { x: 151, y: 128 }, side: 87, starts: 0.4 }),
  // 1349:2744
  thing({ id: 3, mark: 'WorldHDFC', markSize: { width: 107, height: 94 }, at: { x: -2, y: 350 }, side: 87, starts: 0.58 }),
  // 1349:2740
  thing({ id: 4, mark: 'WorldTree', at: { x: 108, y: 620 }, side: 87, starts: 0.76 }),
  // 1349:2770: its tile on the right
  thing({
    id: 5, mark: 'WorldZomato', at: { x: 103, y: 168 }, side: 106.483,
    asks: ['Will Microsoft make profits?', 'Will Microsoft make profits?'], tileX: 172, askX: -2, askY: 100, starts: 0.98,
  }),
  // 1349:2736
  thing({ id: 6, mark: 'WorldMotilal', at: { x: 222, y: 473 }, side: 187, starts: 1.25 }),
];

const ALL = [...MANY, ...THINGS];

/** How and when she comes in over them, and what the screen that shows them needs to know of their passing */
export const World = {
  leadIn: LEAD_IN,
  /** Seconds after that when she comes in over them */
  covered: 2.4 * PACE,
  /** How many times her size she comes in at: larger than the screen */
  advisorFrom: 4.2,
  /** How far below her place she comes in from: her middle near the foot of the screen */
  advisorBelow: 400,
  /** The spring she comes down to her size and up to her place on: loose enough to go past both and come back */
  advisorSpring: spring(0.72 / ADVISOR_PACE, 0.68) as Motion,
  /** Seconds for her to come out of nothing as she starts, and after she starts that she's as good as settled */
  advisorFade: 0.12 / ADVISOR_PACE,
  advisorSettles: 0.95 / ADVISOR_PACE,
  /** When each comes onto the screen, in seconds from the start and in order, and whether it's one of the many */
  appearances: ALL.map((it) => ({ at: LEAD_IN + setsOf(it), small: it.small })).sort((a, b) => a.at - b.at),
};

/**
 * Before the advisor is met (1341:2567): what there is to ask about, on the frame's 390 × 840. Fund houses' and
 * companies' marks on tiles, the frame's seven, some with a question or two under them, and fifty more, smaller,
 * all round them, come at the screen one after another, each large at first, and go away into it, smaller and
 * smaller, towards where she will stand: each to a point part of the way there from its own place, so that large
 * it's still on the screen. The frame is one moment of that: each passes through its place and size there. When she
 * comes in over them (`gone`), what's left of them goes under her.
 */
export function WorldBefore({ gone }: {
  /** She has come in over them */
  gone: boolean;
}) {
  return (
    <View style={{ width: 390, height: 840 }} pointerEvents="none" importantForAccessibility="no-hide-descendants">
      {ALL.map((it) => <Passing key={it.id} thing={it} gone={gone} />)}
    </View>
  );
}

/**
 * One of them on its way. It's laid out where it would be with its tile at its unit times 87, and drawn larger or
 * smaller about the point it's going away to, which moves it towards that as it shrinks.
 */
function Passing({ thing: it, gone }: { thing: Thing; gone: boolean }) {
  const u = it.small ? 1 : UNIT;
  const near = it.small ? NEAR_SMALL : NEAR;
  const far = it.small ? FAR_SMALL : FAR;
  const size = sizeOf(it);
  const scale = it.side / 87;
  const middle = { x: it.at.x + (size.width * scale) / 2, y: it.at.y + (size.height * scale) / 2 };
  const vanishing = { x: CENTRE.x + (middle.x - CENTRE.x) * APART, y: CENTRE.y + (middle.y - CENTRE.y) * APART };
  const place = {
    x: vanishing.x + ((it.at.x - vanishing.x) * u) / scale,
    y: vanishing.y + ((it.at.y - vanishing.y) * u) / scale,
  };
  const delay = (LEAD_IN + setsOf(it)) * 1000;

  const shown = useSharedValue(0);
  const sized = useSharedValue(near / (87 * u));
  /** Lost in light, as the documents gathered for the report are: white, with the light spilling round it. It comes
   *  out of that as it comes in. */
  const lit = useSharedValue(1);

  useEffect(() => {
    shown.value = withDelay(delay, withTiming(1, { duration: 250, easing: Curves.easeOut }));
    sized.value = withDelay(delay, withTiming(far / (87 * u), { duration: GOING * 1000, easing: Easing.bezier(0.215, 0.61, 0.355, 1) }));
    lit.value = withDelay(delay + 100, withTiming(0, { duration: CLEARING * 1000, easing: Curves.easeOut }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!gone) return;
    shown.value = withTiming(0, { duration: 160, easing: Curves.easeIn });
    sized.value = withTiming(0.02, { duration: 400, easing: Curves.easeIn });
  }, [gone, shown, sized]);

  const passing = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ scale: sized.value }] }));
  const light = useAnimatedStyle(() => ({ opacity: lit.value }));
  const words = useAnimatedStyle(() => ({ opacity: 1 - lit.value }));

  // The mark fills its frame, keeping its shape; what's past the tile is cut off by it
  const asset = images[it.mark];
  const fit = Math.max((it.markSize.width * u) / asset.width, (it.markSize.height * u) / asset.height);
  const drawn = { width: asset.width * fit, height: asset.height * fit };
  const tile = 87 * u;
  // (the many small ones come out of the light without it spilling, and cast no shadow: fifty more blurs for what,
  // on this ground, hardly shows)
  const glow = { boxShadow: `0px 0px ${SPILL * 1.6 * 2 * u}px ${SPILL * u}px rgba(255,255,255,1)` } as const;

  return (
    <Animated.View
      style={[
        {
          position: 'absolute', left: place.x, top: place.y, width: size.width * u, height: size.height * u,
          transformOrigin: [vanishing.x - place.x, vanishing.y - place.y, 0],
        },
        passing,
      ]}
    >
      {/* The tile (1349:2784). Shadow/2 (0 4 97 +7 at 7%); drawn without the spread, as SwiftUI draws it */}
      <View
        style={[
          { position: 'absolute', left: it.tileX * u, top: 0, width: tile, height: tile, borderRadius: 29 * u },
          it.small ? null : shadow(0.07, 97 * u, 4 * u),
        ]}
      >
        {it.small ? null : <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 29 * u }, glow, light]} />}
        {/* Gap: #FEFEFE, unbound */}
        <View style={{ width: tile, height: tile, borderRadius: 29 * u, overflow: 'hidden', backgroundColor: '#FEFEFE' }}>
          <Image
            source={asset.source}
            fadeDuration={0}
            style={{ position: 'absolute', left: (tile - drawn.width) / 2, top: (tile - drawn.height) / 2, width: drawn.width, height: drawn.height }}
          />
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF' }, light]} />
        </View>
      </View>

      {it.asks.map((ask, index) => (
        // 1349:2780: 252 × 57, the question from 21 in and cut off at the pill's end, as the frame has it.
        // 0 3 30 +8 at 3%; drawn without the spread
        <View
          key={index}
          style={[
            { position: 'absolute', left: it.askX * u, top: (it.askY + 68 * index) * u, width: 252 * u, height: 57 * u, borderRadius: 28.5 * u },
            shadow(0.03, 30 * u, 3 * u),
          ]}
        >
          <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 28.5 * u }, glow, light]} />
          <View
            style={{
              width: 252 * u, height: 57 * u, borderRadius: 28.5 * u, overflow: 'hidden', backgroundColor: '#FFFFFF',
              justifyContent: 'center',
            }}
          >
            {/* Gap: GT Walsheim Regular 17/23 has no text style */}
            <Animated.View style={[{ position: 'absolute', left: 21 * u, width: 400 * u }, words]}>
              <GapText family="walsheim" size={17 * u} lineHeight={23 * u} color="#000000" numberOfLines={1} ellipsizeMode="clip">
                {ask}
              </GapText>
            </Animated.View>
            {/* Gap: black at 5%, 2 across, unbound */}
            <View style={[StyleSheet.absoluteFill, { borderRadius: 28.5 * u, borderWidth: 2 * u, borderColor: 'rgba(0,0,0,0.05)' }]} />
          </View>
        </View>
      ))}
    </Animated.View>
  );
}
