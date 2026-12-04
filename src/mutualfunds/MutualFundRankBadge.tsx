import {
  BlendMode, BlurStyle, Canvas, ClipOp, createPicture, FillType, PaintStyle, Path, Picture, Skia, SkCanvas, SkColor, SkFont,
  SkPath, StrokeCap, TileMode, useTypeface,
} from '@shopify/react-native-skia';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityActionEvent, StyleSheet, View } from 'react-native';
import { GestureDetector, GestureStateManager, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing, SharedValue, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { animate, ColorScale, easeIn, easeInOut, easeOut, GapText, Haptics, hex, instant, Motion, spring, springConfig } from '../ds';
import { useWidgetGesturesSuspended } from './AdvisorBar';
import { FundRanking } from './data';

/**
 * The fund's rank and score on a fund's page. As it now stands it is Figma `sub7vIn6sMBlHb4SIWHyek` node 917:6334:
 * a soft wheel, open in the middle, with the rank at its top between "FUND" and "RANK", and in its opening
 * "SCORE", the score and a half ring, filled for as much of it as the score is of five (`FundDial.Wheel`,
 * `FundDial.ScoreArc`). What it does is as it was: it ripples in, a tap opens what the page has for it, a drag round
 * its outer part turns through the ranks, and it is shown three ways. (iOS `MutualFundRankBadge.swift`.)
 *
 * The watch's dial it took the place of (node 433:5154, then 437:7139) is still drawn where the dial is a picture
 * (`FundDial.Still` without `worded`): a white dial with a minute track round its rim, its middle lifted off it as a
 * knob is, "SWISS MADE" round its foot and a hole at its middle; on it the rank at twelve, the score under it, and
 * round a point a little under the dial's middle a ring, open at the top, a white rim round a channel with the score
 * as a green band in it (`glowingRing`).
 *
 * All of it is drawn with Skia, every number the Swift's. What moves is one Skia picture recorded on the UI thread
 * from Reanimated shared values, so a turn or a ripple redraws without React rendering.
 *
 * As the page comes in, the dial comes in as a ripple going inwards: the wheel, then its two words, then the ring,
 * then the fill going round as the score rolls in, and last the rank, its digits coming in one after the other. A
 * light tick goes with each, and a firmer one with the rank.
 *
 * A tap opens what the page has for it (`onTap`); without that, a tap takes the ripple back to the bare dial and
 * flips it to its other side, "by advisory" (375:17798), and a tap there flips it back and ripples in again. A
 * sideways drag that starts inside the outer part turns it over with the finger.
 *
 * The dial's outer part is the rank, and its ring the score. A drag round the outer part turns through the ranks,
 * one for every hour gone round (clockwise to the next rank down the list, back to the one before), with a tick at
 * each: `onTurn` is told, for the page to show the fund that stands there. The wheel goes round with the finger and
 * on letting go settles on the hour of the rank turned to; past the first or the last rank it gives only a fifth as
 * far, and goes back. The ranks are as if written round the wheel in order (`FundDial.RankRing`). After the seventh
 * rank the wheel's yellow is a soft red; a good score's fill is lime, a poorer one's red.
 *
 * While a finger is on it, turning it or turning it over, it is 1.2 times its size about its own middle and goes a
 * fifth as far as the finger has gone, 28 at most (`drift`); as it lands back at its size after letting go it gives
 * one soft tick.
 *
 * The dial is shown three ways (`FundRankBadgeShowing`), and goes from one to another as one thing:
 * - `rank`, under "Market": the dial above.
 * - `score` (454:10539): the dial zoomed into its ring, which nothing on the page shows since "For you" went.
 * - `parts`, under "Research" (454:10528): the dial tilted back and taken apart, each part under the last; the parts
 *   under the face come out from behind it one after the other (`takeApart`).
 */

// MARK: - The dial's numbers

/** The dial's middle, where its hole is: the picture's is a little off the middle of its 200 */
const middle = { x: 99.6, y: 98.5 };
/** How far out the dial goes */
const radius = 94.9;
/** A hundredth of the dial's radius, which the picture's measures are in */
const unit = radius / 100;

/** The dial's side, the room it has whichever way it is shown, and how far down its room its own 200 is */
const SIDE = 200;
const ACROSS = 364;
const HEADROOM = 9;

/** 917:6335: the wheel, 201 across about the dial's middle and open inside 54.45 hundredths of its radius */
const wheel = { outer: 100.5, inner: 54.72, line: 1 };
const wheelTurn = 115.0;
const wheelShade = { soft: 7, down: 6 };
const wheelCast = { soft: 18, down: 3 };
/** 917:6338: the half ring under the score */
const arcMiddle = { x: 99.6, y: 101 };
const arc = { inner: 28.47, outer: 48, wide: 99.0 / 96, from: 101.66, sweep: 155.5 };
const arcShade = { soft: 7, across: 6 };
const arcCast = { soft: 3, across: 3 };
const arcPale = 40.0;

/** 917:6336: the rank's middle, 3 before the wheel's middle */
const rankMiddle = { x: 96.5, y: 22.5 };
const rankHour = 30.0;
const rankOut = Math.hypot(rankMiddle.x - middle.x, rankMiddle.y - middle.y);
const rankAt = (Math.atan2(rankMiddle.x - middle.x, middle.y - rankMiddle.y) * 180) / Math.PI;
const rankWindow = { clear: 23, gone: 30, near: 6.0, far: 24.0, small: 0.9 };
const allDigits = 9;
/** 917:6339: the score, in the wheel's opening */
const scoreMiddle = { x: 99.1, y: 103.5 };
const scoreSize = 20;

// The watch's dial (437:7139)
const tick = { inner: 90.3 * unit, long: 6.3 * unit, width: 0.6 };
const evenTicks: number[] = Array.from({ length: 60 }, (_, place) => place * 6);
const lettering = { out: 84.4 * unit, size: 3.4, rankSize: 3.4, swiss: { at: 194.35, over: 10.6 }, made: { at: 165.75, over: 9.5 } };
const liftedMiddle = true;
const lifted = { radius: 82.4, close: { radius: 1.2, down: 1 }, wide: { radius: 6.5, down: 6 } };
const hole = { radius: 6.4 * unit, rim: 0.4 };
const glowingRing = true;
const ringInner = glowingRing ? 27 : 31.6;
const ringOuter = 43.0;
const ringEdge = 1.53;
const ringEdgeTurn = 2.35;
const ringStart = 41.5;
const ringSweep = 276.0;
const limeInner = 32.6;
const limeOuter = 41.8;
const limeStart = 315.2;
const limeSweep = (score: number) => {
  'worklet';
  return Math.min(271.3, Math.max(0, (score / 5) * 282.7));
};
const pictured = { ring: { x: 100.3, y: 108.2 }, rank: { x: 100.56, y: liftedMiddle ? 36 : 31.8 }, score: { x: 100.4, y: 73.5 } };
const rankPicture = { width: 22.6, height: 32.4 };

// The dial zoomed (454:10539) and taken apart (454:10528)
const zoomedDisc = { middle: { x: 99.5, y: 99.5 }, radius: 83.5 };
const zoomedRing = { middle: { x: 99.9, y: 98.4 }, inner: 48.7, outer: 81.9, start: 220.3, sweep: 276.5, edgeTurn: 2.2 };
const zoom = 1.9;
const rim = {
  side: 218, middle: { x: 109, y: 107.6 }, radius: 96.3, step: 84.7, inner: 88.3, fine: 92.4, minute: 94.4, five: 95.7, apart: 2.6,
};
const glass = { radius: 84.7, squash: 0.42, wall: 1.2 };
const base = { radius: 96.7, squash: 0.412, wall: 5.7, hole: { down: 11, across: 8.2, deep: 4 } };

/** A letter of a word on the dial: where its foot's middle is in the dial's 200, and how far it is turned, clockwise */
type Letter = { letter: string; foot: { x: number; y: number }; turned: number };
const letter = (character: string, x: number, y: number, turned: number): Letter => ({ letter: character, foot: { x, y }, turned });
/** 917:6340: "FUND" and "RANK" either side of the rank: Outfit Medium 13 in the frame, its capitals 9.15 tall */
const rankLetters: Letter[] = [
  letter('F', 38.69, 45.17, -45.45), letter('U', 46.7, 38.15, -39.2), letter('N', 56.27, 31.2, -31.92), letter('D', 67.16, 25.38, -23.91),
  letter('R', 130.32, 23.81, 21.22), letter('A', 139.86, 28.26, 28.17), letter('N', 149.94, 34.56, 35.68), letter('K', 159.28, 42.06, 42.87),
];
const rankLettersTall = 9.15;
/** 917:6337: "SCORE" over the score: Outfit Medium 15 in the frame, its capitals 10.6 tall */
const scoreLetters: Letter[] = [
  letter('S', 74.74, 88.55, -39.69), letter('C', 85.55, 82.34, -21.22), letter('O', 98.7, 79.87, -1.33), letter('R', 112.28, 81.7, 19.02),
  letter('E', 122.81, 86.87, 36.28),
];
const scoreLettersTall = 10.6;

type Stops = { colors: string[]; positions: number[] };
const stops = (list: [number, number][]): Stops => ({ colors: list.map(([color]) => hex(color)), positions: list.map(([, at]) => at) });

/** The dial's own colours, none of which has a token (CSS strings; the drawing reads them as Skia colours) */
const Ink = {
  dial: hex(0xf8f8f8), // Gap: #F8F8F8, the dial, is unbound
  dialEdge: hex(0xd6d6d6), // Gap: #D6D6D6, the dial's edge, is unbound
  track: hex(0x111111), // Gap: #111111, the ticks, is unbound
  holeFill: hex(0xfefefe), // Gap: #FEFEFE, the hole, is unbound
  liftedTop: hex(0xffffff), // Gap: white, the lifted middle where the light is on it, is unbound
  liftedFoot: hex(0xf4f4f4), // Gap: #F4F4F4, the lifted middle at its foot, is unbound
  liftedEdge: hex(0xffffff, 0.9), // Gap: white 90%, the light line round the lifted middle, is unbound
  liftedShadow: hex(0x000000, 0.2), // Gap: black 20%, the wide shadow under the lifted middle, is unbound
  liftedClose: hex(0x000000, 0.14), // Gap: black 14%, the close shadow round the lifted middle, is unbound
  holeRim: hex(0xb0b0b0), // Gap: #B0B0B0, the hole's rim, is unbound
  rank: hex(0x1a1a1a), // Gap: #1A1A1A, the rank's numeral, is unbound
  ring: hex(0xffffff), // Gap: the ring's white is the picture's, not the widget surface
  ringShadow: hex(0x000000, 0.25), // Gap: black 25%, the ring's shadow, is unbound
  glowDeep: hex(0x38c26c), // Gap: #38C26C, the glowing ring's green at its inside, is unbound
  glowMid: hex(0x47e05a), // Gap: #47E05A, the glowing ring's green, is unbound
  glowBright: hex(0x58ee58), // Gap: #58EE58, the glowing ring's green at its outside, is unbound
  glowTip: hex(0xa5ffa0), // Gap: #A5FFA0, the light at the glowing ring's end, is unbound
  channel: hex(0xf2f2f3), // Gap: #F2F2F3, the channel the glowing ring is in, is unbound
  channelShade: hex(0x000000, 0.42), // Gap: black 42%, the shadow the rim casts into the channel, is unbound
  channelWall: hex(0x000000, 0.3), // Gap: black 30%, the shade at the channel's walls, is unbound
  channelTick: hex(0xb4b6b4), // Gap: #B4B6B4, the marks along the channel, is unbound
  disc: hex(0xf7f7f7), // Gap: #F7F7F7, the zoomed dial's disc, is unbound
  word: hex(0x9f9f9f), // Gap: #9F9F9F, "SCORE", is unbound
  score: hex(0x000000, 0.93), // Gap: black 93%, the score, is unbound
  /** 917:6335's angular gradient, from `wheelTurn` round */
  wheel: stops([[0xede9e5, 0], [0xf7f6e6, 0.4464], [0xf0e9ad, 0.6339], [0xe6e4d7, 0.8374], [0xebeae7, 1]]),
  /** The same wheel after the seventh rank, as the owner asked: its yellow a soft red, the cream at its top a little pink */
  wheelFallen: stops([[0xede9e5, 0], [0xf7ede8, 0.4464], [0xf2c4b8, 0.6339], [0xe8ddd8, 0.8374], [0xebeae7, 1]]),
  wheelUnder: hex(0xede9e5), // Gap: #EDE9E5, what the wheel's shadow is cast from, is unbound
  wheelLine: hex(0xe6e6e6), // Gap: #E6E6E6, the line inside the wheel's edges, is unbound
  wheelShade: hex(0x000000, 0.09), // Gap: black 9%, the wheel's two shadows, is unbound
  /** The ring's fill for a good score, from the fill's end round: lime green, in place of 917:6338's gold */
  fillGood: stops([[0x9fe600, 0], [0xb1fd00, 0.2953], [0xcbff5c, 0.4464], [0xcbff5c, 1]]),
  /** And for a score that is not: red */
  fillPoor: stops([[0xe2463b, 0], [0xf4594d, 0.2953], [0xff8a78, 0.4464], [0xff8a78, 1]]),
  arcWhite: hex(0xf8f8f6), // Gap: #F8F8F6, the ring's ground by the fill, is unbound
  arcTint: hex(0xf7f1c1), // Gap: #F7F1C1, the ring's ground at its end, is unbound
  arcShade: hex(0x000000, 0.09), // Gap: black 9%, the shade inside the ring, is unbound
  arcCast: hex(0x000000, 0.11), // Gap: black 11%, the shadow the ring casts, is unbound
  dialShade: hex(0x000000, 0.07), // Gap: black 7%, the shade inside the dial's top edge, is unbound
  rim: hex(0xfcfcfc), // Gap: #FCFCFC, the zoomed dial's minute track, is unbound
  rimEdge: hex(0xe3e3e5), // Gap: #E3E3E5, that track's edge, is unbound
  rimStep: hex(0xc6c6ca), // Gap: #C6C6CA, the line where that track steps down, is unbound
  base: hex(0xfdfdfd), // Gap: #FDFDFD, the base of the dial taken apart, is unbound
  glass: hex(0xffffff, 0.88), // Gap: white 88%, the glass disc, is unbound
  slabSide: hex(0xe4e4e4), // Gap: #E4E4E4, a tilted part's edge, is unbound
  slabLine: hex(0xb9b9b9), // Gap: #B9B9B9, the line round a tilted part, is unbound
};

/** The same colours as Skia reads them, made once */
const sk = (color: string) => Skia.Color(color);
type SkStops = { colors: SkColor[]; positions: number[] };
const skStops = (list: Stops): SkStops => ({ colors: list.colors.map(sk), positions: list.positions });
const K = {
  dial: sk(Ink.dial), dialEdge: sk(Ink.dialEdge), track: sk(Ink.track), holeFill: sk(Ink.holeFill), liftedTop: sk(Ink.liftedTop),
  liftedFoot: sk(Ink.liftedFoot), liftedEdge: sk(Ink.liftedEdge), liftedShadow: sk(Ink.liftedShadow), liftedClose: sk(Ink.liftedClose),
  holeRim: sk(Ink.holeRim), rank: sk(Ink.rank), ring: sk(Ink.ring), channel: sk(Ink.channel),
  channelShade: sk(Ink.channelShade), channelWall: sk(Ink.channelWall), channelTick: sk(Ink.channelTick), disc: sk(Ink.disc),
  word: sk(Ink.word), score: sk(Ink.score), wheel: skStops(Ink.wheel), wheelFallen: skStops(Ink.wheelFallen), wheelUnder: sk(Ink.wheelUnder),
  wheelLine: sk(Ink.wheelLine), wheelShade: sk(Ink.wheelShade), fillGood: skStops(Ink.fillGood), fillPoor: skStops(Ink.fillPoor),
  arcTint: sk(Ink.arcTint), arcShade: sk(Ink.arcShade), arcCast: sk(Ink.arcCast), dialShade: sk(Ink.dialShade),
  rim: sk(Ink.rim), rimEdge: sk(Ink.rimEdge), rimStep: sk(Ink.rimStep), base: sk(Ink.base), glass: sk(Ink.glass),
  slabSide: sk(Ink.slabSide), slabLine: sk(Ink.slabLine), black: sk('#000000'), clear: sk('rgba(0,0,0,0)'),
  contentPrimary: sk(ColorScale.contentPrimary), contentTertiary: sk(ColorScale.contentTertiary),
  /** The ring's pale ground, to where the fill stops: white there, and its tint from `arcPale` degrees before it */
  arcGround: { colors: [sk(Ink.arcTint), sk(Ink.arcTint), sk(Ink.arcWhite)], positions: [0, 1 - arcPale / 360, 1] },
  glow: { colors: [sk(hex(0x47e05a, 0)), sk(hex(0x47e05a, 0.16)), sk(hex(0x47e05a, 0.62))], positions: [0, 0.45, 1] },
  glowBand: { colors: [sk(Ink.glowDeep), sk(Ink.glowMid), sk(Ink.glowBright)], positions: [0, 0.55, 1] },
  glowMid: sk(Ink.glowMid),
  tipLight: { colors: [sk(hex(0xa5ffa0, 0.6)), sk(hex(0xa5ffa0, 0))], positions: [0, 1] },
};

/** The frame's numeral (433:5158), as its picture has it: a slab-footed 1 with a straight flag, traced in 29 places */
const oneOutline: [number, number][] = [
  [0.542, 0.0], [0.696, 0.0], [0.701, 0.003], [0.696, 0.087], [0.696, 0.827], [0.701, 0.851], [0.722, 0.88],
  [0.767, 0.898], [0.8, 0.903], [0.998, 0.904], [1.0, 0.997], [0.995, 1.0], [0.214, 1.0], [0.002, 1.0],
  [0.0, 0.908], [0.005, 0.903], [0.214, 0.903], [0.249, 0.898], [0.283, 0.886], [0.306, 0.866], [0.314, 0.853],
  [0.321, 0.825], [0.321, 0.219], [0.314, 0.213], [0.297, 0.216], [0.007, 0.337], [0.0, 0.335], [0.002, 0.219],
  [0.347, 0.076],
];

// MARK: - Where the dial's parts are

type Point = { x: number; y: number };
/** A part's middle, how large it is drawn, how far it is tilted back (the share of its height left), how much is seen */
type Part = { middle: Point; scale: number; squash: number; shown: number };
const part = (at: Point, scale = 1, squash = 1, shown = 1): Part => ({ middle: at, scale, squash, shown });
type Ring = { place: Part; inner: number; outer: number; from: number; sweep: number; fillAt: number; fillGrowsBack: boolean; shadow: number };
type Tilted = { middle: Point; scale: number; squash: number; wall: number; shown: number };
type Places = {
  face: Part; faceZoom: number; faceWall: number; faceShade: number; words: number;
  faceWindow: { middle: Point; width: number; height: number };
  disc: { middle: Point; width: number; height: number }; discShown: number;
  ring: Ring; score: Part; rim: Part; rimGround: number; rimSides: number; glass: Tilted; base: Tilted;
};

/** What of the dial is shown (Swift `FundRankBadge.Showing`): the whole dial, zoomed into its ring, or taken apart */
export type FundRankBadgeShowing = 'rank' | 'score' | 'parts';

/**
 * Where each of the dial's parts is, in its own 200 × 200, for each way it is shown (Swift `FundDial.Places`). Taken
 * apart, `apart` is how many of the parts under the face are out from it: none, with the dial only tilted back, its
 * ring and score still on its face; then the ring of ticks, the ring, the glass disc with the score, and the base.
 */
function placesOf(showing: FundRankBadgeShowing, apart = 4): Places {
  const whole: Ring = {
    place: part(arcMiddle), inner: arc.inner, outer: arc.outer, from: arc.from, sweep: arc.sweep, fillAt: arc.from + arc.sweep,
    fillGrowsBack: true, shadow: 1,
  };
  if (showing === 'rank') {
    return {
      face: part(middle), faceZoom: 1, faceWall: 0, faceShade: 1, words: 1,
      faceWindow: { middle, width: (wheel.outer + 2) * 2, height: (wheel.outer + 2) * 2 },
      // The wheel is open in the middle: there is no disc under it
      disc: { middle, width: wheel.outer * 2, height: wheel.outer * 2 }, discShown: 0,
      ring: whole, score: part(scoreMiddle),
      // Out of sight, and a little small, behind the dial
      rim: part({ x: 100, y: 100 }, 0.92, 1, 0), rimGround: 0, rimSides: 0,
      glass: { middle: scoreMiddle, scale: 0.3, squash: 1, wall: 0, shown: 0 },
      base: { middle, scale: 0.8, squash: 1, wall: 0, shown: 0 },
    };
  }
  if (showing === 'score') {
    return {
      // The face has grown about the ring, which is now at the zoomed ring's middle, and is gone
      face: part({ x: zoomedRing.middle.x - (arcMiddle.x - middle.x), y: zoomedRing.middle.y - (arcMiddle.y - middle.y) }, 1, 1, 0),
      faceZoom: zoom, faceWall: 0, faceShade: 0, words: 0,
      faceWindow: { middle: zoomedDisc.middle, width: zoomedDisc.radius * 2, height: zoomedDisc.radius * 2 },
      disc: { middle: zoomedDisc.middle, width: zoomedDisc.radius * 2, height: zoomedDisc.radius * 2 }, discShown: 1,
      ring: {
        place: part(zoomedRing.middle), inner: zoomedRing.inner, outer: zoomedRing.outer, from: zoomedRing.start, sweep: zoomedRing.sweep,
        fillAt: zoomedRing.start, fillGrowsBack: false, shadow: 1,
      },
      // Out with the face, which carries it up past the rim
      score: part({ x: zoomedRing.middle.x + (scoreMiddle.x - arcMiddle.x) * zoom, y: zoomedRing.middle.y + (scoreMiddle.y - arcMiddle.y) * zoom }, zoom, 1, 0),
      rim: part({ x: 100, y: 100 }), rimGround: 1, rimSides: 0,
      glass: { middle: zoomedRing.middle, scale: 0.3, squash: 1, wall: 0, shown: 0 },
      base: { middle: zoomedDisc.middle, scale: 0.8, squash: 1, wall: 0, shown: 0 },
    };
  }
  // 454:10528. The wheel is wider than the watch's dial the picture is of (94.9), and is drawn as large as that was
  const tilted = part({ x: 98.7, y: 81.5 }, (1.312 * 94.9) / wheel.outer, 0.571);
  // Where a point of the dial's 200 is on the tilted face
  const onFace = (at: Point): Point => ({
    x: tilted.middle.x + (at.x - middle.x) * tilted.scale,
    y: tilted.middle.y + (at.y - middle.y) * tilted.scale * tilted.squash,
  });
  // How far over its place a part waits, behind the part over it, before it is out
  const wait = 42;
  const apartRing: Ring = { ...whole };
  if (apart >= 2) {
    // As large as the picture's ring (43 out), and higher than that ring's middle, since only its lower half is there
    apartRing.place = part({ x: 97.0, y: 176 }, (1.572 * 43) / arc.outer, 0.445);
    apartRing.shadow = 0.25;
  } else {
    apartRing.place = part(onFace(arcMiddle), tilted.scale, tilted.squash);
  }
  return {
    face: tilted, faceZoom: 1, faceWall: 2.9, faceShade: 0, words: 0,
    faceWindow: { middle: tilted.middle, width: 254, height: 146 },
    disc: { middle: tilted.middle, width: 248, height: 141.6 }, discShown: 0,
    ring: apartRing,
    // The picture has the score nearly upright on its disc; until the disc is out it is on the face
    score: apart >= 3 ? part({ x: 98.4, y: 235.4 }, 1.3, 0.89) : part(onFace(scoreMiddle), tilted.scale, tilted.squash),
    rim: apart >= 1 ? part({ x: 97.8, y: 157.2 }, 1.068, 0.42, 0.6) : part({ x: 97.8, y: 157.2 - wait }, 0.9, 0.42, 0),
    rimGround: 0, rimSides: 1,
    glass: apart >= 3
      ? { middle: { x: 95.4, y: 223.6 }, scale: 1, squash: glass.squash, wall: glass.wall, shown: 1 }
      : { middle: { x: 95.4, y: 223.6 - wait }, scale: 0.85, squash: glass.squash, wall: glass.wall, shown: 0 },
    base: apart >= 4
      ? { middle: { x: 96.5, y: 257.5 }, scale: 1, squash: base.squash, wall: base.wall, shown: 1 }
      : { middle: { x: 96.5, y: 257.5 - wait }, scale: 0.85, squash: base.squash, wall: base.wall, shown: 0 },
  };
}

/** The places as one list of numbers, which the drawing goes between; `P` names each */
const P = {
  faceX: 0, faceY: 1, faceScale: 2, faceSquash: 3, faceShown: 4, faceZoom: 5, faceWall: 6, faceShade: 7, words: 8,
  winX: 9, winY: 10, winW: 11, winH: 12, discX: 13, discY: 14, discW: 15, discH: 16, discShown: 17,
  ringX: 18, ringY: 19, ringScale: 20, ringSquash: 21, ringInner: 22, ringOuter: 23, ringFrom: 24, ringSweep: 25, ringFillAt: 26, ringShadow: 27,
  scoreX: 28, scoreY: 29, scoreScale: 30, scoreSquash: 31, scoreShown: 32,
  rimX: 33, rimY: 34, rimScale: 35, rimSquash: 36, rimShown: 37, rimGround: 38, rimSides: 39,
  glassX: 40, glassY: 41, glassScale: 42, glassSquash: 43, glassWall: 44, glassShown: 45,
  baseX: 46, baseY: 47, baseScale: 48, baseSquash: 49, baseWall: 50, baseShown: 51,
} as const;

function flatten(at: Places): number[] {
  return [
    at.face.middle.x, at.face.middle.y, at.face.scale, at.face.squash, at.face.shown, at.faceZoom, at.faceWall, at.faceShade, at.words,
    at.faceWindow.middle.x, at.faceWindow.middle.y, at.faceWindow.width, at.faceWindow.height,
    at.disc.middle.x, at.disc.middle.y, at.disc.width, at.disc.height, at.discShown,
    at.ring.place.middle.x, at.ring.place.middle.y, at.ring.place.scale, at.ring.place.squash, at.ring.inner, at.ring.outer, at.ring.from,
    at.ring.sweep, at.ring.fillAt, at.ring.shadow,
    at.score.middle.x, at.score.middle.y, at.score.scale, at.score.squash, at.score.shown,
    at.rim.middle.x, at.rim.middle.y, at.rim.scale, at.rim.squash, at.rim.shown, at.rimGround, at.rimSides,
    at.glass.middle.x, at.glass.middle.y, at.glass.scale, at.glass.squash, at.glass.wall, at.glass.shown,
    at.base.middle.x, at.base.middle.y, at.base.scale, at.base.squash, at.base.wall, at.base.shown,
  ];
}

// MARK: - The dial's two tones and its score

/** After the seventh rank (`FundRanking.best`) the wheel's yellow is a soft red */
const fallen = (rank: string) => (Number.parseInt(rank, 10) || 1) > FundRanking.best;
/** The ring is lime green for a good score, from 4 as the lists' ratings go green, and red for one under it */
const good = (score: number) => {
  'worklet';
  return score >= 4;
};
/** The share of the ring that is filled for a score: as much as the score is of five */
const share = (score: number) => {
  'worklet';
  return Math.min(1, Math.max(0, score / 5));
};
/** The rank's size: one figure at the frame's 41, two at 38, where they are as wide as the frame's "23" */
const rankFigure = (rank: string) => {
  'worklet';
  return rank.length > 1 ? 38 : 41;
};
/** A rank's size on the dial as a picture: one figure as tall as the picture's numeral, two at 34 */
const rankSizeOf = (rank: string) => (rank.length > 1 ? 34 : 46);
/** How the dial goes from one of its colours to the other, as it is turned from a rank to the next */
const toneChange = easeInOut(0.35);
/** "3.7" */
const figure = (score: number) => score.toFixed(1);

/** Where a point is: `out` from `about`, `degrees` round from its top, clockwise */
function point(out: number, degrees: number, about?: Point): Point {
  'worklet';
  // Not a default parameter: the worklet plugin does not carry what a default reads to the UI thread
  const at = about ?? middle;
  const turn = (degrees * Math.PI) / 180;
  return { x: at.x + out * Math.sin(turn), y: at.y - out * Math.cos(turn) };
}

/**
 * How much of a marker is drawn when it is `degrees` round from the top: none of it under the rank at twelve (within
 * 12 degrees), all of it from 26 away; with `foot` at 1, none within 40 degrees of the foot either. The watch's hour
 * markers themselves (`FundDial.Markers`) are drawn by no dial now, and are not ported.
 */
function markerShows(degrees: number, foot = 0): number {
  'worklet';
  const away = Math.abs((((degrees % 360) + 540) % 360) - 180);
  const atTop = Math.min(1, Math.max(0, (away - 12) / 14));
  const atFoot = Math.min(1, Math.max(0, (180 - away - 40) / 14));
  return atTop * (1 - foot * (1 - atFoot));
}

// MARK: - Drawing (worklets)

/** Swift's `.rounded()`: halves away from nought */
function rounded(value: number) {
  'worklet';
  return Math.sign(value) * Math.round(Math.abs(value));
}

function clamp01(value: number) {
  'worklet';
  return Math.min(1, Math.max(0, value));
}

function fill(color: SkColor, alpha = 1) {
  'worklet';
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(color);
  if (alpha !== 1) paint.setAlphaf(color[3] * alpha);
  return paint;
}

function stroke(color: SkColor, width: number, alpha = 1) {
  'worklet';
  const paint = fill(color, alpha);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(width);
  paint.setStrokeCap(StrokeCap.Butt);
  return paint;
}

/** A paint blurred by `sigma`, for a shadow (a SwiftUI shadow's radius is the blur's sigma here) */
function blurred(color: SkColor, sigma: number, alpha = 1) {
  'worklet';
  const paint = fill(color, alpha);
  if (sigma > 0.05) paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true));
  return paint;
}

