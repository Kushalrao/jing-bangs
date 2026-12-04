// MARK: - The reports (1080:14346)

export type Column = {
  name: string;
  value: string;
  height: number;
  filled?: boolean;
};

export type Row = {
  icon?: string;
  name: string;
  value: string;
  /** Its bar's length; leftward from the axis when negative */
  bar: number;
  colour: number;
};

/** `logo` is one of our fund marks, or the fund house's site */
export type Fund = {
  logo: string;
  name: string;
  value: string;
  up: boolean;
};

export type Spread = {
  label: string;
  best: Fund;
  worst: Fund;
};

/** A question and its answer, and where the answer comes from when that's said under it */
export type Read = {
  question: string;
  answer: string;
  credit?: string;
};

/** A question a section leaves you with, and what's said when it's opened */
export type Ask = {
  question: string;
  answer: string;
};

/**
 * Columns that can go below the floor, under a sentence with its figure picked out: `unit` points to a point
 * of return, the floor `floor` down the card, and the scale's marks. A column with no colour is an outline.
 */
export type Bars = {
  tag: string;
  lead: string;
  figure: string;
  rest: string;
  caption: string;
  bars: { label: string; change: number; colour: number | null }[];
  unit: number;
  floor: number;
  ticks: number[];
  ask?: Ask;
};

/** Four columns rising from a floor, the last filled */
export type Versus = {
  tag: string;
  text: string;
  title: string;
  columns: Column[];
  /** The scale's four marks, top down */
  ticks: string[];
  ask?: Ask;
};

/** A table, under a heading of its own if it opens a new part of the report, with a read under it if there is one */
export type Table = {
  heading?: string[];
  tag: string;
  text?: string;
  first: string;
  values: string;
  rows: Row[];
  read?: Read;
  ask?: Ask;
};

export type Extreme = { label: string; fund: string; logo: string; change: number };

/** The best and the worst, as two columns on a scale */
export type Extremes = {
  heading: string[];
  tag: string;
  text: string;
  best: Extreme;
  worst: Extreme;
  unit: number;
  floor: number;
  ticks: number[];
};

export type Section =
  | { kind: 'bars'; item: Bars }
  | { kind: 'versus'; item: Versus }
  | { kind: 'table'; item: Table }
  | { kind: 'extremes'; item: Extremes }
  /** Each category's strongest and weakest fund */
  | { kind: 'spreads'; items: Spread[] };

/**
 * What a report says: the first, on the topic that was asked about, and the one on the user's own equity funds.
 * Each is a header, a main line, and then sections: a chart or a table, with what it shows said over it.
 */
export type ReportContent = {
  /** The header, the period over the main line, the main line's lines, and where the data is from */
  header: string;
  period: string;
  hero: string[];
  source: string;
  sourceLogo: string;
  /** Whether the cube's front face carries the rising arrow */
  arrow: boolean;
  sections: Section[];
  /** The read that closes the report, where there is one */
  readTitle: string;
  reads: Read[];
};

/** The number in "+9.66%" */
export function figure(value: string): number {
  const number = Number(value.replace(/[^0-9.\-]/g, ''));
  return Number.isNaN(number) ? 0 : number;
}

/** A change as it's written: its sign, one decimal (none for a round figure when `trimmed`), a percent sign */
export function percent(change: number, trimmed = false): string {
  const written = Math.abs(change).toFixed(trimmed && change === Math.round(change) ? 0 : 1);
  return (change < 0 ? '-' : '+') + written + '%';
}

/** "a, b and c" */
export function listed(items: string[]): string {
  return items.length > 1 ? items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1] : items.join('');
}

/** A column's name on one line */
export function flat(name: string): string {
  return name.replace(/\n/g, ' ');
}

