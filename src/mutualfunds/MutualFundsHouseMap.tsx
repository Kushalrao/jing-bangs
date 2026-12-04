import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation, SharedValue, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import {
  animate, ColorScale, DsText, easeOut, GapText, hex, ImageName, instant, Motion, SpacingScale, spring, springConfig, Swap,
} from '../ds';
import { percent } from './data';
import { downInk, FundHouseLogo, gapStyle, RollingText, upInk } from './parts';

/**
 * Figma "Frame 2147225407" (15:6337, file `sub7vIn6sMBlHb4SIWHyek`): the fund houses as a map, edge to edge and
 * 463 tall. Four columns, each narrower than the last and cut into more cells, so a house's cell says how big it
 * is; inside it sit the logo, the name where there is room, and what the house has returned, in green or red.
 * (iOS `MutualFundsHouseMap.swift`.)
 *
 * It arrives when the page opens: the cells settle into place one after another, from the top of the widest
 * column to the foot of the narrowest, each logo landing just after its cell, and the seams ink in last. With
 * Reduce Motion on it is simply there.
 *
 * Its figures move like a market board's. As a cell arrives its figure rolls up from 0.0%, and after that a few
 * figures at a time tick a tenth or so up or down, the digits rolling the way the figure went. A figure never
 * strays more than 0.6 from the one the frame draws, and keeps the colour it is drawn in. The ticking stops while
 * the map is scrolled out of sight, and with Reduce Motion on the figures stand still.
 *
 * It is handled like a map. A pinch opens it up to four times over, about the point pinched; once it is open, a
 * drag moves it under the finger, to the houses on the right or anywhere else, and a flick carries it on. Opening
 * it makes the cells bigger, not what is in them: a cell that has grown wide and tall enough takes the fuller
 * layout of a bigger column, so the narrowest cells gain room around their logos, then the names. Closed, at its
 * first size, it is the frame exactly, and a drag on it scrolls the page.
 */
export type MutualFundsHouseMapProps = {
  /** How wide the map is: the screen */
  width: number;
  /** Some of the map is on screen */
  visible: boolean;
  /** A pinch or a drag has the map (true) or has let it go: the page keeps still meanwhile */
  onHandling?: (handling: boolean) => void;
};

/** One fund house's cell */
type House = {
  id: number;
  name: string;
  logo: ImageName;
  /** What it has returned, in percent, as the frame draws it */
  returned: number;
  /** Green if it is up, red if it is down */
  up: boolean;
  /** Drawn on the sunken surface, not the white one */
  sunken: boolean;
};

/**
 * How a cell is laid out: by the column it is in, or a fuller one once the map is opened up.
 * 0 tiny, 44 wide (15:6432): logo and return side by side. 1 small, 81 wide (15:6401): logo and return.
 * 2 medium, 96 wide (15:6364): logo, name, return. 3 large, 165 wide (15:6339): the same, larger.
 */
type Size = 0 | 1 | 2 | 3;
const TINY = 0;
const SMALL = 1;
const MEDIUM = 2;
const LARGE = 3;

type Column = { id: number; size: Size; /** Its width in the 390 pt frame */ width: number; houses: House[] };

const house = (id: number, name: string, logo: ImageName, returned: number, up = true, sunken = false): House => (
  { id, name, logo, returned, up, sunken }
);