/** A sweep all the way round `c`, its colours starting `start` degrees from the trailing side, clockwise */
function sweepRound(cx: number, cy: number, list: SkStops, start: number) {
  'worklet';
  const turn = (start * Math.PI) / 180;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const matrix = Skia.Matrix([cos, -sin, cx - cos * cx + sin * cy, sin, cos, cy - sin * cx - cos * cy, 0, 0, 1]);
  return Skia.Shader.MakeSweepGradient(cx, cy, list.colors, list.positions, TileMode.Clamp, matrix);
}

/** A sweep from `start` to `end` degrees from the trailing side, clockwise; its end colours beyond them */
function sweepBetween(cx: number, cy: number, list: SkStops, start: number, end: number) {
  'worklet';
  let from = start;
  let to = end;
  while (from < 0) {
    from += 360;
    to += 360;
  }
  return Skia.Shader.MakeSweepGradient(cx, cy, list.colors, list.positions, TileMode.Clamp, null, 0, from, to);
}

/** Draws in a layer at `alpha`, or not at all when it is nothing */
function faded(canvas: SkCanvas, alpha: number, draw: () => void) {
  'worklet';
  if (alpha <= 0.002) return;
  if (alpha >= 0.998) {
    draw();
    return;
  }
  const paint = Skia.Paint();
  paint.setAlphaf(alpha);
  canvas.saveLayer(paint);
  draw();
  canvas.restore();
}