// The first report's figures, apart, so what's said over each table and chart is worked out from them
const kinds: Column[] = [
  { name: 'Debt\nfunds', value: '+2.7%', height: 58 },
  { name: 'Hybrid\nfunds', value: '+4.0%', height: 85 },
  { name: 'Index\nfunds', value: '+6.8%', height: 145 },
  { name: 'Equity\nfunds', value: '+7.1%', height: 151, filled: true },
];
const industries: Row[] = [
  { icon: 'ReportHealthcare', name: 'Healthcare', value: '+20.05%', bar: 61, colour: 0x3fd519 },
  { icon: 'ReportTechnology', name: 'Technology', value: '-7.51%', bar: -22, colour: 0xffa99c },
  { icon: 'ReportConsumer', name: 'Consumer', value: '-19.62%', bar: -53, colour: 0xff6e5f },
];
const categories: Row[] = [
  { name: 'Small cap', value: '+9.66%', bar: 61, colour: 0x3fd519 },
  { name: 'Mid cap', value: '+5.11%', bar: 37, colour: 0x7ce469 },
  { name: 'Multi cap', value: '+4.68%', bar: 32, colour: 0x7ce469 },
  { name: 'Flexi cap', value: '+3.73%', bar: 25, colour: 0xc6f8bd },
  { name: 'Large & mid cap', value: '+3.06%', bar: 25, colour: 0xc6f8bd },
  { name: 'Large cap', value: '+0.31%', bar: 2, colour: 0xdbd213 },
];
/** The half years the first chart shows, oldest first, the last of them the six months the report is about */
const halves: { label: string; change: number }[] = [
  { label: 'Dec 24 -\nMay 25', change: 2.7 },
  { label: 'Jun 25 -\nNov 25', change: 4.0 },
  { label: 'Dec 25 -\nMay 26', change: -6.8 },
  { label: 'last 6\nmonths', change: 7.1 },
];

const equitySpreads: Spread[] = [
  {
    label: 'Small cap',
    best: { logo: 'boimf.in', name: 'Bank of India Small Cap', value: '+23.71%', up: true },
    worst: { logo: 'FundHDFC', name: 'HDFC Small Cap Fund', value: '-4.80%', up: false },
  },
  {
    label: 'Mid cap',
    best: { logo: 'assetmanagement.hsbc.co.in', name: 'HSBC Midcap Fund', value: '+14.65%', up: true },
    worst: { logo: 'franklintempletonindia.com', name: 'Franklin India Mid Cap', value: '-1.49%', up: false },
  },
  {
    label: 'Multi cap',
    best: { logo: 'growwmf.in', name: 'Groww Multicap Fund', value: '+14.08%', up: true },
    worst: { logo: 'FundHDFC', name: 'HDFC Multi Cap Fund', value: '-2.56%', up: false },
  },
  {
    label: 'Flexi cap',
    best: { logo: 'itiamc.com', name: 'ITI Flexi Cap Fund', value: '+13.51%', up: true },
    worst: { logo: 'samcomf.com', name: 'Samco Flexi Cap Fund', value: '-7.34%', up: false },
  },
  {
    label: 'Large & mid cap',
    best: { logo: 'invescomutualfund.com', name: 'Invesco India Large & Mid Cap', value: '+12.49%', up: true },
    worst: { logo: 'tatamutualfund.com', name: 'Tata Large & Mid Cap', value: '-7.27%', up: false },
  },
  {
    label: 'Large cap',
    best: { logo: 'taurusmutualfund.com', name: 'Taurus Large Cap Fund', value: '+11.37%', up: true },
    worst: { logo: 'samcomf.com', name: 'Samco Large Cap Fund', value: '-3.56%', up: false },
  },
];

const descending = (a: { value: string }, b: { value: string }) => figure(b.value) - figure(a.value);

