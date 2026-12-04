import React from 'react';
import { Pressable, View } from 'react-native';

import { At, Haptics, hex, Img, shadow } from '../../ds';
import { FigmaText } from './FigmaText';

/** Parag Parikh Flexi Cap card with the price chart (777:12974), 364 × 330 */
export function MSFTChartCard() {
  return (
    <View style={[{ width: 364, height: 330, backgroundColor: '#FFFFFF' }, shadow(0.03, 15, 3)]}>
      <View style={{ width: 364, height: 330, overflow: 'hidden' }}>
        {/* Header row (777:12994) */}
        <At x={15} y={17}>
          <Img name="FundPPFAS" width={37} height={37} style={{ borderRadius: 18.5 }} />
        </At>

        <At x={61} y={17}>
          <FigmaText
            face="walsheimMedium"
            size={15}
            color="rgba(0,0,0,0.83)"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
            style={{ width: 142 }}
          >
            Parag Parikh Flexi Cap
          </FigmaText>
        </At>

        <At x={61} y={37}>
          <FigmaText face="walsheim" size={14} color="rgba(0,0,0,0.56)">Direct · Growth</FigmaText>
        </At>

        <At x={208} y={14}>
          <Img name="Sparkline" width={37.9174} height={31} style={{ resizeMode: 'stretch' }} />
        </At>

        <At x={261} y={14} style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
          <FigmaText face="walsheimMedium" size={22} color={hex(0x01b405)} style={{ width: 67, textAlign: 'right' }}>₹92</FigmaText>
          <FigmaText face="walsheimMedium" size={17} color="rgba(0,0,0,0.6)" style={{ marginLeft: 1, paddingTop: 4.8 }}>.46</FigmaText>
        </At>

        <At x={0} y={73} style={{ width: 364, height: 1, backgroundColor: 'rgba(0,0,0,0.09)' }} />

        {/* Chart area (783:13046), 364 × 251 at y 79 — the chart image starts 71pt above and is clipped */}
        <At x={0} y={79} style={{ width: 364, height: 251, overflow: 'hidden', backgroundColor: '#FFFFFF' }}>
          <At x={14} y={-71}>
            <Img name="MSFTChart" width={296} height={242} />
          </At>

          <At x={47} y={186} style={{ width: 254, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Axis>12</Axis>
            <Axis>13</Axis>
            <Axis>15</Axis>
            <Axis>19</Axis>
          </At>

          <At x={319} y={42}><Price>₹95</Price></At>
          <At x={321} y={162}><Price>₹80</Price></At>

          <At x={13} y={211}><PeriodSelector /></At>
        </At>
      </View>
      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: -0.5, top: -0.5, right: -0.5, bottom: -0.5, borderWidth: 1, borderColor: 'rgba(0,0,0,0.04)' }}
      />
    </View>
  );
}

function Axis({ children }: { children: string }) {
  return <FigmaText face="walsheim" size={12} tracking={0.84} color="rgba(0,0,0,0.6)">{children}</FigmaText>;
}

function Price({ children }: { children: string }) {
  return <FigmaText face="walsheim" size={12} tracking={0.84} color="rgba(0,0,0,0.4)">{children}</FigmaText>;
}

const PERIODS: [title: string, centreX: number][] = [
  ['1M', 158 - 148.5], ['6M', 158 - 87], ['1Y', 158 - 27.5],
  ['3Y', 188], ['5Y', 158 + 89], ['All', 158 + 148.5],
];
const SELECTED = '3Y';

/** The chart's periods, 316 × 31, as this card has them: three years ringed, and no other to be chosen */
function PeriodSelector() {
  const selectedX = PERIODS.find(([title]) => title === SELECTED)?.[1] ?? 188;
  return (
    <View style={{ width: 316, height: 31 }}>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute', left: selectedX - 20 - 0.5, top: -0.5, width: 41, height: 32,
          borderRadius: 20.5, borderWidth: 1, borderColor: 'rgba(0,0,0,0.41)',
        }}
      />
      {PERIODS.map(([title, centreX]) => (
        <Pressable
          key={title}
          accessibilityRole="button"
          onPress={() => {
            if (title !== SELECTED) Haptics.tap();
          }}
          style={{ position: 'absolute', left: centreX - 22, top: 0, width: 44, height: 31, alignItems: 'center', justifyContent: 'center' }}
        >
          <FigmaText face="walsheim" size={15} tracking={1.05} color="rgba(0,0,0,0.6)">{title}</FigmaText>
        </Pressable>
      ))}
    </View>
  );
}