/** The frame's four columns, with every cell's surface and colour as drawn */
const COLUMNS: Column[] = [
  { id: 0, size: LARGE, width: 165, houses: [
    house(0, 'SBI', 'MFHomeSBI', 22.8),
    house(1, 'ICICI Prudential', 'MFHomeICICI', 26.4, false, true),
    house(2, 'HDFC', 'MFHomeHDFC', 24.6),
    house(3, 'Nippon India', 'MFHomeNippon', 27.1),
  ] },
  { id: 1, size: MEDIUM, width: 96, houses: [
    house(4, 'Kotak', 'MFHomeKotak', 21.3),
    house(5, 'Aditya Birla', 'MFHomeAdityaBirla', 18.9, false, true),
    house(6, 'UTI', 'MFHomeUTI', 17.4),
    house(7, 'Axis', 'MFHomeAxis', 15.2, false, true),
    house(8, 'Mirae Asset', 'MFHomeMirae', 19.7, false, true),
    house(9, 'DSP', 'MFHomeDSP', 23.5, false, true),
  ] },
  { id: 2, size: SMALL, width: 81, houses: [
    house(10, 'Tata', 'MFHomeTata', 20.6, true, true),
    house(11, 'Bandhan', 'MFHomeBandhan', 28.3),
    house(12, 'Franklin Templeton', 'MFHomeFranklin', 22.1, false, true),
    house(13, 'HSBC', 'MFHomeHSBC', 16.8),
    house(14, 'Canara Robeco', 'MFHomeCanara', 14.9),
    house(15, 'Invesco', 'MFHomeInvesco', 25.2),
  ] },
  { id: 3, size: TINY, width: 44, houses: [
    house(16, 'PPFAS', 'MFHomePPFAS', 8.4),
    house(17, 'Motilal Oswal', 'MFHomeMotilal', 9.6),
    house(18, 'Edelweiss', 'MFHomeEdelweiss', 7.1),
    house(19, 'Sundaram', 'MFHomeSundaram', 5.3),
    house(20, 'quant', 'MFHomeQuant', 3.9, false, true),
    house(21, 'Baroda BNP Paribas', 'MFHomeBaroda', 6.2, false, true),
    house(22, 'LIC', 'MFHomeLIC', 4.4, false, true),
    house(23, 'Mahindra Manulife', 'MFHomeMahindra', 7.8, false, true),
    house(24, 'PGIM India', 'MFHomePGIM', 2.7, true, true),
    house(25, 'Union', 'MFHomeUnion', 5.9),
    house(26, '360 ONE', 'MFHomeThreeSixtyOne', 6.6),
    house(27, 'Bajaj Finserv', 'MFHomeBajaj', 8.1),
    house(28, 'WhiteOak Capital', 'MFHomeWhiteOak', 9.2),
    house(29, 'JM Financial', 'MFHomeJM', 4.8),
    house(30, 'Navi', 'MFHomeNavi', 3.1),
    house(31, 'Groww', 'MFHomeGroww', 5.5),
  ] },
];

const SEAM = 1; // Gap: the map's seams are 1 pt, not the hairline
const SEAM_INK = hex(0x8c8886); // Gap: ivory/500, the seams' colour, has no semantic token
/** The map's height in the frame */
export const HOUSE_MAP_HEIGHT = 463;
const MOST_OPEN = 4;
const REST = springConfig(0.42, 0.86);
const THROW = springConfig(0.5, 0.92);

/**
 * A cell's height in the 463 pt frame. 15:6339: the first of the widest column is 140 tall and the rest of that
 * column share what is left; the other columns are cut evenly.
 */
function drawnHeight(column: Column, row: number): number {
  const inside = HOUSE_MAP_HEIGHT - 2 * SEAM - (column.houses.length - 1) * SEAM;
  if (column.size !== LARGE) return inside / column.houses.length;
  return row === 0 ? 140 : (inside - 140) / (column.houses.length - 1);
}

/** A cell with everything about its place that does not change as the map is opened */
type Cell = {
  house: House;
  /** Its column's own layout */
  size: Size;
  /** Its column's width, and its own height, in the frame */
  width: number;
  drawn: number;
  /** How many columns come before it, and the share of the cells' 386 they take */
  column: number;
  before: number;
  /** How many rows are above it, and the drawn heights they add up to */
  row: number;
  above: number;
  /** The seams in its column, top and foot included */
  seams: number;
  /** When it starts to arrive: the columns follow one another, and the cells go down each of them */
  delay: number;
};

const CELLS: Cell[] = COLUMNS.flatMap((column, index) => {
  const before = COLUMNS.slice(0, index).reduce((sum, each) => sum + each.width, 0);
  let above = 0;
  return column.houses.map((each, row) => {
    const drawn = drawnHeight(column, row);
    const cell: Cell = {
      house: each, size: column.size, width: column.width, drawn, column: index, before, row, above,
      seams: 2 * SEAM + (column.houses.length - 1) * SEAM,
      delay: index * 0.09 + row * (column.size === TINY ? 0.012 : 0.035),
    };
    above += drawn;
    return cell;
  });
});

/** The frame is 390 across: 386 of cells and four seams, none at the trailing edge */
const CELLS_WIDE = 386;