/** "Equity mutual funds 2026" (1080:14346, 1182:17998): the tags, sentences and questions come from the figures */
const equityYear: ReportContent = (() => {
  const last = halves[halves.length - 1].change;
  const before = halves[halves.length - 2].change;
  const byReturn = [...kinds].sort(descending);
  // "index (+6.8%), hybrid (+4.0%) and debt (+2.7%) funds", kept to three lines
  const others = listed(byReturn.slice(1).map((kind) => `${flat(kind.name).toLowerCase().replace(' funds', '')} (${kind.value})`)) + ' funds';
  const ranked = [...categories].sort(descending);
  const lead = (figure(ranked[0].value) - figure(ranked[1].value)).toFixed(2);
  const top = industries.reduce((most, row) => (figure(row.value) > figure(most.value) ? row : most));
  // 1182:17531, 1182:17532: the year's best fund and its worst
  const best: Extreme = { label: 'Motilal\nOswal', fund: 'Motilal Oswal Digital India fund', logo: 'motilaloswalmf.com', change: 28.0 };
  const worst: Extreme = { label: 'Nippon\nIndia', fund: 'Nippon India Taiwan Equity Fund', logo: 'FundNippon', change: -31.4 };
  const weakest = ranked[ranked.length - 1];
  return {
    header: 'Equity mutual funds 2026',
    period: 'Jun - Nov 2026',
    hero: ['Equity funds', 'delivered a', `${percent(last)} absolute`, 'return'],
    source: 'Verified data source: Morningstar',
    sourceLogo: 'ReportMorningstar',
    arrow: true,
    sections: [
      // 1174:16543, 1114:15914: 16pt to a point of return, the floor far enough up for the half year that fell
      {
        kind: 'bars',
        item: {
          tag: last > before ? 'Great half-year' : 'Weaker half-year',
          lead: 'Equity funds returned an average of ',
          figure: percent(last),
          rest: ` in the last 6 months, against ${percent(before)} in the six months before.`,
          caption: 'Equity funds, average absolute returns\n(Jun to 18 Nov)',
          bars: halves.map((half, index) => ({
            label: half.label,
            change: half.change,
            colour: half.change < 0 ? null : index === halves.length - 1 ? 0x3fd519 : 0x0d6ddc,
          })),
          unit: 16,
          floor: 178,
          ticks: [6, 3, 0, -3, -6],
          // The market's fall and recovery are from 2026 market coverage (PrimeInvestor: the Nifty 50 down
          // 6.86% for the year on 13 Aug; Zee Business and IIFL: pharma and banks at highs in November)
          ask: {
            question: 'Why did it beat the previous six months?',
            answer: 'The six months before were a falling market: by mid-August the Nifty 50 was still down about 7% for the year. Prices then recovered, with banks and pharma among the leaders, and equity funds rose with them.',
          },
        },
      },
      // 1174:16544, 1174:16516: each column as tall as its figure, the scale's marks 3 points of return apart
      {
        kind: 'versus',
        item: {
          tag: 'Highest return in fund category',
          text: `${flat(byReturn[0].name)} returned ${byReturn[0].value}, ahead of ${others}.`,
          title: 'Equity funds vs others',
          columns: kinds,
          ticks: ['9', '6', '3', '0'],
          ask: {
            question: 'Why did equity beat the other fund types?',
            answer: 'Debt funds earn interest, which is steady but small. Hybrid funds hold part shares and part debt, so they landed in between. Equity funds are all shares: they carry the most risk, and in a market that was rising they gained the most. Index funds, which simply follow the market, were close behind.',
          },
        },
      },
      // 1182:16608, 1182:16610. "Small caps returned extra 2." in the frame: the extra is the lead over the next
      {
        kind: 'table',
        item: {
          heading: ['Funds', 'performance'],
          tag: `${ranked[0].name}s returned an extra ${lead}%`,
          first: 'Fund type',
          values: 'Average return',
          rows: categories,
          ask: {
            question: `Why did ${ranked[0].name.toLowerCase()}s do so much better?`,
            answer: `Smaller companies’ shares move more than large ones, both ways. In a year when prices recovered they rose the most: ${ranked[0].value} on average against ${weakest.value} for ${weakest.name.toLowerCase()}s. They also had the widest gap between funds, from ${equitySpreads[0].best.value} to ${equitySpreads[0].worst.value}.`,
          },
        },
      },
      // 1182:16660
      {
        kind: 'table',
        item: {
          tag: `${top.name} led with ${top.value}`,
          text: 'Industry focused funds performance',
          first: 'Industry',
          values: 'Average return',
          rows: industries,
          // From market coverage of the 2026 pharma rally (Zee Business, PrimeInvestor, Whalesbook, Business Standard),
          // read 18 Nov 2026: steady earnings on demand at home, contract manufacturing moving to India, and money
          // going to steadier sectors while the wider market fell. Not Morningstar's or Decade's own finding.
          read: {
            question: 'Why did healthcare do better?',
            answer: 'Drug makers kept reporting steady earnings, helped by demand at home. Global firms moved more manufacturing to India, and in a weak market investors preferred steadier sectors like this one.',
            credit: 'From market reports, Nov 2026',
          },
        },
      },
      // 1182:17338, 1182:16824
      {
        kind: 'extremes',
        item: {
          heading: ['Fund selection', 'matters'],
          tag: `${flat(best.label)} performed the best`,
          text: `The best fund returned ${percent(best.change, true)} and the worst lost ${percent(worst.change, true).slice(1)}, a gap of ${percent(best.change - worst.change).slice(1, -1)} points.`,
          best,
          worst,
          unit: 3.2,
          floor: 160,
          ticks: [20, 0, -20],
        },
      },
      // 1182:16791. Advisorkhoj trailing returns, regular growth plans, as on 16 Nov 2026
      { kind: 'spreads', items: equitySpreads },
    ],
    readTitle: 'Our read on the year',
    // 1118:16027
    reads: [
      {
        question: 'Would last years results help you pick next year’s winner?',
        answer: 'Decade ranked funds by their returns over three years, then checked where the same funds finished over the next three. For funds buying shares in large companies, knowing who led the first time told us little about who would lead next. We found much the same for funds investing in mid-sized companies.',
      },
      {
        question: 'What about other funds?',
        answer: 'Among the small-company funds we studied, earlier winners tended to slip down the list. Among funds free to buy companies of any size, earlier winners were somewhat more likely to stay ahead. We studied 12 to 32 funds of each kind. That gives us a reason to question last year’s rankings. It leaves plenty of uncertainty about next year.',
        credit: 'From Decade Research',
      },
      {
        question: 'What else does Decade look at in a fund?',
        answer: 'We looked at what happened when share prices fell. During the biggest fall we found, ₹10,000 invested at the high would have shrunk to ₹6,910 at the low. The fund fell harder than most other funds investing in small companies.\nThe fund charged lower fees than most similar funds. Over the period we studied, it also earned more than a low-cost fund that tracks the small-company market.\n\nDecade’s rating was Neutral, 2.5 out of 5. The fees and returns counted in its favour. The size of its losses counted against it. We also had a concern about how much money it managed. As a fund grows, it can get harder to buy enough shares in small companies.',
      },
    ],
  };
})();

