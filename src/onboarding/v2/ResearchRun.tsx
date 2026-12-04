import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import Animated, {
  Easing, SharedValue, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming,
} from 'react-native-reanimated';

import { At, GapText, Img, shadow } from '../../ds';
import { CountTile, researchCounts, researchSources, SourceLogo, type ResearchSource } from '../chat';

/** Seconds it's shown for, before the report */
export const RESEARCH_RUN_DURATION = 4.75;

const SCALE = 284.392 / 330;
const SIZE = { width: 305, height: 635 };
const LINE = 'rgba(194,194,194,0.33)';
const ink = (opacity: number) => `rgba(33,33,33,${opacity})`;
/** Down the screen, where the blur begins (as the frame has it, under the first part), how far below that it's at
 *  its deepest, and how deep that is */
const FRONT = 96;
const DEPTH = 300;
const DEEPEST = 24;
/** How far each step takes it up, on the sheet's own measure: past the plan, past what was gathered, past the
 *  counts, and then a site's row at a time */
const RISES = [50, 74, 121.2, ...Array.from({ length: 20 }, () => 44)];
/** Seconds before the first step, from one step to the next, and that a step takes of that: the rest is its rest */
const WAITS = 0.55;
const EVERY = 0.5;
const MOVING = 0.3;
/** Sites enough to be still coming up at the foot when it ends */
const ROWS = 22;
/** Where the sheet's top is, down the screen */
const SHEET_TOP = 50.69;

/**
 * What the advisor goes through for the topic picked, on the phone's screen (1354:3726, 305 × 635): the research
 * sheet's own parts at the phone's scale (its 330 across is 284.392 here), one under another: the plan, what was
 * gathered, three counts, and the sites read. Only what's at the top of the screen is clear; from there down it's
 * lost in a blur that deepens to the foot (1362:5784), which stays where it is. The whole of it goes up the screen
 * a part at a time, with a rest after each: the plan gives way to what was gathered, that to the counts, and then
 * the sites one row after another, each clear as it gets to the top. Nothing is brought in: it's all there from the
 * start. It's a picture of the research, not the research: the chat under it is the real one. With Reduce Motion it
 * stays where it starts.
 *
 * It runs off its own clock on the UI thread, so the chat under it laying out its report doesn't hold it up.
 */