/**
 * The layout a cell takes: its column's own, or a fuller one once opening the map has made room for it. Measured
 * in the frame's points, so it is the same on every screen.
 */
function layoutAt(size: number, width: number, drawn: number, zoom: number): number {
  'worklet';
  const wide = width * zoom;
  const tall = drawn * zoom;
  const fits = wide >= 150 && tall >= 100 ? 3 : wide >= 90 && tall >= 72 ? 2 : wide >= 60 && tall >= 52 ? 1 : 0;
  return Math.max(size, fits);
}

/** Keeps the window inside the sheet. A sheet pinched smaller than the window sits in its middle. */
function held(pan: number, zoom: number, window: number): number {
  'worklet';
  const spare = window * (zoom - 1);
  return spare < 0 ? spare / 2 : Math.min(Math.max(pan, 0), spare);
}

/** Past either limit a pinch still gives a little, then the map springs back */
function giving(zoom: number): number {
  'worklet';
  if (zoom < 1) return 1 - (1 - zoom) * 0.35;
  if (zoom > MOST_OPEN) return MOST_OPEN + (zoom - MOST_OPEN) * 0.25;
  return zoom;
}

/** How far above its cell's foot a layout's stack ends in the frame */
const DRAWN_FOOT = [
  0,
  11, // Gap: the stack ends 11 above the cell's foot, no spacing token
  SpacingScale.spaceXs,
  23, // Gap: the stack ends 23 above the cell's foot, no spacing token
];
/** How tall a layout's stack is: the logo, then its lines */
const STACK_HEIGHT = [13, 37, 64, 69];

