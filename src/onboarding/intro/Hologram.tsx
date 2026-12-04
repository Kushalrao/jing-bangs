import React, { useMemo } from 'react';
import {
  Blur, BlurMask, Group, LinearGradient, Paint, Paragraph, Rect, RoundedRect, Skia, TextAlign, rect, rrect,
} from '@shopify/react-native-skia';
import type { SkParagraph } from '@shopify/react-native-skia';
import { SharedValue, useDerivedValue } from 'react-native-reanimated';

import { hex } from '../../ds';

const WIDTH = 80;
const HEIGHT = 78;
const PHRASE = 'भारत सरकार';

const RAINBOW = {
  colors: [
    hex(0xff8fb1, 0), hex(0xff8fb1), hex(0xffd27a), hex(0x9cf2a5), hex(0x7fd8ff), hex(0xb59bff),
    hex(0xb59bff, 0), hex(0xff8fb1, 0), hex(0xffb0c8), hex(0x8ee6ff), hex(0x8ee6ff, 0),
  ],
  positions: [0.0, 0.12, 0.22, 0.32, 0.42, 0.52, 0.6, 0.7, 0.8, 0.9, 1.0],
};

const STREAKS = {
  colors: [
    'rgba(255,255,255,0)', 'rgba(255,255,255,0.85)', 'rgba(255,255,255,0)',
    'rgba(255,255,255,0)', 'rgba(255,255,255,0.5)', 'rgba(255,255,255,0)',
  ],
  positions: [0.3, 0.4, 0.47, 0.62, 0.68, 0.73],
};

/** One run of words in the system face, which has the Devanagari; the bundled faces do not */
function words(text: string, size: number, weight: number, color: string, lineHeight?: number): SkParagraph {
  const paragraph = Skia.ParagraphBuilder.Make({ textAlign: TextAlign.Center })
    .pushStyle({
      fontSize: size,
      fontStyle: { weight },
      color: Skia.Color(color),
      ...(lineHeight ? { heightMultiplier: lineHeight / size, halfLeading: true } : null),
    })
    .addText(text)
    .build();
  paragraph.layout(400);
  // Laid out again at its own width, so it can be placed by its corner
  paragraph.layout(Math.ceil(paragraph.getLongestLine()) + 1);
  return paragraph;
}

/**
 * The silver hologram sticker on the identity card (Figma 44:3363), drawn live rather than as a picture: a brushed
 * silver foil printed with rows of small "भारत सरकार", the words again large and embossed in the middle, and a
 * rainbow sheen with bright streaks that slide across it as the phone tilts. When the phone is still it drifts on
 * its own, slowly, so it never looks flat.
 *
 * Drawn inside a Skia canvas, 80 × 78 from the origin. `lightX` and `lightY` are where the light sits: the phone's
 * tilt plus a slow drift of its own.
 */