function scaleAbout(canvas: SkCanvas, x: number, y: number, about: Point) {
  'worklet';
  canvas.translate(about.x, about.y);
  canvas.scale(x, y);
  canvas.translate(-about.x, -about.y);
}

/** A layer of the dial coming in, `shown` 0 to 1: from a little small (0.84), about the dial's middle */
function layer(canvas: SkCanvas, shown: number, draw: () => void) {
  'worklet';
  faded(canvas, clamp01(shown), () => {
    canvas.save();
    const scale = 0.84 + 0.16 * shown;
    scaleAbout(canvas, scale, scale, middle);
    draw();
    canvas.restore();
  });
}

function circle(x: number, y: number, r: number) {
  'worklet';
  return Skia.PathBuilder.Make().addCircle(x, y, r).build();
}

function oval(x: number, y: number, rx: number, ry: number) {
  'worklet';
  return Skia.PathBuilder.Make().addOval(Skia.XYWHRect(x - rx, y - ry, rx * 2, ry * 2)).build();
}

/** A shape's shadow cast `dx`, `dy` off it, `sigma` soft (SwiftUI's `.shadow`, under the shape) */
function castShade(canvas: SkCanvas, shape: SkPath, color: SkColor, sigma: number, dx: number, dy: number, alpha = 1) {
  'worklet';
  if (alpha <= 0.002) return;
  canvas.save();
  canvas.translate(dx, dy);
  canvas.drawPath(shape, blurred(color, sigma, alpha));
  canvas.restore();
}

/**
 * The shade inside a shape's edges (SwiftUI's `.shadow(.inner(...))`): all but the shape, moved `dx`, `dy`, blurred,
 * and kept to the shape. Laid over it in black at its opacity, which is what the Swift's white multiplied over it is
 */
function innerShade(canvas: SkCanvas, shape: SkPath, color: SkColor, sigma: number, dx: number, dy: number) {
  'worklet';
  const bounds = shape.computeTightBounds();
  const reach = sigma * 3 + Math.abs(dx) + Math.abs(dy) + 4;
  const outside = Skia.PathBuilder.Make()
    .addRect(Skia.XYWHRect(bounds.x - reach, bounds.y - reach, bounds.width + reach * 2, bounds.height + reach * 2))
    .addPath(shape, Skia.Matrix([1, 0, dx, 0, 1, dy, 0, 0, 1]))
    .setFillType(FillType.EvenOdd)
    .build();
  canvas.save();
  canvas.clipPath(shape, ClipOp.Intersect, true);
  canvas.drawPath(outside, blurred(color, sigma));
  canvas.restore();
}

/** A part of a ring about `c`: between two radii, from `from` degrees round from the top for `sweep`, ends cut straight */
function bandPath(inner: number, outer: number, from: number, sweep: number, cx = 0, cy = 0): SkPath | null {
  'worklet';
  if (sweep <= 0.01 || outer <= inner) return null;
  return Skia.PathBuilder.Make()
    .arcToOval(Skia.XYWHRect(cx - outer, cy - outer, outer * 2, outer * 2), from - 90, sweep, true)
    .arcToOval(Skia.XYWHRect(cx - inner, cy - inner, inner * 2, inner * 2), from + sweep - 90, -sweep, false)
    .close()
    .build();
}

/** A band of a ring with its four corners rounded, about the origin */
function roundBandPath(inner: number, outer: number, from: number, sweep: number, corner: number): SkPath | null {
  'worklet';
  if (sweep <= 0.01 || outer <= inner || inner <= 0) return null;
  const about = { x: 0, y: 0 };
  // No rounder than half the band's width, or half its length along its inside
  const round = Math.min(corner, (outer - inner) / 2, (((sweep * Math.PI) / 180) * inner) / 2);
  const turnOut = ((round / outer) * 180) / Math.PI;
  const turnIn = ((round / inner) * 180) / Math.PI;
  const end = from + sweep;
  const at = (out: number, degrees: number) => point(out, degrees, about);
  const b = Skia.PathBuilder.Make();
  const start = at(outer, from + turnOut);
  b.moveTo(start.x, start.y);
  b.arcToOval(Skia.XYWHRect(-outer, -outer, outer * 2, outer * 2), from + turnOut - 90, sweep - turnOut * 2, false);
  let p = at(outer, end);
  let q = at(outer - round, end);
  b.arcToTangent(p.x, p.y, q.x, q.y, round);
  p = at(inner + round, end);
  b.lineTo(p.x, p.y);
  p = at(inner, end);
  q = at(inner, end - turnIn);
  b.arcToTangent(p.x, p.y, q.x, q.y, round);
  b.arcToOval(Skia.XYWHRect(-inner, -inner, inner * 2, inner * 2), end - turnIn - 90, -(sweep - turnIn * 2), false);
  p = at(inner, from);
  q = at(inner + round, from);
  b.arcToTangent(p.x, p.y, q.x, q.y, round);
  p = at(outer - round, from);
  b.lineTo(p.x, p.y);
  p = at(outer, from);
  q = at(outer, from + turnOut);
  b.arcToTangent(p.x, p.y, q.x, q.y, round);
  b.close();
  return b.build();
}

/** The wheel's outline: its round and its opening, each `inset` into the wheel */
function wheelBand(inset = 0) {
  'worklet';
  return Skia.PathBuilder.Make()
    .addCircle(middle.x, middle.y, wheel.outer - inset)
    .addCircle(middle.x, middle.y, wheel.inner + inset)
    .setFillType(FillType.EvenOdd)
    .build();
}

/** A face to draw words in: the font, its size, and how far under the middle of its line its baseline is */
type Face = { font: SkFont; size: number; rise: number; capShare: number };

/** How wide a run of text is set, by its letters' advances */
function advance(face: Face, text: string) {
  'worklet';
  if (text.length === 0) return 0;
  const widths = face.font.getGlyphWidths(face.font.getGlyphIDs(text));
  let total = 0;
  for (let place = 0; place < widths.length; place += 1) total += widths[place];
  return total;
}

/** Text with its line's middle at the origin, as SwiftUI's `.position` sets a `Text`'s frame */
function centred(canvas: SkCanvas, face: Face, text: string, color: SkColor, alpha = 1) {
  'worklet';
  canvas.drawText(text, -advance(face, text) / 2, face.rise, fill(color, alpha), face.font);
}

/**
 * The system's changing numbers (`.contentTransition(.numericText)`) from `from` to `to`, `t` of the way, their
 * line's middle at the origin: a character both have in one place slides to where it now is; one that changes goes
 * out one way and its new one comes in from the other, upward when the figure grows.
 */
function rolling(canvas: SkCanvas, face: Face, from: string, to: string, t: number, color: SkColor, alpha: number, up: boolean) {
  'worklet';
  if (alpha <= 0.002) return;
  const shift = face.size * 0.6 * (up ? 1 : -1);
  const placesOfRun = (text: string) => {
    const xs: number[] = [];
    let x = -advance(face, text) / 2;
    for (let place = 0; place < text.length; place += 1) {
      xs.push(x);
      x += advance(face, text[place]);
    }
    return xs;
  };
  const xFrom = placesOfRun(from);
  const xTo = placesOfRun(to);
  const come = clamp01(t);
  for (let place = 0; place < to.length; place += 1) {
    const kept = place < from.length && from[place] === to[place];
    const x = kept ? xFrom[place] + (xTo[place] - xFrom[place]) * t : xTo[place];
    const y = kept ? 0 : (1 - t) * shift;
    canvas.drawText(to[place], x, face.rise + y, fill(color, alpha * (kept ? 1 : come)), face.font);
  }
  if (come < 1) {
    for (let place = 0; place < from.length; place += 1) {
      if (place < to.length && from[place] === to[place]) continue;
      canvas.drawText(from[place], xFrom[place], face.rise - t * shift, fill(color, alpha * (1 - come)), face.font);
    }
  }
}

/** The fonts the dial draws in: GT Walsheim Medium, its own face here, as the owner asked of all its lettering */
type DialFaces = {
  rank41: Face; rank38: Face; score: Face; rankLetters: Face; scoreLetters: Face; swiss: Face; picture34: Face; picture46: Face;
};

function useDialFaces(): DialFaces | null {
  const typeface = useTypeface(require('../../assets/fonts/GTWalsheim-Medium.otf'));
  return useMemo(() => {
    if (!typeface) return null;
    const make = (size: number): Face => {
      const font = Skia.Font(typeface, size);
      const metrics = font.getMetrics();
      const capShare = font.measureText('H').height / size;
      return { font, size, rise: (-metrics.ascent - metrics.descent) / 2, capShare };
    };
    // The size at which the face's capitals are as tall as the frame's
    const capShare = Math.max(make(100).capShare || 0.7, 0.1);
    return {
      rank41: make(41), rank38: make(38), score: make(scoreSize),
      rankLetters: make(rankLettersTall / capShare), scoreLetters: make(scoreLettersTall / capShare),
      swiss: make(lettering.rankSize), picture34: make(34), picture46: make(46),
    };
  }, [typeface]);
}

/** A word on the dial, each letter where the frame has it, its foot's middle on its place */
function drawLetters(canvas: SkCanvas, letters: Letter[], face: Face, color: SkColor, alpha: number) {
  'worklet';
  if (alpha <= 0.002) return;
  const paint = fill(color, alpha);
  for (let place = 0; place < letters.length; place += 1) {
    const its = letters[place];
    canvas.save();
    canvas.translate(its.foot.x, its.foot.y);
    canvas.rotate(its.turned, 0, 0);
    canvas.drawText(its.letter, -advance(face, its.letter) / 2, 0, paint, face.font);
    canvas.restore();
  }
}

/** 917:6335: the shadow the wheel casts, 0 3 36 at 9%, on the page and into its own opening */
function drawWheelCast(canvas: SkCanvas) {
  'worklet';
  const band = wheelBand();
  castShade(canvas, band, K.wheelShade, wheelCast.soft, 0, wheelCast.down);
  canvas.drawPath(band, fill(K.wheelUnder));
}

