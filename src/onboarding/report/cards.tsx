import React, { memo, useContext, useRef, useState } from 'react';
import { Image, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Animated, { interpolateColor, SharedValue, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { animate, At, Fonts, Haptics, hex, ImageName, images, Img, shadow, spring } from '../../ds';
import type { Ask, Fund, Read, Row, Spread, Versus } from './content';
import { ScopeContext, SectionContext, SeenOnce } from './scope';
import { Thumb } from './symbols';
import { Face, Line, Para } from './type';

export const SECONDARY = hex(0x645f5f);
export const HAIRLINE = 'rgba(0,0,0,0.09)';
export const RULE = 'rgba(0,0,0,0.45)';
export const PAPER = hex(0xfcfcfa);
export const INK = hex(0x212121);

const OUTLINE = hex(0x8d8888);

/** A shape's outline, drawn inside its edge over what's in it (SwiftUI's `strokeBorder`) */
export function Stroke({ radius, width, color }: { radius: number; width: number; color: string }) {
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: radius, borderCurve: 'continuous', borderWidth: width, borderColor: color }]}
    />
  );
}

// MARK: The pieces the sections are made of

/** Display type whose lines sit 51 apart, closer than the face sets them by itself, so each line is placed */
export function Display({ lines, face, color, style }: { lines: string[]; face: Face; color: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={lines.join(' ')}
      style={[{ width: 334, height: lines.length * 51 }, style]}
    >
      {lines.map((line, index) => (
        <At key={index} x={0} y={index * 51}>
          {/* wide enough that a line longer than the column runs on past it, as it does unwrapped on iOS */}
          <Line face={face} size={53} height={51} color={color} width={420}>{line}</Line>
        </At>
      ))}
    </View>
  );
}

/** What a section found, in a few words, lavender, a thumb before it (1174:16543) */
export function Tag({ text, style }: { text: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View accessible style={[{ flexDirection: 'row', alignItems: 'center', height: 24 }, style]}>
      <View style={{ width: 20, height: 23, alignItems: 'center', justifyContent: 'center' }}>
        <Thumb size={15} color={hex(0x8d6197)} />
      </View>
      <Line face="walsheimMedium" size={17} height={24} color={hex(0x5c4261)} style={{ marginLeft: 5 }}>{text}</Line>
    </View>
  );
}

export function Paragraph({ text }: { text: string }) {
  return <Para face="walsheim" size={19} leading={27} color={INK} width={334}>{text}</Para>;
}

/**
 * A question the section leaves you with (1182:16777), 328 × 52.4. Tapped, it opens where it is: the pill
 * grows down into a card with the answer under the question, and closes again on another tap.
 *
 * It stands straight in its section, so its place down the section can be read for the report to bring its
 * foot into view.
 */
