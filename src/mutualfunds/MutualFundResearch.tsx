import React from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { At, ColorScale, GapText, Haptics, hex, ImageName, Img, RadiusTokens, shadow, SpacingScale, textStyle } from '../ds';
import { ChartBar, Thumb } from '../onboarding/report/symbols';
import { DsSurface } from './parts';

// iOS `MutualFundResearch.swift`.

/** The article's inner width: its card is 368 across, 17 in on each side */
const ACROSS = 334;

/** The article's own colours, none of which has a token but the ones named */
export const ResearchInk = {
  /** Gap: #212121, the article's lines, is unbound */
  body: hex(0x212121),
  /** Gap: accent-lavender/800 has no semantic token */
  note: hex(0x5c4261),
  /** Gap: accent-lavender/700 has no semantic token */
  noteMark: hex(0x74527b),
  /** Gap: utility-green/500 has no semantic token */
  up: hex(0x00a800),
  /** Gap: utility-red/500 has no semantic token */
  down: hex(0xf0453a),
  /** Gap: black 90%, a figure, is unbound */
  figure: 'rgba(0,0,0,0.9)',
  /** Gap: black 60%, a chart's label, is unbound */
  axis: 'rgba(0,0,0,0.6)',
  /** Gap: black 40%, a chart's tick, is unbound */
  tick: 'rgba(0,0,0,0.4)',
  /** Gap: black 5%, a chart's grid, is unbound */
  grid: 'rgba(0,0,0,0.05)',
  /** Gap: black 9%, a table's rule, is unbound */
  rule: 'rgba(0,0,0,0.09)',
  /** Gap: #8D8888, the rule between sections, is unbound */
  divider: hex(0x8d8888),
  /** Gap: #222222, a manager's name, is unbound */
  name: hex(0x222222),
  /** Gap: #33302D, "Our read on the fund", is unbound */
  read: hex(0x33302d),
  /** Gap: #000000, a question of "Our read", is unbound */
  black: '#000000',
  /** Gap: ivory/900 has no semantic token */
  pill: hex(0x2c2825),
  /** Gap: #4F4F4F, a worth card's name, is unbound */
  worthLabel: hex(0x4f4f4f),
  /** Gap: black 5%, a card's shadow, is Shadow/1's colour */
  cardShadow: 0.05,
} as const;

/** A bar's colour in the article's charts and tables */
export type ResearchBar = 'green' | 'mid' | 'pale' | 'blue' | 'outlined' | 'red' | 'paleRed' | 'ochre' | 'amber' | 'salmon';

// The Swift enum is both a type and its colours, so the two share its name
// eslint-disable-next-line @typescript-eslint/no-redeclare
export const ResearchBar = {
  fill(bar: ResearchBar): string {
    switch (bar) {
      case 'green': return hex(0x3fd519); // Gap: utility-green/400 has no semantic token
      case 'mid': return hex(0x7ce469); // Gap: #7CE469, a bar, is unbound
      case 'pale': return hex(0xc6f8bd); // Gap: #C6F8BD, a bar, is unbound
      case 'blue': return hex(0x0d6ddc); // Gap: #0D6DDC, a bar, is unbound
      case 'outlined': return ColorScale.surfaceWidget;
      case 'red': return hex(0xff6e5f); // Gap: #FF6E5F, a bar, is unbound
      case 'paleRed': return hex(0xffa99c); // Gap: #FFA99C, a bar, is unbound
      case 'ochre': return hex(0xdbd213); // Gap: #DBD213, a bar, is unbound
      case 'amber': return hex(0xf6d38a); // Gap: #F6D38A, a bar, is unbound
      case 'salmon': return hex(0xf4a593); // Gap: #F4A593, a bar, is unbound
    }
  },
} as const;

/**
 * What is under "Research" on a fund's page (Figma `sub7vIn6sMBlHb4SIWHyek` node 541:11332, on the page 494:8396):
 * the advisory's research on the fund, as an article on a card 368 across and 10,398 tall. It runs in sections,
 * each after a rule: a note with a mark, a few lines, a card with a chart or a table, a line on where the figures
 * are from, and a question in a pill; then "Our read", the small print, and "How this affects my portfolio?".
 *
 * The frame is written for one fund, Parag Parikh Flexi Cap, and the owner asked for it to be the same for every
 * fund for now: every word and figure here is the frame's, as written, whatever fund's page it is under. The frame
 * marks sample values with †. The questions and the pill at the end do nothing yet: no frame draws what they open.
 *
 * The charts are drawn here where they are bars on a grid; the score's bar, the two gauges, the timeline, the
 * rivals' zones and the two cards' grounds are the frame's own drawings.
 */
export function FundResearch() {
  return (
    <View
      style={[
        {
          alignSelf: 'stretch',
          // Gap: 17 inside the article, 18.2 over the first note and 18.6 under the last pill; no spacing tokens
          paddingHorizontal: 17, paddingTop: 18.2, paddingBottom: 18.6,
          borderRadius: RadiusTokens.radius27,
          backgroundColor: ColorScale.surfaceBase,
        },
        // Gap: 0 4 130 at 9%, the article's shadow, not a Shadow style
        shadow(0.09, 130, 4),
      ]}
    >
      <Opening />
      <Verdict />
      <Money />
      <Ride />
      <Basket />
      <Heroes />
      <Brains />
      <FaceOff />
      <OurRead />
    </View>
  );
}

// MARK: The sections

const section = { alignItems: 'flex-start' } as const;