/** The wheel in its colours, which go round it from `wheelTurn`, turned `spin`; the soft red over it `fallen` of the way */
function drawWheel(canvas: SkCanvas, fallenShare: number, spin: number) {
  'worklet';
  const band = wheelBand();
  canvas.save();
  canvas.rotate(spin, middle.x, middle.y);
  const paint = fill(K.wheelUnder);
  paint.setShader(sweepRound(middle.x, middle.y, K.wheel, wheelTurn));
  canvas.drawPath(band, paint);
  if (fallenShare > 0.002) {
    const over = fill(K.wheelUnder);
    over.setShader(sweepRound(middle.x, middle.y, K.wheelFallen, wheelTurn));
    over.setAlphaf(clamp01(fallenShare));
    canvas.drawPath(band, over);
  }
  canvas.restore();
}

/** The shade inside the wheel's edges (0 6 14 at 9%) and the line inside them, which stay as the wheel is turned */
function drawWheelEdge(canvas: SkCanvas) {
  'worklet';
  innerShade(canvas, wheelBand(), K.wheelShade, wheelShade.soft, 0, wheelShade.down);
  canvas.drawPath(wheelBand(wheel.line / 2), stroke(K.wheelLine, wheel.line)); // Gap: the wheel's line is 1 thick
}

/**
 * 917:6338: the half ring about the origin, and its fill, `filled` degrees of it from `fillAt`: lime green for a good
 * score and red for one that is not (`goodShare` is how far the green is over the red). The frame fills the ring with
 * one angular gradient whose two ends meet where the fill stops; here the fill and the ground are two bands that meet
 * there, so that the fill can go round with the score. The caller draws it 99 across to its 96 down.
 */
function drawScoreArc(
  canvas: SkCanvas, inner: number, outer: number, from: number, sweep: number, fillAt: number, growsBack: boolean, filled: number,
  goodShare: number, shadow: number,
) {
  'worklet';
  const whole = bandPath(inner, outer, from, sweep);
  if (!whole) return;
  // Where the fill stops, which moves with the score
  const seam = growsBack ? fillAt - filled : fillAt + filled;
  castShade(canvas, whole, K.arcCast, arcCast.soft, arcCast.across, 0, shadow);
  canvas.drawPath(whole, fill(K.arcTint));
  // The bands are drawn from the top and turned to where the fill stops
  canvas.save();
  canvas.rotate(seam, 0, 0);
  canvas.scale(growsBack ? 1 : -1, 1);
  const ground = bandPath(inner, outer, -(sweep - filled), sweep - filled);
  if (ground) {
    const paint = fill(K.arcTint);
    paint.setShader(sweepRound(0, 0, K.arcGround, -90));
    canvas.drawPath(ground, paint);
  }
  const fillBand = bandPath(inner, outer, 0, filled);
  if (fillBand) {
    // The red, and the green over it for a good score
    const poor = fill(K.arcTint);
    poor.setShader(sweepRound(0, 0, K.fillPoor, -90));
    canvas.drawPath(fillBand, poor);
    if (goodShare > 0.002) {
      const green = fill(K.arcTint);
      green.setShader(sweepRound(0, 0, K.fillGood, -90));
      green.setAlphaf(clamp01(goodShare));
      canvas.drawPath(fillBand, green);
    }
  }
  canvas.restore();
  innerShade(canvas, whole, K.arcShade, arcShade.soft, arcShade.across, 0);
}

/**
 * The ranks as if written round the wheel in order, an hour apart: the wheel turned `turned` degrees from where the
 * rank `anchor` was at its top. The rank at the top and the one either side of it are drawn, each where it is round
 * the wheel and turned as the wheel is there, through the window between the wheel's words (`rankWindow`). Until all
 * of the top rank's digits are in (`all`), only it is drawn, its digits coming as `from` goes to `to`.
 */
function drawRankRing(
  canvas: SkCanvas, faces: DialFaces, turned: number, anchor: number, ranks: number, all: boolean, from: string, to: string, t: number,
) {
  'worklet';
  const last = Math.max(ranks, 1);
  const top = Math.min(Math.max(anchor + rounded(turned / rankHour), 1), last);
  canvas.saveLayer();
  for (let rank = Math.max(top - 1, 1); rank <= Math.min(top + 1, last); rank += 1) {
    const isTop = rank === top;
    if (!all && !isTop) continue;
    // How far round from the top this rank is
    const round = turned - (rank - anchor) * rankHour;
    const away = clamp01((Math.abs(round) - rankWindow.near) / (rankWindow.far - rankWindow.near));
    const written = String(rank);
    const scale = 1 - (1 - rankWindow.small) * away;
    const alpha = 1 - away * away * (3 - 2 * away);
    const at = point(rankOut, rankAt + round);
    canvas.save();
    canvas.translate(at.x, at.y);
    canvas.rotate(round, 0, 0);
    canvas.scale(scale, scale);
    // Gap: Outfit Bold 41 in the frame; GT Walsheim Medium here (`rankFigure`), two figures at 38
    if (isTop && (!all || t < 1)) {
      const face = Math.max(to.length, from.length) > 1 ? faces.rank38 : faces.rank41;
      rolling(canvas, face, from, to, t, K.contentPrimary, alpha, true);
    } else {
      centred(canvas, written.length > 1 ? faces.rank38 : faces.rank41, written, K.contentPrimary, alpha);
    }
    canvas.restore();
  }
  // The window: across the wheel's top between its two words, soft at its two sides
  const mask = Skia.Paint();
  mask.setBlendMode(BlendMode.DstIn);
  mask.setShader(Skia.Shader.MakeLinearGradient(
    { x: rankMiddle.x - rankWindow.gone, y: 0 }, { x: rankMiddle.x + rankWindow.gone, y: 0 },
    [K.clear, K.black, K.black, K.clear],
    [0, (rankWindow.gone - rankWindow.clear) / (rankWindow.gone * 2), (rankWindow.gone + rankWindow.clear) / (rankWindow.gone * 2), 1],
    TileMode.Clamp,
  ));
  canvas.drawRect(Skia.XYWHRect(-20, -20, SIDE + 40, SIDE + 40), mask);
  canvas.restore();
}

/**
 * A disc tilted back, as the parts of the dial taken apart are, about the origin: its top, an ellipse `squash` of the
 * disc's height, and under it its edge, `wall` deep, in a line. With a hole, it is drawn in its top, under its middle.
 */
function drawSlab(canvas: SkCanvas, discRadius: number, squash: number, wall: number, top: SkColor, withHole: boolean) {
  'worklet';
  const across = discRadius;
  const deep = discRadius * squash;
  const topShape = oval(0, 0, across, deep);
  let side = topShape;
  if (wall > 0.01) {
    // Over the top's far half, down the trailing side, back under the lower ellipse's near half, and up
    side = Skia.PathBuilder.Make()
      .arcToOval(Skia.XYWHRect(-across, -deep, across * 2, deep * 2), 180, 180, true)
      .lineTo(across, wall)
      .arcToOval(Skia.XYWHRect(-across, wall - deep, across * 2, deep * 2), 0, 180, false)
      .close()
      .build();
  }
  canvas.drawPath(side, fill(K.slabSide));
  canvas.drawPath(side, stroke(K.slabLine, 0.4)); // Gap: the line round a tilted part is 0.4, not the hairline
  canvas.drawPath(topShape, fill(top));
  canvas.drawPath(topShape, stroke(K.slabLine, 0.4, 0.7));
  if (withHole) {
    const bore = oval(0, base.hole.down, base.hole.across, base.hole.deep);
    canvas.drawPath(bore, fill(K.holeFill));
    canvas.drawPath(bore, stroke(K.holeRim, 0.4)); // Gap: the hole's rim is 0.4, not the hairline
  }
}

/** How much of a tick `degrees` round is seen in the dial taken apart: all within 24 degrees of the sides, none past 40 */
function rimAtSide(degrees: number) {
  'worklet';
  const from = Math.min(Math.abs(degrees - 98), Math.abs(degrees - 262));
  return clamp01((40 - from) / 16);
}

/**
 * The finer minute track (the rim of 454:10540), in its 218: its white, the line where it steps down, and a tick every
 * two degrees, longer at each minute and longer and heavier at each five. `ground` is how much of its white is drawn;
 * with `sides` at 1 only the minutes' ticks at its two sides are, as the ring of ticks in the dial taken apart is seen.
 */
function drawRim(canvas: SkCanvas, ground: number, sides: number) {
  'worklet';
  const about = rim.middle;
  if (ground > 0.01) {
    canvas.drawPath(circle(about.x, about.y, rim.radius), fill(K.rim, ground));
    canvas.drawPath(circle(about.x, about.y, rim.radius - 0.25), stroke(K.rimEdge, 0.5, ground)); // Gap: the track's edge is 0.5
    canvas.drawPath(circle(about.x, about.y, rim.step), stroke(K.rimStep, 0.7, ground)); // Gap: the step's line is 0.7
  }
  for (let place = 0; place < 180; place += 1) {
    const degrees = place * 2;
    const five = place % 15 === 0;
    const minute = place % 3 === 0;
    // Apart, only the minutes' ticks at the two sides are left, all of one short length and one weight
    const shows = (1 - sides * (1 - rimAtSide(degrees))) * (minute ? 1 : 1 - sides);
    if (shows <= 0.01) continue;
    const whole = five ? rim.five : minute ? rim.minute : rim.fine;
    const out = whole + (rim.inner + rim.apart - whole) * sides;
    const weight = (five ? 1.7 : minute ? 0.9 : 0.75) * (1 - sides) + 0.7 * sides;
    const from = point(rim.inner, degrees, about);
    const to = point(out, degrees, about);
    canvas.drawLine(from.x, from.y, to.x, to.y, stroke(K.track, weight, shows));
  }
}

/** The watch's dial itself: its white, its edge, the minute track, the lifted middle, "SWISS MADE" and the hole */
function drawFace(canvas: SkCanvas, faces: DialFaces) {
  'worklet';
  canvas.drawPath(circle(middle.x, middle.y, radius), fill(K.dial));
  canvas.drawPath(circle(middle.x, middle.y, radius - 0.3), stroke(K.dialEdge, 0.6)); // Gap: the dial's edge is 0.6 thick
  // The owner asked for the dial without its numbers: a tick every minute all the way round
  const ticks = Skia.PathBuilder.Make();
  for (let place = 0; place < evenTicks.length; place += 1) {
    const degrees = evenTicks[place];
    const inner = tick.inner + unit * Math.max(0, Math.cos((degrees * Math.PI) / 180));
    const from = point(inner, degrees);
    const to = point(inner + tick.long, degrees);
    ticks.moveTo(from.x, from.y).lineTo(to.x, to.y);
  }
  canvas.drawPath(ticks.build(), stroke(K.track, tick.width));
  if (liftedMiddle) {
    // The middle, lifted: its shadows fall on the track under it, wide and soft below and close all round, and it is
    // lit from above with a light line round its edge
    const knob = circle(middle.x, middle.y, lifted.radius);
    castShade(canvas, knob, K.liftedShadow, lifted.wide.radius, 0, lifted.wide.down);
    canvas.drawPath(knob, fill(K.liftedFoot));
    castShade(canvas, knob, K.liftedClose, lifted.close.radius, 0, lifted.close.down);
    canvas.drawPath(knob, fill(K.liftedFoot));
    const light = fill(K.liftedTop);
    light.setShader(Skia.Shader.MakeLinearGradient(
      { x: middle.x, y: middle.y - lifted.radius }, { x: middle.x, y: middle.y + lifted.radius }, [K.liftedTop, K.liftedFoot], null, TileMode.Clamp,
    ));
    canvas.drawPath(knob, light);
    canvas.drawPath(knob, stroke(K.liftedEdge, 0.7)); // Gap: the light line round the lifted middle is 0.7 thick
  }
  // "SWISS" and "MADE", either side of the foot, each letter turned to be read
  const words: [string, { at: number; over: number }][] = [['SWISS', lettering.swiss], ['MADE', lettering.made]];
  for (let word = 0; word < words.length; word += 1) {
    const text = words[word][0];
    const its = words[word][1];
    const widths: number[] = [];
    let sum = 0;
    for (let place = 0; place < text.length; place += 1) {
      widths.push(advance(faces.swiss, text[place]));
      sum += widths[place];
    }
    // Each letter as wide as it is, and the room between them such that the word goes as far round as the picture's
    const whole = ((its.over * Math.PI) / 180) * lettering.out;
    const between = (whole - sum) / Math.max(text.length - 1, 1);
    let before = 0;
    for (let place = 0; place < text.length; place += 1) {
      // From the word's leading end, which over the foot is the further round
      const along = before + between * place + widths[place] / 2 - whole / 2;
      before += widths[place];
      const degrees = its.at - ((along / lettering.out) * 180) / Math.PI;
      const at = point(lettering.out, degrees);
      canvas.save();
      canvas.translate(at.x, at.y);
      canvas.rotate(degrees - 180, 0, 0);
      centred(canvas, faces.swiss, text[place], K.track);
      canvas.restore();
    }
  }
  // The hole: lighter than the dial, in a thin rim
  const bore = circle(middle.x, middle.y, hole.radius);
  canvas.drawPath(bore, fill(K.holeFill));
  canvas.drawPath(bore, stroke(K.holeRim, hole.rim));
}

/** 437:7894's inner shadow, 0 8 2 at 7%: a soft shade inside the top of the dial's edge, 8 deep at the top */
function drawTopShade(canvas: SkCanvas) {
  'worklet';
  const disc = circle(middle.x, middle.y, radius);
  // All of the dial but the same round 8 lower: what is left is the shade
  const shade = Skia.PathBuilder.Make()
    .addRect(Skia.XYWHRect(middle.x - radius - 12, middle.y - radius - 12, radius * 2 + 24, radius * 2 + 24))
    .addCircle(middle.x, middle.y + 8, radius)
    .setFillType(FillType.EvenOdd)
    .build();
  canvas.save();
  canvas.clipPath(disc, ClipOp.Intersect, true);
  canvas.drawPath(shade, blurred(K.dialShade, 1));
  canvas.restore();
}