export function ResearchRun() {
  const reduceMotion = useReducedMotion();
  /** Seconds since it began */
  const clock = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    clock.value = withTiming(30, { duration: 30_000, easing: Easing.linear });
  }, [clock, reduceMotion]);

  /** How far up it has gone, on the sheet's own measure: a step at a time, each eased in and out and followed by
   *  its rest */
  const risen = useDerivedValue(() => {
    let total = 0;
    for (let index = 0; index < RISES.length; index += 1) {
      const through = Math.min(1, Math.max(0, (clock.value - WAITS - EVERY * index) / MOVING));
      if (through <= 0) break;
      total += RISES[index] * through * through * (3 - 2 * through);
    }
    return total;
  });
  const lifted = useAnimatedStyle(() => ({ transform: [{ translateY: -risen.value }] }));

  return (
    // 0 3.076 76.902 +9.228 at 5%; drawn without the spread, as SwiftUI draws it
    <View
      accessible
      accessibilityLabel="Researching it"
      pointerEvents="none"
      style={[{ width: SIZE.width, height: SIZE.height, borderRadius: 47.69, backgroundColor: '#FFFFFF' }, shadow(0.05, 76.902, 3.076)]}
    >
      <View
        importantForAccessibility="no-hide-descendants"
        style={{ width: SIZE.width, height: SIZE.height, borderRadius: 47.69, overflow: 'hidden', backgroundColor: '#FFFFFF' }}
      >
        {/* 1354:5542: all of it, laid out on the sheet's own 330 from 10 across and 50.69 down the screen, `risen`
            up from there; each part as lost in the blur as it is far below where the blur begins, and gone as it
            goes off the top */}
        <View
          style={{
            position: 'absolute', left: 10, top: SHEET_TOP, width: 330, height: 245.2 + ROWS * 44,
            transformOrigin: 'left top', transform: [{ scale: SCALE }],
          }}
        >
          <Animated.View style={[{ width: 330, height: 245.2 + ROWS * 44 }, lifted]}>
            {/* 1354:5508 */}
            <Hazed y={21} risen={risen} style={{ position: 'absolute', left: 0, top: 0 }}>
              <Box radius={13} width={330} height={43}>
                <At x={12} y={13}><Img name="ResearchDoc" width={17} height={17} /></At>
                {/* Gap: GT Walsheim Regular 14/17, #212121 at 67% */}
                <At x={38} y={12}>
                  <GapText family="walsheim" size={14} lineHeight={17} color={ink(0.67)} numberOfLines={1}>Research plan created</GapText>
                </At>
              </Box>
            </Hazed>
            {/* 1354:5531 */}
            <Hazed y={81} risen={risen} style={{ position: 'absolute', left: 0, top: 50 }}>
              <Box radius={13} width={330} height={63}>
                <At x={12} y={13}><Img name="ResearchGlobe" width={17} height={17} /></At>
                <At x={38} y={12}>
                  <GapText family="walsheim" size={14} lineHeight={17} color={ink(0.67)} numberOfLines={1}>Gathered 890 resources</GapText>
                </At>
                {/* Gap: GT Walsheim Regular 13/17, #212121 at 47% */}
                <At x={38} y={32}>
                  <GapText family="walsheim" size={13} lineHeight={17} color={ink(0.47)} numberOfLines={1}>
                    Credible sources verified by research agent
                  </GapText>
                </At>
              </Box>
            </Hazed>
            {/* 1354:5513, 1354:5519, 1354:5525: the sheet's own counts, the third running off the screen's edge */}
            {researchCounts.map((count, index) => (
              <Hazed key={count.label} y={176} risen={risen} style={{ position: 'absolute', left: index * 120, top: 124 }}>
                <CountTile count={count} />
              </Hazed>
            ))}
            {/* 1354:5471: the sites, 44 a row with a line under each, in a box that runs on down past the foot */}
            <At x={0} y={245.2}>
              <Box radius={17} width={330} height={ROWS * 44}>
                {Array.from({ length: ROWS }, (_, index) => (
                  <Hazed key={index} y={245.2 + index * 44 + 22} risen={risen} style={{ position: 'absolute', left: 0, top: index * 44 }}>
                    <Row source={researchSources[index % researchSources.length]} />
                  </Hazed>
                ))}
              </Box>
            </At>
          </Animated.View>
        </View>
        {/* 1362:5784's wash over the blur: white, from none where it begins to 39% 541 further down */}
        <LinearGradient
          colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.39)']}
          style={{ position: 'absolute', left: 0, top: FRONT, width: SIZE.width, height: 541 }}
        />
      </View>
    </View>
  );
}

/**
 * Lost in the blur by as much as its middle, `y` down the sheet, is below where the blur begins on the screen: out
 * of focus, and fainter; and gone as it goes off the top
 */
function Hazed({ y, risen, style, children }: {
  y: number;
  risen: SharedValue<number>;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const hazed = useAnimatedStyle(() => {
    const at = SHEET_TOP + (y - risen.value) * SCALE;
    const by = Math.min(1, Math.max(0, (at - FRONT) / DEPTH));
    const shown = Math.min(1, Math.max(0, (at - 4) / 30));
    return { opacity: (1 - 0.45 * by) * shown, filter: [{ blur: DEEPEST * by }] };
  });
  return <Animated.View style={[style, hazed]}>{children}</Animated.View>;
}

/** One site read (1354:5472): its mark, the page and where it is */
function Row({ source }: { source: ResearchSource }) {
  return (
    <View style={{ width: 330, height: 44 }}>
      <At x={12} y={12.8}><SourceLogo domain={source.domain} /></At>
      {/* Gap: GT Walsheim Regular 13/17, #212121 at 67% and at 47% */}
      <At x={38} y={12.8}>
        <GapText family="walsheim" size={13} lineHeight={17} color={ink(0.67)} numberOfLines={1} style={{ width: 201 }}>{source.title}</GapText>
      </At>
      <At x={244} y={12.8}>
        <GapText family="walsheim" size={13} lineHeight={17} color={ink(0.47)} numberOfLines={1} style={{ width: 76 }}>{source.domain}</GapText>
      </At>
      <At x={1} y={42.8} style={{ width: 316, height: 1, backgroundColor: LINE }} />
    </View>
  );
}

/** One of its boxes: white, outlined in the sheet's line */
function Box({ radius, width, height, children }: { radius: number; width: number; height: number; children: React.ReactNode }) {
  return (
    <View style={{ width, height, borderRadius: radius, overflow: 'hidden' }}>
      {children}
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: radius, borderWidth: 1, borderColor: LINE }}
      />
    </View>
  );
}
