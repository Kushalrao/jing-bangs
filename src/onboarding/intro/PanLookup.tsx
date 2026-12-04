import {
  Canvas, createPicture, Group, Paint, PaintStyle, Picture, RoundedRect, RuntimeShader, SkCanvas, Skia, SkPaint,
  TileMode, rect, rrect, useFonts, useImage, vec,
} from '@shopify/react-native-skia';
import React, { useEffect, useMemo, useRef } from 'react';
import { PixelRatio, View } from 'react-native';
import {
  SensorType, useAnimatedSensor, useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue,
} from 'react-native-reanimated';

import { Haptics, hex, images } from '../../ds';
import { BACKDROP, PanCard, REVEAL_BUMP } from './IdentityCard';
import {
  CARD_HEIGHT, CARD_WIDTH, ENDS_AT, FLATTEN_AT, FLATTEN_FOR, FLATTEN_STAGGER, FRONT_SCATTER, FRONT_SOFTNESS,
  revealBumpStrength, revealFront, seededRandom,
} from './reveal';

// The second onboarding's PAN lookup (iOS `OnboardingIntroV2View.panLookup`, `LinesToCardReveal`, `FoundPanCard`):
// the first onboarding's reveal (44:3351 and 930:10749), made of lines, in the KYC card.

/** Drawn at the card's own 364 × 255 and set into the KYC card at 330 across */
const SCALE = 330 / CARD_WIDTH;
/** Where the PAN card's box ends in the KYC card: its height at the card's 330 across */
export const PAN_HEIGHT = (CARD_HEIGHT * 330) / CARD_WIDTH;
/** Drawn with room around the card so its sides can bow out past their edges */
const ROOM = 12;
/** The box's corners, 15 at the KYC card's 330 */
const RADIUS = 15 / SCALE;
/** Gap: #C2C2C2 at 33%, unbound */
const LINE = hex(0xc2c2c2, 0.33);

/** The rows of the field the lines unfurl into */
const COUNT = 46;
/** How fast the lines run down, in points a second: at first, and by the time they unfurl */
const FASTEST = 430.0;
const SLOWEST = 45.0;
/** How far behind the first line each one comes: 8 pt at first, and 0.42 more with each line */
const GAP = 8.0;
const WIDENING = 0.21;
/** How ragged the front is from one row to the next, 0 to 1 each */
const LAG: number[] = (() => {
  const random = seededRandom(0x11e5c0de);
  return Array.from({ length: COUNT }, () => random());
})();

function ease(x: number) {
  'worklet';
  const p = Math.max(0, Math.min(1, x));
  return p * p * (3 - 2 * p);
}

/** How far past a point the front has gone, 0…1 */
function passed(y: number, lag: number, front: number) {
  'worklet';
  return Math.max(0, Math.min(1, (front - y - lag * FRONT_SCATTER) / FRONT_SOFTNESS));
}

/**
 * How far the first line has run by `e`: quickly at first, slowing all the way to when they unfurl, and drifting
 * on at that after
 */
function run(e: number) {
  'worklet';
  const t = Math.max(0, Math.min(e, FLATTEN_AT));
  const left = 1 - t / FLATTEN_AT;
  // v = slowest + (fastest - slowest) × left², summed
  return SLOWEST * Math.max(0, e) + (((FASTEST - SLOWEST) * FLATTEN_AT) / 3) * (1 - left * left * left);
}

/** How far behind the first line the `k`th comes */
function behind(k: number) {
  'worklet';
  return GAP * k + WIDENING * k * k;
}

/** The lines in the box when they unfurl, from the top one down */
const UNFURLING: number[] = (() => {
  const ran = run(FLATTEN_AT);
  const lines: number[] = [];
  for (let k = 0; k < 400; k += 1) {
    if (behind(k) <= ran && ran - behind(k) <= CARD_HEIGHT) lines.push(k);
  }
  return lines.reverse();
})();

type Paints = { line: SkPaint; cover: SkPaint };

/**
 * The box's light ground (930:10749) over the card, cut away in the strips between the rows as the front passes
 * each, and the lines over that.
 *
 * iOS draws the ground, then the card masked to the strips. Here the card lies under the ground and the ground is
 * what's thinned strip by strip, which comes to the same picture.
 */
