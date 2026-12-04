import { Skia } from '@shopify/react-native-skia';
import type { SkPathBuilder, SkRSXform } from '@shopify/react-native-skia';

/**
 * The identity card's reveal, after Apple Card's: the particle sphere turns for a few seconds, then swells past the
 * card's edges and flattens into an even field of dots covering it, top rows first. Right behind that, a front runs
 * down the card: where it passes, each dot settles into the surface and the white card beneath shows through in
 * little growing squares, until the whole card is there. It's one wave from top to bottom, so nothing ever holds
 * still between the flattening and the reveal.
 *
 * Times are seconds after the sphere card landed. Everything is in the card's 364 × 255 space.
 */

/** The sphere turns for 1.7s before it swells */
export const GROW_AT = 1.7;
const GROW_FOR = 1.0;
export const FLATTEN_AT = GROW_AT + 0.2;
export const FLATTEN_FOR = 1.0;
/** The bottom rows land this much later than the top ones */
export const FLATTEN_STAGGER = 0.55;
/** Picks up just as the top rows land, so the flattening runs straight on into the reveal */
export const REVEAL_AT = GROW_AT + 1.05;
export const REVEAL_FOR = 2.4 / 1.7;
/** When the card is fully there */
export const ENDS_AT = REVEAL_AT + REVEAL_FOR + 0.1;

export const CARD_WIDTH = 364;
export const CARD_HEIGHT = 255;

/** The particles, dark on the box's light ground */
export const PARTICLE_INK = 0x33302d;
const SPHERE_CENTRE_X = 179;
const SPHERE_CENTRE_Y = 122;
const SPHERE_RADIUS = 93.0;
/** How ragged the reveal front is, in points */
export const FRONT_SCATTER = 30.0;
export const FRONT_SOFTNESS = 18.0;

/** Seen from a touch above, so the top cap sits just inside the rim */
const TILT = 0.22;
const TILT_COS = Math.cos(TILT);
const TILT_SIN = Math.sin(TILT);

export const PARTICLE_COUNT = 12000;
/** The dot every particle is drawn from: a white disc this many pixels across, in a square with a clear rim */
export const SPRITE_DIAMETER = 4;
export const SPRITE_SIZE = SPRITE_DIAMETER + 2;

/** Eight brightness levels, so each dot can fade on its own and still be drawn in one batch */
const LEVELS = 8;

/** The same raggedness for the squares of card showing through */
const MASK_CELL = 5.0;
const MASK_COLS = Math.floor(CARD_WIDTH / MASK_CELL + 1);
const MASK_ROWS = Math.floor(CARD_HEIGHT / MASK_CELL + 1);

/**
 * Small deterministic random numbers, so each pattern lays out the same every launch: the iOS sources' 64-bit
 * generator, kept in two 32-bit halves.
 */
export function seededRandom(seed: number) {
  let hi = Math.floor(seed / 4294967296) >>> 0;
  let lo = seed >>> 0;
  // 6364136223846793005 and 1442695040888963407
  const MH = 0x5851f42d;
  const ML = 0x4c957f2d;
  const AH = 0x14057b7e;
  const AL = 0xf767814f;
  return () => {
    const a0 = lo & 0xffff;
    const a1 = lo >>> 16;
    const b0 = ML & 0xffff;
    const b1 = ML >>> 16;
    const p00 = a0 * b0;
    const p01 = a0 * b1;
    const p10 = a1 * b0;
    const p11 = a1 * b1;
    const mid = (p00 >>> 16) + (p01 & 0xffff) + (p10 & 0xffff);
    const low = (((mid & 0xffff) << 16) | (p00 & 0xffff)) >>> 0;
    const carry = (p11 + (p01 >>> 16) + (p10 >>> 16) + (mid >>> 16)) >>> 0;
    const high = (carry + Math.imul(hi, ML) + Math.imul(lo, MH)) >>> 0;
    const sum = low + AL;
    lo = sum >>> 0;
    hi = (high + AH + (sum > 0xffffffff ? 1 : 0)) >>> 0;
    return (hi * 2097152 + (lo >>> 11)) / 9007199254740992;
  };
}

/**
 * Everything the reveal knows about its particles, laid out once. Flat arrays, one entry per particle, so the
 * frame loop on the UI thread reads them without making anything.
 */
export type RevealField = {
  /** Where each sits on the unit sphere; y already turned by the tilt, as `y·cos` and `y·sin` */
  x: Float32Array;
  z: Float32Array;
  yCos: Float32Array;
  ySin: Float32Array;
  size: Float32Array;
  /** 0…3, dim to bright */
  tone: Float32Array;
  /** Each particle's place in the flat field, and how far behind the front it settles */
  targetX: Float32Array;
  targetY: Float32Array;
  lag: Float32Array;
  maskLag: Float32Array;
};

let field: RevealField | null = null;

