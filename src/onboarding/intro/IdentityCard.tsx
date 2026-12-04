import React, { useEffect, useMemo } from 'react';
import { PixelRatio, View } from 'react-native';
import {
  Atlas, Canvas, FilterMode, Group, Image, LinearGradient, MipmapMode, Paint, Paragraph, Path, Rect, RoundedRect,
  RuntimeShader, Skia, notifyChange, rect, rrect, useFonts, useImage, vec,
} from '@shopify/react-native-skia';
import type { SkColor, SkImage, SkParagraph, SkRSXform, SkTypefaceFontProvider } from '@shopify/react-native-skia';
import {
  SensorType, SharedValue, makeMutable, useAnimatedSensor, useDerivedValue, useFrameCallback, useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';

import { ColorScale, Haptics, hex, images } from '../../ds';
import { HologramSticker } from './Hologram';
import {
  CARD_HEIGHT, CARD_WIDTH, ENDS_AT, FRONT_SCATTER, PARTICLE_COUNT, SPRITE_DIAMETER, SPRITE_SIZE,
  buildRevealCover, revealBumpStrength, revealField, revealFront, seededRandom, stepRevealParticles,
} from './reveal';

/** 802:5818 / 802:5673: the earlier 364 × 255 card, drawn at 330 wide */
const SCALE = 330.0 / 364;
/** Drawn with room around the card so its sides can bow out past their edges */
const ROOM = 12;

/**
 * The swell that travels down the identity card with the reveal (`RevealBump.metal`).
 *
 * A soft swell travelling down the card with the reveal front, as if something rolls along under it: around
 * `bumpY` the card is magnified a little, vertically towards the line and outwards from the middle, so its sides
 * bow out where the swell is. `centreX` is the card's middle; `strength` 0 = flat.
 */
export const REVEAL_BUMP = Skia.RuntimeEffect.Make(`
uniform shader image;
uniform float bumpY;
uniform float centreX;
uniform float halfHeight;
uniform float strength;

half4 main(float2 position) {
  float d = position.y - bumpY;
  float f = exp(-(d * d) / (halfHeight * halfHeight));
  // Sampling from nearer the line and nearer the middle reads as the surface rising towards you
  float y = position.y - d * f * strength * 0.28;
  float x = centreX + (position.x - centreX) * (1.0 - f * strength * 0.035);
  return image.eval(float2(x, y));
}`)!;

/** White under a wash of the frame's cool gradient, as one opaque gradient: its two ends */
function wash(opacity: number): [string, string] {
  const over = (r: number, g: number, b: number) =>
    `rgb(${[r, g, b].map((channel) => Math.round(255 + (channel - 255) * opacity)).join(',')})`;
  return [over(182, 183, 205), over(173, 202, 225)];
}

/** Gap: the PAN card's faint cool tint over white (802:5673), 13%; the frame's gradient has no token */
const PAN_TINT = wash(0.13);
/**
 * Gap: the box's ground while it loads (930:10749): white under a faint cool wash, 6%; the frame's gradient has
 * no token
 */
export const BACKDROP = wash(0.06);

type Buffers = {
  transforms: SharedValue<SkRSXform[]>;
  colors: SharedValue<number[]>;
  state: SharedValue<number[]>;
  /** Set when the next frame should start every particle over */
  fresh: SharedValue<boolean>;
};

let buffers: Buffers | null = null;

/**
 * Where the reveal keeps each particle's place and ink between frames. Made once, and ahead of the card landing
 * (`prepareIdentityReveal`), so the first frame of the sphere has nothing to set up.
 */
function revealBuffers(): Buffers {
  if (buffers) return buffers;
  const made: Buffers = {
    transforms: makeMutable(Array.from({ length: PARTICLE_COUNT }, () => Skia.RSXform(0, 0, 0, 0))),
    colors: makeMutable<number[]>(new Array(PARTICLE_COUNT).fill(0)),
    state: makeMutable<number[]>([]),
    fresh: makeMutable(true),
  };
  const { transforms, colors, state } = made;
  scheduleOnUI(() => {
    'worklet';
    // Touched here so they are already on this thread, and the two the frame loop writes into are its own
    const count = transforms.value.length;
    colors.value = new Array(count).fill(0);
    state.value = new Array(count).fill(0);
  });
  buffers = made;
  return made;
}

/** Lays the particles out and readies their buffers; called while the one-time code is being typed */
export function prepareIdentityReveal() {
  revealField();
  revealBuffers();
}

let dot: SkImage | null = null;

/** The one white disc every particle is drawn from */
function particleDot(): SkImage | null {
  if (dot) return dot;
  const surface = Skia.Surface.Make(SPRITE_SIZE, SPRITE_SIZE);
  if (!surface) return null;
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color('white'));
  surface.getCanvas().drawCircle(SPRITE_SIZE / 2, SPRITE_SIZE / 2, SPRITE_DIAMETER / 2, paint);
  surface.flush();
  dot = surface.makeImageSnapshot();
  return dot;
}