/** 541:11353 …: "A steady core fund", and the SIP's returns against the index's */
function Opening() {
  return (
    <View style={section}>
      <ResearchNote words="A steady core fund" />
      {/* Gap: 12 under the note, no spacing token */}
      <ResearchBody top={12} parts={[['Meet the tortoise that keeps beating the hare. It rarely tops the charts in a hot year, but its 10-year SIP earned ', false], ['+16.34%', true], [' a year, against 12.07% for the index.', false]]} />
      {/* Gap: 29 under the lines, no spacing token */}
      <ResearchCaption top={29} words={'SIP returns a year, Direct Plan, Growth\n(XIRR to 31 Oct 2026, “vs” is the NIFTY 500 TRI)'} />
      {/* Gap: 13 under the caption, no spacing token */}
      <View style={{ marginTop: 13 }}>
        <ResearchColumns
          height={327} plotTop={68} step={45} ticks={['15', '10', '5', '0']} zero={203} unit={9}
          bars={[[-4.63, '-4.63%', 'outlined'], [3.31, '+3.31%', 'blue'], [10.42, '+10.42%', 'blue'], [16.34, '+16.34%', 'green']]}
          lefts={[15, 94, 173, 252]} labels={['1 year\nvs -7.40%', '3 years\nvs +0.91%', '5 years\nvs +7.46%', '10 years\nvs +12.07%']}
          labelTop={284} axisAt={277}
        />
      </View>
      {/* Gap: 17 under the card, no spacing token */}
      <ResearchQuestion top={17} words="Why was the 1-year SIP negative?" />
    </View>
  );
}

/** 541:11382 …: the verdict, the score on its bar, the five pillars, who it suits, and the fund's facts */
function Verdict() {
  return (
    <View style={section}>
      {/* Gap: 60 under the pill, no spacing token */}
      <ResearchDivider top={60} />
      {/* Gap: 19 under the rule, no spacing token */}
      <ResearchNote top={19} words="Our verdict: recommend, and watch†" />
      <ResearchBody top={12} parts={[['We score it ', false], ['73†', true], [' out of 100. We’d buy it as a first big equity holding, and we’re watching its shrinking lead over the index.', false]]} />
      {/* Gap: 24 under the lines, no spacing token */}
      <View style={{ marginTop: 24 }}><ScoreCard /></View>
      {/* Gap: 17 between the cards, no spacing token */}
      <View style={{ marginTop: 17 }}>
        <ResearchTable
          columns={['Pillar', 'Score out of 100†']}
          rows={[['Process', 48, '78†', 'green'], ['Performance', 44, '72†', 'mid'], ['Attribution', 43, '71†', 'mid'], ['Risk', 41, '67†', 'pale'], ['Behaviour', 41, '67†', 'pale']]}
        />
      </View>
      <View style={{ marginTop: 17 }}><SuitsCard /></View>
      {/* Gap: 13 under the card, no spacing token */}
      <ResearchCaption top={13} words="Flexi Cap · benchmark NIFTY 500 TRI · launched 24 May 2013 · NAV ₹89.23 (30 Oct 2026) · minimum ₹1,000 · riskometer Very High" />
      {/* Gap: 22 under the caption, no spacing token */}
      <ResearchQuestion top={22} words="Is this fund right for me?" />
    </View>
  );
}

/** 541:11387: "Our score and label†": the score on a bar of the four labels */
function ScoreCard() {
  return (
    <ArticleCard height={228}>
      <At x={13} y={13}><ResearchCardTitle words="Our score and label†" /></At>
      <At x={17} y={76}><Img name="MFResearchScoreBar" /></At>
      <At x={248} y={53}><ResearchFigure words="73†" medium /></At>
      {([['Review', 43], ['Hold', 144], ['Watch', 207], ['Recommend', 250]] as const).map(([label, x]) => (
        <At key={label} x={x} y={146}><ResearchAxisLabel words={label} /></At>
      ))}
      <At x={17} y={172}>
        <ResearchSmall words="Below 65 is Hold. It is 2 points† short of Recommend." width={300} />
      </At>
    </ArticleCard>
  );
}

/** 541:11421: who it suits and who it does not */
function SuitsCard() {
  const half = (good: boolean, lines: string[]) => (
    // Gap: 12 between the lines, 17 inside the card, 16 over the first heading; no spacing tokens
    <View style={{ gap: 12, paddingHorizontal: 17, paddingTop: 16 }}>
      <ResearchMark good={good} />
      {lines.map((line) => <ResearchCaption key={line} words={line} width={300} />)}
    </View>
  );
  return (
    <ArticleCard>
      {half(true, ['Want one fund to anchor your portfolio for 5+ years', 'Would panic-sell in a 30% crash', 'Want some Google, Netflix and Amazon without a US account', 'Prefer low costs and low drama'])}
      {/* Gap: 15 under the last line, no spacing token */}
      <ResearchRule style={{ marginTop: 15 }} />
      {half(false, ['Want to beat everyone in a bull run', 'Already own a NIFTY 50 or large-cap index fund (lots of overlap)', 'Want mid- and small-cap growth stories', 'Might need the money within 2 years (exit load up to 2%)'])}
      {/* Gap: 16 under the last line, no spacing token */}
      <View style={{ height: 16 }} />
    </ArticleCard>
  );
}