export function HologramSticker({ lightX, lightY }: { lightX: SharedValue<number>; lightY: SharedValue<number> }) {
  const shape = useMemo(() => rrect(rect(0, 0, WIDTH, HEIGHT), 7, 7), []);

  const text = useMemo(() => {
    const micro = words(PHRASE, 4.6, 500, hex(0x566073, 0.6));
    // Android's Devanagari sets taller than iOS's; the two lines are held to the pitch the iOS ones have after
    // their -6 of line spacing
    const pressed = words('भारत\nसरकार', 17, 800, hex(0x3a4152, 0.45), 18);
    const lit = words('भारत\nसरकार', 17, 800, '#FFFFFF', 18);
    const face = words('भारत\nसरकार', 17, 800, '#000000', 18);
    const width = face.getMaxWidth();
    const height = face.getHeight();
    return {
      micro, microWidth: micro.getLongestLine(), microHeight: micro.getHeight(),
      pressed, lit, face, width, height, x: (WIDTH - width) / 2, y: (HEIGHT - height) / 2,
    };
  }, []);

  // Foil
  const foilStart = useDerivedValue(() => ({ x: lightX.value * 0.2 * WIDTH, y: 0 }));
  const foilEnd = useDerivedValue(() => ({ x: WIDTH, y: (1 + lightY.value * 0.2) * HEIGHT }));
  // Rainbow diffraction, banded diagonally, sliding with the light
  const rainbowStart = useDerivedValue(() => ({
    x: (-0.6 + lightX.value * 0.9) * WIDTH, y: (-0.4 + lightY.value * 0.6) * HEIGHT,
  }));
  const rainbowEnd = useDerivedValue(() => ({
    x: (1.2 + lightX.value * 0.9) * WIDTH, y: (1.4 + lightY.value * 0.6) * HEIGHT,
  }));
  // A second, finer rainbow at an angle, so colours cross over as it tilts
  const crossStart = useDerivedValue(() => ({
    x: (1.3 - lightX.value * 0.7) * WIDTH, y: (-0.2 + lightY.value * 0.5) * HEIGHT,
  }));
  const crossEnd = useDerivedValue(() => ({
    x: (-0.1 - lightX.value * 0.7) * WIDTH, y: (0.7 + lightY.value * 0.5) * HEIGHT,
  }));
  // Bright streaks of reflected light
  const streakStart = useDerivedValue(() => ({
    x: (-0.5 + lightX.value * 1.2) * WIDTH, y: lightY.value * 0.8 * HEIGHT,
  }));
  const streakEnd = useDerivedValue(() => ({
    x: (1.5 + lightX.value * 1.2) * WIDTH, y: (1 + lightY.value * 0.8) * HEIGHT,
  }));
  // Face: silver with its own sliding rainbow
  const faceStart = useDerivedValue(() => ({
    x: text.x + (-0.2 + lightX.value) * text.width, y: text.y + lightY.value * 0.6 * text.height,
  }));
  const faceEnd = useDerivedValue(() => ({
    x: text.x + (1.2 + lightX.value) * text.width, y: text.y + (1 + lightY.value * 0.6) * text.height,
  }));

  const rows = 8;
  const rowHeight = HEIGHT / rows;

  return (
    <Group>
      <RoundedRect x={0} y={0.5} width={WIDTH} height={HEIGHT} r={7} color="rgba(0,0,0,0.12)">
        <BlurMask blur={1.5} style="normal" />
      </RoundedRect>

      <Group clip={shape}>
        <Rect x={0} y={0} width={WIDTH} height={HEIGHT}>
          <LinearGradient
            start={foilStart}
            end={foilEnd}
            colors={[hex(0xafb6c6), hex(0xdce0e8), hex(0xa3aabb), hex(0xd2d7e1)]}
          />
        </Rect>

        <Rect x={0} y={0} width={WIDTH} height={HEIGHT} blendMode="hardLight" opacity={0.85}>
          <LinearGradient start={rainbowStart} end={rainbowEnd} colors={RAINBOW.colors} positions={RAINBOW.positions} />
        </Rect>

        <Rect x={0} y={0} width={WIDTH} height={HEIGHT} blendMode="colorDodge" opacity={0.4}>
          <LinearGradient start={crossStart} end={crossEnd} colors={RAINBOW.colors} positions={RAINBOW.positions} />
        </Rect>

        {/* Rows of the small print, alternate rows shifted */}
        <Group layer={<Paint blendMode="multiply" />}>
          {Array.from({ length: rows * 3 }, (_, index) => {
            const row = Math.floor(index / 3);
            const column = index % 3;
            return (
              <Paragraph
                key={index}
                paragraph={text.micro}
                x={(row % 2 === 0 ? -2 : 9) + column * (text.microWidth + 7)}
                y={row * rowHeight + (rowHeight - text.microHeight) / 2}
                width={text.micro.getMaxWidth()}
              />
            );
          })}
        </Group>

        {/* The big embossed words, catching the same light. Pressed edge: dark below and to the right, bright
            above and to the left */}
        <Group layer={<Paint><Blur blur={0.35} /></Paint>}>
          <Paragraph paragraph={text.pressed} x={text.x + 0.6} y={text.y + 0.8} width={text.width} />
        </Group>
        <Paragraph paragraph={text.lit} x={text.x - 0.4} y={text.y - 0.5} width={text.width} />
        <Group layer>
          <Paragraph paragraph={text.face} x={text.x} y={text.y} width={text.width} />
          <Rect x={text.x - 2} y={text.y - 2} width={text.width + 4} height={text.height + 4} blendMode="srcIn">
            <LinearGradient
              start={faceStart}
              end={faceEnd}
              colors={[hex(0xf4f5f8), hex(0xc9ddf7), hex(0xfbe6f0), hex(0xe0f3e4), hex(0xf2f3f6)]}
            />
          </Rect>
        </Group>

        <Rect x={0} y={0} width={WIDTH} height={HEIGHT} blendMode="screen">
          <LinearGradient start={streakStart} end={streakEnd} colors={STREAKS.colors} positions={STREAKS.positions} />
        </Rect>
      </Group>

      <RoundedRect
        x={0.3} y={0.3} width={WIDTH - 0.6} height={HEIGHT - 0.6} r={6.7}
        style="stroke" strokeWidth={0.6} color="rgba(255,255,255,0.7)"
      />
      <RoundedRect
        x={0.15} y={0.15} width={WIDTH - 0.3} height={HEIGHT - 0.3} r={6.85}
        style="stroke" strokeWidth={0.3} color="rgba(0,0,0,0.08)"
      />
    </Group>
  );
}