export function MutualFundsHouseMap({ width, visible, onHandling }: MutualFundsHouseMapProps) {
  const reduceMotion = useReducedMotion();
  /** The cells have been let in */
  const [shown, setShown] = useState(false);
  /** Every cell has arrived, so a figure that changes now rolls at once */
  const [ticking, setTicking] = useState(false);
  /** Where each figure has ticked to, by house; one that has not moved yet is as drawn */
  const [ticks, setTicks] = useState<Record<number, number>>({});
  /** Each cell's layout, in the cells' order */
  const [layouts, setLayouts] = useState(() => CELLS.map((cell) => cell.size).join(''));
  /** The map is opened up, so a drag is its own */
  const [opened, setOpened] = useState(false);

  /** How far the map is opened up: 1 is the frame, `MOST_OPEN` the limit */
  const zoom = useSharedValue(1);
  /** The point of the opened map at the window's top-leading corner */
  const panX = useSharedValue(0);
  const panY = useSharedValue(0);
  /** Where a pinch began (its zoom, its pan and the point pinched), and where a drag did */
  const pinch = useSharedValue({ on: false, zoom: 1, x: 0, y: 0, aboutX: 0, aboutY: 0 });
  const drag = useSharedValue({ x: 0, y: 0 });
  const seams = useSharedValue(0);

  useEffect(() => {
    if (!visible) return undefined;
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const wait = (ms: number, then: () => void) => {
      timers.push(setTimeout(() => {
        if (!cancelled) then();
      }, ms));
    };
    const beat = () => wait(350 + Math.random() * 550, () => {
      // Moves one to three figures a tenth or so, each staying within 0.6 of the figure the frame draws
      setTicks((before) => {
        const after = { ...before };
        const houses = CELLS.map((cell) => cell.house).sort(() => Math.random() - 0.5);
        for (const each of houses.slice(0, 1 + Math.floor(Math.random() * 3))) {
          const now = after[each.id] ?? each.returned;
          const step = ((1 + Math.floor(Math.random() * 3)) / 10) * (Math.random() < 0.5 ? 1 : -1);
          const next = Math.abs(now + step - each.returned) > 0.6 ? now - step : now + step;
          after[each.id] = Math.max(0.1, Math.round(next * 10) / 10);
        }
        return after;
      });
      beat();
    });
    if (!shown) {
      // A beat after the page is up, so the first cells are seen arriving
      wait(180, () => {
        setShown(true);
        // and the last figure has rolled up before any of them ticks
        wait(1400, () => {
          setTicking(true);
          if (!reduceMotion) beat();
        });
      });
    } else {
      // Back in sight (or scrolled away before the last figure had rolled up): the figures tick from here
      setTicking(true);
      if (!reduceMotion) beat();
    }
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, reduceMotion]);

  // The seams are the ground showing between the cells; they come in once the cells have settled. Started with
  // the cells, in the same pass, so the ground never gets ahead of them.
  useEffect(() => {
    if (shown) animate(seams, 1, reduceMotion ? instant : easeOut(0.45, 0.6));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  // A cell that has grown wide and tall enough takes a fuller layout; the drag is the map's once it is opened
  const cells = useMemo(() => CELLS.map((cell) => ({ size: cell.size, width: cell.width, drawn: cell.drawn })), []);
  useAnimatedReaction(
    () => {
      let all = '';
      for (let index = 0; index < cells.length; index += 1) {
        all += layoutAt(cells[index].size, cells[index].width, cells[index].drawn, zoom.value);
      }
      return all;
    },
    (now, before) => {
      if (now !== before) scheduleOnRN(setLayouts, now);
    },
  );
  useAnimatedReaction(
    () => zoom.value > 1.001,
    (now, before) => {
      if (now !== before) scheduleOnRN(setOpened, now);
    },
  );

  const handling = (now: boolean) => onHandling?.(now);

  const pinching = usePinchGesture({
    onActivate: (event) => {
      'worklet';
      cancelAnimation(zoom);
      cancelAnimation(panX);
      cancelAnimation(panY);
      pinch.value = {
        on: true, zoom: zoom.value,
        x: held(panX.value, zoom.value, width), y: held(panY.value, zoom.value, HOUSE_MAP_HEIGHT),
        aboutX: event.focalX, aboutY: event.focalY,
      };
      scheduleOnRN(handling, true);
    },
    onUpdate: (event) => {
      'worklet';
      const start = pinch.value;
      if (!start.on) return;
      const next = giving(start.zoom * event.scale);
      zoom.value = next;
      // The pan that keeps the sheet's point under the pinch where it is as the map goes from one zoom to another
      panX.value = held(((start.x + start.aboutX) / start.zoom) * next - start.aboutX, next, width);
      panY.value = held(((start.y + start.aboutY) / start.zoom) * next - start.aboutY, next, HOUSE_MAP_HEIGHT);
    },
    onFinalize: () => {
      'worklet';
      const start = pinch.value;
      if (!start.on) return;
      pinch.value = { ...start, on: false };
      scheduleOnRN(handling, false);
      const settled = Math.min(Math.max(zoom.value, 1), MOST_OPEN);
      if (settled === zoom.value) return;
      // Brings the map to a zoom, keeping the point pinched where it is
      const from = zoom.value;
      const fromX = held(panX.value, from, width);
      const fromY = held(panY.value, from, HOUSE_MAP_HEIGHT);
      zoom.value = withSpring(settled, REST);
      panX.value = withSpring(held(((fromX + start.aboutX) / from) * settled - start.aboutX, settled, width), REST);
      panY.value = withSpring(held(((fromY + start.aboutY) / from) * settled - start.aboutY, settled, HOUSE_MAP_HEIGHT), REST);
    },
  });

  // Closed, a drag is the page's; opened, it moves the map
  const dragging = usePanGesture({
    enabled: opened,
    minDistance: 6,
    maxPointers: 1,
    onActivate: () => {
      'worklet';
      cancelAnimation(panX);
      cancelAnimation(panY);
      drag.value = { x: held(panX.value, zoom.value, width), y: held(panY.value, zoom.value, HOUSE_MAP_HEIGHT) };
      scheduleOnRN(handling, true);
    },
    onUpdate: (event) => {
      'worklet';
      // Two fingers moving together are the pinch's
      if (pinch.value.on) return;
      panX.value = held(drag.value.x - event.translationX, zoom.value, width);
      panY.value = held(drag.value.y - event.translationY, zoom.value, HOUSE_MAP_HEIGHT);
    },
    onDeactivate: (event) => {
      'worklet';
      if (pinch.value.on) return;
      // A flick carries the map on to where it would have come to rest. SwiftUI's predicted end is a quarter of a
      // second's travel on.
      const thrownX = drag.value.x - (event.translationX + event.velocityX * 0.25);
      const thrownY = drag.value.y - (event.translationY + event.velocityY * 0.25);
      if (reduceMotion) {
        panX.value = held(thrownX, zoom.value, width);
        panY.value = held(thrownY, zoom.value, HOUSE_MAP_HEIGHT);
      } else {
        panX.value = withSpring(held(thrownX, zoom.value, width), THROW);
        panY.value = withSpring(held(thrownY, zoom.value, HOUSE_MAP_HEIGHT), THROW);
      }
    },
    onFinalize: () => {
      'worklet';
      scheduleOnRN(handling, false);
    },
  });
  const gesture = useSimultaneousGestures(pinching, dragging);

  const sheet = useAnimatedStyle(() => ({
    width: width * zoom.value,
    height: HOUSE_MAP_HEIGHT * zoom.value,
    transform: [
      { translateX: -held(panX.value, zoom.value, width) },
      { translateY: -held(panY.value, zoom.value, HOUSE_MAP_HEIGHT) },
    ],
  }));
  const ground = useAnimatedStyle(() => ({ opacity: seams.value }));

  return (
    <GestureDetector gesture={gesture}>
      <View style={{ width, height: HOUSE_MAP_HEIGHT, overflow: 'hidden' }} collapsable={false}>
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, sheet]}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: SEAM_INK }, ground]} />
          {CELLS.map((cell, index) => (
            <HouseCell
              key={cell.house.id}
              cell={cell}
              layout={Number(layouts[index]) as Size}
              window={width}
              zoom={zoom}
              shown={shown}
              ticking={ticking}
              figure={shown ? ticks[cell.house.id] ?? cell.house.returned : 0}
              reduceMotion={reduceMotion}
            />
          ))}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

