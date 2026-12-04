import {
  Canvas, createPicture, PaintStyle, Picture, SkCanvas, Skia, SkPaint, SkPath, StrokeCap, StrokeJoin,
} from '@shopify/react-native-skia';
import React, { useMemo } from 'react';
import { useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';

const SIZE = { width: 390, height: 440 };
/** Where the middle of its spine is: a little right of the middle, as the spine is the furthest of it away */
const MIDDLE = { x: 206, y: 224 };
/** Points to one of its own measures: the boards come to within a few points of the frame's margins */
const HALF = 132;
/** How far a point moves across and up for each measure it is further away: the cube's */
const LEAN = { width: 37.0 / 128, height: 32.0 / 128 };
/** A page: across from the spine, and up or down from its middle */
const WIDE = 1.2;
const TALL = 0.84;
/** How far the spine is behind the pages' outer edges, and how far the pages lie open towards us (radians) */
const SET = 0.36;
const OPEN = 0.24;
/** How much a page at rest bows, from steeper at the spine to flatter at its edge */
const BOW = 0.5;
/** A rest, then a page turned */
const RESTING = 0.8;
const TURNING = 1.3;
// Gap: the report's paper, #FCFCFA
const PAPER = '#FCFCFA';

type Paints = { line: SkPaint; paper: SkPaint };
/** A page as it lies, seen from above: points from the spine out to its edge, across and away */
type Sheet = { x: number; z: number }[];

/**
 * From the spine at `angle` round from lying flat to the right (a quarter turn is straight at us), `bend` steeper
 * than that at the spine and as much flatter at its edge, `wide` long
 */
function sheet(angle: number, bend: number, wide: number, spine: number): Sheet {
  'worklet';
  const steps = 12;
  let x = 0;
  let z = spine;
  const points: Sheet = [{ x, z }];
  for (let i = 0; i < steps; i += 1) {
    const turned = angle + bend * (0.5 - (i + 0.5) / steps);
    x += (wide / steps) * Math.cos(turned);
    z -= (wide / steps) * Math.sin(turned);
    points.push({ x, z });
  }
  return points;
}

/** A page's outline: along its head, down its edge, back along its foot */
function outline(page: Sheet, tall: number): SkPath {
  'worklet';
  const path = Skia.PathBuilder.Make();
  const place = (x: number, y: number, z: number, first: boolean) => {
    const px = MIDDLE.x + (x - z * LEAN.width) * HALF;
    const py = MIDDLE.y + (y - z * LEAN.height) * HALF;
    if (first) path.moveTo(px, py);
    else path.lineTo(px, py);
  };
  for (let i = 0; i < page.length; i += 1) place(page[i].x, -tall, page[i].z, i === 0);
  for (let i = page.length - 1; i >= 0; i -= 1) place(page[i].x, tall, page[i].z, false);
  path.close();
  return path.build();
}

/** `time` is null when it shouldn't move: lying open */
function draw(canvas: SkCanvas, time: number | null, paints: Paints) {
  'worklet';
  const cycle = RESTING + TURNING;
  const local = (time ?? 0) % cycle;
  const progress = Math.min(Math.max((local - RESTING) / TURNING, 0), 1);
  // eased in and out, so the page sets off and lands gently
  const eased = progress * progress * progress * (progress * (progress * 6 - 15) + 10);

  const right = sheet(OPEN, BOW, WIDE, SET);
  const left = sheet(Math.PI - OPEN, -BOW, WIDE, SET);

  // The boards, a little larger than the pages and flatter, in line only; and the spine between them
  for (const side of [0, 1]) {
    const board = sheet(side === 0 ? OPEN - 0.13 : Math.PI - OPEN + 0.13, side === 0 ? 0.12 : -0.12, WIDE + 0.09, SET + 0.07);
    canvas.drawPath(outline(board, TALL + 0.07), paints.line);
  }
  // The pages under the ones on top, their edges showing
  for (const under of [2, 1]) {
    for (const side of [0, 1]) {
      const lower = sheet(
        side === 0 ? OPEN - 0.045 * under : Math.PI - OPEN + 0.045 * under,
        side === 0 ? BOW * 0.8 : -BOW * 0.8,
        WIDE,
        SET + 0.02 * under,
      );
      const path = outline(lower, TALL);
      canvas.drawPath(path, paints.paper);
      canvas.drawPath(path, paints.line);
    }
  }

  // On the left, what has been turned: paper
  const read = outline(left, TALL);
  canvas.drawPath(read, paints.paper);
  canvas.drawPath(read, paints.line);

  // On the right, the page towards us. While a page is turning it's the next one, uncovered
  const facing = outline(right, TALL);
  canvas.drawPath(facing, paints.paper);
  canvas.drawPath(facing, paints.line);
  if (time === null || progress <= 0) return;

  // The page turning: over from the right to the left, its edge behind its spine as it goes
  const angle = OPEN + (Math.PI - 2 * OPEN) * eased;
  const turned = sheet(angle, BOW * (1 - 2 * eased) + 0.95 * Math.sin(Math.PI * eased), WIDE, SET);
  const path = outline(turned, TALL);
  canvas.drawPath(path, paints.paper);
  canvas.drawPath(path, paints.line);
}

/**
 * A book on the page, 390 × 440, its pages turning: drawn as the cube at the top of the report is (`TurningCube`,
 * 1182:17994), in black line from the same side and above, with no colour (its pages are the report's paper) and
 * nothing on any page. It lies open towards us, each side bowed up from the spine, with a couple of pages more
 * showing under each and the boards under those. A rest, and the page on the right comes over to the left, bending
 * as it goes. With Reduce Motion it lies still.
 */
export function TurningBook() {
  const reduceMotion = useReducedMotion();
  /** Seconds since it began */
  const clock = useSharedValue(0);
  useFrameCallback((frame) => {
    'worklet';
    clock.value = frame.timeSinceFirstFrame / 1000;
  }, !reduceMotion);

  const paints = useMemo<Paints>(() => {
    const line = Skia.Paint();
    line.setAntiAlias(true);
    line.setStyle(PaintStyle.Stroke);
    line.setStrokeWidth(1);
    line.setStrokeCap(StrokeCap.Round);
    line.setStrokeJoin(StrokeJoin.Round);
    line.setColor(Skia.Color('black'));
    const paper = Skia.Paint();
    paper.setAntiAlias(true);
    paper.setStyle(PaintStyle.Fill);
    paper.setColor(Skia.Color(PAPER));
    return { line, paper };
  }, []);

  const picture = useDerivedValue(() =>
    createPicture(
      (canvas) => {
        'worklet';
        draw(canvas, reduceMotion ? null : clock.value, paints);
      },
      { width: SIZE.width, height: SIZE.height },
    ),
  );

  return (
    <Canvas
      style={{ width: SIZE.width, height: SIZE.height }}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Picture picture={picture} />
    </Canvas>
  );
}