/** 541:11441 …: "Show me the money": what ₹1 lakh became, and how often it won */
function Money() {
  return (
    <View style={section}>
      <ResearchDivider top={60} />
      {/* Gap: 37 under the rule, no spacing token */}
      <ResearchHeading top={37} words="Show me the money" />
      {/* Gap: 28 under the heading, no spacing token */}
      <ResearchNote top={28} words="Performance score 72†" />
      <ResearchBody top={12} parts={[['Over 10 years it turned ₹1 lakh into about ', false], ['₹4.67 lakh', true], ['. The index made ₹3.25 lakh.', false]]} />
      <View style={{ marginTop: 24 }}><ResearchWorth /></View>
      {/* Gap: 28 under the cards, no spacing token */}
      <ResearchBody top={28} parts={[['How often did it win?† We checked every possible holding period since launch.', false]]} />
      <View style={{ marginTop: 24 }}>
        <ResearchTable columns={['If you held for', 'Beat the index†']} rows={[['5 years', 61, '100%†', 'green'], ['3 years', 57, '94%†', 'mid'], ['1 year', 43, '71%†', 'pale']]} />
      </View>
      <View style={{ marginTop: 17 }}>
        <ResearchTable columns={['If you held for', 'Worst case, a year†']} rows={[['5 years', 32, '+10.4%†', 'green'], ['3 years', 19, '+6.1%†', 'mid'], ['1 year', -48, '-15.8%†', 'red']]} />
      </View>
      <ResearchBody top={24} parts={[['Nobody who stayed 5 years ever lost money or lagged the index†. Hold for only 1 year and it’s more of a coin toss, though one with decent odds.', false]]} />
      <ResearchQuestion top={24} words="What is a rolling return?" />
    </View>
  );
}

/** 541:11505 …: "How bumpy is the ride?": the share of the market's moves it takes, and its 3-year measures */
function Ride() {
  return (
    <View style={section}>
      <ResearchDivider top={60} />
      <ResearchHeading top={37} words="How bumpy is the ride?" />
      <ResearchNote top={28} words="Risk score 67†" />
      <ResearchBody top={12} parts={[['This is the fund with airbags. When the market drops ₹100, it has typically dropped about ', false], ['₹64†', true], ['. The catch: when the market gains ₹100, it gains only about ₹72†.', false]]} />
      <View style={{ marginTop: 24 }}><GaugesCard /></View>
      <View style={{ marginTop: 17 }}><MeasuresCard /></View>
      <ResearchCaption top={13} words="Fund standard deviation, beta and Sharpe are from the Oct 2026 factsheet. The category average takes 94%† of index losses." />
      <ResearchQuestion top={22} words="Why does it fall less than the market?" />
    </View>
  );
}

/** 541:11510: "Share of market moves it takes†": two gauges, of the index's losses and of its gains */
function GaugesCard() {
  return (
    <ArticleCard height={314}>
      <At x={13} y={13}><ResearchCardTitle words="Share of market moves it takes†" /></At>
      <Gauge figure="64%† /" words="of index losses" art="MFResearchGaugeLosses" top={52} figureX={126} wordsX={207} />
      <Gauge figure="72%† /" words="of index gains" art="MFResearchGaugeGains" top={186} figureX={132} wordsX={211} />
    </ArticleCard>
  );
}

function Gauge({ figure, words, art, top, figureX, wordsX }: {
  figure: string; words: string; art: ImageName; top: number; figureX: number; wordsX: number;
}) {
  return (
    <>
      {/* Gap: Md 23/29 has no text style */}
      <At x={figureX} y={top}>
        <GapText family="walsheim" medium size={23} lineHeight={29} color={ResearchInk.body} numberOfLines={1}>{figure}</GapText>
      </At>
      {/* Gap: Rg 17/23 in black 40% has no text style */}
      <At x={wordsX} y={top + 5}>
        <GapText family="walsheim" size={17} lineHeight={23} color={ResearchInk.tick} numberOfLines={1}>{words}</GapText>
      </At>
      <At x={17} y={top + 36}><Img name={art} /></At>
      <At x={17} y={top + 95} style={{ width: 300, flexDirection: 'row', justifyContent: 'space-between' }}>
        {['0%', '20%', '40%', '60%', '80%', '100%'].map((tick) => <ResearchTick key={tick} words={tick} />)}
      </At>
    </>
  );
}

/** 541:11538: the 3-year measures, the fund's against the index's */
function MeasuresCard() {
  const rows: [string, string, string][] = [
    ['Swing, % a year', '10.06%', '14.5%†'], ['Beta', '0.60', '1.00'], ['Sharpe ratio', '0.59', '0.36†'],
    ['Upside capture', '72%†', '100%'], ['Downside capture', '64%†', '100%'],
  ];
  return (
    <ArticleCard height={262}>
      <At x={17} y={15}><ResearchHead words="3-year measure" /></At>
      <At x={186} y={15}><ResearchHead words="Fund" /></At>
      <At x={262} y={15}><ResearchHead words="Index" /></At>
      <At x={0} y={51}><ResearchRule style={{ width: ACROSS }} /></At>
      {rows.map((row, place) => {
        const y = 66 + place * 40;
        return (
          <React.Fragment key={row[0]}>
            <At x={19} y={y}><ResearchCaption words={row[0]} oneLine /></At>
            <At x={186} y={y}><ResearchFigure words={row[1]} /></At>
            <At x={262} y={y}><ResearchFigure words={row[2]} /></At>
          </React.Fragment>
        );
      })}
    </ArticleCard>
  );
}

