import {
  Canvas, createPicture, Group, LinearGradient, matchFont, PaintStyle, Picture, PointMode, Rect, rrect, Skia, SkCanvas, SkFont,
  StrokeCap, StrokeJoin, vec,
} from '@shopify/react-native-skia';
import React, { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import { useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';

import { animate, spring } from '../ds';

// The homepage's pinned widgets as living data art (`HomeV5View.swift`): each pattern is drawn in a 186 × 192
// card and always moving the way that kind of chart does. Only the four the page shows are ported: the rotating
// dot sphere, the ring stack, the loop tunnel and the line gear. The ones the Swift keeps but doesn't show (chord
// diagram, Sankey, thread web, sound-wave sphere, smoke ring, swirl globe and the 3D gear) are left out.
//
// Each is a Skia picture redrawn every frame on the UI thread from a Reanimated frame clock.

const CARD = { width: 186, height: 192 };

/** One line weight shared by the ring stack, the loops and the line gear, so their outlines match */
const LINE_WIDTH = 0.9;

type Stop = { color: string; location: number };
/** A card's ground: a gradient top to bottom or leading to trailing */
export type CardGround = { stops: Stop[]; horizontal: boolean };

/** Pale paper card: warm off-white fading to white, top to bottom */
export const PAPER: CardGround = { stops: [{ color: '#F0EEE9', location: 0 }, { color: '#FFFFFF', location: 1 }], horizontal: false };
/**
 * Sage through lavender to sky blue, left to right (Figma 1179:34301; the last stop sits past the edge, so it
 * ends on the colour it reaches there)
 */
export const SKY: CardGround = {
  stops: [{ color: '#CBD2B3', location: 0.011286 }, { color: '#B6B7CD', location: 0.45131 }, { color: '#7EC1F6', location: 1 }],
  horizontal: true,
};
/** Marigold warming to apricot, left to right (Figma 1179:34383) */
export const MARIGOLD: CardGround = {
  stops: [{ color: '#FFCB41', location: 0 }, { color: '#FFC189', location: 0.91163 }, { color: '#F9C08F', location: 1 }],
  horizontal: true,
};
/** Sage fading to lime, left to right (Figma 1179:33933) */
export const MEADOW: CardGround = {
  stops: [{ color: '#CBD2B3', location: 0.011286 }, { color: '#C0CDB6', location: 0.45131 }, { color: '#D6F67F', location: 1 }],
  horizontal: true,
};

/** Seconds on a clock that wraps every hour (`t`), and seconds since the widget first appeared (`elapsed`) */
function useClock() {
  const t = useSharedValue(0);
  const elapsed = useSharedValue(0);
  useFrameCallback((frame) => {
    'worklet';
    t.value = (frame.timestamp / 1000) % 3600;
    elapsed.value = frame.timeSinceFirstFrame / 1000;
  });
  return { t, elapsed };
}

const stroke = (width: number, color: string) => {
  'worklet';
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(width);
  paint.setStrokeJoin(StrokeJoin.Round);
  paint.setColor(Skia.Color(color));
  return paint;
};
const fill = (color: string) => {
  'worklet';
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setStyle(PaintStyle.Fill);
  paint.setColor(Skia.Color(color));
  return paint;
};

// MARK: - The card

/**
 * 186 × 192 card holding a pattern on its ground, clipped to its 37 corners, with the widgets' soft shadow
 * (`ArtCard`). `transform` places the pattern in the card (an offset, or a zoom about its middle); `grows` brings
 * it up from a small dot when it first appears (`GrowIn`).
 */
function ArtCard({ ground, draw, transform, grows = false }: {
  ground: CardGround;
  draw: (canvas: SkCanvas, t: number, elapsed: number) => void;
  transform?: { translateY?: number; scale?: number };
  grows?: boolean;
}) {
  const { t, elapsed } = useClock();
  const picture = useDerivedValue(() =>
    createPicture((canvas) => {
      'worklet';
      draw(canvas, t.value, elapsed.value);
    }, CARD),
  );

  /** Grows its content from a small dot to full size when it first appears, with a soft spring */
  const grown = useSharedValue(grows ? 0 : 1);
  useEffect(() => {
    if (grows) animate(grown, 1, spring(2.4, 0.85, 0.4));
  }, [grows, grown]);
  const growth = useDerivedValue(() => [{ scale: 0.12 + 0.88 * grown.value }]);
  const growOpacity = useDerivedValue(() => 0.4 + 0.6 * grown.value);

  const placed = [
    { translateY: transform?.translateY ?? 0 },
    { scale: transform?.scale ?? 1 },
  ];
  const clip = useMemo(() => rrect(Skia.XYWHRect(0, 0, CARD.width, CARD.height), 37, 37), []);

  return (
    <View style={{ width: CARD.width, height: CARD.height, borderRadius: 37, boxShadow: '0px 2px 42px 0px rgba(0,0,0,0.11)' }}>
      <Canvas style={{ width: CARD.width, height: CARD.height }} pointerEvents="none">
        <Group clip={clip}>
          <Rect x={0} y={0} width={CARD.width} height={CARD.height}>
            <LinearGradient
              start={vec(0, 0)}
              end={ground.horizontal ? vec(CARD.width, 0) : vec(0, CARD.height)}
              colors={ground.stops.map((stop) => stop.color)}
              positions={ground.stops.map((stop) => stop.location)}
            />
          </Rect>
          <Group origin={vec(CARD.width / 2, CARD.height / 2)} transform={placed}>
            <Group origin={vec(CARD.width / 2, CARD.height / 2)} transform={growth} opacity={growOpacity}>
              <Picture picture={picture} />
            </Group>
          </Group>
        </Group>
      </Canvas>
    </View>
  );
}

// MARK: - Rotating dot sphere

const SPHERE = { rings: 64, dotsPerRing: 150, cx: 93, cy: 96, radius: 68 };
const SPHERE_COS: number[] = [];
const SPHERE_SIN: number[] = [];
for (let k = 0; k < SPHERE.dotsPerRing; k += 1) {
  const u = (2 * Math.PI * k) / SPHERE.dotsPerRing;
  SPHERE_COS.push(Math.cos(u));
  SPHERE_SIN.push(Math.sin(u));
}

function drawDotSphere(canvas: SkCanvas, t: number, cosU: number[], sinU: number[]) {
  'worklet';
  const front: { x: number; y: number }[] = [];
  const back: { x: number; y: number }[] = [];
  // Loudness: a slow swell with a quicker flutter on top
  const loud = 0.75 + 0.25 * Math.sin(t * 0.9) * Math.sin(t * 0.37 + 1);
  // Seen from a little above the equator, turning slowly about the vertical
  const tilt = 0.45 + 0.08 * Math.sin(t * 0.21);
  const spin = t * 0.16;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const cs = Math.cos(spin);
  const ss = Math.sin(spin);
  for (let ring = 0; ring < SPHERE.rings; ring += 1) {
    const v = (Math.PI * (ring + 0.5)) / SPHERE.rings;
    const sv = Math.sin(v);
    const cv = Math.cos(v);
    for (let k = 0; k < SPHERE.dotsPerRing; k += 1) {
      const u = (2 * Math.PI * k) / SPHERE.dotsPerRing;
      const wave = loud * sv * (0.06 * Math.sin(3 * u - t * 1.9 + v * 2.2)
        + 0.035 * Math.sin(5 * u + t * 1.3 - v * 3.1)
        + 0.025 * Math.sin(6 * v - t * 2.4 + u));
      const r = SPHERE.radius * (1 + wave);
      const x0 = sv * cosU[k];
      const y0 = cv;
      const z0 = sv * sinU[k];
      const x1 = x0 * cs + z0 * ss;
      const z1 = -x0 * ss + z0 * cs;
      const y2 = y0 * ct - z1 * st;
      const z2 = y0 * st + z1 * ct;
      const p = { x: SPHERE.cx + r * x1, y: SPHERE.cy + r * y2 };
      if (z2 >= 0) front.push(p);
      else back.push(p);
    }
  }
  // Each dot is 0.7 across: a round-capped point that size
  const dots = stroke(0.7, 'black');
  dots.setStrokeCap(StrokeCap.Round);
  dots.setAlphaf(0.22);
  canvas.drawPoints(PointMode.Points, back, dots);
  dots.setAlphaf(0.75);
  canvas.drawPoints(PointMode.Points, front, dots);
}

/**
 * A ball of fine dots laid along stacked rings, pole to pole, slowly turning. Soft waves run round it like sound
 * along a string and swell and fade like a voice, so the surface keeps gently rippling; the near side of the ball
 * is drawn stronger than the far side, so it reads in depth.
 */
export function DotSphereCard() {
  const cosU = SPHERE_COS;
  const sinU = SPHERE_SIN;
  return (
    <ArtCard
      ground={PAPER}
      grows
      draw={(canvas, t) => {
        'worklet';
        drawDotSphere(canvas, t, cosU, sinU);
      }}
    />
  );
}

// MARK: - Ring stack

const RINGS = { value: 0.58, tilt: 0.3, cx: 93 };

function drawRingStack(canvas: SkCanvas, elapsed: number, ink: string, paper: string, font: SkFont) {
  'worklet';
  // Turning starts once the stack has risen, easing up to speed
  const spinFrom = 6.2;
  const ramp = 1.6;
  const since = Math.max(0, elapsed - spinFrom);
  const t = since < ramp ? (since * since) / (2 * ramp) : since - ramp / 2;
  const full = 2 * Math.PI;

  /** Each layer rises from below the card, the base first and the top dial last */
  const rise = (layer: number) => {
    const u = Math.min(1, Math.max(0, (elapsed - 2.4 - layer * 0.55) / 1.4));
    return 1 - Math.pow(1 - u, 3);
  };
  let layer = 0;
  const px = (r: number, a: number) => RINGS.cx + r * Math.cos(a);
  const py = (cy: number, r: number, a: number) => cy + (1 - rise(layer)) * 150 + r * Math.sin(a) * RINGS.tilt;
  /** A flat band between two radii, from angle a0 to a1 */
  const band = (cy: number, inner: number, outer: number, a0: number, a1: number) => {
    const p = Skia.PathBuilder.Make();
    const steps = Math.max(6, Math.floor((Math.abs(a1 - a0) / full) * 120));
    for (let k = 0; k <= steps; k += 1) {
      const a = a0 + ((a1 - a0) * k) / steps;
      if (k === 0) p.moveTo(px(outer, a), py(cy, outer, a));
      else p.lineTo(px(outer, a), py(cy, outer, a));
    }
    for (let k = steps; k >= 0; k -= 1) {
      const a = a0 + ((a1 - a0) * k) / steps;
      p.lineTo(px(inner, a), py(cy, inner, a));
    }
    p.close();
    return p.build();
  };
  const ring = (cy: number, r: number, a0 = 0, a1 = full) => {
    const p = Skia.PathBuilder.Make();
    for (let k = 0; k <= 120; k += 1) {
      const a = a0 + ((a1 - a0) * k) / 120;
      if (k === 0) p.moveTo(px(r, a), py(cy, r, a));
      else p.lineTo(px(r, a), py(cy, r, a));
    }
    return p.build();
  };
  const line = stroke(LINE_WIDTH, ink);
  const solid = fill(ink);
  const cut = stroke(LINE_WIDTH, paper);

  // Base: a dark disc split into segments, slowly turning
  const base = t * 0.18;
  solid.setAlphaf(0.13);
  canvas.drawPath(band(170, 24, 44, 0, full), solid);
  for (let k = 0; k < 8; k += 1) {
    const a = base + (full * k) / 8;
    const spoke = Skia.PathBuilder.Make();
    spoke.moveTo(px(24, a), py(170, 24, a));
    spoke.lineTo(px(44, a), py(170, 44, a));
    canvas.drawPath(spoke.build(), cut);
  }

  layer = 1;
  // Fine ring, turning the other way, with a short bright stretch
  const fine = -t * 0.32;
  line.setAlphaf(0.45);
  canvas.drawPath(ring(150, 38), line);
  line.setAlphaf(0.9);
  canvas.drawPath(ring(150, 38, fine, fine + 1.1), line);

  layer = 2;
  // Dashed ring
  const dash = t * 0.55;
  line.setAlphaf(0.5);
  for (let k = 0; k < 28; k += 1) {
    const a = dash + (full * k) / 28;
    canvas.drawPath(ring(128, 52, a, a + (full / 28) * 0.6), line);
  }

  layer = 3;
  // Thin ring with a few gaps, turning back
  const thin = -t * 0.24;
  line.setAlphaf(0.6);
  for (let k = 0; k < 3; k += 1) {
    const a = thin + (full * k) / 3;
    canvas.drawPath(ring(104, 66, a + 0.08, a + full / 3 - 0.08), line);
  }

  layer = 4;
  // Top dial
  const top = t * 0.2;
  const cy = 72;
  line.setAlphaf(0.3);
  canvas.drawPath(ring(cy, 81), line);
  solid.setAlphaf(0.14);
  canvas.drawPath(band(cy, 66, 78, 0, full), solid);
  // The bright arc, split into segments, filled to the value
  const segments = 5;
  const span = full * RINGS.value;
  solid.setAlphaf(0.95);
  for (let k = 0; k < segments; k += 1) {
    const a0 = top + (span * k) / segments + 0.02;
    const a1 = top + (span * (k + 1)) / segments - 0.02;
    canvas.drawPath(band(cy, 66, 78, a0, a1), solid);
  }
  // Segmented inner band, turning the other way
  const inner = -t * 0.35;
  for (let k = 0; k < 10; k += 1) {
    const a = inner + (full * k) / 10;
    solid.setAlphaf(k % 3 === 0 ? 0.42 : 0.2);
    canvas.drawPath(band(cy, 54, 61, a + 0.03, a + full / 10 - 0.03), solid);
  }
  // Numbers round the dial, riding with it, each centred on its point
  const figures = fill(ink);
  figures.setAlphaf(0.75);
  for (let k = 0; k < 6; k += 1) {
    const a = top + (full * k) / 6;
    const text = `${k * 10}`;
    const width = font.measureText(text).width;
    canvas.drawText(text, px(84, a) - width / 2, py(cy, 84, a) + 6.5 * 0.36, figures, font);
  }
}

/**
 * A tower of flat dials seen from above at an angle, like a HUD gauge: on top, a thick band with a bright arc
 * filled to 58% and numbers round its edge, with a segmented inner band; below it a thin ring, a dashed ring, a
 * fine ring and a dark segmented disc at the base. Every layer turns on its own, some one way and some the
 * other, so the stack is always quietly in motion. The layers rise into place from the bottom when the widget
 * first appears, then start turning.
 */
export function RingStackCard() {
  // `.system(size: 6.5, weight: .semibold)`: Android's own face
  const font = useMemo(() => matchFont({ fontFamily: 'sans-serif', fontSize: 6.5, fontWeight: '600' }), []);
  return (
    <ArtCard
      ground={SKY}
      transform={{ translateY: -12 }}
      draw={(canvas, _t, elapsed) => {
        'worklet';
        drawRingStack(canvas, elapsed, '#000000', '#B8B9CC', font);
      }}
    />
  );
}

// MARK: - Thread tunnel

const TUNNEL = { count: 17, cx: 93, cy: 98, rx: 40, ry: 34, tilt: -0.42, largest: 2.25, life: 22 };

function drawTunnel(canvas: SkCanvas, t: number, elapsed: number, ink: string) {
  'worklet';
  // Starts once the rings are up, then loops join one by one, about one every 0.4 s
  const intro = Math.min(1, Math.max(0, (elapsed - 6.0) / 5.5));
  const shown = 3 + (TUNNEL.count - 3) * intro;
  const paint = stroke(LINE_WIDTH, ink);
  for (let i = 0; i < TUNNEL.count; i += 1) {
    const seed = i;
    // Loops join in a scattered order, each fading in as it arrives
    const order = (i * 7) % TUNNEL.count;
    const arrive = Math.min(1, Math.max(0, shown - order));
    if (arrive <= 0) continue;
    const age = (seed / TUNNEL.count + t / TUNNEL.life) % 1;
    const grow = 1 + (TUNNEL.largest - 1) * age;
    // Each loop is a touch off-centre and tipped its own way, so the loops cross and stack
    const drift = 5 + 9 * age;
    const offX = drift * Math.cos(seed * 2.4 + t * 0.2);
    const offY = drift * Math.sin(seed * 2.4 + t * 0.2);
    const tip = TUNNEL.tilt + 0.18 * Math.sin(seed * 1.7);
    const ct = Math.cos(tip);
    const st = Math.sin(tip);
    const path = Skia.PathBuilder.Make();
    const steps = 96;
    for (let k = 0; k <= steps; k += 1) {
      const a = (2 * Math.PI * k) / steps;
      // Hand-drawn waver along the loop
      const waver = 1 + 0.025 * Math.sin(3 * a + seed * 1.3 + t * 0.7) + 0.008 * Math.sin(7 * a - seed + t * 1.1);
      const x = TUNNEL.rx * grow * waver * Math.cos(a);
      const y = TUNNEL.ry * grow * waver * Math.sin(a);
      const px = TUNNEL.cx + offX + x * ct - y * st;
      const py = TUNNEL.cy + offY + x * st + y * ct;
      if (k === 0) path.moveTo(px, py);
      else path.lineTo(px, py);
    }
    // Strongest at the opening, fading as the loops widen
    const strength = Math.min(1, age / 0.05) * Math.pow(1 - age, 1.4);
    paint.setAlphaf(0.85 * strength * arrive);
    canvas.drawPath(path.build(), paint);
  }
}

/**
 * A bundle of loose, hand-drawn loops round an oval opening, like a light-painting traced in one long swirl: each
 * loop is a slightly tilted, wobbly ellipse, a little off-centre from the others, so they cross and stack into a
 * thick, layered ring. It keeps zooming in slowly: loops widen outward and fade while new ones form at the
 * opening. It starts with a few loops and fills in to full intensity. Zoomed in so the loops fill more of the card.
 */
export function ThreadTunnelCard() {
  return (
    <ArtCard
      ground={MARIGOLD}
      transform={{ scale: 1.25 }}
      draw={(canvas, t, elapsed) => {
        'worklet';
        drawTunnel(canvas, t, elapsed, '#000000');
      }}
    />
  );
}

// MARK: - Gear and screw in lines

const GEAR = {
  teeth: 20, cx: 74, cy: 80, unit: 52, tip: 1.0, root: 0.82, pitchRadius: 0.91, threadPeriod: 0.55,
  /** Where the screw touches the gear (lower right), and the direction it runs (up to the right) */
  contact: 0.72,
  /** The gear is seen turned a little, so it reads slightly narrower than tall */
  squash: 0.9,
};

function drawLineGear(canvas: SkCanvas, t: number, ink: string, paper: string) {
  'worklet';
  const cycle = t / GEAR.threadPeriod;
  const turn = (-cycle * 2 * Math.PI) / GEAR.teeth;
  const advance = cycle % 1;
  const line = stroke(LINE_WIDTH, ink);
  const ground = fill(paper);

  const gx = (r: number, a: number, sx: number) => GEAR.cx + sx + r * GEAR.unit * Math.cos(a) * GEAR.squash;
  const gy = (r: number, a: number, sy: number) => GEAR.cy + sy + r * GEAR.unit * Math.sin(a);

  /** The tooth outline at a scale, turned by `turn` */
  const toothOutline = (k: number, sx = 0, sy = 0) => {
    const path = Skia.PathBuilder.Make();
    const step = (2 * Math.PI) / GEAR.teeth;
    for (let i = 0; i < GEAR.teeth; i += 1) {
      const a0 = i * step + turn;
      const corners = [
        [GEAR.root, a0], [GEAR.tip, a0 + step * 0.18], [GEAR.tip, a0 + step * 0.42],
        [GEAR.root, a0 + step * 0.6], [GEAR.root, a0 + step],
      ];
      for (let n = 0; n < corners.length; n += 1) {
        const x = gx(corners[n][0] * k, corners[n][1], sx);
        const y = gy(corners[n][0] * k, corners[n][1], sy);
        if (i === 0 && n === 0) path.moveTo(x, y);
        else path.lineTo(x, y);
      }
    }
    path.close();
    return path.build();
  };

  /** The bore with its key notch */
  const bore = (k: number, sx = 0, sy = 0) => {
    const path = Skia.PathBuilder.Make();
    const r = 0.42 * k;
    const keyAngle = -0.5 + turn;
    const half = Math.asin(0.1 / 0.42);
    const steps = 60;
    for (let n = 0; n <= steps; n += 1) {
      const a = keyAngle + half + ((2 * Math.PI - 2 * half) * n) / steps;
      if (n === 0) path.moveTo(gx(r, a, sx), gy(r, a, sy));
      else path.lineTo(gx(r, a, sx), gy(r, a, sy));
    }
    path.lineTo(gx(0.54 * k, keyAngle - half * 0.75, sx), gy(0.54 * k, keyAngle - half * 0.75, sy));
    path.lineTo(gx(0.54 * k, keyAngle + half * 0.75, sx), gy(0.54 * k, keyAngle + half * 0.75, sy));
    path.close();
    return path.build();
  };

  // Its thickness: the back face traced faintly, a little up and to the left
  line.setAlphaf(0.3);
  canvas.drawPath(toothOutline(1, -7, -3), line);
  canvas.drawPath(bore(1, -7, -3), line);
  // Front face, so it hides the back one, then traced with a few close parallel lines
  canvas.drawPath(toothOutline(1), ground);
  const teethTraces = [[1.0, 0.95], [0.965, 0.45], [0.93, 0.25]];
  for (let i = 0; i < teethTraces.length; i += 1) {
    line.setAlphaf(teethTraces[i][1]);
    canvas.drawPath(toothOutline(teethTraces[i][0]), line);
  }
  canvas.drawPath(bore(1), ground);
  const boreTraces = [[1.0, 0.95], [1.08, 0.4], [1.16, 0.2]];
  for (let i = 0; i < boreTraces.length; i += 1) {
    line.setAlphaf(boreTraces[i][1]);
    canvas.drawPath(bore(boreTraces[i][0]), line);
  }
  // Fine rings on the face between the bore and the teeth
  line.setAlphaf(0.18);
  for (let r = 0.58; r <= 0.76 + 1e-9; r += 0.06) {
    canvas.drawOval(
      Skia.XYWHRect(GEAR.cx - r * GEAR.unit * GEAR.squash, GEAR.cy - r * GEAR.unit, 2 * r * GEAR.unit * GEAR.squash, 2 * r * GEAR.unit),
      line,
    );
  }

  // The worm
  const u = GEAR.unit;
  const radialX = Math.cos(GEAR.contact);
  const radialY = Math.sin(GEAR.contact);
  const midX = GEAR.cx + radialX * (GEAR.pitchRadius + 0.3) * u * GEAR.squash;
  const midY = GEAR.cy + radialY * (GEAR.pitchRadius + 0.3) * u;
  // Runs up to the right; `across` is perpendicular to it
  const alongX = radialY;
  const alongY = -radialX;
  const acrossX = radialX;
  const acrossY = radialY;
  const pitch = ((2 * Math.PI * GEAR.pitchRadius) / GEAR.teeth) * u;
  const core = 0.21 * u;
  const crest = 0.4 * u;
  const half = 160;

  // Core rod: two long edges
  line.setAlphaf(0.8);
  for (const side of [-1, 1]) {
    const edge = Skia.PathBuilder.Make();
    edge.moveTo(midX - alongX * half + acrossX * core * side, midY - alongY * half + acrossY * core * side);
    edge.lineTo(midX + alongX * half + acrossX * core * side, midY + alongY * half + acrossY * core * side);
    canvas.drawPath(edge.build(), line);
  }

  // Thread crests: flat discs seen nearly edge-on, leaning with the thread, sliding up the rod
  const count = Math.floor((2 * half) / pitch) + 2;
  const lean = 0.32;
  const angle = Math.atan2(acrossY, acrossX) + 0.12;
  const crestTraces = [[1.0, 0.95], [0.82, 0.45], [0.64, 0.25]];
  for (let n = 0; n < count; n += 1) {
    const offset = -half + (n + advance) * pitch;
    canvas.save();
    canvas.translate(midX + alongX * offset, midY + alongY * offset);
    canvas.rotate((angle * 180) / Math.PI, 0, 0);
    canvas.drawOval(Skia.XYWHRect(-crest, -crest * lean, 2 * crest, 2 * crest * lean), ground);
    for (let i = 0; i < crestTraces.length; i += 1) {
      const k = crestTraces[i][0];
      line.setAlphaf(crestTraces[i][1]);
      canvas.drawOval(Skia.XYWHRect(-crest * k, -crest * lean * k, 2 * crest * k, 2 * crest * lean * k), line);
    }
    canvas.restore();
  }
}

/**
 * The 3D gear-and-worm widget redrawn in the home widgets' fine-line style: a 20-tooth gear with its keyed bore,
 * meshed with a worm screw running up to the right. The screw's threads run up its length one pitch every 0.55 s
 * and the gear turns one tooth with each thread. Every edge is traced with a few hair-thin parallel lines instead
 * of being shaded.
 */
export function LineGearCard() {
  return (
    <ArtCard
      ground={MEADOW}
      draw={(canvas, t) => {
        'worklet';
        drawLineGear(canvas, t, '#000000', '#CFD8B0');
      }}
    />
  );
}