/**
 * The ring as the owner's picture has it, about the origin: a white rim raised off the dial casting a wide soft shadow,
 * a channel sunk in it that the rim casts into, small marks along the channel, and the score as a green band with
 * rounded corners, deeper at its inside and brighter at its outside, lighter still at its end, whose light goes on
 * along the channel past that end and dies away.
 */
function drawGlowRing(
  canvas: SkCanvas, inner: number, outer: number, from: number, sweep: number, edgeTurn: number, limeAt: number, growsBack: boolean,
  lime: number, shadow = 0.25,
) {
  'worklet';
  const glowLength = 64.0;
  const lit = 46.0;
  const short = 0.8;
  // The rim outside the channel is thick, as the picture's is: a sixth of the ring across
  const rimWidth = Math.max(ringEdge, (outer - inner) * 0.16);
  const channel = bandPath(inner + ringEdge, outer - rimWidth, from + edgeTurn, sweep - edgeTurn * 2);
  const bandInner = inner + ringEdge;
  const bandOuter = outer - rimWidth;
  const first = Math.max(growsBack ? limeAt - lime : limeAt, from + edgeTurn + short);
  const last = Math.min(growsBack ? limeAt : limeAt + lime, from + sweep - edgeTurn - short);
  const tip = growsBack ? first : last;
  const glow = Math.min(glowLength, Math.max(0.01, growsBack ? tip - from - edgeTurn : from + sweep - edgeTurn - tip));
  const band = roundBandPath(bandInner, bandOuter, first, lime > 0.01 ? Math.max(0, last - first) : 0, (bandOuter - bandInner) * 0.11);
  // The picture's depth is in shadows as wide as the ring is, so they are set by its width
  const wide = outer - inner;
  const whole = bandPath(inner, outer, from, sweep);
  if (whole) {
    // The rim, raised: its shadow falls wide and soft on the dial under it, but not into the ring's middle
    canvas.save();
    canvas.clipPath(circle(0, 0, inner), ClipOp.Difference, true);
    castShade(canvas, whole, K.black, wide * 0.34, 0, wide * 0.3, (shadow / 0.25) * 0.7 * 0.25);
    castShade(canvas, whole, K.black, wide * 0.1, 0, wide * 0.08, (shadow / 0.25) * 0.5 * 0.25);
    canvas.drawPath(whole, fill(K.ring));
    canvas.restore();
  }
  if (!channel) return;
  canvas.drawPath(channel, fill(K.channel));
  // The band's light going on past its end, drawn from the top and turned to the end
  const glowBand = bandPath(bandInner, bandOuter, -glow, glow);
  if (glowBand && lime > 0.01) {
    canvas.save();
    canvas.clipPath(channel, ClipOp.Intersect, true);
    canvas.rotate(tip, 0, 0);
    canvas.scale(growsBack ? 1 : -1, 1);
    const paint = fill(K.glowMid);
    paint.setShader(sweepBetween(0, 0, K.glow, -90 - glow, -90));
    canvas.drawPath(glowBand, paint);
    canvas.restore();
  }
  // The small square marks along the middle of the channel, one every thirty degrees, each turned to the ring
  const marks = Skia.PathBuilder.Make();
  const channelFrom = from + edgeTurn;
  const channelSweep = sweep - edgeTurn * 2;
  const half = ((bandOuter - bandInner) * 0.085) / 2;
  for (let degrees = 0; degrees < 360; degrees += 30) {
    const along = (degrees - channelFrom) % 360;
    const round = along < 0 ? along + 360 : along;
    if (!(round > 10 && round < channelSweep - 10)) continue;
    const at = point((bandInner + bandOuter) / 2, degrees, { x: 0, y: 0 });
    const turn = (degrees * Math.PI) / 180;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const corner = (x: number, y: number) => ({ x: at.x + x * half * cos - y * half * sin, y: at.y + x * half * sin + y * half * cos });
    marks.addPoly([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], true);
  }
  canvas.drawPath(marks.build(), fill(K.channelTick));
  if (band) {
    // The band's greens go from its inside to its outside
    const green = fill(K.glowMid);
    green.setShader(Skia.Shader.MakeTwoPointConicalGradient(
      { x: 0, y: 0 }, bandInner, { x: 0, y: 0 }, bandOuter, K.glowBand.colors, K.glowBand.positions, TileMode.Clamp,
    ));
    canvas.drawPath(band, green);
    // Lighter toward the end that moves
    const tipBand = bandPath(bandInner, bandOuter, 0, lit);
    if (tipBand) {
      canvas.save();
      canvas.clipPath(band, ClipOp.Intersect, true);
      canvas.rotate(tip, 0, 0);
      canvas.scale(growsBack ? 1 : -1, 1);
      const light = fill(K.glowMid);
      light.setShader(sweepBetween(0, 0, K.tipLight, -90, -90 + lit));
      canvas.drawPath(tipBand, light);
      canvas.restore();
    }
  }
  // The channel is sunk under the rim, which casts into it over the band too: a soft shadow under the edge above, and
  // a finer one all the way round where the channel's walls are
  innerShade(canvas, channel, K.channelShade, wide * 0.17, 0, wide * 0.13);
  innerShade(canvas, channel, K.channelWall, wide * 0.05, 0, 0);
}

/** The watch's rank "1", the frame's own numeral traced, in its 22.6 × 32.4 about the origin */
function drawOne(canvas: SkCanvas) {
  'worklet';
  const b = Skia.PathBuilder.Make();
  for (let place = 0; place < oneOutline.length; place += 1) {
    const x = -rankPicture.width / 2 + oneOutline[place][0] * rankPicture.width;
    const y = -rankPicture.height / 2 + oneOutline[place][1] * rankPicture.height;
    if (place === 0) b.moveTo(x, y);
    else b.lineTo(x, y);
  }
  b.close();
  canvas.drawPath(b.build(), fill(K.rank));
}

// MARK: - Turning

/** How far round the dial a place is, in degrees from the top, clockwise */
const roundOf = (at: Point) => {
  'worklet';
  return (Math.atan2(at.x - middle.x, -(at.y - middle.y)) * 180) / Math.PI;
};
/** The outer part, where a drag turns through the ranks: from just outside the ring to a little past the dial's edge */
const outerPart = { from: 56, to: 108 };
/** How far round the finger goes for one rank: an hour */
const turnStep = 30.0;
const onOuterPart = (at: Point) => {
  'worklet';
  const far = Math.hypot(at.x - middle.x, at.y - middle.y);
  return far >= outerPart.from && far <= outerPart.to;
};
/** The finger, there, is going round the dial more than in or out across it */
const goesRound = (way: Point, at: Point) => {
  'worklet';
  const out = { x: at.x - middle.x, y: at.y - middle.y };
  const far = Math.max(Math.hypot(out.x, out.y), 1);
  const across = Math.abs(way.x * out.x + way.y * out.y) / far;
  const round = Math.abs(way.x * out.y - way.y * out.x) / far;
  return round > across * 0.8;
};
/** The rank a turn of `degrees` from `rank` comes to, among `ranks`: one every hour, no further than the first or last */
const rankAfter = (rank: number, degrees: number, ranks: number) => {
  'worklet';
  return Math.min(Math.max(rank + rounded(degrees / turnStep), 1), Math.max(ranks, 1));
};
/** How far the outer part goes for a turn: with the finger between the first rank and the last, a fifth as far past */
const resisted = (degrees: number, rank: number, ranks: number) => {
  'worklet';
  const low = (1 - rank) * turnStep;
  const high = (Math.max(ranks, 1) - rank) * turnStep;
  if (degrees < low) return low + (degrees - low) * 0.2;
  if (degrees > high) return high + (degrees - high) * 0.2;
  return degrees;
};

/** How much larger the dial is while a finger is on it, and how it grows and goes back */
const heldScale = 1.2;
const heldChange = spring(0.42, 0.82);
/** How far the dial goes with the finger: a fifth as far as the finger has gone, and no further than 28 */
const driftShare = 0.2;
const driftMost = 28;
const driftFor = (moved: Point): Point => {
  'worklet';
  const far = Math.hypot(moved.x, moved.y);
  if (far <= 0.01) return { x: 0, y: 0 };
  const reach = Math.min(far * driftShare, driftMost) / far;
  return { x: moved.x * reach, y: moved.y * reach };
};

const layerIn = spring(0.55, 0.68);
const gaugeIn = spring(0.8, 0.86);
const rankIn = spring(0.5, 0.82);
/** How long after one layer the next starts */
const BEAT = 0.11;
/** How long after one digit of the rank the next comes */
const DIGIT_LAG = 0.28;
const detent = spring(0.36, 0.72);
/** The same, as the UI thread starts it when a turn is let go (a spring's numbers are not made in a worklet) */
const detentSpring = springConfig(0.36, 0.72);
const dragLand = spring(0.45, 0.82);
const rippleBackMotion = spring(0.32, 0.9);
const FLIP_TIME = 0.75;
/** How far a drag goes for half a turn: the coin's width */
const DRAG_HALF_TURN = 190;
/** The tab's own change on the fund page (`MutualFundDetailView.tabChange`), which carries the dial between its ways */
const tabChange = spring(0.6, 0.86);
/** A turn's own change on the fund page (`MutualFundDetailView.turn`), which brings the next fund's score */
const turnChange = spring(0.64, 0.8);
/** The dial taken apart: how long it is given to tilt back, the gap to the next part, and how much sooner each comes */
const TILT_TIME = 0.46;
const PART_GAP = 0.24;
const PART_QUICKENS = 0.7;
/** SwiftUI's `rotation3DEffect(perspective: 0.45)`: the eye is the coin's size over the perspective away from it */
const PERSPECTIVE = SIDE / 0.45;

/** The canvas reaches past the dial's room for the shadows, the parts taken apart and the dial held larger */
const CANVAS = { x: -90, y: -60, width: 380, height: 400 };

const Showing = {
  rank: 'rank' as FundRankBadgeShowing,
  score: 'score' as FundRankBadgeShowing,
  parts: 'parts' as FundRankBadgeShowing,
  /** What the fund page's tabs show: "Market" and "Research", in that order */
  under: (tab: number): FundRankBadgeShowing => (tab === 1 ? 'parts' : 'rank'),
  /** How tall the dial is, in its 364 across */
  height: (showing: FundRankBadgeShowing) => (showing === 'parts' ? 321 : 218),
};

export type FundRankBadgeProps = {
  rank?: string;
  /** The fund's score, of five */
  score?: number;
  /** How many ranks there are to turn through */
  ranks?: number;
  showing?: FundRankBadgeShowing;
  /** A tap on the whole dial, where the page has something for it to open. Without it, a tap flips the dial */
  onTap?: () => void;
  /** The dial has been turned to another rank (the Swift's trailing closure) */
  onTurn?: (rank: number) => void;
};

/** The roll of a run of text between two values, on the UI thread */
type Roll = { from: SharedValue<string>; to: SharedValue<string>; t: SharedValue<number>; up: SharedValue<boolean> };
function useRoll(initial: string): Roll {
  const from = useSharedValue(initial);
  const to = useSharedValue(initial);
  const t = useSharedValue(1);
  const up = useSharedValue(true);
  return useMemo(() => ({ from, to, t, up }), [from, to, t, up]);
}
function rollTo(roll: Roll, next: string, motion: Motion, up: boolean) {
  if (roll.to.value === next) return;
  roll.from.value = roll.t.value >= 0.5 ? roll.to.value : roll.from.value;
  roll.to.value = next;
  roll.up.value = up;
  if (motion.kind === 'none') {
    roll.t.value = 1;
    return;
  }
  roll.t.value = 0;
  animate(roll.t, 1, motion);
}

/**
 * The dial at the top of a fund's page. 364 across and 218 tall (321 taken apart); its own 200 is in the middle of its
 * width, 9 down (`FundRankBadge.side`, `.across`). Its shadows, the dial held larger and its parts reach past that.
 */