/** One line of the PAN card's type, set in a box `lineHeight` tall as the iOS frame has it */
function line(
  fonts: SkTypefaceFontProvider, text: string, size: number, lineHeight: number, color: string, tracking = 0,
): SkParagraph {
  const paragraph = Skia.ParagraphBuilder.Make({}, fonts)
    .pushStyle({
      fontFamilies: ['Walsheim'],
      fontSize: size,
      heightMultiplier: lineHeight / size,
      halfLeading: true,
      letterSpacing: tracking,
      color: Skia.Color(color),
    })
    .addText(text)
    .build();
  paragraph.layout(320);
  return paragraph;
}

const FIELDS = [
  { label: 'Name', value: 'VANGIPURAPPU VENKATA', y: 77 },
  { label: 'Pan Account Number', value: 'ABCDE1234K', y: 122 },
  { label: 'Date of Birth', value: '15/08/1999', y: 167 },
];

/**
 * The PAN card that was found (44:3351): department header, ruled panel with name, PAN and date of birth, and the
 * hologram sticker. Drawn in the canvas, on its tint, so the swell can bend it.
 */
export function PanCard({ fonts, header, lightX, lightY, pan }: {
  fonts: SkTypefaceFontProvider | null;
  header: SkImage | null;
  lightX: SharedValue<number>;
  lightY: SharedValue<number>;
  /** The account number written on it, where it isn't the first onboarding's */
  pan?: string;
}) {
  const rule = hex(0x615e5c, 0.22);
  const type = useMemo(() => {
    if (!fonts) return null;
    return FIELDS.map((field, index) => ({
      label: line(fonts, field.label, 12, 15, hex(0x212121, 0.67)),
      value: line(fonts, index === 1 && pan ? pan : field.value, 14, 23, 'rgba(0,0,0,0.95)', 0.7),
    }));
  }, [fonts, pan]);

  return (
    <Group>
      <Rect x={0} y={0} width={CARD_WIDTH} height={CARD_HEIGHT}>
        <LinearGradient start={vec(0, 0)} end={vec(CARD_WIDTH, 0)} colors={PAN_TINT} />
      </Rect>

      <Group clip={rect(5, 5, 354, 56)}>
        <Image
          image={header}
          x={5}
          y={5 - 30.9}
          width={354}
          height={118}
          fit="fill"
          sampling={{ filter: FilterMode.Linear, mipmap: MipmapMode.Linear }}
        />
      </Group>

      <Rect x={0} y={65.5} width={364} height={1} color={rule} />
      <Rect x={0} y={210.5} width={364} height={1} color={rule} />
      <Rect x={7.5} y={66} width={1} height={144} color={rule} />
      <Rect x={12.5} y={66} width={1} height={144} color={rule} />

      {type?.map((field, index) => (
        <React.Fragment key={FIELDS[index].label}>
          <Paragraph paragraph={field.label} x={26} y={FIELDS[index].y} width={320} />
          <Paragraph paragraph={field.value} x={26} y={FIELDS[index].y + 15} width={320} />
        </React.Fragment>
      ))}

      <Group transform={[{ translateX: 270 }, { translateY: 118 }]}>
        <HologramSticker lightX={lightX} lightY={lightY} />
      </Group>
    </Group>
  );
}

/**
 * The box in the KYC card: the particle sphere turning in it, a little above centre. 1.7 seconds in, the sphere
 * swells and flattens over the whole box and the PAN card is revealed from the top down.
 *
 * `start` is when the sphere card landed (milliseconds, as `Date.now()`); the reveal runs from there. `revealed`
 * is the reveal being over: its last frame is already the finished card, so the particles are simply dropped.
 *
 * Takes the card's scaled size, 330 × 231.882; the canvas reaches a little past it on every side.
 */