/** 541:11562 …: "What’s in the basket?": its asset mix, and the big names it skips */
function Basket() {
  return (
    <View style={section}>
      <ResearchDivider top={60} />
      <ResearchHeading top={37} words="What’s in the basket?" />
      <ResearchNote top={28} words="A quarter sits outside Indian shares" />
      <ResearchBody top={12} parts={[['The main course is big, profitable, slightly unfashionable Indian companies: banks, IT, power, tobacco. On the side: Google, Netflix, Amazon and Microsoft, plus a cash cushion.', false]]} />
      <View style={{ marginTop: 24 }}>
        <ResearchTable columns={['Asset', '% of fund, Oct 2026']} rows={[['Indian shares', 61, '75.25%', 'green'], ['US shares', 8, '10.07%', 'mid'], ['Cash and debt', 6, '7.44%', 'pale'], ['REITs', 5, '5.90%', 'pale'], ['Arbitrage', 2, '1.34%', 'ochre']]} />
      </View>
      <ResearchBody top={28} parts={[['It also skips some of the biggest names in the index†.', false]]} />
      <View style={{ marginTop: 24 }}>
        <ResearchTable columns={['Stock', 'Gap to index weight†']} rows={[['Reliance Industries', 61, '-5.6†', 'red'], ['Larsen & Toubro', 32, '-2.9†', 'paleRed'], ['State Bank of India', 26, '-2.4†', 'paleRed'], ['Hindustan Unilever', 21, '-1.9†', 'paleRed']]} />
      </View>
      <ResearchCaption top={13} words="Asset mix from the Oct 2026 factsheet. Turnover is a sleepy 20% a year: the average stock stays about 5 years†." />
      <ResearchQuestion top={22} words="What changed last month?" />
    </View>
  );
}

/** 541:11607 …: "Heroes and zeros": where its edge over the index came from */
function Heroes() {
  return (
    <View style={section}>
      <ResearchDivider top={60} />
      <ResearchHeading top={37} words="Heroes and zeros" />
      <ResearchNote top={28} words="Attribution score 71†" />
      <ResearchBody top={12} parts={[['Google was the MVP, Coal India the benchwarmer. Over 3 years the fund beat the NIFTY 500 TRI by ', false], ['2.15 points', true], [' a year, mostly by choosing where to be†.', false]]} />
      <View style={{ marginTop: 24 }}>
        <ResearchColumns
          title="Where the edge came from†" height={292} plotTop={94} step={65} ticks={['2', '1', '0']} zero={224} unit={65}
          bars={[[0.15, '+0.15†', 'outlined'], [0.4, '+0.40†', 'outlined'], [1.6, '+1.60†', 'outlined'], [2.15, '+2.15', 'green']]}
          lefts={[15, 94, 173, 252]} labels={['Both together', 'Stock picking', 'Where it invested', 'Total edge']}
          labelTop={239}
        />
      </View>
      <ResearchCaption top={13} words="Points a year over 3 years. Fund 12.42% vs index 10.27% a year (factsheet)." />
      <ResearchQuestion top={22} words="What is an Allocator?" />
    </View>
  );
}

/** 541:11636 …: "Meet the brains": who runs it, and since when */
function Brains() {
  return (
    <View style={section}>
      <ResearchDivider top={60} />
      <ResearchHeading top={37} words="Meet the brains" />
      <ResearchNote top={28} words="13 years, same captain" />
      <ResearchBody top={12} parts={[['CIO Rajeev Thakkar has run it since day one, with a home-grown bench behind him. They let winners run brilliantly, but hold on to losers a bit too long†.', false]]} />
      <View style={{ marginTop: 24 }}>
        <ArticleCard height={228}>
          <At x={13} y={13}><ResearchCardTitle words="Who joined when" /></At>
          <At x={17} y={66}><Img name="MFResearchTimeline" /></At>
          {([['May 2013', 91], ['May 2022', 167.5], ['Sep 2025', 243.5]] as const).map(([date, x]) => (
            <Centered key={date} x={x} y={44}><ResearchAxisLabel words={date} /></Centered>
          ))}
          {([['Thakkar, Onkar', 47, 157], ['Tarachandani', 127, 189], ['Mehta', 225, 157]] as const).map(([name, x, y]) => (
            // Gap: Lb1 on its 21 pt line, in the unbound #222222
            <At key={name} x={x} y={y}>
              <GapText family="walsheim" size={13} lineHeight={21} color={ResearchInk.name} numberOfLines={1}>{name}</GapText>
            </At>
          ))}
        </ArticleCard>
      </View>
      <ResearchCaption top={13} words="Timeline is not to scale. Oct 2026 factsheet and PPFAS profiles. No stock goes above 10%, and the biggest is 7.49%." />
      <ResearchQuestion top={22} words="What happens if the CIO leaves?" />
    </View>
  );
}