function draw(canvas: SkCanvas, e: number, paints: Paints) {
  'worklet';
  const front = revealFront(e);
  const height = CARD_HEIGHT;

  // The card in the strips between the rows, each showing as the front passes it
  const strip = height / COUNT;
  let covered = 0;
  for (let i = 0; i < COUNT; i += 1) {
    const y = i * strip;
    const amount = passed(y + strip / 2, LAG[i] * 0.5, front);
    if (amount <= 0) break;
    if (amount < 1) {
      paints.cover.setAlphaf(1 - amount);
      canvas.drawRect(Skia.XYWHRect(0, y, CARD_WIDTH, strip), paints.cover);
    }
    covered = y + strip;
  }
  if (covered < height) {
    paints.cover.setAlphaf(1);
    canvas.drawRect(Skia.XYWHRect(0, covered, CARD_WIDTH, height - covered), paints.cover);
  }

  const ran = run(e);
  /** A line's ink where it is in the box: coming in at the top, going out at the bottom */
  const ink = (y: number) => 0.86 * ease(y / 14) * ease((height - y) / 22);
  const stroke = (y: number, opacity: number) => {
    if (!(opacity > 0.01)) return;
    paints.line.setAlphaf(Math.min(1, opacity));
    canvas.drawLine(0, y, CARD_WIDTH, y, paints.line);
  };

  // Running down: every line there's been, wherever it's in the box. Those in it when they unfurl are drawn
  // below, as the rows they open into
  if (e < FLATTEN_AT) {
    let k = 0;
    while (behind(k) <= ran) {
      const y = ran - behind(k);
      if (y <= height) stroke(y, ink(y));
      k += 1;
    }
    return;
  }

  // Unfurled: each row comes out of the line it's shared out to, in order down the box, top rows first
  const lines = UNFURLING;
  if (lines.length === 0) return;
  let drawn = -1;
  for (let row = 0; row < COUNT; row += 1) {
    const home = ((row + 0.5) * height) / COUNT;
    const gone = passed(home, LAG[row] * 0.5, front);
    if (gone >= 1) continue;
    const share = Math.min(lines.length - 1, Math.floor((row * lines.length) / COUNT));
    const from = ran - behind(lines[share]);
    const flat = ease((e - FLATTEN_AT - (FLATTEN_STAGGER * home) / height) / FLATTEN_FOR);
    // Until a line opens out it's one line, not as many as its rows
    if (flat <= 0) {
      if (share === drawn) continue;
      drawn = share;
    }
    const y = from + (home - from) * flat;
    const still = from <= height ? ink(from) : 0;
    // As it opens its rows lie on one another: each is as much lighter as together they're the one line
    const each = flat > 0 ? 1 - Math.pow(1 - still, lines.length / COUNT) : still;
    stroke(y, (each + (0.62 - each) * flat) * (1 - gone));
  }
}

export type PanLookupProps = {
  /** When the KYC card came up (milliseconds, as `Date.now()`); the lookup's reveal runs from here */
  start: number;
  /** The PAN card has been found: it's there in full */
  found: boolean;
  /** Called once the reveal has run its course (straight away with Reduce Motion) */
  onFound: () => void;
};

/**
 * The box the PAN card is looked up in: lines running down it, which unfurl into a ruled field over the box and
 * resolve, top to bottom, into the card that was found, then the card itself.
 *
 * The PAN card's lookup has the first onboarding's reveal and its timings, made of lines in place of the sphere's
 * particles. Lines run down the box from its top, one after another: the first come quickly and close together,
 * and as it goes on they slow and come further and further apart. 1.9 seconds in they unfurl: each line opens out
 * into several, which go to their own rows of an even field of ruled lines covering the card, top rows first.
 * Right behind that a front runs down the card: where it passes each line settles into the surface and the card
 * shows through in the strips between them, until the whole card is there. The same ticks as it sweeps, and the
 * same swell under it.
 *
 * The card that was found (44:3351) is as the first onboarding draws it, with this onboarding's details:
 * department header, ruled panel with name, PAN and date of birth, and the live hologram, on its faint cool tint.
 *
 * Takes the card's scaled size, 330 × 231.181; the canvas reaches a little past it on every side.
 */