export function IdentityCard({ start, revealed }: { start: number; revealed: boolean }) {
  const density = PixelRatio.get();
  // Both are fetched as the sphere card lands, well before the front uncovers what they draw
  const fonts = useFonts({ Walsheim: [require('../../../assets/fonts/GTWalsheim-Regular.otf')] });
  const header = useImage(images.PanHeader.source as number);
  const field = useMemo(() => revealField(), []);
  const { transforms, colors, state, fresh } = useMemo(() => revealBuffers(), []);
  const sprite = useMemo(() => particleDot(), []);
  const sprites = useMemo(() => new Array(PARTICLE_COUNT).fill(rect(0, 0, SPRITE_SIZE, SPRITE_SIZE)), []);
  const shape = useMemo(() => rrect(rect(0, 0, CARD_WIDTH, CARD_HEIGHT), 19, 19), []);

  // A fine run of soft ticks while the front sweeps down, one for each band of the card it crosses, so they come
  // quick at first and space out as it slows; then one firmer tap once the card is all there
  useEffect(() => {
    if (revealed) return;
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
          // A little uneven, like grain, and lighter towards the bottom as it slows
          const fade = 1 - (0.4 * front) / CARD_HEIGHT;
          Haptics.revealGrain((0.32 + 0.18 * random()) * fade);
        }
      }
    }, 8);
    return () => clearInterval(timer);
    // Runs once, from when the sphere card lands
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Every run of the reveal starts its particles over
  useEffect(() => {
    if (!revealed) fresh.value = true;
  }, [fresh, revealed, start]);

  /** Seconds since the sphere card landed, and a clock for what turns on its own */
  const elapsed = useSharedValue((Date.now() - start) / 1000);
  const lightX = useSharedValue(0);
  const lightY = useSharedValue(0);

  const coverBuilder = useSharedValue(useMemo(() => Skia.PathBuilder.Make(), []));
  const cover = useSharedValue(
    useMemo(
      () => Skia.PathBuilder.Make().addRect(rect(0, 0, CARD_WIDTH, CARD_HEIGHT)).build(),
      [],
    ),
  );
  const coverFront = useSharedValue(Number.NaN);

  // Reads how far the phone is tipped, smoothed, in radians: roll left/right, pitch towards/away
  const { sensor } = useAnimatedSensor(SensorType.ROTATION, { interval: 16 });
  const rest = useSharedValue<{ roll: number; pitch: number } | null>(null);
  const roll = useSharedValue(0);
  const pitch = useSharedValue(0);

  useFrameCallback(() => {
    const now = Date.now();
    const t = (now / 1000) % 3600;
    const e = (now - start) / 1000;
    elapsed.value = e;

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

    if (revealed) return;
    const dots = transforms.value;
    const inks = colors.value;
    const states = state.value;
    if (states.length !== dots.length) return;
    if (fresh.value) {
      fresh.value = false;
      for (let i = 0; i < states.length; i++) states[i] = 0;
      coverFront.value = Number.NaN;
    }
    const front = revealFront(e);
    stepRevealParticles(field, e, t, front, dots, inks, states);
    notifyChange(transforms);
    notifyChange(colors);
    if (front !== coverFront.value) {
      coverFront.value = front;
      buildRevealCover(coverBuilder.value, field.maskLag, front);
      cover.value = coverBuilder.value.build();
      notifyChange(cover);
    }
  });

  // The shader works in the canvas's own pixels
  const unit = density * SCALE;
  const bump = useDerivedValue(() => ({
    bumpY: (revealFront(elapsed.value) - FRONT_SCATTER * 0.6 + ROOM) * unit,
    centreX: (182 + ROOM) * unit,
    halfHeight: 46 * unit,
    strength: revealed ? 0 : revealBumpStrength(elapsed.value),
  }));

  const content = (
    <Group clip={shape}>
      {/* Under the ground from the start, rather than brought in as the front sets off: the scene is then never
          rebuilt while the particles are moving */}
      <PanCard fonts={fonts} header={header} lightX={lightX} lightY={lightY} />
      {revealed ? null : (
        <>
          {/* The light ground behind the sphere (930:10749), cut away where the card shows through */}
          <Path path={cover}>
            <LinearGradient start={vec(0, 0)} end={vec(CARD_WIDTH, 0)} colors={BACKDROP} />
          </Path>
          {/* Each dot's ink is a plain ARGB number, which the canvas takes as it does a colour */}
          <Atlas
            image={sprite}
            sprites={sprites}
            transforms={transforms}
            colors={colors as unknown as SharedValue<SkColor[]>}
            colorBlendMode="modulate"
          />
        </>
      )}
    </Group>
  );
  const place = [{ translateX: ROOM }, { translateY: ROOM }];

  return (
    <View style={{ width: CARD_WIDTH * SCALE, height: CARD_HEIGHT * SCALE }} pointerEvents="none">
      <Canvas
        style={{
          position: 'absolute',
          left: -ROOM * SCALE,
          top: -ROOM * SCALE,
          width: (CARD_WIDTH + 2 * ROOM) * SCALE,
          height: (CARD_HEIGHT + 2 * ROOM) * SCALE,
        }}
      >
        {revealed ? (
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
        <Group transform={[{ scale: SCALE }, ...place]}>
          <RoundedRect
            x={0.35} y={0.35} width={CARD_WIDTH - 0.7} height={CARD_HEIGHT - 0.7} r={18.65}
            style="stroke" strokeWidth={0.7} color={ColorScale.borderSubtle}
          />
        </Group>
      </Canvas>
    </View>
  );
}