/** 541:11667 …: "The face-off": where its rivals' scores land, their scores, and their costs */
function FaceOff() {
  return (
    <View style={section}>
      <ResearchDivider top={60} />
      <ResearchHeading top={37} words="The face-off" />
      <ResearchNote top={28} words="Silver medal among 5 rivals†" />
      <ResearchBody top={12} parts={[['It’s the calmest and the cheapest of its closest rivals, but not the top performer lately†.', false]]} />
      <View style={{ marginTop: 24 }}>
        <ArticleCard height={254}>
          <At x={13} y={13}><ResearchCardTitle words="Where each rival’s score lands†" /></At>
          <At x={17} y={50}><Img name="MFResearchScoreZones" /></At>
          <Centered x={192} y={49}><ResearchFigure words="Parag Parikh 73†" medium /></Centered>
          <At x={26} y={173}><ResearchAxisLabel words="Review" /></At>
          <At x={128} y={154}><ResearchAxisLabel words="Hold" /></At>
          <At x={229} y={136}><ResearchAxisLabel words="Recommend" /></At>
          <At x={17} y={198}>
            <ResearchSmall words="Each dot is a fund and the ring is Parag Parikh. Recommend here includes “Recommend, watch”†." width={300} />
          </At>
        </ArticleCard>
      </View>
      <View style={{ marginTop: 17 }}>
        <ResearchTable
          columns={['Flexi cap fund', 'Our score†']}
          rows={[['HDFC', 48, '78†', 'green'], ['Parag Parikh', 45, '73†', 'mid'], ['Franklin India', 42, '69†', 'mid'], ['Kotak', 38, '63†', 'amber'], ['UTI', 32, '52†', 'salmon']]}
          starred={1}
        />
      </View>
      <View style={{ marginTop: 17 }}>
        <ResearchColumns
          title="Cost a year (TER, %), Direct Plans" height={295} plotTop={77} step={75} ticks={['1.0', '0.5', '0']} zero={227} unit={150}
          bars={[[0.53, '0.53', 'green'], [0.62, '0.62', 'outlined'], [0.74, '0.74', 'outlined'], [0.88, '0.88†', 'outlined'], [0.95, '0.95†', 'outlined']]}
          lefts={[8, 67, 126, 185, 244]} labels={['Parag\nParikh', 'Kotak', 'HDFC', 'UTI', 'Franklin\nIndia']}
          labelTop={242} labelWidth={57}
        />
      </View>
      <ResearchBody top={24} parts={[['On ₹10 lakh growing at 12% a year before costs, paying 0.53% instead of 0.72% leaves you about ', false], ['₹50,000 richer', true], [' after 10 years.', false]]} />
      <ResearchQuestion top={24} words="How do their returns compare?" />
    </View>
  );
}

/** 541:11739 …: "Our read": the questions it leaves, the small print, and the way to the portfolio */
function OurRead() {
  return (
    <View style={section}>
      <ResearchDivider top={60} />
      {/* Gap: 43 under the rule, no spacing token */}
      <ResearchHeading top={43} words="Our read" />
      {/* 541:11740. Gap: Reckless Medium 35/43 in the unbound #33302D has no text style. Gap: 47 under the heading */}
      <GapText family="reckless" medium size={35} lineHeight={43} color={ResearchInk.read} accessibilityRole="header" style={{ marginTop: 47, width: ACROSS + 2 }}>
        Our read on the fund
      </GapText>
      {/* Gap: 27 under the title, no spacing token */}
      <ReadAnswer top={27} question="Why is it so calm?" answer="About a quarter of the fund sits in things that don’t move with Indian shares: US stocks (10%), REITs (6%) and cash, debt and arbitrage (9%). That cushions crashes, and it’s also why the fund lags in sharp rallies." />
      {/* Gap: 21 between the answers, no spacing token */}
      <ReadAnswer top={21} question="What is the biggest people risk?" answer="Succession from the CIO, and PPFAS has been building a bench from within. The one habit we’d like fixed: they held or added to 78%† of big winners, but cut only 44%† of big losers." />
      {/* 541:11745. Gap: Reckless Regular 19/27 has no text style. Gap: 15 under the answer */}
      <GapText family="reckless" size={19} lineHeight={27} color={ColorScale.contentSecondary} numberOfLines={1} style={{ marginTop: 15 }}>
        Prepared by [Firm name]†
      </GapText>
      {/* Gap: 48 under the byline, no spacing token */}
      <ReadAnswer top={48} question="What would change our view?" answer="A named manager leaving or joining, a score drop of 10 or more points, or a fall of 15% or more in a month. Today the score is down 1 point† (74† to 73†), with 8 points† of headroom before a downgrade to Hold." />
      <ReadAnswer top={21} question="What about tax and exit loads?" answer="Held over 1 year, the first ₹1.25 lakh of gains each financial year is tax-free and the rest is taxed at 12.5%. Sold within 1 year, the whole gain is taxed at 20%. The exit load is 2% within 1 year, 1% in year 2, then nil. Check current rules before investing." />
      {/* Gap: 32 under the last answer, no spacing token */}
      <View style={{ marginTop: 32 }}>
        <ResearchSmall words="Mutual fund investments are subject to market risks. Read all scheme-related documents carefully before investing. Past performance may or may not be sustained in future and is not a guarantee of future returns. Returns over 1 year are compounded annualised (CAGR); SIP returns are XIRR. Figures are for the Direct Plan, Growth option, before tax and exit loads. The scheme’s SEBI riskometer is “Very High”. Our scores and labels are opinions, not guarantees, and not personalised advice." />
      </View>
      {/* Gap: 12 under the small print, no spacing token */}
      <View style={{ marginTop: 12 }}>
        <ResearchSmall words="Sources: PPFAS Oct and Sep 2026 factsheets, fund manager profiles and investment process; HDFC, Kotak and UTI fund pages. † marks sample values." />
      </View>
      {/* Gap: 60 under the sources, no spacing token */}
      <PortfolioPill />
    </View>
  );
}

/** A question of "Our read" (Md 19/27 in black) over its answer (Rg 19/27 in the secondary ink) */
function ReadAnswer({ question, answer, top }: { question: string; answer: string; top: number }) {
  return (
    // Gap: 15 under the question, no spacing token
    <View style={{ gap: 15, marginTop: top, width: ACROSS + 2 }}>
      {/* Gap: Md 19/27 in black; H5's line is 27, but its colour is the primary ink */}
      <GapText family="walsheim" medium size={19} lineHeight={27} color={ResearchInk.black}>{question}</GapText>
      {/* Gap: Rg 19/27 (P2's line is 29) */}
      <GapText family="walsheim" size={19} lineHeight={27} color={ColorScale.contentSecondary}>{answer}</GapText>
    </View>
  );
}

/**
 * 541:11752: "How this affects my portfolio?", a dark pill 321 × 53 with a chart's mark before the words and a
 * round arrow after them
 */