export const AskPill = memo(function AskPill({ item, top = 0 }: { item: Ask; top?: number }) {
  const scope = useContext(ScopeContext);
  const section = useContext(SectionContext);
  const [open, setOpen] = useState(false);
  /** 0 the pill, 1 grown into its card */
  const progress = useSharedValue(0);
  /** The answer's height, set under the question whether or not it shows */
  const answer = useSharedValue(0);
  const place = useRef({ y: 0, answer: 0 });

  const toggle = () => {
    Haptics.tap();
    const opening = !open;
    setOpen(opening);
    animate(progress, opening ? 1 : 0, spring(0.45, 0.86));
    if (opening) {
      // once it has grown
      const grown = place.current.answer + 17;
      scope?.reveal(section, place.current.y + 52.4 + grown, grown);
    }
  };

  const grown = useAnimatedStyle(() => ({ height: 52.4 + Math.max(0, progress.value) * (answer.value + 17) }));
  const asked = useAnimatedStyle(() => ({ color: interpolateColor(progress.value, [0, 1], [SECONDARY, INK]) }));
  const told = useAnimatedStyle(() => ({ opacity: Math.min(Math.max(progress.value, 0), 1) }));

  return (
    <Animated.View
      onLayout={(event) => {
        place.current.y = event.nativeEvent.layout.y;
      }}
      style={[
        // the pill's own rounding, so it's the same shape growing
        { width: 328, marginLeft: 10, marginTop: top, borderRadius: 26.2, borderCurve: 'continuous', backgroundColor: '#FFFFFF' },
        shadow(0.03, 30, 3),
        grown,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityHint={open ? 'Hides the answer' : 'Shows the answer'}
        onPress={toggle}
        style={[StyleSheet.absoluteFill, { borderRadius: 26.2, borderCurve: 'continuous', overflow: 'hidden' }]}
      >
        <View style={{ height: 52.4, paddingHorizontal: 17, justifyContent: 'center' }}>
          <Animated.Text
            allowFontScaling={false}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            style={[{ fontFamily: Fonts.walsheimRegular, fontSize: 15, textAlign: 'center', includeFontPadding: false }, asked]}
          >
            {item.question}
          </Animated.Text>
        </View>
        <Animated.View
          style={[{ position: 'absolute', left: 17, top: 52.4, width: 294 }, told]}
          onLayout={(event) => {
            place.current.answer = event.nativeEvent.layout.height;
            answer.value = event.nativeEvent.layout.height;
          }}
        >
          <Para face="walsheim" size={15} leading={21} color={SECONDARY}>{item.answer}</Para>
        </Animated.View>
      </Pressable>
      <Stroke radius={26.2} width={0.7} color={hex(0xd2cecc)} />
    </Animated.View>
  );
});

/** `raised` is the sectioned report's card: no outline, lifted off the page by a soft shadow */
export function Card({ height, raised = false, children }: { height: number; raised?: boolean; children: React.ReactNode }) {
  return (
    <View
      style={[
        { width: 334, height, borderRadius: 13, borderCurve: 'continuous', backgroundColor: '#FFFFFF' },
        raised ? shadow(0.05, 100, 4) : null,
      ]}
    >
      <View style={[StyleSheet.absoluteFill, { borderRadius: 13, borderCurve: 'continuous', overflow: 'hidden' }]}>{children}</View>
      {raised ? null : <Stroke radius={13} width={1} color={HAIRLINE} />}
    </View>
  );
}

/**
 * A column: where it stands, how far it rises from the floor (or drops, when negative), and what's written
 * over and under it. With no colour it's an outline.
 */
export type Bar = {
  x: number;
  height: number;
  value: string;
  label: string;
  colour: number | null;
};

/** One column of a chart, its figure riding on its end as it grows */
function ColumnBar({ bar, card, floor, labels, labelsCentred, seen }: {
  bar: Bar;
  /** The height of what it's drawn in */
  card: number;
  floor: number;
  labels: number;
  labelsCentred: boolean;
  seen: SharedValue<number>;
}) {
  const size = Math.abs(bar.height);
  const down = bar.height < 0;
  const grown = useAnimatedStyle(() => {
    const now = Math.max(0, seen.value) * size;
    // an outline of no height isn't drawn
    return { height: now, opacity: now > 0.01 ? 1 : 0 };
  });
  const riding = useAnimatedStyle(() => ({
    transform: [{ translateY: (down ? 1 : -1) * Math.max(0, seen.value) * size }],
  }));
  return (
    <>
      <Animated.View
        style={[
          { position: 'absolute', left: bar.x, width: 43, backgroundColor: bar.colour === null ? '#FFFFFF' : hex(bar.colour) },
          bar.colour === null ? { borderWidth: 1, borderColor: OUTLINE } : null,
          down ? { top: floor } : { bottom: card - floor },
          grown,
        ]}
      />
      <Animated.View style={[{ position: 'absolute', left: bar.x - 18, top: down ? floor + 8 : floor - 24 }, riding]}>
        <Line face="walsheimMedium" size={15} tracking={0.45} height={21} width={79} align="center" color="rgba(0,0,0,0.9)">{bar.value}</Line>
      </Animated.View>
      <At x={bar.x - 18} y={labels}>
        <View style={{ width: 79, height: 34, justifyContent: labelsCentred ? 'center' : 'flex-start' }}>
          <Para face="walsheim" size={12} leading={17} tracking={0.84} width={79} align="center" color="rgba(0,0,0,0.6)">{bar.label}</Para>
        </View>
      </At>
    </>
  );
}

/** A mark on a chart's scale, 30 × 17 */
function Tick({ text, y }: { text: string; y: number }) {
  return (
    <At x={300.5} y={y}>
      <Line face="walsheim" size={12} tracking={0.84} height={17} width={30} align="center" color="rgba(0,0,0,0.4)">{text}</Line>
    </At>
  );
}

/**
 * Columns against a scale (1114:15914, 1182:16824), which grow from the floor once the card is seen. `ticks`
 * are the scale's marks and how far down the card each sits; `rules` are the lines across it: how far down,
 * how long, how dark.
 */
export function Columns({ height, floor, labels, rules, ticks, bars, style, children }: {
  height: number;
  floor: number;
  labels: number;
  rules: [number, number, number][];
  ticks: [string, number][];
  bars: Bar[];
  style?: StyleProp<ViewStyle>;
  /** What stands at its foot */
  children?: React.ReactNode;
}) {
  return (
    <SeenOnce style={[{ width: 334, height }, style]}>
      {(seen) => (
        <Card height={height} raised>
          {rules.map((rule, index) => (
            <At key={index} x={-5} y={rule[0] - 0.5}>
              <View style={{ width: rule[1], height: 1, backgroundColor: `rgba(0,0,0,${rule[2]})` }} />
            </At>
          ))}
          {bars.map((bar, index) => (
            <ColumnBar key={index} bar={bar} card={height} floor={floor} labels={labels} labelsCentred={false} seen={seen} />
          ))}
          {ticks.map((tick, index) => <Tick key={index} text={tick[0]} y={tick[1] - 8.5} />)}
          {children}
        </Card>
      )}
    </SeenOnce>
  );
}

// MARK: Equity funds vs others (1114:15914), 334 × 334

/** Four kinds of fund as columns on a scale of 0 to 8, equity's filled green; they rise once the card is seen */
export function VersusCard({ item, style }: { item: Versus; style?: StyleProp<ViewStyle> }) {
  return (
    <SeenOnce style={[{ width: 334, height: 334 }, style]}>
      {(seen) => (
        <View style={[{ width: 334, height: 334, borderRadius: 13, borderCurve: 'continuous', backgroundColor: '#FFFFFF' }, shadow(0.05, 100, 4)]}>
          <View style={[StyleSheet.absoluteFill, { borderRadius: 13, borderCurve: 'continuous', overflow: 'hidden' }]}>
            <At x={13} y={13}>
              <Line face="walsheimMedium" size={19} height={27} color={INK}>{item.title}</Line>
            </At>
            <View style={{ position: 'absolute', left: 0, top: 57, width: 333, height: 241 }}>
              {[89, 112, 152, 192, 209].map((y) => (
                <At key={y} x={-5} y={y - 0.5}>
                  <View style={{ width: 338, height: 1, backgroundColor: 'rgba(0,0,0,0.05)' }} />
                </At>
              ))}
              {item.columns.map((column, index) => (
                <ColumnBar
                  key={index}
                  bar={{ x: 15 + index * 79, height: column.height, value: column.value, label: column.name, colour: column.filled ? 0x3fd519 : null }}
                  card={241}
                  floor={209}
                  labels={224}
                  labelsCentred
                  seen={seen}
                />
              ))}
              {item.ticks.map((tick, index) => <Tick key={index} text={tick} y={[8, 72, 136, 200][index] ?? 0} />)}
            </View>
          </View>
          <Stroke radius={13} width={1} color={hex(0xdfdcda)} />
        </View>
      )}
    </SeenOnce>
  );
}

/** A bar, grown out from the axis (rightward, or leftward for a loss) once its table has been seen */
function RowBar({ width, colour, seen }: { width: number; colour: number; seen: SharedValue<number> }) {
  const grown = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.max(0, seen.value) }] }));
  return (
    <Animated.View
      style={[{ width: Math.abs(width), height: 15, backgroundColor: hex(colour), transformOrigin: width < 0 ? 'right' : 'left' }, grown]}
    />
  );
}

