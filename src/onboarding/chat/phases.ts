/**
 * What the live research is doing at a given moment: the first five are the general run, the next five the equity
 * year's steps, the last three the user's own funds
 */
export type Phase =
  | 'reading' | 'capturing' | 'comparing' | 'scanning' | 'mapping'
  | 'categories' | 'worth' | 'winners' | 'review' | 'news'
  | 'holdings' | 'markets' | 'difference';

/** What it's doing, and to what */
export const phaseStatus: Record<Phase, { verb: string; object: string }> = {
  reading: { verb: 'Reading', object: '' },
  capturing: { verb: 'Capturing', object: 'NAV history' },
  comparing: { verb: 'Comparing', object: 'Returns' },
  scanning: { verb: 'Scanning', object: 'HDFC Mid Cap holdings' },
  mapping: { verb: 'Mapping', object: 'HDFC Mid Cap sectors' },
  categories: { verb: 'Comparing', object: 'returns across equity fund categories' },
  worth: { verb: 'Calculating', object: 'what ₹10,000 would have been worth' },
  winners: { verb: 'Checking', object: 'whether earlier winners stayed ahead' },
  review: { verb: 'Opening', object: 'Decade’s review of Tata Small Cap Fund' },
  news: { verb: 'Finding', object: 'the report behind Friday’s market news' },
  holdings: { verb: 'Going through', object: 'your mutual funds' },
  markets: { verb: 'Comparing', object: 'each fund with similar funds' },
  difference: { verb: 'Finding', object: 'which funds made the difference' },
};

/** Where what it's showing comes from; nothing for Morningstar, which has its own mark */
export const phaseSource: Partial<Record<Phase, string>> = {
  winners: 'Research by Decade, 24 August 2026',
  review: 'Review by Decade Advisor, 17 September 2026',
  news: 'Reported by Reuters, 13 November 2026',
  holdings: 'From your MFCentral statement',
  markets: 'From your MFCentral statement',
  difference: 'From your MFCentral statement',
};

/** The card's height for it; reading has none */
export const phaseCardHeight: Record<Phase, number> = {
  reading: 0,
  capturing: 207,
  comparing: 118,
  scanning: 164,
  mapping: 281,
  categories: 118,
  worth: 118,
  winners: 118,
  review: 118,
  news: 118,
  holdings: 118,
  markets: 118,
  difference: 118,
};

export type TimelineStep = { at: number; phase: Phase };

/** When each phase begins, in seconds after the research started */
export const timeline: TimelineStep[] = [
  { at: 0, phase: 'reading' }, { at: 3, phase: 'capturing' }, { at: 7, phase: 'comparing' },
  { at: 10, phase: 'scanning' }, { at: 13, phase: 'mapping' }, { at: 16, phase: 'reading' },
];

/** and for the equity year: a moment's reading, then its five steps in the order they were done */
export const equityTimeline: TimelineStep[] = [
  { at: 0, phase: 'reading' }, { at: 1.5, phase: 'categories' }, { at: 6, phase: 'worth' },
  { at: 8.5, phase: 'winners' }, { at: 12.5, phase: 'review' }, { at: 14.8, phase: 'news' },
];

/** The user's funds: all four holdings, then the two comparisons */
export const portfolioTimeline: TimelineStep[] = [
  { at: 0, phase: 'holdings' }, { at: 4.6, phase: 'markets' }, { at: 6.9, phase: 'difference' },
];

/** How long going through the user's funds takes */
export const portfolioDuration = 9.2;