function PortfolioPill() {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => Haptics.tap()}
      style={[
        {
          alignSelf: 'center', marginTop: 60, width: 321, height: 53, borderRadius: 26.5,
          backgroundColor: ResearchInk.pill,
          // Gap: 32 inside the pill (15 and the 17 to its row), no spacing token. Where the row is wider than
          // the room, it runs out on both sides, as SwiftUI's does
          paddingHorizontal: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
        },
        // Gap: 0 3 30 at 3%, not a Shadow style
        shadow(0.03, 30, 3),
      ]}
    >
      <View style={{ width: 25, height: 23, alignItems: 'center', justifyContent: 'center' }}>
        <ChartBar color={ColorScale.contentOnColor} />
      </View>
      {/* Gap: Rg 17/23 (P3's line is 25). Gap: 7 from the mark to the words, no spacing token */}
      <GapText family="walsheim" size={17} lineHeight={23} color={ColorScale.contentOnColor} numberOfLines={1} style={{ marginLeft: 7, flexShrink: 0 }}>
        How this affects my portfolio?
      </GapText>
      <View style={{ flexGrow: 1 }} />
      <Img name="MFResearchArrow" />
      {/* Gap: a 2 pt edge at black 5%, not the hairline */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 26.5, borderWidth: 2, borderColor: 'rgba(0,0,0,0.05)' }]} />
    </Pressable>
  );
}

// MARK: - The article's parts

/** Places what is inside with its middle at `x`, as a fixed-size view in a SwiftUI frame narrower than it does */
function Centered({ x, y, children }: { x: number; y: number; children: React.ReactNode }) {
  const wide = 240;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x - wide / 2, top: y, width: wide, alignItems: 'center' }}>
      {children}
    </View>
  );
}

/** 541:11353: a note: a thumb up in lavender and a few words in Md 17/23 */
function ResearchNote({ words, top = 0 }: { words: string; top?: number }) {
  return (
    <View accessible style={{ marginTop: top, height: 24, flexDirection: 'row', alignItems: 'flex-start', gap: 5 /* Gap: 5 from the mark to the words */ }}>
      <View style={{ width: 20, height: 23, alignItems: 'center', justifyContent: 'center' }}>
        <Thumb size={15} color={ResearchInk.noteMark} />
      </View>
      {/* Gap: H6 in accent-lavender/800, which has no content token */}
      <GapText family="walsheim" medium size={17} lineHeight={23} color={ResearchInk.note} numberOfLines={1}>{words}</GapText>
    </View>
  );
}

const bodySpec = textStyle({ family: 'GT Walsheim Trial', weight: 'Rg', size: 19, lineHeight: 27, trackingPercent: 0 });

/** A paragraph of the article, Rg 19/27 in #212121, with some of its words in green */
function ResearchBody({ parts, top = 0 }: { parts: [string, boolean][]; top?: number }) {
  return (
    <Text allowFontScaling={false} style={[bodySpec, { color: ResearchInk.body, width: ACROSS + 2, marginTop: top }]}>
      {parts.map(([words, green], place) => (
        <Text key={place} style={green ? { color: ResearchInk.up } : null}>{words}</Text>
      ))}
    </Text>
  );
}

/** A line on where the figures are from: Rg 15/21 in the secondary ink */
function ResearchCaption({ words, top = 0, width, oneLine = false }: { words: string; top?: number; width?: number; oneLine?: boolean }) {
  return (
    // Gap: P4 on its 21 pt line (the token's line is 23)
    <GapText
      family="walsheim" size={15} lineHeight={21} color={ColorScale.contentSecondary} numberOfLines={oneLine ? 1 : undefined}
      style={{ marginTop: top, width: width !== undefined ? width + 2 : oneLine ? undefined : ACROSS + 2 }}
    >
      {words}
    </GapText>
  );
}

/** Small print: Rg 13/21 in the tertiary ink */
function ResearchSmall({ words, width = ACROSS }: { words: string; width?: number }) {
  // Gap: Lb1 on its 21 pt line (the token's line is 17)
  return <GapText family="walsheim" size={13} lineHeight={21} color={ColorScale.contentTertiary} style={{ width: width + 2 }}>{words}</GapText>;
}

/** A section's heading: Reckless Regular 53/51 */
function ResearchHeading({ words, top }: { words: string; top: number }) {
  // Gap: Reckless Regular 53/51 has no text style
  return (
    <GapText family="reckless" size={53} lineHeight={51} color={ColorScale.contentPrimary} accessibilityRole="header" style={{ marginTop: top, width: ACROSS + 2 }}>
      {words}
    </GapText>
  );
}

/** 541:11380: a question, in a white pill 328 across with a fine edge, its words in the middle */
function ResearchQuestion({ words, top }: { words: string; top: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => Haptics.tap()}
      // Gap: the pill is 27 in, 10 further than the article's lines; no spacing token
      style={[{ marginTop: top, marginLeft: 10, borderRadius: 999 }, shadow(0.03, 30, 3) /* Gap: 0 3 30 at 3%, not a Shadow style */]}
    >
      <DsSurface fill={ColorScale.surfaceWidget} radius="capsule" border={ColorScale.borderDefault} shadowed={null}>
        <View style={{ width: 328, paddingVertical: SpacingScale.spaceMdLg, alignItems: 'center' }}>
          <ResearchCaption words={words} oneLine />
        </View>
      </DsSurface>
    </Pressable>
  );
}

