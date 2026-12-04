import React, { memo } from 'react';
import { View } from 'react-native';
import { useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { ReportContent } from './content';
import { AnalysisSheetMetrics } from './metrics';
import { ReportResults } from './ReportResults';
import { ReelContext } from './scope';
import { ScrollPort, useScroll } from './scroll';

/**
 * One copy of the first report as a plain document. It takes nothing in, so it's laid out once and left alone
 * while the reel moves it.
 */
const ReportPage = memo(function ReportPage() {
  return <ReportResults content={ReportContent.equityYear} shown={ReportResults.parts} document />;
});

/**
 * The first report as a document that scrolls itself, 368 across (1267:15806's phone, in the second onboarding):
 * it goes up without stopping, laid out twice over so its end runs straight into its beginning. A finger on it
 * holds it there, and can drag it as any page; lifted, it carries on from where it was left. Its graphs grow as
 * they come into view, as they do in the report. With Reduce Motion it stays still, and is scrolled by hand.
 */
export function ReportReel({ speed = 250.24, gentle = 64, gathering = 6 }: {
  /** Points a second, in its own measure, once it's up to pace */
  speed?: number;
  /** What it sets off at, each time it starts or is let go */
  gentle?: number;
  /** Seconds it takes to gather pace */
  gathering?: number;
}) {
  const scroll = useScroll();
  const reduceMotion = useReducedMotion();
  /** Seconds it has been going since it last set off */
  const ran = useSharedValue(0);
  const going = useSharedValue(false);

  useFrameCallback((frame) => {
    'worklet';
    // its own steps up the page count as rest; only a finger's, and what they leave it doing, don't
    const running = !scroll.touching.value && !scroll.coasting.value && !reduceMotion;
    if (!running) {
      going.value = false;
      return;
    }
    // a long gap (the app was away) isn't jumped over
    let elapsed = Math.min((frame.timeSincePreviousFrame ?? 0) / 1000, 0.1);
    if (!going.value) {
      going.value = true;
      ran.value = 0;
      elapsed = 0;
    }
    /** One copy's height */
    const length = scroll.length.value / 2;
    if (length <= 0) return;
    ran.value += elapsed;
    // eased at both ends, so the pace neither jumps on nor arrives with a jolt
    const t = Math.min(ran.value / gathering, 1);
    const pace = gentle + (speed - gentle) * t * t * (3 - 2 * t);
    let y = scroll.offset.value + pace * elapsed;
    // past the first copy it's a copy back, where the same thing is showing
    if (y >= length) y -= length;
    scroll.offset.value = y;
  });

  return (
    <ReelContext.Provider value={scroll}>
      <ScrollPort scroll={scroll} style={{ width: AnalysisSheetMetrics.width, height: '100%' }}>
        {/* A picture of the report: its questions aren't opened from here */}
        <View pointerEvents="none">
          <ReportPage />
          <ReportPage />
        </View>
      </ScrollPort>
    </ReelContext.Provider>
  );
}