/** A row: its icon if it has one, its name, and its bar out from the axis with the figure beside it */
function TableRow({ row, y, seen }: { row: Row; y: number; seen: SharedValue<number> }) {
  const icon = row.icon !== undefined && row.icon in images ? (row.icon as ImageName) : null;
  return (
    <>
      {icon === null ? null : (
        <At x={13} y={y + 2}>
          <Img name={icon} />
        </At>
      )}
      <At x={row.icon === undefined ? 19 : 34} y={y}>
        <Line
          face="walsheim" size={15} height={21} color={SECONDARY}
          adjustsFontSizeToFit minimumFontScale={0.8}
          style={{ maxWidth: 122, flexShrink: 1 }}
        >
          {row.name}
        </Line>
      </At>
      <At x={row.bar < 0 ? 172 + row.bar : 172} y={y + 3}>
        <RowBar width={row.bar} colour={row.colour} seen={seen} />
      </At>
      <At x={row.bar < 0 ? 183 : 172 + row.bar + 11} y={y}>
        <Line face="walsheim" size={15} tracking={0.45} height={21} color="rgba(0,0,0,0.9)">{row.value}</Line>
      </At>
    </>
  );
}

/** A table (1098:14599, 1098:14514): what's listed and "Average return" over a rule, then its rows, 40pt apart */
export function TableCard({ first, values, rows, style }: { first: string; values: string; rows: Row[]; style?: StyleProp<ViewStyle> }) {
  const height = 62 + rows.length * 40;
  return (
    <SeenOnce style={[{ width: 334, height }, style]}>
      {(seen) => (
        <Card height={height} raised>
          {([[first, 17], [values, 172]] as [string, number][]).map((column, index) => (
            <At key={index} x={column[1]} y={15}>
              <Line face="walsheimMedium" size={15} height={21} color="rgba(0,0,0,0.9)">{column[0]}</Line>
            </At>
          ))}
          <At x={0} y={50.5}>
            <View style={{ width: 334, height: 1, backgroundColor: HAIRLINE }} />
          </At>
          {rows.map((row, index) => <TableRow key={index} row={row} y={66 + index * 40} seen={seen} />)}
        </Card>
      )}
    </SeenOnce>
  );
}