/**
 * A sphere of loose particles (Figma 44:2367). Points sit on and just under the surface; more of them gather
 * towards the poles, so the top and bottom caps glow brighter, and the far side shows through dimmer.
 */
export function revealField(): RevealField {
  if (field) return field;
  const n = PARTICLE_COUNT;
  const made: RevealField = {
    x: new Float32Array(n),
    z: new Float32Array(n),
    yCos: new Float32Array(n),
    ySin: new Float32Array(n),
    size: new Float32Array(n),
    tone: new Float32Array(n),
    targetX: new Float32Array(n),
    targetY: new Float32Array(n),
    lag: new Float32Array(n),
    maskLag: new Float32Array(MASK_COLS * MASK_ROWS),
  };

  let random = seededRandom(0x5eed5f4e);
  for (let i = 0; i < n; i++) {
    const u = 2 * Math.PI * random();
    // Under half spread evenly over the surface; the rest crowd into bands round the poles, which is what
    // gives the top and bottom their glow
    let y: number;
    if (i % 20 < 7) {
      y = 1 - 2 * random();
    } else {
      const fromPole = 0.5 * Math.pow(random(), 1.8);
      y = (random() < 0.5 ? 1 : -1) * (1 - fromPole);
    }
    const ring = Math.sqrt(1 - y * y);
    // A little either side of the surface, so the rim reads soft
    const depth = 1 + 0.045 * (random() + random() - 1);
    const size = 0.5 + 0.8 * Math.pow(random(), 2.5);
    // Brighter towards the poles, dimmer across the middle
    const lift = Math.abs(y) * 1.6 + random() * 2.2;
    made.x[i] = depth * ring * Math.cos(u);
    made.z[i] = depth * ring * Math.sin(u);
    made.yCos[i] = depth * y * TILT_COS;
    made.ySin[i] = depth * y * TILT_SIN;
    made.size[i] = size;
    made.tone[i] = Math.min(3, Math.floor(lift));
  }

  // Each particle's place in the flat field: most on a fine grid, the rest scattered between
  random = seededRandom(0xca4df1e1);
  const spacing = 3.5;
  const cols = Math.floor(CARD_WIDTH / spacing);
  const rows = Math.floor(CARD_HEIGHT / spacing);
  const cells = cols * rows;
  for (let i = 0; i < n; i++) {
    if (i < cells) {
      const cell = (i * 7919) % cells;
      made.targetX[i] = ((cell % cols) + 0.5) * spacing + (random() - 0.5) * 0.8;
      made.targetY[i] = (Math.floor(cell / cols) + 0.5) * spacing + (random() - 0.5) * 0.8;
    } else {
      made.targetX[i] = random() * CARD_WIDTH;
      made.targetY[i] = random() * CARD_HEIGHT;
    }
    made.lag[i] = random();
  }

  random = seededRandom(0x5adc0de);
  for (let i = 0; i < made.maskLag.length; i++) made.maskLag[i] = random();

  field = made;
  return made;
}

function ease(x: number) {
  'worklet';
  const p = Math.max(0, Math.min(1, x));
  return p * p * (3 - 2 * p);
}

/** The reveal front's height on the card: from above the top edge to past the bottom */
export function revealFront(e: number) {
  'worklet';
  const p = Math.max(0, Math.min(1, (e - REVEAL_AT) / REVEAL_FOR));
  // Already moving when it starts (it picks up the flattening's motion), easing only into the bottom edge
  const eased = 1 - (1 - p) * (1 - p);
  return -FRONT_SCATTER - FRONT_SOFTNESS + eased * (CARD_HEIGHT + 2 * (FRONT_SCATTER + FRONT_SOFTNESS));
}

/**
 * How raised the swell under the reveal is (its place on the card is `revealFront(e) - FRONT_SCATTER * 0.6`): it
 * rises as the front sets off, rides along just behind the edge of what's revealed, and sinks back as it reaches
 * the bottom
 */
export function revealBumpStrength(e: number) {
  'worklet';
  const p = (e - REVEAL_AT) / REVEAL_FOR;
  if (!(p > 0 && p < 1)) return 0;
  return ease(p / 0.18) * ease((1 - p) / 0.3);
}

/**
 * The box's light ground with the squares of card that show through cut out of it: one outline wound one way, the
 * holes the other.
 */