/** The rule between sections, 334 across in #8D8888 */
function ResearchDivider({ top }: { top: number }) {
  // Gap: a 1 pt rule, not the hairline
  return <View style={{ marginTop: top, width: ACROSS, height: 1, backgroundColor: ResearchInk.divider }} />;
}

/** The rule under a table's heads, the card's width in black 9% */
function ResearchRule({ style }: { style?: StyleProp<ViewStyle> }) {
  // Gap: a 1 pt rule, not the hairline
  return <View style={[{ alignSelf: 'stretch', height: 1, backgroundColor: ResearchInk.rule }, style]} />;
}

/** A card of the article: white, rounded 13, with a soft shadow, 334 across */
function ArticleCard({ height, children, label }: { height?: number; children: React.ReactNode; label?: string }) {
  return (
    <View
      accessible={label !== undefined}
      accessibilityLabel={label}
      // Gap: radius 13 has no radius token. Gap: Shadow/1 without its spread (0 4 100 at 5%)
      style={[{ width: ACROSS, height, borderRadius: 13, backgroundColor: ColorScale.surfaceWidget }, shadow(ResearchInk.cardShadow, 100, 4)]}
    >
      <View style={{ width: ACROSS, height, borderRadius: 13, overflow: 'hidden' }}>{children}</View>
    </View>
  );
}

/** A card's title: Rg 17/23 in the secondary ink */
function ResearchCardTitle({ words }: { words: string }) {
  // Gap: Rg 17/23 (P3's line is 25)
  return <GapText family="walsheim" size={17} lineHeight={23} color={ColorScale.contentSecondary} numberOfLines={1}>{words}</GapText>;
}

/** A table's head: Md 15/21 in black 90% */
function ResearchHead({ words }: { words: string }) {
  // Gap: Md 15/21 has no text style
  return <GapText family="walsheim" medium size={15} lineHeight={21} color={ResearchInk.figure} numberOfLines={1}>{words}</GapText>;
}

/** A figure: Rg or Md 15/21 at 3% tracking in black 90% */
function ResearchFigure({ words, medium = false }: { words: string; medium?: boolean }) {
  // Gap: 15/21 at 3% tracking has no text style
  return <GapText family="walsheim" medium={medium} size={15} lineHeight={21} trackingPercent={3} color={ResearchInk.figure} numberOfLines={1}>{words}</GapText>;
}

/** A chart's label: Rg 12/17 at 7% tracking in black 60% */
function ResearchAxisLabel({ words }: { words: string }) {
  // Gap: Rg 12/17 at 7% tracking has no text style
  return <GapText family="walsheim" size={12} lineHeight={17} trackingPercent={7} color={ResearchInk.axis} align="center">{words}</GapText>;
}

/** A chart's tick: Rg 12/17 at 7% tracking in black 40% */
function ResearchTick({ words }: { words: string }) {
  // Gap: Rg 12/17 at 7% tracking has no text style
  return <GapText family="walsheim" size={12} lineHeight={17} trackingPercent={7} color={ResearchInk.tick} numberOfLines={1}>{words}</GapText>;
}

/** 541:11422, 541:11430: "Good fit if you…" with a green thumb up, or "Skip it if you…" with a red thumb down */
function ResearchMark({ good }: { good: boolean }) {
  const ink = good ? ResearchInk.up : ResearchInk.down;
  return (
    <View accessible style={{ height: 21, flexDirection: 'row', alignItems: 'center', gap: 5 /* Gap: 5 from the mark to the words */ }}>
      <View style={{ width: 15, height: 19, alignItems: 'center', justifyContent: 'center' }}>
        <Thumb size={13} color={ink} down={!good} />
      </View>
      {/* Gap: Rg 13/21 in a utility colour, which has no text style */}
      <GapText family="walsheim" size={13} lineHeight={21} color={ink} numberOfLines={1}>{good ? 'Good fit if you…' : 'Skip it if you…'}</GapText>
    </View>
  );
}

/**
 * A table card (541:11402 …): two heads, a rule, and a row every 40 with its name, a bar 15 tall from 172 in
 * (`width` long; less than nothing goes to the leading side) and its figure 11 after the bar's end
 */
function ResearchTable({ columns, rows, starred }: {
  columns: [string, string];
  rows: [name: string, width: number, figure: string, bar: ResearchBar][];
  /** The row with a star before its name */
  starred?: number;
}) {
  return (
    <ArticleCard
      height={51 + rows.length * 40 + 11}
      label={`${columns[0]}, ${columns[1]}: ` + rows.map(([name, , figure]) => `${name} ${figure}`).join(', ')}
    >
      <At x={17} y={15}><ResearchHead words={columns[0]} /></At>
      <At x={172} y={15}><ResearchHead words={columns[1]} /></At>
      <At x={0} y={51}><ResearchRule style={{ width: ACROSS }} /></At>
      {rows.map(([name, width, figure, bar], place) => {
        const y = 66 + place * 40;
        return (
          <React.Fragment key={place}>
            {place === starred && <At x={20.8} y={y + 2.2}><Img name="MFResearchStar" /></At>}
            <At x={place === starred ? 40 : 19} y={y}><ResearchCaption words={name} oneLine /></At>
            <At x={width < 0 ? 172 + width : 172} y={y + 3}>
              <View style={{ width: Math.abs(width), height: 15, backgroundColor: ResearchBar.fill(bar) }} />
            </At>
            <At x={172 + Math.max(width, 0) + 11} y={y}><ResearchFigure words={figure} /></At>
          </React.Fragment>
        );
      })}
    </ArticleCard>
  );
}