/** The year's line beside a fund's return, drawn in from its start once the card has been seen */
function Trend({ falling, seen }: { falling: boolean; seen: SharedValue<number> }) {
  const drawn = useAnimatedStyle(() => ({ width: Math.max(0, seen.value) * 33 }));
  return (
    <Animated.View style={[{ height: 27, overflow: 'hidden' }, drawn]}>
      <Img name={falling ? 'ReportTrendDown' : 'ReportTrendUp'} style={{ position: 'absolute', left: (33 - 33.333) / 2, top: 0 }} />
    </Animated.View>
  );
}

function SpreadFund({ fund, index, seen }: { fund: Fund; index: number; seen: SharedValue<number> }) {
  const top = index * 72;
  // the worse of the two sits 2pt higher in the frame
  const line = index === 0 ? 16.0 : 14.0;
  const fell = fund.value.startsWith('-');
  return (
    <>
      <At x={13} y={top + 17}>
        <FundLogo logo={fund.logo} />
      </At>
      <At x={59} y={top + 15}>
        <Para face="walsheim" size={15} leading={21} color={SECONDARY} width={129} numberOfLines={2}>{fund.name}</Para>
      </At>
      <At x={194.5} y={top}>
        <View style={{ width: 1, height: 72, backgroundColor: HAIRLINE }} />
      </At>
      {/* the falling line only for a fund that fell; a weakest fund can still have gained */}
      <At x={205} y={top + line}>
        <Trend falling={fell} seen={seen} />
      </At>
      <At x={221} y={top + line}>
        <Line face="walsheimMedium" size={19} height={27} width={100} align="right" color={hex(fell ? 0xf0453a : 0x00a800)}>{fund.value}</Line>
      </At>
    </>
  );
}