export function buildRevealCover(builder: SkPathBuilder, maskLag: Float32Array, front: number) {
  'worklet';
  builder.reset();
  // A cell wider and taller than the card, so the last column and row of squares fall inside it
  builder.addRect(Skia.XYWHRect(0, 0, CARD_WIDTH + MASK_CELL, CARD_HEIGHT + MASK_CELL));
  let shownTo = 0;
  for (let row = 0; row < MASK_ROWS; row++) {
    const y = row * MASK_CELL;
    // Rows well behind the front are simply there
    if (y + MASK_CELL < front - FRONT_SCATTER - FRONT_SOFTNESS) {
      shownTo = y + MASK_CELL;
      continue;
    }
    if (shownTo > 0) {
      builder.addRect(Skia.XYWHRect(0, 0, CARD_WIDTH + MASK_CELL, shownTo), true);
      shownTo = 0;
    }
    if (y > front) break;
    for (let col = 0; col < MASK_COLS; col++) {
      const amount = Math.max(
        0,
        Math.min(1, (front - (y + MASK_CELL / 2) - maskLag[row * MASK_COLS + col] * FRONT_SCATTER) / FRONT_SOFTNESS),
      );
      if (amount <= 0) continue;
      const side = MASK_CELL * Math.min(1.0, amount * 1.15);
      const inset = (MASK_CELL - side) / 2;
      builder.addRect(Skia.XYWHRect(col * MASK_CELL + inset, y + inset, side, side), true);
    }
  }
  if (shownTo > 0) builder.addRect(Skia.XYWHRect(0, 0, CARD_WIDTH + MASK_CELL, shownTo), true);
}

/** A particle that has settled into the flat field no longer moves; one the front has passed is gone for good */
const MOVING = 0;
const SETTLED = 1;
const GONE = 2;

/**
 * One frame of the particles: where each dot is and how bright. `transforms` places a dot (scale, then where its
 * sprite's corner goes), `colors` is its ink at one of the eight levels, and `state` remembers which have
 * settled or gone so they are not placed again.
 */
export function stepRevealParticles(
  data: RevealField,
  e: number,
  t: number,
  front: number,
  transforms: SkRSXform[],
  colors: number[],
  state: number[],
) {
  'worklet';
  const grow = ease((e - GROW_AT) / GROW_FOR);
  // Swells well past the card's edges as it flattens, spinning up a little as it goes
  const radius = SPHERE_RADIUS * (1 + 0.6 * grow);
  const centreX = SPHERE_CENTRE_X + (CARD_WIDTH / 2 - SPHERE_CENTRE_X) * grow;
  const centreY = SPHERE_CENTRE_Y + (CARD_HEIGHT / 2 - SPHERE_CENTRE_Y) * grow;
  const angle = t * 0.32 + 1.4 * grow * grow;
  const cs = Math.cos(angle);
  const ss = Math.sin(angle);
  const flattening = e > FLATTEN_AT;
  const twinkle = t * 3.1;
  const sinceFlatten = e - FLATTEN_AT;
  const half = SPRITE_SIZE / 2;

  const { x: px, z: pz, yCos, ySin, size: sizes, tone: tones, targetX, targetY, lag } = data;
  const n = transforms.length;
  for (let i = 0; i < n; i++) {
    const was = state[i];
    if (was === GONE) continue;
    const ty = targetY[i];
    let gone = (front - ty - lag[i] * FRONT_SCATTER) / FRONT_SOFTNESS;
    if (gone >= 1) {
      transforms[i].set(0, 0, 0, 0);
      colors[i] = 0;
      state[i] = GONE;
      continue;
    }
    if (gone < 0) gone = 0;

    // Lands top rows first, as a wave the reveal follows down
    let flat = 0;
    if (flattening) {
      const p = (sinceFlatten - (FLATTEN_STAGGER * ty) / CARD_HEIGHT) / FLATTEN_FOR;
      flat = p <= 0 ? 0 : p >= 1 ? 1 : p * p * (3 - 2 * p);
    }

    const tone = tones[i];
    let alpha = tone === 0 ? 0.3 : tone === 1 ? 0.52 : tone === 2 ? 0.76 : 0.98;
    if (was === MOVING) {
      const x1 = px[i] * cs + pz[i] * ss;
      const z1 = -px[i] * ss + pz[i] * cs;
      const y2 = yCos[i] - z1 * TILT_SIN;
      const z2 = ySin[i] + z1 * TILT_COS;
      const sx = centreX + radius * x1;
      const sy = centreY - radius * y2;
      const x = sx + (targetX[i] - sx) * flat;
      const y = sy + (ty - sy) * flat;
      // Dim far-side points brighten as the sphere flattens, so the field reads dense and even
      if (z2 < 0) alpha *= 0.6 + 0.4 * flat;
      const scale = (sizes[i] + (1.55 - sizes[i]) * flat) / SPRITE_DIAMETER;
      transforms[i].set(scale, 0, x - half * scale, y - half * scale);
      if (flat >= 1) state[i] = SETTLED;
    }
    if (flat > 0) {
      alpha += (0.62 + 0.12 * tone - alpha) * flat;
      // Once flat, the field twinkles faintly
      alpha *= 1 - 0.3 * flat * (0.5 + 0.5 * Math.sin(twinkle + i * 1.7));
    }
    alpha *= 1 - gone;
    let level = Math.floor(alpha * LEVELS);
    if (level > LEVELS - 1) level = LEVELS - 1;
    colors[i] =
      level <= 0 ? 0 : (Math.round((level / (LEVELS - 1)) * 255) * 16777216 + PARTICLE_INK);
  }
}