export function FundRankBadge({ rank = '1', score = 3.7, ranks = 1, showing = 'rank', onTap, onTurn }: FundRankBadgeProps) {
  const reduceMotion = useReducedMotion();
  const suspended = useWidgetGesturesSuspended();
  const faces = useDialFaces();

  const props = useRef({ rank, score, ranks, showing, onTap, onTurn });
  useEffect(() => {
    props.current = { rank, score, ranks, showing, onTap, onTurn };
  });

  /** How far the dial has come in: 0 nothing, 1 the wheel, 2 its words, 3 the ring, 4 the fill and the score, 5 the rank */
  const stage = useRef(0);
  /** Each of the first four steps of the ripple, 0 out to 1 in */
  const lay0 = useSharedValue(0);
  const lay1 = useSharedValue(0);
  const lay2 = useSharedValue(0);
  const lay3 = useSharedValue(0);
  const layOn = useRef([false, false, false, false]);
  /** All of the rank's digits are in, with the ranks either side of it on the wheel; and the top rank's digits coming */
  const digitsAll = useSharedValue(false);
  const digitRoll = useRoll('');
  const scoreRoll = useRoll(figure(0));
  const scoreShare = useSharedValue(share(score));
  const fallenShare = useSharedValue(fallen(rank) ? 1 : 0);
  const goodShare = useSharedValue(good(score) ? 1 : 0);

  /** The ranks round the wheel: the rank at its top when it had been turned `ringSpin`, and the rank last given */
  const ringRank = useRef<number | null>(null);
  const ringRankValue = useSharedValue(Number.parseInt(rank, 10) || 1);
  const ringSpin = useSharedValue(0);
  const seenRank = useRef(Number.parseInt(rank, 10) || 1);

  /** Where the parts are: going from one set of places to another. A page that opens with the dial apart has all out */
  const apartRun = useRef(0);
  const placeFrom = useSharedValue(flatten(placesOf(showing, showing === 'parts' ? 4 : 0)));
  const placeTo = useSharedValue(flatten(placesOf(showing, showing === 'parts' ? 4 : 0)));
  const placeT = useSharedValue(1);
  const growsBack = useSharedValue(showing !== 'score');

  /** The coin: its turn about its upright, its lift, how far it is held larger, and its drift with the finger */
  const turn = useSharedValue(0);
  const turnTo = useRef(0);
  const lift = useSharedValue(0);
  const heldShare = useSharedValue(0);
  const driftX = useSharedValue(0);
  const driftY = useSharedValue(0);
  const held = useRef(false);
  /** `held`, for the UI thread, which moves the dial with the finger */
  const heldOn = useSharedValue(false);
  const landing = useRef(0);
  /** How far round the outer part has been turned, in degrees, and where it was when the drag began */
  const spin = useSharedValue(0);
  const spinNow = useRef(0);
  const spinFrom = useRef(0);

  const busy = useRef(false);
  const onBack = useRef(false);
  const [backShown, setBackShown] = useState(false);
  const dragFrom = useRef<number | null>(null);
  const dragShare = useRef(0);
  const pastEdge = useRef(false);
  /** A drag round the outer part: the rank it began at, and the rank now */
  const turnFrom = useRef<number | null>(null);
  const turnedTo = useRef(0);
  /** This drag was not let begin when it first asked (the dial was busy): it is counted from where it then is */
  const turnRefused = useRef(false);
  /**
   * The drag itself is followed on the UI thread, so that the wheel goes with the finger while the page is busy
   * showing the fund turned to. Where the finger went down, which drag it is (0 not yet, 1 round the ranks, 2 the coin
   * over) and whether that has been settled; then the turn: whether the first move has been seen, whether this side has
   * let it begin (`turnOn`, and `turnFresh` when it is to be counted from here), the rank and the wheel's turn it began
   * at, the ranks there are, how far round the finger has gone, where round it was last, and the rank it is now at.
   */
  const dragStartX = useSharedValue(0);
  const dragStartY = useSharedValue(0);
  const dragMode = useSharedValue(0);
  const dragDecided = useSharedValue(false);
  const turnSeen = useSharedValue(false);
  const turnOn = useSharedValue(false);
  const turnFresh = useSharedValue(false);
  const turnBase = useSharedValue(1);
  const turnRanks = useSharedValue(1);
  const spinBase = useSharedValue(0);
  const turnedBy = useSharedValue(0);
  const turnLast = useSharedValue(0);
  const turnNow = useSharedValue(1);

  // SwiftUI's `DispatchQueue.main.asyncAfter`, cleared if the page goes first
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const all = timers.current;
    return () => {
      all.forEach(clearTimeout);
      all.clear();
    };
  }, []);
  const later = (seconds: number, run: () => void) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      run();
    }, seconds * 1000);
    timers.current.add(timer);
  };

  const setBack = (back: boolean) => {
    onBack.current = back;
    setBackShown(back);
  };

  /** How far the ripple has come, for what is drawn: all of it when the dial is zoomed or apart */
  const reached = () => (props.current.showing === 'rank' ? stage.current : 5);

  /** Each layer, the fill and the score where the ripple now has them, changing on `motion` */
  const showReached = (motion: Motion) => {
    const now = reached();
    [lay0, lay1, lay2, lay3].forEach((value, step) => {
      const on = now > step;
      if (on !== layOn.current[step]) {
        layOn.current[step] = on;
        animate(value, on ? 1 : 0, motion);
      }
    });
    const shown = now > 3 ? props.current.score : 0;
    rollTo(scoreRoll, figure(shown), motion, shown >= (Number.parseFloat(scoreRoll.to.value) || 0));
  };

  /** How many of the rank's digits are in, rolling in as typed digits do */
  const setDigits = (count: number, motion: Motion) => {
    const written = props.current.rank;
    digitsAll.value = count >= allDigits;
    rollTo(digitRoll, count >= allDigits ? written : written.slice(0, count), motion, true);
  };

  const toStage = (next: number, motion: Motion) => {
    stage.current = next;
    showReached(motion);
  };

  /** The places for the way the dial is shown, from wherever it is now, on `motion` */
  const place = (to: FundRankBadgeShowing, parts: number, motion: Motion) => {
    const t = placeT.value;
    const from = placeFrom.value;
    const was = placeTo.value;
    placeFrom.value = from.map((value, index) => value + (was[index] - value) * t);
    placeTo.value = flatten(placesOf(to, parts));
    growsBack.value = to !== 'score';
    if (motion.kind === 'none') {
      placeT.value = 1;
      return;
    }
    placeT.value = 0;
    animate(placeT, 1, motion);
  };

  /** The rank's digits in, one after the other */
  const showDigits = () => {
    if (reduceMotion) {
      setDigits(allDigits, instant);
      return;
    }
    const count = props.current.rank.length;
    for (let digit = 0; digit < count; digit += 1) {
      later(DIGIT_LAG * digit, () => {
        if (stage.current !== 5) return;
        if (digit > 0) Haptics.tabInner();
        // With the last of them, all are in
        setDigits(digit + 1 === count ? allDigits : digit + 1, rankIn);
      });
    }
  };

  /** The layers from `first` in, each in turn, and then the rank; the last of it is done the returned seconds after */
  const ripple = (first: number, start: number) => {
    for (let step = first; step < 4; step += 1) {
      later(start + BEAT * (step - first), () => {
        Haptics.beat(0.25 * (step + 1));
        // The fill takes its time going round
        toStage(step + 1, step === 3 ? gaugeIn : layerIn);
      });
    }
    const rankTime = start + BEAT * (4 - first) + 0.12;
    later(rankTime, () => {
      Haptics.lift();
      toStage(5, rankIn);
      showDigits();
    });
    return rankTime + 0.5;
  };

  /** The ripple back: the rank, then the fill and the score, the ring, and the words, `every` seconds apart */
  const rippleBack = (every: number) => {
    [4, 3, 2, 1].forEach((left, step) => {
      later(every * step, () => {
        if (step > 0) Haptics.beat(0.25 * (left + 1));
        toStage(left, rippleBackMotion);
        // The rank's digits roll out together as the ripple starts back
        setDigits(0, rippleBackMotion);
      });
    });
  };

  /** The coin turns half a turn about its upright, lifting a little as it goes */
  const flipOver = () => {
    Haptics.expand();
    turnTo.current += 180;
    turn.value = withTiming(turnTo.current, { duration: FLIP_TIME * 1000, easing: Easing.bezier(0.45, 0, 0.25, 1) });
    animate(lift, 1, easeOut(FLIP_TIME / 2));
    later(FLIP_TIME / 2, () => animate(lift, 0, easeIn(FLIP_TIME / 2)));
  };

  /** Taken apart: once the dial has tilted back, the parts under its face come out one after the other, with a tick */
  const takeApart = () => {
    const run = apartRun.current;
    if (reduceMotion) {
      place('parts', 4, instant);
      return;
    }
    Haptics.prepare();
    let at = TILT_TIME;
    let gap = PART_GAP;
    for (let step = 1; step <= 4; step += 1) {
      const quick = PART_QUICKENS ** (step - 1);
      later(at, () => {
        if (run !== apartRun.current) return;
        Haptics.beat(0.3 + 0.15 * step);
        place('parts', step, spring(0.3 + 0.26 * quick, 0.76));
      });
      at += gap;
      gap *= PART_QUICKENS;
    }
  };

  // MARK: Coming in

  useEffect(() => {
    if (stage.current !== 0) return;
    // The ring is counted from the rank the dial opens on
    if (ringRank.current === null) {
      ringRank.current = Number.parseInt(rank, 10) || 1;
      ringRankValue.value = ringRank.current;
      ringSpin.value = spinNow.current;
      seenRank.current = ringRank.current;
    }
    if (reduceMotion) {
      toStage(5, instant);
      setDigits(allDigits, instant);
      return;
    }
    Haptics.prepare();
    // The page's push is under way; the ripple starts as it lands
    ripple(0, 0.3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // MARK: Shown another way

  const shownBefore = useRef(showing);
  useEffect(() => {
    if (shownBefore.current === showing) return;
    shownBefore.current = showing;
    // Apart: the dial has tilted back, and its parts come out from under it; any other way, they are back in it
    apartRun.current += 1;
    place(showing, 0, tabChange);
    if (showing === 'parts') takeApart();
    // Zoomed or apart, it is the dial's own side that is shown: a coin left on its other side is turned back
    if (showing !== 'rank' && (onBack.current || stage.current < 5)) {
      setBack(false);
      busy.current = false;
      dragFrom.current = null;
      turnTo.current = Math.round(turnTo.current / 360) * 360;
      turn.value = turnTo.current;
      lift.value = 0;
      stage.current = 5;
      setDigits(allDigits, instant);
    }
    showReached(tabChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showing]);

  // MARK: Another rank or score

  const rankBefore = useRef(rank);
  useEffect(() => {
    if (rankBefore.current === rank) return;
    rankBefore.current = rank;
    // Turned to another rank while the dial is in: all of its digits are
    if (stage.current === 5) setDigits(allDigits, instant);
    animate(fallenShare, fallen(rank) ? 1 : 0, toneChange);
    // A rank given without a turn (another fund's page): once any turn's own ranks have come, the ring is set to it
    seenRank.current = Number.parseInt(rank, 10) || 1;
    later(0.25, () => {
      if (turnFrom.current !== null) return;
      const top = rankAfter(ringRank.current ?? seenRank.current, spinNow.current - ringSpin.value, props.current.ranks);
      if (top === seenRank.current) return;
      ringRank.current = seenRank.current;
      ringRankValue.value = seenRank.current;
      ringSpin.value = spinNow.current;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rank]);

  const scoreBefore = useRef(score);
  useEffect(() => {
    if (scoreBefore.current === score) return;
    const up = score >= scoreBefore.current;
    scoreBefore.current = score;
    animate(scoreShare, share(score), turnChange);
    animate(goodShare, good(score) ? 1 : 0, toneChange);
    if (reached() > 3) rollTo(scoreRoll, figure(score), turnChange, up);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [score]);

  // MARK: Held

  /** Held, the dial goes with the finger: the UI thread moves it (`moved`, in the gestures) */
  const hold = () => {
    held.current = true;
    heldOn.value = true;
    animate(heldShare, 1, heldChange);
  };

  /** Let go, it is back in its place and at its size, and as it lands there, one soft tick: the only one letting go gives */
  const released = () => {
    if (!held.current) return;
    landing.current += 1;
    const mine = landing.current;
    held.current = false;
    heldOn.value = false;
    animate(driftX, 0, heldChange);
    animate(driftY, 0, heldChange);
    animate(heldShare, 0, heldChange, (finished) => {
      if (finished && mine === landing.current && !held.current) Haptics.settle();
    });
  };

  // MARK: Tapped

  /**
   * A tap with nothing for the page to open: the ripple goes back, until only the bare dial is left, a coin, and the
   * coin flips over to its other side, "by advisory". A tap on that side flips it back, and the ripple comes in again.
   */
  const toss = () => {
    if (busy.current || !(onBack.current || stage.current === 5)) return;
    busy.current = true;
    Haptics.prepare();
    Haptics.tap();
    if (reduceMotion) {
      // No turn: the side changes in place
      setBack(!onBack.current);
      turnTo.current += 180;
      turn.value = turnTo.current;
      busy.current = false;
      return;
    }
    if (onBack.current) {
      // Over to the dial's side, and the ripple in once it lands
      flipOver();
      later(FLIP_TIME, () => {
        Haptics.settle();
        setBack(false);
        const done = ripple(1, 0.02);
        later(done, () => {
          busy.current = false;
        });
      });
      return;
    }
    // Back: the rank, then the fill, the ring and the words, as the ripple came in but the other way; then the flip
    const back = 0.08;
    rippleBack(back);
    const flipAt = back * 4 + 0.12;
    later(flipAt, flipOver);
    later(flipAt + FLIP_TIME, () => {
      Haptics.settle();
      setBack(true);
      busy.current = false;
    });
  };

  const tapped = (at: Point) => {
    // Only the round of the dial is tapped
    if (Math.hypot(at.x - SIDE / 2, at.y - SIDE / 2) > SIDE / 2) return;
    const open = props.current.onTap;
    if (open) {
      if (busy.current || onBack.current || stage.current !== 5) return;
      open();
    } else {
      toss();
    }
  };

  // MARK: Turned through the ranks

  /**
   * A drag round the outer part asks to begin: the UI thread follows the finger and turns the wheel with it (`moved`,
   * in the gestures), and asks here, where what the dial is doing is known. It asks with every move until it is let.
   */
  const beginTurn = () => {
    if (turnFrom.current !== null) return;
    const current = Number.parseInt(props.current.rank, 10);
    if (busy.current || onBack.current || stage.current !== 5 || Number.isNaN(current)) {
      turnRefused.current = true;
      return;
    }
    turnFrom.current = current;
    turnedTo.current = current;
    spinFrom.current = spinNow.current;
    turnBase.value = current;
    turnNow.value = current;
    turnRanks.value = props.current.ranks;
    spinBase.value = spinNow.current;
    turnFresh.value = turnRefused.current;
    turnRefused.current = false;
    // Last, so that the UI thread has all of the above when it sees this
    turnOn.value = true;
    hold();
    Haptics.prepare();
  };

  /** The wheel has been turned to another rank: a tick, and the page is told */
  const ticked = (next: number) => {
    if (turnFrom.current === null || next === turnedTo.current) return;
    turnedTo.current = next;
    Haptics.tabInner();
    props.current.onTurn?.(next);
  };

  /**
   * The drag round the outer part let go: it settles on the hour of the rank it was turned to. The UI thread has set
   * the wheel going there as the finger left; here is what this side keeps of it.
   */
  const turnLetGo = () => {
    turnRefused.current = false;
    released();
    const from = turnFrom.current;
    if (from === null) return;
    turnFrom.current = null;
    turnOn.value = false;
    spinNow.current = spinFrom.current + (turnedTo.current - from) * turnStep;
  };

  // MARK: Dragged over

  /** A sideways drag on the coin, `dx` from where it began: the coin turns with the finger, no further than its back */
  const dragged = (dx: number) => {
    if (dragFrom.current === null) {
      if (busy.current || !(onBack.current || stage.current === 5)) return;
      busy.current = true;
      dragFrom.current = turnTo.current;
      hold();
      pastEdge.current = false;
      Haptics.prepare();
      Haptics.tap();
      // On the dial's side the ripple goes back as the drag begins, so that it is the bare dial that turns
      if (!onBack.current) rippleBack(0.04);
    }
    const from = dragFrom.current;
    const amount = Math.max(-1, Math.min(1, dx / DRAG_HALF_TURN));
    dragShare.current = amount;
    turnTo.current = from + 180 * amount;
    turn.value = turnTo.current;
    lift.value = Math.sin(Math.abs(amount) * Math.PI);
    // A tick as the coin goes past edge on, either way
    const past = Math.abs(amount) > 0.5;
    if (past !== pastEdge.current) {
      pastEdge.current = past;
      Haptics.tabInner();
    }
  };

  /** Let go, `velocity` in points a second: past edge on (or flicked on far enough) the coin lands on its other side */
  const letGo = (velocity: number) => {
    released();
    const from = dragFrom.current;
    if (from === null) return;
    dragFrom.current = null;
    const thrown = dragShare.current + (velocity / DRAG_HALF_TURN) * 0.18;
    const over = Math.abs(thrown) >= 0.5;
    const target = over ? from + (thrown > 0 ? 180 : -180) : from;
    const landsOnBack = over ? !onBack.current : onBack.current;
    turnTo.current = target;
    animate(lift, 0, dragLand);
    animate(turn, target, dragLand, () => {
      setBack(landsOnBack);
      if (landsOnBack) {
        busy.current = false;
      } else {
        const done = ripple(1, 0.02);
        later(done, () => {
          busy.current = false;
        });
      }
    });
  };

  // MARK: The gestures

  /**
   * Swift's `DialDragAttach`: a drag that begins only on the dial, and only when where the finger is and the way it is
   * going say so; otherwise it is the page's scroll's. One pan decides by hand which of the two drags it is: round the
   * outer part it turns through the ranks; sideways inside it, it turns the coin over.
   */
  // The gesture is made once and calls this side through here, so a render while a finger is down leaves it be
  const latest = useRef({ tapped, beginTurn, ticked, turnLetGo, dragged, letGo });
  useEffect(() => {
    latest.current = { tapped, beginTurn, ticked, turnLetGo, dragged, letGo };
  });
  const calls = useMemo(
    () => ({
      beginTurn: () => latest.current.beginTurn(),
      ticked: (next: number) => latest.current.ticked(next),
      turnLetGo: () => latest.current.turnLetGo(),
      dragged: (dx: number) => latest.current.dragged(dx),
      letGo: (velocity: number) => latest.current.letGo(velocity),
    }),
    [],
  );
  const touchable = showing === 'rank';
  const pan = usePanGesture(
    useMemo(
      () => {
        // On the UI thread: the wheel is turned there, and this side is told only as a rank goes by
        const moved = (event: { x: number; y: number; translationX: number; translationY: number }) => {
          'worklet';
          const mode = dragMode.value;
          if (mode === 1) {
            const now = roundOf({ x: event.x, y: event.y });
            if (!turnSeen.value) {
              turnSeen.value = true;
              turnedBy.value = 0;
            } else {
              // The shorter way round from where the finger last was
              let gone = now - turnLast.value;
              if (gone > 180) gone -= 360;
              else if (gone < -180) gone += 360;
              turnedBy.value += gone;
            }
            turnLast.value = now;
            if (!turnOn.value) {
              scheduleOnRN(calls.beginTurn);
            } else {
              if (turnFresh.value) {
                turnFresh.value = false;
                turnedBy.value = 0;
              }
              const from = turnBase.value;
              spin.value = spinBase.value + resisted(turnedBy.value, from, turnRanks.value);
              const next = rankAfter(from, turnedBy.value, turnRanks.value);
              if (next !== turnNow.value) {
                turnNow.value = next;
                scheduleOnRN(calls.ticked, next);
              }
            }
          } else if (mode === 2) {
            scheduleOnRN(calls.dragged, event.translationX);
          }
          // The dial goes with the finger while it is held
          if (heldOn.value) {
            const drift = driftFor({ x: event.translationX, y: event.translationY });
            driftX.value = drift.x;
            driftY.value = drift.y;
          }
        };
        const ended = (velocity: number) => {
          'worklet';
          const mode = dragMode.value;
          dragMode.value = 0;
          if (mode === 1) {
            turnSeen.value = false;
            if (turnOn.value) {
              turnOn.value = false;
              spin.value = withSpring(spinBase.value + (turnNow.value - turnBase.value) * turnStep, detentSpring);
            }
            scheduleOnRN(calls.turnLetGo);
          } else if (mode === 2) {
            scheduleOnRN(calls.letGo, velocity);
          }
        };
        return {
          manualActivation: true,
          // Only the whole dial is turned and flipped (`touchable`)
          enabled: !suspended && touchable,
          hitSlop: 12,
          onTouchesDown: (event: { allTouches: { x: number; y: number }[] }) => {
            'worklet';
            const touch = event.allTouches[0];
            if (!touch) return;
            dragStartX.value = touch.x;
            dragStartY.value = touch.y;
            dragMode.value = 0;
            dragDecided.value = false;
            turnSeen.value = false;
          },
          onTouchesMove: (event: { allTouches: { x: number; y: number }[]; handlerTag: number }) => {
            'worklet';
            const touch = event.allTouches[0];
            if (!touch || dragDecided.value) return;
            const at = { x: touch.x, y: touch.y };
            const way = { x: at.x - dragStartX.value, y: at.y - dragStartY.value };
            if (Math.hypot(way.x, way.y) < 6) return;
            dragDecided.value = true;
            const outer = onOuterPart(at);
            let mode = 0;
            if (outer && goesRound(way, at)) mode = 1;
            else if (!outer && Math.abs(way.x) > Math.abs(way.y) * 1.2) mode = 2;
            dragMode.value = mode;
            if (mode !== 0) GestureStateManager.activate(event.handlerTag);
            else GestureStateManager.fail(event.handlerTag);
          },
          onActivate: moved,
          onUpdate: moved,
          onDeactivate: (event: { velocityX: number }) => {
            'worklet';
            ended(event.velocityX);
          },
          onFinalize: () => {
            'worklet';
            ended(0);
          },
        };
      },
      // The shared values are the same ones for as long as the dial is up
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [suspended, touchable],
    ),
  );
  const tap = useTapGesture(
    useMemo(
      () => ({ runOnJS: true, enabled: touchable, onActivate: (event: { x: number; y: number }) => latest.current.tapped({ x: event.x, y: event.y }) }),
      [touchable],
    ),
  );
  const either = useCompetingGestures(pan, tap);

  // MARK: Drawn

  const picture = useDerivedValue(() =>
    createPicture(
      (canvas) => {
        'worklet';
        canvas.translate(-CANVAS.x, -CANVAS.y);
        const t = placeT.value;
        const a = placeFrom.value;
        const b = placeTo.value;
        const p = (index: number) => a[index] + (b[index] - a[index]) * t;
        const shown0 = lay0.value;
        const shown1 = lay1.value;
        const shown2 = lay2.value;
        const shown3 = lay3.value;

        // The base, and the hole in it
        faded(canvas, p(P.baseShown), () => {
          canvas.save();
          canvas.translate(p(P.baseX), p(P.baseY));
          canvas.scale(p(P.baseScale), p(P.baseScale));
          drawSlab(canvas, base.radius, p(P.baseSquash), p(P.baseWall), K.base, true);
          canvas.restore();
        });
        // The glass disc the score is on
        faded(canvas, p(P.glassShown), () => {
          canvas.save();
          canvas.translate(p(P.glassX), p(P.glassY));
          canvas.scale(p(P.glassScale), p(P.glassScale));
          drawSlab(canvas, glass.radius, p(P.glassSquash), p(P.glassWall), K.glass, false);
          canvas.restore();
        });
        // The finer minute track: whole round the zoomed dial, and a ring of ticks in the dial taken apart
        faded(canvas, p(P.rimShown), () => {
          canvas.save();
          canvas.translate(p(P.rimX), p(P.rimY));
          canvas.scale(p(P.rimScale), p(P.rimScale) * p(P.rimSquash));
          canvas.translate(-rim.side / 2, -rim.side / 2);
          drawRim(canvas, p(P.rimGround), p(P.rimSides));
          canvas.restore();
        });
        layer(canvas, shown0, () => {
          // The plain disc the zoomed dial's ring is on
          faded(canvas, p(P.discShown), () => {
            canvas.drawPath(oval(p(P.discX), p(P.discY), p(P.discW) / 2, p(P.discH) / 2), fill(K.disc));
          });
          // 917:6335: the shadow the whole wheel casts on the page, and into its own opening
          faded(canvas, p(P.faceShade), () => drawWheelCast(canvas));
        });
        // The face's edge, once it is tilted
        if (p(P.faceWall) > 0.01) {
          faded(canvas, p(P.faceShown), () => {
            canvas.save();
            canvas.translate(p(P.faceX), p(P.faceY));
            canvas.scale(p(P.faceScale), p(P.faceScale));
            drawSlab(canvas, wheel.outer, p(P.faceSquash), p(P.faceWall), K.dial, false);
            canvas.restore();
          });
        }
        // The outer part, which goes round with a turn: the wheel, whose colours go round with it; the line and the
        // shade at its edges, which stay; its words; and the rank at its top. Let through the face's window
        canvas.save();
        canvas.clipPath(oval(p(P.winX), p(P.winY), p(P.winW) / 2, p(P.winH) / 2), ClipOp.Intersect, true);
        canvas.translate(p(P.faceX) - middle.x, p(P.faceY) - middle.y);
        scaleAbout(canvas, p(P.faceScale), p(P.faceScale) * p(P.faceSquash), middle);
        faded(canvas, p(P.faceShown), () => {
          canvas.save();
          // Zoomed, it grows about the ring until it is past the disc and gone
          scaleAbout(canvas, p(P.faceZoom), p(P.faceZoom), arcMiddle);
          layer(canvas, shown0, () => {
            drawWheel(canvas, fallenShare.value, spin.value);
            drawWheelEdge(canvas);
          });
          if (faces) {
            // 917:6340: "FUND" and "RANK" either side of the rank, in with the ripple's second step
            layer(canvas, shown1, () => drawLetters(canvas, rankLetters, faces.rankLetters, K.contentTertiary, p(P.words)));
            // 917:6337: "SCORE" over the score, which comes with it and keeps its place as the dial is turned
            drawLetters(canvas, scoreLetters, faces.scoreLetters, K.word, clamp01(shown3) * p(P.words));
            // 917:6336: the rank, as if the ranks were written round the wheel
            drawRankRing(
              canvas, faces, spin.value - ringSpin.value, ringRankValue.value, ranks, digitsAll.value,
              digitRoll.from.value, digitRoll.to.value, digitRoll.t.value,
            );
          }
          canvas.restore();
        });
        canvas.restore();
        // 917:6338: the half ring under the score, and the fill in it, which goes round as the score comes in
        layer(canvas, shown2, () => {
          canvas.save();
          canvas.translate(p(P.ringX), p(P.ringY));
          canvas.scale(p(P.ringScale) * arc.wide, p(P.ringScale) * p(P.ringSquash));
          // With none of it filled yet, all of the ring is its pale ground
          const filled = shown3 * p(P.ringSweep) * scoreShare.value;
          drawScoreArc(
            canvas, p(P.ringInner), p(P.ringOuter), p(P.ringFrom), p(P.ringSweep), p(P.ringFillAt), growsBack.value, filled,
            goodShare.value, p(P.ringShadow),
          );
          canvas.restore();
        });
        // 917:6339: the score, which rolls in from nothing as the ring fills. Gap: GT Walsheim Medium 20, as the frame
        // has it; no text style
        if (faces) {
          canvas.save();
          canvas.translate(p(P.scoreX), p(P.scoreY));
          canvas.scale(p(P.scoreScale), p(P.scoreScale) * p(P.scoreSquash));
          rolling(
            canvas, faces.score, scoreRoll.from.value, scoreRoll.to.value, scoreRoll.t.value, K.score,
            clamp01(shown3) * clamp01(p(P.scoreShown)), scoreRoll.up.value,
          );
          canvas.restore();
        }
      },
      { width: CANVAS.width, height: CANVAS.height },
    ),
  );

  // The coin: it lifts as it turns over, grows while held about its own middle, goes with the finger, and turns
  const coin = useAnimatedStyle(() => ({
    transform: [
      { perspective: PERSPECTIVE },
      { rotateY: `${turn.value}deg` },
      { translateX: driftX.value },
      { translateY: driftY.value },
      { scale: (1 + 0.08 * lift.value) * (1 + (heldScale - 1) * heldShare.value) },
    ],
  }));
  // The front while it faces forward, the back once it has turned past edge on
  const frontLook = useAnimatedStyle(() => {
    const facing = ((turn.value % 360) + 360) % 360;
    return { opacity: facing >= 90 && facing < 270 ? 0 : 1 };
  });
  const backLook = useAnimatedStyle(() => {
    const facing = ((turn.value % 360) + 360) % 360;
    return { opacity: facing >= 90 && facing < 270 ? 1 : 0 };
  });

  const label = backShown
    ? 'By advisory'
    : showing === 'score'
      ? `Fund score ${figure(score)} of 5`
      : `Fund rank ${rank} of ${ranks}, score ${figure(score)} of 5`;
  const onAction = (event: AccessibilityActionEvent) => {
    const name = event.nativeEvent.actionName;
    if (name === 'activate') {
      latest.current.tapped({ x: SIDE / 2, y: SIDE / 2 });
      return;
    }
    const now = Number.parseInt(rank, 10);
    if (Number.isNaN(now)) return;
    const next = Math.min(Math.max(now + (name === 'increment' ? 1 : -1), 1), Math.max(ranks, 1));
    if (next === now) return;
    onTurn?.(next);
    spinNow.current += (next - now) * turnStep;
    animate(spin, spinNow.current, detent);
  };

  return (
    <View style={{ width: ACROSS, height: Showing.height(showing) }}>
      {/* The dial's own 200, 82 and 9 into its room; its canvas reaches past it */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute', left: (ACROSS - SIDE) / 2 + CANVAS.x, top: HEADROOM + CANVAS.y, width: CANVAS.width, height: CANVAS.height,
            transformOrigin: [middle.x - CANVAS.x, middle.y - CANVAS.y, 0],
          },
          coin,
        ]}
      >
        <Animated.View style={[StyleSheet.absoluteFill, frontLook]}>
          <Canvas style={{ width: CANVAS.width, height: CANVAS.height }}>
            <Picture picture={picture} />
          </Canvas>
        </Animated.View>
        {/* The back is drawn mirrored, so that the turn shows it the right way round */}
        <Animated.View
          style={[
            {
              position: 'absolute', left: middle.x - CANVAS.x - 94, top: middle.y - CANVAS.y - 94, width: 188, height: 188,
              transform: [{ scaleX: -1 }],
            },
            backLook,
          ]}
        >
          <CoinBack />
        </Animated.View>
      </Animated.View>
      {/* Only the whole dial is tapped, flipped and turned */}
      <GestureDetector gesture={either}>
        <View
          collapsable={false}
          pointerEvents={touchable ? 'auto' : 'none'}
          accessible
          accessibilityRole={touchable ? 'adjustable' : undefined}
          accessibilityLabel={label}
          accessibilityHint={
            touchable ? `${onTap ? "Opens the fund's rank and review." : 'Flips the dial.'} Swipe up or down for the next or the last rank` : undefined
          }
          accessibilityActions={touchable ? [{ name: 'activate' }, { name: 'increment' }, { name: 'decrement' }] : undefined}
          onAccessibilityAction={onAction}
          style={{ position: 'absolute', left: (ACROSS - SIDE) / 2, top: HEADROOM, width: SIDE, height: SIDE }}
        />
      </GestureDetector>
    </View>
  );
}

FundRankBadge.side = SIDE;
FundRankBadge.across = ACROSS;
FundRankBadge.heldScale = heldScale;
FundRankBadge.driftShare = driftShare;
FundRankBadge.driftMost = driftMost;
FundRankBadge.Showing = Showing;
FundRankBadge.drift = driftFor;
FundRankBadge.onOuterPart = onOuterPart;
FundRankBadge.goesRound = goesRound;
FundRankBadge.round = roundOf;
FundRankBadge.rank = rankAfter;
FundRankBadge.resisted = resisted;

const backGround = hex(0xe5d3cd); // Gap: #E5D3CD, the coin's back, is unbound
const backDisc = hex(0xdcd5d4); // Gap: #DCD5D4, the disc on the coin's back, is unbound
const backRim = hex(0xcabfbb); // Gap: #CABFBB, the back's rim, is unbound
const backInk = hex(0x5c5755); // Gap: #5C5755, "by advisory", is unbound

/**
 * 375:17798: the coin's other side, 188 across: a disc of #E5D3CD inside a rim of #CABFBB 3 thick, a disc of #DCD5D4
 * 162 across on it with a faint shadow, and "by advisory" over two lines in the middle. It is a hair smaller than the
 * dial; the coin changes size while it is edge on, where it cannot be seen.
 */
function CoinBack() {
  return (
    <View style={{ width: 188, height: 188 }}>
      <View style={{ flex: 1, borderRadius: 94, overflow: 'hidden', backgroundColor: backGround, alignItems: 'center', justifyContent: 'center' }}>
        {/* Gap: the frame's 0 4 100 at 5% inside the coin */}
        <View
          style={{
            position: 'absolute', left: 13, top: 13, width: 162, height: 162, borderRadius: 81, backgroundColor: backDisc,
            boxShadow: [{ offsetX: 0, offsetY: 4, blurRadius: 100, spreadDistance: 0, color: 'rgba(0,0,0,0.05)' }],
          }}
        />
        {/* Gap: Merriweather Medium 27 in the frame, which the app does not have; Reckless Medium 27 on its 34 pt
            line here, which has no text style */}
        <GapText family="reckless" medium size={27} lineHeight={34} color={backInk} align="center" style={{ transform: [{ translateX: 0.5 }] }}>
          {'by\nadvisory'}
        </GapText>
      </View>
      {/* Gap: the rim is 3 thick, not the hairline */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 94, borderWidth: 3, borderColor: backRim }]} />
    </View>
  );
}

// MARK: - The dial as a picture

/** How far the picture's canvas reaches past its 200 on every side, for the shadows */
const STILL_PAD = 60;

export type StillProps = {
  rank?: string;
  score?: number;
  /** The shadow the watch's dial casts: how dark, and how soft */
  cast?: { shade: number; soft: number };
  /** The dial as a fund's page now has it (917:6334); without it, the watch's dial (437:7139) */
  worded?: boolean;
  /** How far the outer part has been turned */
  spin?: number;
  /** Its score is on it: the ring, the fill and the figure. Changed, the ring comes in and the fill goes round */
  scored?: boolean;
};

/**
 * The whole dial as a picture, for where it is shown and not used, all of it in at once, with nothing to tap or turn
 * (Swift `FundDial.Still`). `worded` is the dial as a fund's page now has it (917:6334), which the sheet that opens out
 * of it carries and the introduction draws; without it, the watch's dial as the explore page's top has it (437:7139):
 * its face, the shade inside its top edge, the ring with as much lime as the score has, the score and the rank.
 * 200 × 200; its shadows reach past that. When `scored` changes, the ring comes in and the fill goes round as the
 * figure rolls in, on the introduction's own spring (0.8, 0.86).
 */
function Still({ rank = '1', score = 3.7, cast = { shade: 0.09, soft: 4 }, worded = false, spin = 0, scored = true }: StillProps) {
  const faces = useDialFaces();
  const scoredShare = useSharedValue(scored ? 1 : 0);
  const scoreRoll = useRoll(figure(scored ? score : 0));
  const scoredBefore = useRef(scored);
  useEffect(() => {
    const motion = scoredBefore.current === scored ? instant : gaugeIn;
    scoredBefore.current = scored;
    animate(scoredShare, scored ? 1 : 0, motion);
    rollTo(scoreRoll, figure(scored ? score : 0), motion, scored);
  }, [scored, score, scoredShare, scoreRoll]);
  const isFallen = fallen(rank);
  const shade = useMemo(() => Skia.Color(hex(0x000000, cast.shade)), [cast.shade]);
  const soft = cast.soft;

  const picture = useDerivedValue(() =>
    createPicture(
      (canvas) => {
        'worklet';
        canvas.translate(STILL_PAD, STILL_PAD);
        const s = scoredShare.value;
        if (worded) {
          drawWheelCast(canvas);
          drawWheel(canvas, isFallen ? 1 : 0, spin);
          drawWheelEdge(canvas);
          if (faces) {
            drawLetters(canvas, rankLetters, faces.rankLetters, K.contentTertiary, 1);
            drawLetters(canvas, scoreLetters, faces.scoreLetters, K.word, clamp01(s));
          }
          faded(canvas, clamp01(s), () => {
            canvas.save();
            canvas.translate(arcMiddle.x, arcMiddle.y);
            const grow = 0.84 + 0.16 * s;
            canvas.scale(grow * arc.wide, grow);
            drawScoreArc(canvas, arc.inner, arc.outer, arc.from, arc.sweep, arc.from + arc.sweep, true, s * arc.sweep * share(score), good(score) ? 1 : 0, 1);
            canvas.restore();
          });
          if (faces) {
            canvas.save();
            canvas.translate(scoreMiddle.x, scoreMiddle.y);
            rolling(canvas, faces.score, scoreRoll.from.value, scoreRoll.to.value, scoreRoll.t.value, K.score, clamp01(s), scoreRoll.up.value);
            canvas.restore();
            // Gap: Outfit Bold 41 in the frame; GT Walsheim Medium here (`rankFigure`)
            canvas.save();
            canvas.translate(rankMiddle.x, rankMiddle.y);
            centred(canvas, rank.length > 1 ? faces.rank38 : faces.rank41, rank, K.contentPrimary);
            canvas.restore();
          }
          return;
        }
        // 437:7139
        const disc = circle(middle.x, middle.y, radius - 0.4);
        castShade(canvas, disc, shade, soft, 0, 2);
        canvas.drawPath(disc, fill(K.disc));
        canvas.save();
        canvas.rotate(spin, middle.x, middle.y);
        if (faces) drawFace(canvas, faces);
        canvas.restore();
        drawTopShade(canvas);
        // No hour markers: the dial's only colour is its lime
        faded(canvas, clamp01(s), () => {
          canvas.save();
          canvas.translate(pictured.ring.x, pictured.ring.y);
          const grow = 0.84 + 0.16 * s;
          canvas.scale(grow, grow);
          drawGlowRing(canvas, ringInner, ringOuter, ringStart, ringSweep, ringEdgeTurn, limeStart, true, s * limeSweep(score));
          canvas.restore();
        });
        if (faces) {
          // Gap: in the rank's face, as on a fund's page
          canvas.save();
          canvas.translate(pictured.score.x, pictured.score.y);
          rolling(canvas, faces.score, scoreRoll.from.value, scoreRoll.to.value, scoreRoll.t.value, K.contentPrimary, clamp01(s), scoreRoll.up.value);
          canvas.restore();
        }
        canvas.save();
        canvas.translate(pictured.rank.x, pictured.rank.y);
        if (rank === '1') drawOne(canvas);
        else if (faces) centred(canvas, rank.length > 1 ? faces.picture34 : faces.picture46, rank, K.rank);
        canvas.restore();
      },
      { width: SIDE + STILL_PAD * 2, height: SIDE + STILL_PAD * 2 },
    ),
  );

  return (
    <View pointerEvents="none" style={{ width: SIDE, height: SIDE }}>
      <Canvas style={{ position: 'absolute', left: -STILL_PAD, top: -STILL_PAD, width: SIDE + STILL_PAD * 2, height: SIDE + STILL_PAD * 2 }}>
        <Picture picture={picture} />
      </Canvas>
    </View>
  );
}

// MARK: - The ranks round the wheel, on their own

export type RankRingProps = {
  /** How far the wheel has been turned from where `anchor` was at its top, in degrees */
  turned: number | SharedValue<number>;
  anchor: number;
  ranks: number;
  /** How many of the top rank's digits are in (`FundDial.allDigits` for all, with the ranks either side) */
  digits: number;
};

/** `FundDial.RankRing` drawn on its own, in the dial's 200 × 200 */
function RankRing({ turned, anchor, ranks, digits }: RankRingProps) {
  const faces = useDialFaces();
  const all = digits >= allDigits;
  const top = String(anchor);
  const written = all ? top : top.slice(0, digits);
  const picture = useDerivedValue(() =>
    createPicture(
      (canvas) => {
        'worklet';
        const turn = typeof turned === 'number' ? turned : turned.value;
        if (faces) drawRankRing(canvas, faces, turn, anchor, ranks, all, written, written, 1);
      },
      { width: SIDE, height: SIDE },
    ),
  );
  return (
    <Canvas pointerEvents="none" style={{ width: SIDE, height: SIDE }}>
      <Picture picture={picture} />
    </Canvas>
  );
}

// MARK: - A band of a ring, for other drawings

export type BandProps = {
  inner: number;
  outer: number;
  /** Degrees round from the top, clockwise */
  from: number;
  sweep: number;
  /** The square it is drawn in, about whose middle it goes (SwiftUI draws a Shape about its frame's middle) */
  size?: number;
  color?: string;
  children?: React.ReactNode;
};

/**
 * `FundDial.Band`, a Skia element to put in a `Canvas`: a part of a ring about the middle of its `size` square, between
 * two radii, from `from` degrees round from the top and on, clockwise, for `sweep`, its ends cut straight across.
 */
function Band({ inner, outer, from, sweep, size = SIDE, color, children }: BandProps) {
  const path = useMemo(() => bandPath(inner, outer, from, sweep, size / 2, size / 2), [inner, outer, from, sweep, size]);
  if (!path) return null;
  return <Path path={path} color={color}>{children}</Path>;
}

// MARK: - FundDial

/**
 * The dial's parts and where they are in its 200 × 200 (Swift `enum FundDial`): its numbers, its colours, and the
 * pieces other pages draw (`Still`, `Band`, `RankRing`, `fallen`, `good`). The watch's hour markers and the minutes'
 * numerals (`Markers`, `Numerals`), which no dial draws now (`numbered` is off and the markers were taken off the
 * watch's dial), are not ported, nor their measured tables.
 */
export const FundDial = {
  middle, radius, unit, tick, evenTicks, numbered: false, lettering, liftedMiddle, lifted, hole,
  glowingRing, ringInner, ringOuter, ringEdge, ringEdgeTurn, ringStart, ringSweep, limeInner, limeOuter, limeStart, limeSweep,
  zoomedDisc, zoomedRing, zoom, rim, glass, base,
  wheel, wheelTurn, wheelShade, wheelCast, arcMiddle, arc, arcShade, arcCast, arcPale,
  rankMiddle, rankHour, rankOut, rankAt, rankWindow, allDigits, scoreMiddle, scoreSize, pictured,
  rankLetters, rankLettersTall, scoreLetters, scoreLettersTall,
  /** The dial's one face, for the rank and all its lettering: GT Walsheim Medium, as the owner asked */
  rankFace: 'GTWalsheim-Medium',
  /** The numeral of the dial as a picture, 22.6 × 32.4; called with a rank, its size there (Swift `rankSize(_:)`) */
  rankSize: Object.assign(rankSizeOf, rankPicture),
  rankFigure, share, fallen, good, toneChange, point, markerShows,
  Places: placesOf,
  Ink,
  Still, Band, RankRing,
};