/** A category's best and worst fund (1107:14660), 334 × 144: logo, name, the year's line, and the return */
export function SpreadCard({ item, style }: { item: Spread; style?: StyleProp<ViewStyle> }) {
  return (
    <SeenOnce style={[{ width: 334, height: 144 }, style]}>
      {(seen) => (
        <Card height={144}>
          {[item.best, item.worst].map((fund, index) => <SpreadFund key={index} fund={fund} index={index} seen={seen} />)}
          <At x={0} y={71.5}>
            <View style={{ width: 334, height: 1, backgroundColor: HAIRLINE }} />
          </At>
        </Card>
      )}
    </SeenOnce>
  );
}

/** A site's icon, fetched, with something standing in for it until it arrives */
function SiteIcon({ domain, size, shown, children }: { domain: string; size: number; shown: number; children?: React.ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <>
      {loaded ? null : children}
      <Image
        source={{ uri: `https://www.google.com/s2/favicons?domain=${domain}&sz=${size}` }}
        resizeMode="contain"
        fadeDuration={0}
        onLoad={() => setLoaded(true)}
        style={{ position: 'absolute', width: shown, height: shown, opacity: loaded ? 1 : 0 }}
      />
    </>
  );
}

/** A fund house's mark, 37 square: one of ours where we have it, otherwise its site's icon */
export function FundLogo({ logo }: { logo: string }) {
  if (logo in images) {
    return (
      <View style={{ width: 37, height: 37, borderRadius: 9, borderCurve: 'continuous', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        <Img name={logo as ImageName} width={40} height={43} style={{ resizeMode: 'cover' }} />
      </View>
    );
  }
  return (
    <View
      style={{
        width: 37, height: 37, borderRadius: 9, borderCurve: 'continuous', overflow: 'hidden',
        alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.04)',
      }}
    >
      <SiteIcon domain={logo} size={128} shown={27}>
        <Text allowFontScaling={false} style={{ fontFamily: Fonts.walsheimMedium, fontSize: 15, color: 'rgba(0,0,0,0.5)', includeFontPadding: false }}>
          {logo.slice(0, 1).toUpperCase()}
        </Text>
      </SiteIcon>
    </View>
  );
}

/** A fund house's mark, 19 square: one of ours where we have it, otherwise its site's icon */
export function SmallLogo({ logo }: { logo: string }) {
  if (logo in images) {
    return <Img name={logo as ImageName} width={19} height={19} style={{ resizeMode: 'cover', borderRadius: 5 }} />;
  }
  return (
    <View style={{ width: 19, height: 19, borderRadius: 5, borderCurve: 'continuous', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      <SiteIcon domain={logo} size={64} shown={19}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.06)' }]} />
      </SiteIcon>
    </View>
  );
}

/** "Highest" or "Worst", and the fund it was (1182:17531, 1182:17532) */
export function ExtremeRow({ title, fund, logo, best }: { title: string; fund: string; logo: string; best: boolean }) {
  return (
    <View accessible style={{ width: 316, height: 21 }}>
      <View style={{ position: 'absolute', left: 0, top: 0, flexDirection: 'row', alignItems: 'center', height: 21 }}>
        <Thumb size={12} color={hex(best ? 0x3fd519 : 0xff6e5f)} down={!best} />
        <Line face="walsheim" size={13} height={21} color={hex(best ? 0x00a800 : 0xf0453a)} style={{ marginLeft: 5 }}>{title}</Line>
      </View>
      <At x={71} y={1}>
        <SmallLogo logo={logo} />
      </At>
      <At x={95} y={0}>
        <Line face="walsheim" size={15} height={21} width={212} color={SECONDARY} adjustsFontSizeToFit minimumFontScale={0.85}>{fund}</Line>
      </At>
    </View>
  );
}

// MARK: The read (1107:14887 onwards)

export function ReadBlock({ item }: { item: Read }) {
  return (
    <View style={{ width: 334 }}>
      <Para face="walsheimMedium" size={19} leading={27} color="#000000">{item.question}</Para>
      <View style={{ marginTop: 15 }}>
        <Para face="walsheim" size={19} leading={27} color={SECONDARY}>{item.answer}</Para>
      </View>
      {item.credit === undefined ? null : (
        <View style={{ marginTop: 15 }}>
          <Line face="recklessRegular" size={19} height={27} color={SECONDARY}>{item.credit}</Line>
        </View>
      )}
    </View>
  );
}