/**
 * The report on the user's own equity funds, which is what was asked ("How did my equity funds do this year?").
 * The portfolio is assumed, as nothing real is imported: ₹30,00,000 invested, of which Kotak Large Cap
 * ₹11,00,000 is the only equity fund; the rest is Axis Ultra Short Term ₹9,00,000, HDFC Short Term ₹6,00,000
 * (debt) and ICICI Pru Gold ETF FOF ₹4,00,000. Kotak's one-year return, -0.17%, and its place among large cap
 * funds (30th of 34, the strongest +11.37%, the weakest -3.56%) are as on 16 Nov 2026 (Advisorkhoj). The class
 * averages are the first report's. Its sectors are Kotak's own, 31 Oct 2026; its largest holdings are from an
 * undated aggregator page (mStock), so they are a guide, not this month's factsheet.
 */
const portfolio: ReportContent = (() => {
  const invested = 3_000_000.0;
  const equity = 1_100_000.0;
  const change = -0.17;
  const share = `${((equity / invested) * 100).toFixed(1)}%`;
  const classAverage = categories.find((row) => row.name === 'Large cap')!;
  const ranked = [...categories].sort(descending);
  // The market by company size, largest first
  const caps = ['Large cap', 'Mid cap', 'Small cap']
    .map((name) => categories.find((row) => row.name === name))
    .filter((row): row is Row => row !== undefined);
  const holdings: [string, number][] = [
    ['ICICI Bank', 8.2], ['Reliance Industries', 6.0], ['HDFC Bank', 5.9], ['State Bank of India', 4.8], ['Larsen & Toubro', 4.1],
  ];
  const topFive = holdings.reduce((sum, holding) => sum + holding[1], 0);
  return {
    header: 'Your equity funds 2026',
    period: 'Nov 2025 - Nov 2026',
    hero: [`${share} of your`, 'money is in', 'equity funds'],
    source: 'Verified data source: MFCentral',
    sourceLogo: 'MFCentralLogo',
    arrow: false,
    sections: [
      // The market's equity, by company size, against the user's: the columns as tall as their figures,
      // 64pt to 3 points of return
      {
        kind: 'bars',
        item: {
          tag: change < figure(classAverage.value) ? 'Your equity trailed the market' : 'Your equity beat the market',
          lead: 'Your equity ended the year at ',
          figure: `${change.toFixed(2)}%`,
          rest: ', against ' + listed(caps.map((row) => `${row.name.toLowerCase().replace(' cap', '')} (${row.value})`)) + ' caps in the market.',
          caption: 'Equity funds by company size, average\none-year returns (to 16 Nov 2026)',
          bars: [
            { label: 'Your\nequity', change, colour: 0x0d6ddc },
            ...caps.map((row) => ({ label: flat(row.name).replace(/ /g, '\n'), change: figure(row.value), colour: null })),
          ],
          unit: 64.0 / 3,
          floor: 266,
          ticks: [9, 6, 3, 0],
          ask: {
            question: 'Why did my equity trail the market?',
            answer: `All your equity money is in one large cap fund, and large cap was the weakest part of the market this year at ${classAverage.value}. Mid and small cap funds, which you don’t hold, did most of the rising. Your fund also finished a little under the large cap average.`,
          },
        },
      },
      // How much is held in equity
      {
        kind: 'table',
        item: {
          tag: '1 of your 4 funds is an equity fund',
          text: '₹11,00,000 of the ₹30,00,000 you invested is in equity, all of it in Kotak Large Cap.',
          first: 'Type',
          values: 'Share',
          rows: [
            { name: 'Equity', value: share, bar: 61, colour: 0x3fd519 },
            { name: 'Debt', value: '50.0%', bar: 83, colour: 0x93c3d5 },
            { name: 'Gold', value: '13.3%', bar: 22, colour: 0xdbd213 },
          ],
        },
      },
      // How the equity fund did, among funds of its class: 15pt to a point of return
      {
        kind: 'bars',
        item: {
          tag: `Kotak Large Cap ended at ${change.toFixed(2)}%`,
          lead: 'Your ₹11,00,000 in Kotak Large Cap ended the year at ',
          figure: `${change.toFixed(2)}%`,
          rest: ', and is worth ₹10,98,130 today.',
          caption: 'Large cap funds, one-year returns\n(to 16 Nov 2026)',
          bars: [
            { label: 'Weakest\nfund', change: -3.56, colour: null },
            { label: 'Your\nfund', change, colour: 0x0d6ddc },
            { label: 'Class\naverage', change: figure(classAverage.value), colour: null },
            { label: 'Strongest\nfund', change: 11.37, colour: 0x3fd519 },
          ],
          unit: 15,
          floor: 232,
          ticks: [12, 8, 4, 0, -4],
          ask: {
            question: 'Why did Kotak Large Cap end lower?',
            answer: `Mostly because of where it invests: large cap funds averaged only ${classAverage.value}. Kotak finished ${(figure(classAverage.value) - change).toFixed(2)} points under that and ranked 30th of 34 similar funds. It also holds little of what led the year: under 5% of it is in pharma.`,
          },
        },
      },
      // Its class against the others
      {
        kind: 'table',
        item: {
          heading: ['Fund class', 'comparison'],
          tag: `${ranked[ranked.length - 1].name} was the weakest class`,
          text: `All your equity money is in large cap, which returned ${classAverage.value} on average. ${ranked[0].name}s led with ${ranked[0].value}.`,
          first: 'Fund type',
          values: 'Average return',
          rows: categories.map((row) => (row.name === 'Large cap' ? { name: 'Large cap (yours)', value: row.value, bar: row.bar, colour: row.colour } : row)),
        },
      },
      // What it holds by sector, against the sectors that moved most
      {
        kind: 'table',
        item: {
          heading: ['Sectoral', 'comparison'],
          tag: 'Banks are 23.9% of your fund',
          text: 'Under 5% of Kotak Large Cap is in pharma, the sector that led the year. 5.9% is in IT, which fell.',
          first: 'Sector',
          values: 'Share of fund',
          rows: [
            { name: 'Banks', value: '23.9%', bar: 61, colour: 0xffc65a },
            { name: 'Petroleum products', value: '6.9%', bar: 18, colour: 0xecbe9b },
            { name: 'Finance', value: '6.0%', bar: 15, colour: 0x93c3d5 },
            { name: 'IT software', value: '5.9%', bar: 15, colour: 0xdbd213 },
          ],
        },
      },
      // What it holds, and whether anything should change
      {
        kind: 'table',
        item: {
          heading: ['Fund holdings', 'review'],
          tag: `Top 5 holdings are ${topFive.toFixed(0)}% of the fund`,
          text: 'Kotak Large Cap mostly holds the country’s biggest banks and companies, much as the large cap index does. That is why it moves with the market.',
          first: 'Company',
          values: 'Share of fund',
          rows: holdings.map((holding) => ({
            name: holding[0],
            value: `${holding[1].toFixed(1)}%`,
            bar: Math.round((holding[1] / holdings[0][1]) * 61),
            colour: 0xc6f8bd,
          })),
          read: {
            question: 'Do we suggest a change?',
            answer: 'Not yet. Large cap funds as a group made under 1% this year, so most of this result is the market. But Kotak’s regular plan ranked 30th of 34 similar funds. If it stays near the bottom next year, we would compare it with a low-cost large cap index fund.',
          },
        },
      },
    ],
    readTitle: '',
    reads: [],
  };
})();

/** The two reports, by the names the iOS sources give them (`ReportContent.equityYear`, `.portfolio`) */
export const ReportContent = { equityYear, portfolio, figure, percent, listed, flat };