type HouseCellProps = {
  cell: Cell;
  layout: Size;
  window: number;
  zoom: SharedValue<number>;
  shown: boolean;
  ticking: boolean;
  /** 0.0 until its cell is let in, then as drawn, then wherever it has ticked to */
  figure: number;
  reduceMotion: boolean;
};

const HouseCell = React.memo(function HouseCell({ cell, layout, window, zoom, shown, ticking, figure, reduceMotion }: HouseCellProps) {
  const { house: each, delay } = cell;
  /** 0 to 1: the cell has settled, its logo has landed, its words are written */
  const settled = useSharedValue(0);
  const landed = useSharedValue(0);
  const written = useSharedValue(0);

  useEffect(() => {
    if (!shown) return;
    animate(settled, 1, reduceMotion ? instant : spring(0.5, 0.82, delay));
    // The logo lands just after its cell, with a little give
    animate(landed, 1, reduceMotion ? instant : spring(0.42, 0.62, delay + 0.12));
    animate(written, 1, reduceMotion ? instant : easeOut(0.3, delay + 0.18));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  // On a sheet of another size the seams stay 1 pt and the cells take the rest in proportion
  const box = useAnimatedStyle(() => {
    const across = window * zoom.value - 4 * SEAM;
    const down = (HOUSE_MAP_HEIGHT * zoom.value - cell.seams) / (HOUSE_MAP_HEIGHT - cell.seams);
    return {
      left: SEAM + cell.column * SEAM + (cell.before / CELLS_WIDE) * across,
      top: SEAM + cell.row * SEAM + cell.above * down,
      width: (cell.width / CELLS_WIDE) * across,
      height: cell.drawn * down,
      opacity: Math.min(1, Math.max(0, settled.value)),
      transform: [{ scale: 0.86 + 0.14 * settled.value }],
    };
  });

  // The figure rolls up as its cell arrives, and at once when it ticks after that
  const rolls: Motion | null = reduceMotion ? null : ticking ? spring(0.4, 0.85) : spring(0.55, 0.85, delay + 0.18);
  // A cell that takes a fuller layout changes over, it does not jump
  const change = reduceMotion ? instant : easeOut(0.18);

  return (
    <Animated.View
      accessible
      // The figure as drawn: a ticking one would have a screen reader reading it over and over
      accessibilityLabel={`${each.name}, ${each.up ? 'up' : 'down'} ${percent(each.returned)}`}
      style={[
        { position: 'absolute', overflow: 'hidden', backgroundColor: each.sunken ? ColorScale.surfaceSunken1 : ColorScale.surfaceWidget },
        box,
      ]}
    >
      <Swap id={layout} enter={{ opacity: 0, motion: change }} exit={{ opacity: 0, motion: change }} style={StyleSheet.absoluteFill}>
        <Contents cell={cell} layout={layout} zoom={zoom} landed={landed} written={written} figure={figure} rolls={rolls} />
      </Swap>
    </Animated.View>
  );
});

type ContentsProps = {
  cell: Cell;
  layout: Size;
  zoom: SharedValue<number>;
  landed: SharedValue<number>;
  written: SharedValue<number>;
  figure: number;
  rolls: Motion | null;
};

function Contents({ cell, layout, zoom, landed, written, figure, rolls }: ContentsProps) {
  const { house: each } = cell;
  const ink = each.up ? upInk : downInk;

  // Closed, a stack sits where the frame puts it, a fixed way above its cell's foot (in the frame the fourth wide
  // cell's stack sits 23 higher, its logo cut off by the cell's top edge; here it sits where the other three do).
  // As the map opens the stack moves to the middle of its growing cell, and is there by one and a half.
  const stack = useAnimatedStyle(() => {
    const open = Math.min(Math.max((zoom.value - 1) / 0.5, 0), 1);
    const tall = (cell.drawn * (HOUSE_MAP_HEIGHT * zoom.value - cell.seams)) / (HOUSE_MAP_HEIGHT - cell.seams);
    const middle = (tall - STACK_HEIGHT[layout]) / 2;
    return { bottom: DRAWN_FOOT[layout] + (middle - DRAWN_FOOT[layout]) * open };
  });
  const logo = useAnimatedStyle(() => ({ transform: [{ scale: 0.4 + 0.6 * landed.value }] }));
  // A cell's words come up into place as they fade in
  const words = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, written.value)),
    transform: [{ translateY: 4 * (1 - written.value) }],
  }));

  const mark = (side: number) => (
    <Animated.View style={logo}>
      <FundHouseLogo name={each.logo} side={side} bordered={false} />
    </Animated.View>
  );
  const number = (size: number, lineHeight: number) => (
    <RollingText text={percent(figure)} value={figure} motion={rolls} style={gapStyle('walsheim', false, size, lineHeight, ink)} />
  );

  if (layout === TINY) {
    return (
      // Gap: 3 inside the narrowest cells, no spacing token
      <View style={[StyleSheet.absoluteFill, { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 3 }]}>
        {mark(13)}
        {/* Gap: Rg 10/13 has no text style */}
        <Animated.View style={[{ flex: 1, alignItems: 'center' }, words]}>{number(10, 13)}</Animated.View>
      </View>
    );
  }
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, right: 0, alignItems: 'center' }, stack]}>
      {layout === LARGE && (
        <>
          {mark(33)}
          {/* Lb2 on the 17 pt line the frame gives it (the token's line is 19) */}
          <Animated.View style={[{ height: 17, justifyContent: 'center' }, words]}>
            <DsText variant="lb2" numberOfLines={1}>{each.name}</DsText>
          </Animated.View>
          {/* Gap: P5 on its 19 pt line here, in a utility colour with no content token */}
          <Animated.View style={words}>{number(13, 19)}</Animated.View>
        </>
      )}
      {layout === MEDIUM && (
        <>
          {mark(25)}
          {/* Gap: Rg 11/15 has no text style; 3 under the logo, no spacing token */}
          <Animated.View style={[{ marginTop: 3, maxWidth: '100%' }, words]}>
            <GapText family="walsheim" size={11} lineHeight={15} color={ColorScale.contentPrimary} numberOfLines={1}>{each.name}</GapText>
          </Animated.View>
          {/* Gap: P5 on its 19 pt line here, in a utility colour with no content token */}
          <Animated.View style={[{ marginTop: SpacingScale.space2xs }, words]}>{number(13, 19)}</Animated.View>
        </>
      )}
      {layout === SMALL && (
        <>
          {mark(19)}
          {/* Gap: Rg 11/15 has no text style; 3 under the logo, no spacing token */}
          <Animated.View style={[{ marginTop: 3 }, words]}>{number(11, 15)}</Animated.View>
        </>
      )}
    </Animated.View>
  );
}
