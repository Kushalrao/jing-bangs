import React, { useMemo } from 'react';
import {
  Canvas, createPicture, PaintStyle, Picture, SkCanvas, Skia, SkPaint, SkPath, StrokeCap, StrokeJoin,
} from '@shopify/react-native-skia';
import { useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';

type Vector = [number, number, number];
/** A face: the way it looks out, and the two directions across it */
type Face = { out: Vector; across: Vector; along: Vector };
type Point = { x: number; y: number };
type Paints = { line: SkPaint; tint: SkPaint; ink: SkPaint };

/** The cube at rest: a 128 square in front, the one behind it 37 left and 32 up */
const REST = { width: 165, height: 160 };
const CANVAS = 280;
const HALF = 64;
/** How far a point moves across and up for each point it is further away */
const LEAN = { width: 37.0 / 128, height: 32.0 / 128 };
/** A rest on a face, then the turn to the next */
const RESTING = 1.9;
const TURNING = 1.5;
/** The arrow starts being drawn this far into the turn that brings its face round */
const DRAWN_FROM = 0.55;
const TINT = '#ECFBCB';
const INK = '#94B900';
/**
 * The arrow, on a face that runs from -1 to 1 each way: from its tail up to its tip, and the two strokes of
 * its head, each out from the tip
 */
const SHAFT: [Point, Point] = [{ x: -0.648, y: 0.656 }, { x: 0.661, y: -0.65 }];
const HEAD: Point[] = [{ x: -0.355, y: -0.65 }, { x: 0.661, y: 0.366 }];

/** `time` is null when it shouldn't move: at rest, the arrow whole */
function draw(canvas: SkCanvas, size: number, time: number | null, withArrow: boolean, paints: Paints) {
  'worklet';
  const cycle = RESTING + TURNING;
  const step = Math.floor((time ?? 0) / cycle);
  const local = (time ?? 0) - step * cycle;
  const progress = Math.min(Math.max((local - RESTING) / TURNING, 0), 1);
  // eased in and out, so it sets off and settles gently
  const eased = progress * progress * progress * (progress * (progress * 6 - 15) + 10);
  const quarter = (Math.PI / 2) * (step % 4 === 0 || step % 4 === 1 ? 1 : -1);
  const aboutUpright = step % 2 === 0;

  const turn = (p: Vector, angle: number): Vector => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return aboutUpright
      ? [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]
      : [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
  };
  const placed = (p: Vector): Point => {
    const now = turn(p, eased * quarter);
    return {
      x: size / 2 + (now[0] - now[2] * LEAN.width) * HALF,
      y: size / 2 + (now[1] - now[2] * LEAN.height) * HALF,
    };
  };
  /** A point on a face: its middle, and so far across it and along it */
  const on = (face: Face, a: number, b: number): Vector => [
    face.out[0] + face.across[0] * a + face.along[0] * b,
    face.out[1] + face.across[1] * a + face.along[1] * b,
    face.out[2] + face.across[2] * a + face.along[2] * b,
  ];
  // The line of sight: points along it land on the same spot
  const sight: Vector = [LEAN.width, LEAN.height, 1];
  const reach = Math.sqrt(sight[0] * sight[0] + sight[1] * sight[1] + sight[2] * sight[2]);
  /**
   * How solid a face is: wholly when it's square to us, not at all once it has turned well away. So as the
   * cube turns the face in front thins out and the one coming round fills in, nothing all at once.
   */
  const solid = (face: Face): number => {
    const out = turn(face.out, eased * quarter);
    const facing = -(out[0] * sight[0] + out[1] * sight[1] + out[2] * sight[2]) / reach;
    const t = Math.min(Math.max((facing - 0.5) / 0.35, 0), 1);
    return t * t * (3 - 2 * t);
  };
  const outline = (face: Face): SkPath => {
    const corners = [on(face, -1, -1), on(face, 1, -1), on(face, 1, 1), on(face, -1, 1)].map(placed);
    const path = Skia.PathBuilder.Make();
    path.moveTo(corners[0].x, corners[0].y);
    path.lineTo(corners[1].x, corners[1].y);
    path.lineTo(corners[2].x, corners[2].y);
    path.lineTo(corners[3].x, corners[3].y);
    path.close();
    return path.build();
  };

  const front: Face = { out: [0, 0, -1], across: [1, 0, 0], along: [0, 1, 0] };
  // The face this turn brings to the front, the right way up when it gets there
  const next: Face = { out: turn(front.out, -quarter), across: turn(front.across, -quarter), along: turn(front.along, -quarter) };
  const sides: Face[] = [
    front,
    { out: [0, 0, 1], across: [1, 0, 0], along: [0, 1, 0] },
    { out: [-1, 0, 0], across: [0, 1, 0], along: [0, 0, 1] },
    { out: [1, 0, 0], across: [0, 1, 0], along: [0, 0, 1] },
    { out: [0, -1, 0], across: [1, 0, 0], along: [0, 0, 1] },
    { out: [0, 1, 0], across: [1, 0, 0], along: [0, 0, 1] },
  ];
  // It's made of line: every edge shows, the far ones through the sides,
  for (const side of sides) canvas.drawPath(outline(side), paints.line);

  // except behind the face that's towards us, which is tinted and carries the arrow
  const arrow = (face: Face, elapsed: number) => {
    const alpha = solid(face);
    if (alpha <= 0) return;
    const path = outline(face);
    paints.tint.setAlphaf(alpha);
    canvas.drawPath(path, paints.tint);
    canvas.drawPath(path, paints.line);
    if (!withArrow) return;
    const stroke = (a: Point, b: Point, start: number, length: number) => {
      const t = Math.min(Math.max((elapsed - start) / length, 0), 1);
      const drawn = t * t * (3 - 2 * t);
      if (drawn <= 0) return;
      const from = placed(on(face, a.x, a.y));
      const to = placed(on(face, b.x, b.y));
      paints.ink.setAlphaf(alpha);
      canvas.drawLine(from.x, from.y, from.x + (to.x - from.x) * drawn, from.y + (to.y - from.y) * drawn, paints.ink);
    };
    // the shaft from its tail to the tip, then the head's two strokes out from the tip
    stroke(SHAFT[0], SHAFT[1], 0, 0.6);
    for (const end of HEAD) stroke(SHAFT[1], end, 0.5, 0.4);
  };
  if (time === null) {
    arrow(front, Infinity);
    return;
  }
  if (progress > 0) {
    // Turning: the face that's leaving keeps its arrow as it fades; the one arriving has its drawn
    arrow(front, Infinity);
    arrow(next, local - RESTING - TURNING * DRAWN_FROM);
  } else {
    // At rest: what was begun in the turn is finished; the very first time, it's drawn from nothing
    arrow(front, time < cycle ? local - 0.6 : local + TURNING * (1 - DRAWN_FROM));
  }
}

/**
 * The cube at the top of the report (1182:17994): drawn in line, the back showing through its top and left sides,
 * its front face pale green with an arrow rising across it. It keeps turning a quarter at a time, over and then
 * up, and comes to rest in the same pose with another face in front, on which the arrow is drawn again, line by
 * line: its shaft, then the two strokes of its head.
 */
export function TurningCube({ arrow = true }: {
  /** Whether the face in front carries the arrow; without it the face is only tinted */
  arrow?: boolean;
}) {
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
    const tint = Skia.Paint();
    tint.setAntiAlias(true);
    tint.setStyle(PaintStyle.Fill);
    tint.setColor(Skia.Color(TINT));
    const ink = Skia.Paint();
    ink.setAntiAlias(true);
    ink.setStyle(PaintStyle.Stroke);
    ink.setStrokeWidth(7);
    ink.setStrokeCap(StrokeCap.Round);
    ink.setStrokeJoin(StrokeJoin.Round);
    ink.setColor(Skia.Color(INK));
    return { line, tint, ink };
  }, []);

  const picture = useDerivedValue(
    () => createPicture(
      (canvas) => {
        'worklet';
        draw(canvas, CANVAS, reduceMotion ? null : clock.value, arrow, paints);
      },
      { width: CANVAS, height: CANVAS },
    ),
  );

  return (
    <Canvas
      style={{ width: CANVAS, height: CANVAS }}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Picture picture={picture} />
    </Canvas>
  );
}

TurningCube.rest = REST;
TurningCube.canvas = CANVAS;