export function PanLookup({ start, found, onFound }: PanLookupProps) {
  const density = PixelRatio.get();
  const reduceMotion = useReducedMotion();
  const fonts = useFonts({ Walsheim: [require('../../../assets/fonts/GTWalsheim-Regular.otf')] });
  const header = useImage(images.PanHeader.source as number);
  const shape = useMemo(() => rrect(rect(0, 0, CARD_WIDTH, CARD_HEIGHT), RADIUS, RADIUS), []);

  const done = useRef(onFound);
  useEffect(() => {
    done.current = onFound;
  }, [onFound]);

  // Found once the reveal is over: its last frame is already the finished card
  useEffect(() => {
    if (found) return undefined;
    const left = reduceMotion ? 0 : ENDS_AT - (Date.now() - start) / 1000;
    const timer = setTimeout(() => done.current(), Math.max(0, left) * 1000);
    return () => clearTimeout(timer);
    // Runs from when the KYC card comes up
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [found, start]);

  // As the sphere's: a fine run of soft ticks while the front sweeps down, one for each band of the card it
  // crosses, then one firmer tap once the card is all there
  useEffect(() => {
    if (found || reduceMotion) return undefined;
    const band = 9.0;
    let lastBand = -1;
    const random = seededRandom(0xb0b);
    Haptics.prepare();
    const timer = setInterval(() => {
      const e = (Date.now() - start) / 1000;
      if (e >= ENDS_AT - 0.1) {
        if (lastBand >= 0) Haptics.revealSettled();
        clearInterval(timer);
        return;
      }
      const front = revealFront(e);
      if (front >= 0 && front <= CARD_HEIGHT) {
        const current = Math.floor(front / band);
        if (current > lastBand) {
          lastBand = current;
          const fade = 1 - (0.4 * front) / CARD_HEIGHT;
          Haptics.revealGrain((0.32 + 0.18 * random()) * fade);
        }
      }
    }, 8);
    return () => clearInterval(timer);
    // Runs once, from when the KYC card comes up
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Seconds since the KYC card came up */
  const elapsed = useSharedValue((Date.now() - start) / 1000);
  const lightX = useSharedValue(0);
  const lightY = useSharedValue(0);

  // Reads how far the phone is tipped, smoothed, in radians: roll left/right, pitch towards/away
  const { sensor } = useAnimatedSensor(SensorType.ROTATION, { interval: 16 });
  const rest = useSharedValue<{ roll: number; pitch: number } | null>(null);
  const roll = useSharedValue(0);
  const pitch = useSharedValue(0);

  useFrameCallback(() => {
    const now = Date.now();
    const t = (now / 1000) % 3600;
    if (!found) elapsed.value = (now - start) / 1000;

    const attitude = sensor.value;
    if (attitude.qw !== 0 || attitude.qx !== 0 || attitude.qy !== 0 || attitude.qz !== 0) {
      // Measured from however the phone was held when the card appeared
      if (rest.value === null) rest.value = { roll: attitude.roll, pitch: attitude.pitch };
      const held = rest.value;
      roll.value += (Math.max(-0.6, Math.min(0.6, attitude.roll - held.roll)) - roll.value) * 0.2;
      pitch.value += (Math.max(-0.6, Math.min(0.6, attitude.pitch - held.pitch)) - pitch.value) * 0.2;
    }
    // Where the light sits: the phone's tilt plus a slow drift of its own
    lightX.value = roll.value * 1.6 + 0.55 * Math.sin(t * 0.7);
    lightY.value = pitch.value * 1.6 + 0.35 * Math.cos(t * 0.53);
  });

  const paints = useMemo<Paints>(() => {
    const line = Skia.Paint();
    line.setStyle(PaintStyle.Stroke);
    line.setStrokeWidth(1);
    line.setColor(Skia.Color('black'));
    const cover = Skia.Paint();
    // (not softened at its edges, so no strip shows a seam against the next)
    cover.setAntiAlias(false);
    cover.setShader(
      Skia.Shader.MakeLinearGradient(vec(0, 0), vec(CARD_WIDTH, 0), BACKDROP.map((color) => Skia.Color(color)), null, TileMode.Clamp),
    );
    return { line, cover };
  }, []);

  const picture = useDerivedValue(() =>
    createPicture(
      (canvas) => {
        'worklet';
        draw(canvas, elapsed.value, paints);
      },
      { width: CARD_WIDTH, height: CARD_HEIGHT },
    ),
  );

  // The shader works in the canvas's own pixels
  const unit = density * SCALE;
  const bump = useDerivedValue(() => ({
    bumpY: (revealFront(elapsed.value) - FRONT_SCATTER * 0.6 + ROOM) * unit,
    centreX: (182 + ROOM) * unit,
    halfHeight: 46 * unit,
    strength: found ? 0 : revealBumpStrength(elapsed.value),
  }));

  const content = (
    <Group clip={shape}>
      {/* Under the ground from the start, rather than brought in as the front sets off */}
      <PanCard fonts={fonts} header={header} lightX={lightX} lightY={lightY} pan="ABCDE8283D" />
      {found ? null : <Picture picture={picture} />}
    </Group>
  );
  const place = [{ translateX: ROOM }, { translateY: ROOM }];

  return (
    <View
      accessible
      accessibilityLabel={found ? 'PAN card. VANGIPURAPPU VENKATA, ABCDE8283D, born 15/08/1999' : 'Finding your PAN card'}
      style={{ width: 330, height: PAN_HEIGHT }}
      pointerEvents="none"
    >
      <Canvas
        style={{
          position: 'absolute',
          left: -ROOM * SCALE,
          top: -ROOM * SCALE,
          width: (CARD_WIDTH + 2 * ROOM) * SCALE,
          height: (CARD_HEIGHT + 2 * ROOM) * SCALE,
        }}
      >
        {found ? (
          // Swapped outright: the reveal's last frame is already the finished card
          <Group transform={[{ scale: SCALE }, ...place]}>{content}</Group>
        ) : (
          // The swell is drawn in the screen's own pixels, or it would be worked out at a third of them
          <Group transform={[{ scale: 1 / density }]}>
            <Group
              layer={<Paint><RuntimeShader source={REVEAL_BUMP} uniforms={bump} /></Paint>}
              transform={[{ scale: unit }, ...place]}
            >
              {content}
            </Group>
          </Group>
        )}
        {/* A 1 pt line round the box at the KYC card's measure, inside its edge */}
        <Group transform={[{ scale: SCALE }, ...place]}>
          <RoundedRect
            x={0.5 / SCALE} y={0.5 / SCALE} width={CARD_WIDTH - 1 / SCALE} height={CARD_HEIGHT - 1 / SCALE} r={RADIUS - 0.5 / SCALE}
            style="stroke" strokeWidth={1 / SCALE} color={LINE}
          />
        </Group>
      </Canvas>
    </View>
  );
}