/**
 * A card with bars standing on a grid (541:11358, 541:11612, 541:11712): its title, lines across `step` apart from
 * `plotTop` with their ticks at the trailing side, a bar for each figure from the zero line, `unit` points to one
 * of the chart's units (going under the line for less than nothing), its figure over it, and a label under each
 */
function ResearchColumns({ title, height, plotTop, step, ticks, zero, unit, bars, lefts, labels, labelTop, axisAt }: {
  title?: string;
  height: number;
  plotTop: number;
  step: number;
  ticks: string[];
  zero: number;
  unit: number;
  bars: [value: number, figure: string, bar: ResearchBar][];
  lefts: number[];
  labels: string[];
  labelTop: number;
  /** Where the line over the labels is, where there is one */
  axisAt?: number;
  /**
   * How wide a label's frame is (75; 57 for the costs). Each label is at its own size in the middle of it, so it
   * places nothing here: a label is centred under its bar whatever the width
   */
  labelWidth?: number;
}) {
  return (
    <ArticleCard
      height={height}
      label={(title ?? '') + ' ' + labels.map((label, place) => `${label.replace(/\n/g, ' ')} ${bars[place][1]}`).join(', ')}
    >
      {title !== undefined && <At x={13} y={13}><ResearchCardTitle words={title} /></At>}
      {ticks.map((tick, place) => {
        const y = plotTop + place * step;
        return (
          <React.Fragment key={tick}>
            {/* Gap: a 1 pt grid line, not the hairline */}
            <At x={-5} y={y - 0.5}><View style={{ width: 300, height: 1, backgroundColor: ResearchInk.grid }} /></At>
            <Centered x={303.5 + 12} y={y - 9}><ResearchTick words={tick} /></Centered>
          </React.Fragment>
        );
      })}
      {axisAt !== undefined && (
        // Gap: a 1 pt line, not the hairline
        <At x={-5} y={axisAt - 0.5}><View style={{ width: 338, height: 1, backgroundColor: ColorScale.borderDefault }} /></At>
      )}
      {bars.map(([value, figure, bar], place) => {
        const tall = Math.abs(value) * unit;
        const top = value < 0 ? zero : zero - tall;
        const middle = lefts[place] + 21.5;
        return (
          <React.Fragment key={place}>
            <At x={lefts[place]} y={top}>
              {/* Gap: a 1 pt edge, not the hairline */}
              <View
                style={{
                  width: 43, height: Math.max(tall, 1), backgroundColor: ResearchBar.fill(bar),
                  borderWidth: bar === 'outlined' ? 1 : 0, borderColor: ResearchInk.divider,
                }}
              />
            </At>
            <Centered x={middle} y={value < 0 ? zero + tall + 3 : top - 24}><ResearchFigure words={figure} medium /></Centered>
            {/* The label is at its own size, in the middle of its `labelWidth`: a wider one runs out on both sides */}
            <Centered x={middle} y={labelTop}><ResearchAxisLabel words={labels[place]} /></Centered>
          </React.Fragment>
        );
      })}
    </ArticleCard>
  );
}

/** 541:11446: what ₹1 lakh became: the fund's card, on a ground of light, and the index's, on dots, side by side */
function ResearchWorth() {
  return (
    <View>
      {/* Gap: 12 between the cards, no spacing token */}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <WorthCard
          name="Parag Parikh Flexi Cap" nameTop={11.38} figure="₹4.67L"
          figureInk={hex(0x111111) /* Gap: #111111, the fund's figure, is unbound */}
          ground={hex(0xece7e4) /* Gap: #ECE7E4, the fund's card, is unbound */}
          edge={hex(0xe6e3d2) /* Gap: #E6E3D2, its edge, is unbound */}
          art={<View style={{ marginTop: -37.44 }}><Img name="MFResearchRays" width={185.962} height={263.341} /></View>}
        />
        <WorthCard
          name="NIFTY 500 TRI" nameTop={42.38} figure="₹3.25L"
          figureInk={hex(0xd2d1cf) /* Gap: #D2D1CF, the index's figure, is unbound */}
          ground={hex(0xfcfcfb) /* Gap: #FCFCFB, the index's card, is unbound */}
          edge={hex(0xe7e6e3) /* Gap: #E7E6E3, its edge, is unbound */}
          art={<Img name="MFResearchDots" />}
        />
      </View>
      {/* Gap: 13 under the cards, no spacing token */}
      <ResearchCaption top={13} words="What ₹1 lakh invested 10 years ago is worth today (L = lakh)." />
    </View>
  );
}

function WorthCard({ name, nameTop, figure, figureInk, ground, edge, art }: {
  name: string; nameTop: number; figure: string; figureInk: string; ground: string; edge: string; art: React.ReactNode;
}) {
  // Gap: radius 7.49 has no radius token
  const round = 7.488;
  return (
    <View accessible accessibilityLabel={`${name}: ${figure}`} style={{ width: 161, height: 225.899, borderRadius: round, overflow: 'hidden', backgroundColor: ground }}>
      <At x={0} y={0}>{art}</At>
      {/* Gap: Lb1 on its 21 pt line, in the unbound #4F4F4F */}
      <At x={14.38} y={nameTop}>
        <GapText family="walsheim" size={13} lineHeight={21} color={ResearchInk.worthLabel} style={{ width: 131 + 2 }}>{name}</GapText>
      </At>
      {/* Gap: Rg 34/40 has no text style */}
      <At x={13.38} y={175.38}>
        <GapText family="walsheim" size={34} lineHeight={40} color={figureInk} numberOfLines={1}>{figure}</GapText>
      </At>
      {/* Gap: a 0.62 pt edge, not the hairline */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: round, borderWidth: 0.624, borderColor: edge }]} />
    </View>
  );
}
