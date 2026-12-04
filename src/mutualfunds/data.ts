import type { ImageName } from '../ds';
import { ListedFund, MutualFundCatalogue } from './catalogue';

/**
 * A mutual fund as its page shows it (`MutualFundDetail`): what it is called, what it has returned, how it has
 * grown, the facts in Basics, what it holds, and who runs it. (iOS `MutualFundData.swift`.)
 *
 * One fund is drawn in Figma, "Kotak Mahindra Cap - Direct Growth" (101:15002), and it is here as drawn (`kotak`).
 * The other funds have no page in Figma, so their content is made here as a sample: it is not the funds' real
 * data. Each one's figures come from its name, so they are the same on every run, and the same as on iOS: the
 * dice below are the Swift ones bit for bit. Their holdings are the twenty companies the frames have logos for, in
 * an order and at weights of the fund's own, and their sectors are the five the frame has drawings for.
 *
 * What Swift has as members of `MutualFund` are functions of a fund here: `fundId`, `directPlan`, `fact`,
 * `ratingOf`, `chargesOf`, `navOf`, `returning`, `shortName`, `logoOf`, `companiesIn`, `ageOf`, `chartsFor`; and
 * its statics are `fundNamed`, `pageNamed`, `listed`, `scale`, `allFunds()`, `kotak`.
 */
export type MutualFund = {
  name: string;
  /** The name as the page's title sets it, with the frame's line breaks where it has them */
  title: string;
  house: string;
  mark: Mark;
  kind: Kind;
  /** What it has returned a year over three years, in percent */
  returned: number;
  /** The rows of Basics, as written */
  facts: { label: string; value: string }[];
  /** Twenty holdings, the largest first */
  holdings: Holding[];
  sectors: { name: string; share: number }[];
  managers: Manager[];
  /** What 100 put in three years ago has been worth since, at even steps up to now */
  series: number[];
  /** What `returned` is over, as the page's tab writes it: "3Y", or less for a fund younger than that */
  span: string;
  /**
   * The Decade rating, where it is not the one in Basics. The frame writes three for its one fund: 4.7 under the
   * name, 4.9 at the foot of the page and 5 in Basics.
   */
  ratingAsDrawn?: number;
  /** The rows of Fund charges, where the frame writes them for the fund */
  chargesAsDrawn?: { label: string; value: string }[];
  /**
   * It is a fund's Regular plan (`regularPlan`): its page says so in its name, with what that costs (188:13171)
   */
  regular: boolean;
  /** Its scheme code in the list of active funds, for a fund that is from it */
  code?: number;
};

/** What kind of fund it is: decides its sectors and how bumpy its growth is */
export type Kind = 'small' | 'mid' | 'large' | 'flexi' | 'contra' | 'sectoral' | 'hybrid' | 'debt';

/** A company the fund holds */
export type Holding = {
  id: number;
  /** As written in the list: "Eternal Ltd" */
  name: string;
  /** A shorter name, for where there is little room: "Eternal" */
  short: string;
  /** The company's logo */
  logo: ImageName;
  /** The sector the company is in, as the list of all holdings writes it: "Consumer Discretionary" */
  sector: string;
  /** Its share of the fund, in percent */
  share: number;
};

export type Manager = {
  portrait: ImageName;
  name: string;
  /** "July 2023 - Active" */
  since: string;
};

/** How the fund house is shown over the fund's name: the house's square logo on its tile (101:15335) */
export type Mark = { kind: 'tile'; image: ImageName | undefined };

/** What tells one fund's page from another's (Swift's `id`) */
export const fundId = (fund: MutualFund) => (fund.regular ? `${fund.name} - Regular Plan` : fund.name);

// MARK: Chance

const MASK = (BigInt(1) << BigInt(64)) - BigInt(1);
const TWO_53 = 9007199254740992;

function utf8(text: string): number[] {
  const bytes: number[] = [];
  for (const symbol of text) {
    const code = symbol.codePointAt(0) ?? 0;
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    else if (code < 0x10000) bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    else bytes.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
  }
  return bytes;
}

/** A small repeatable source of chance, seeded from a string, for the sample funds */
class Dice {
  private state: bigint;

  constructor(seed: string) {
    // FNV-1a, which is the same on every run
    let hash = BigInt('0xCBF29CE484222325');
    const prime = BigInt('0x00000100000001B3');
    for (const byte of utf8(seed)) {
      hash ^= BigInt(byte);
      hash = (hash * prime) & MASK;
    }
    this.state = hash;
  }

  /** SplitMix64 */
  private next(): bigint {
    this.state = (this.state + BigInt('0x9E3779B97F4A7C15')) & MASK;
    let mixed = this.state;
    mixed = ((mixed ^ (mixed >> BigInt(30))) * BigInt('0xBF58476D1CE4E5B9')) & MASK;
    mixed = ((mixed ^ (mixed >> BigInt(27))) * BigInt('0x94D049BB133111EB')) & MASK;
    return mixed ^ (mixed >> BigInt(31));
  }

  between(low: number, high: number): number {
    return low + ((high - low) * Number(this.next() >> BigInt(11))) / TWO_53;
  }

  shuffled<Element>(given: Element[]): Element[] {
    const items = [...given];
    for (let index = 0; index < items.length - 1; index += 1) {
      const other = index + Number(this.next() % BigInt(items.length - index));
      [items[index], items[other]] = [items[other], items[index]];
    }
    return items;
  }
}

/** Swift's `.rounded()`: to the nearest whole number, a half going away from zero */
const rounded = (value: number) => Math.sign(value) * Math.round(Math.abs(value));

/** A number as Swift's `String(_:)` writes a `Double`: "27.6", and "27.0" for a whole one */
const written = (value: number) => (Number.isInteger(value) ? value.toFixed(1) : String(value));

// MARK: The drawn fund

/** The companies the frames have logos for (101:15099 …), in the order they are drawn, each with its sector */
export const companies: { name: string; short: string; logo: ImageName; sector: string }[] = [
  { name: 'Eternal Ltd', short: 'Eternal', logo: 'MFHoldEternal', sector: 'Consumer Discretionary' },
  { name: 'Eicher Motors Ltd', short: 'Eicher Motors', logo: 'MFHoldEicher', sector: 'Automobile' },
  { name: 'Mahindra & Mahindra', short: 'M&M', logo: 'MFHoldMahindra', sector: 'Automobile' },
  { name: 'HDFC Bank Ltd', short: 'HDFC Bank', logo: 'MFHoldHDFCBank', sector: 'Financial' },
  { name: 'Bharti Airtel Ltd', short: 'Airtel', logo: 'MFHoldAirtel', sector: 'Telecom' },
  { name: 'ICICI Bank Ltd', short: 'ICICI Bank', logo: 'MFHoldICICIBank', sector: 'Financial' },
  { name: 'Reliance Industries Ltd', short: 'Reliance', logo: 'MFHoldReliance', sector: 'Energy' },
  { name: 'Infosys Ltd', short: 'Infosys', logo: 'MFHoldInfosys', sector: 'Technology' },
  { name: 'Tata Motors Ltd', short: 'Tata Motors', logo: 'MFHoldTataMotors', sector: 'Automobile' },
  { name: 'Larsen & Toubro Ltd', short: 'L&T', logo: 'MFHoldLT', sector: 'Industrials' },
  { name: 'State Bank of India', short: 'SBI', logo: 'MFHoldSBI', sector: 'Financial' },
  { name: 'Axis Bank Ltd', short: 'Axis Bank', logo: 'MFHoldAxisBank', sector: 'Financial' },
  { name: 'Tata Consultancy Services Ltd', short: 'TCS', logo: 'MFHoldTCS', sector: 'Technology' },
  { name: 'Bajaj Finance Ltd', short: 'Bajaj Finance', logo: 'MFHoldBajajFinance', sector: 'Financial' },
  { name: 'Maruti Suzuki India Ltd', short: 'Maruti', logo: 'MFHoldMaruti', sector: 'Automobile' },
  { name: 'Sun Pharmaceutical Industries Ltd', short: 'Sun Pharma', logo: 'MFHoldSunPharma', sector: 'Healthcare' },
  { name: 'ITC Ltd', short: 'ITC', logo: 'MFHoldITC', sector: 'Consumer Staples' },
  { name: 'Titan Company Ltd', short: 'Titan', logo: 'MFHoldTitan', sector: 'Consumer Discretionary' },
  { name: 'NTPC Ltd', short: 'NTPC', logo: 'MFHoldNTPC', sector: 'Utilities' },
  { name: 'UltraTech Cement Ltd', short: 'UltraTech', logo: 'MFHoldUltraTech', sector: 'Materials' },
];

/** The shares the frame writes beside them */
const drawnShares = [
  6.42, 5.18, 4.76, 4.31, 3.95, 3.62, 3.38, 3.11, 2.87, 2.64, 2.42, 2.21, 2.05, 1.88, 1.73, 1.59, 1.46, 1.34, 1.22, 1.11,
];

/** The five sectors the frame has drawings for (101:15138 …), with each one's picture */
export const sectorArt: Record<string, ImageName> = {
  Banking: 'MFSectorBanking', Pharma: 'MFSectorPharma', Automobile: 'MFSectorAutomobile',
  Commodities: 'MFSectorCommodities', Energy: 'MFSectorEnergy',
};

/** The sectors a holding's company can be in (`Holding.sector`) that each of the five drawn sectors takes in */
const sectorKinds: Record<string, string[]> = {
  Banking: ['Financial'], Pharma: ['Healthcare'], Automobile: ['Automobile'],
  Commodities: ['Materials', 'Consumer Staples'], Energy: ['Energy', 'Utilities'],
};

/** The largest of the fund's holdings that are in a sector, by their short names: "HDFC Bank, ICICI Bank, SBI" */
export function companiesIn(fund: MutualFund, sector: string): string {
  const names = fund.holdings.filter((holding) => sectorKinds[sector]?.includes(holding.sector) === true).slice(0, 3).map((holding) => holding.short);
  return names.length === 0 ? 'Equity' : names.join(', ');
}

// MARK: The homepage's funds (sample content)

/**
 * A kind of fund's sectors, the largest first: the five the frame has drawings for, at shares of the kind's own.
 * For a debt fund they stand for the sectors of the companies it lends to.
 */
function sectorsFor(kind: Kind): { name: string; share: number }[] {
  const of = (...pairs: [string, number][]) => pairs.map(([name, share]) => ({ name, share }));
  switch (kind) {
    case 'small': return of(['Automobile', 16.4], ['Pharma', 13.8], ['Banking', 12.1], ['Commodities', 9.6], ['Energy', 5.2]);
    case 'mid': return of(['Banking', 19.5], ['Automobile', 14.9], ['Pharma', 11.2], ['Commodities', 8.4], ['Energy', 6.8]);
    case 'large': return of(['Banking', 27.6], ['Energy', 11.9], ['Automobile', 9.7], ['Pharma', 7.4], ['Commodities', 5.1]);
    case 'flexi': return of(['Banking', 21.3], ['Automobile', 11.6], ['Pharma', 9.1], ['Energy', 7.2], ['Commodities', 5.8]);
    case 'contra': return of(['Banking', 16.8], ['Energy', 12.4], ['Pharma', 9.7], ['Commodities', 8.3], ['Automobile', 6.1]);
    case 'sectoral': return of(['Commodities', 21.3], ['Energy', 18.6], ['Automobile', 12.9], ['Banking', 9.2], ['Pharma', 3.8]);
    case 'hybrid': return of(['Banking', 17.2], ['Energy', 8.6], ['Automobile', 7.1], ['Pharma', 6.4], ['Commodities', 4.3]);
    case 'debt': return of(['Banking', 38.5], ['Energy', 14.4], ['Commodities', 6.2], ['Automobile', 4.8], ['Pharma', 2.1]);
  }
}

/** How bumpy a kind of fund's growth is */
function roughness(kind: Kind): number {
  switch (kind) {
    case 'small': return 0.11;
    case 'sectoral': return 0.1;
    case 'mid': return 0.09;
    case 'hybrid': return 0.045;
    case 'debt': return 0.012;
    case 'contra': return 0.08;
    case 'flexi': return 0.07;
    case 'large': return 0.06;
  }
}

/**
 * 141 steps from one worth to another: a random walk pinned at both ends, so it starts and ends where it is told
 * to, and the same for a seed every time
 */
function path(seed: string, from: number, to: number, rough: number): number[] {
  const dice = new Dice(seed);
  const steps = 141;
  const end = Math.log(to / from);
  const walk = [0.0];
  for (let step = 1; step < steps; step += 1) walk.push(walk[walk.length - 1] + dice.between(-1, 1));
  const last = walk[steps - 1];
  let furthest = 0;
  walk.forEach((value, offset) => {
    furthest = Math.max(furthest, Math.abs(value - (last * offset) / (steps - 1)));
  });
  const reach = Math.max(furthest, 0.001);
  return walk.map((value, step) => {
    const along = step / (steps - 1);
    const wander = (value - last * along) / reach;
    return rounded(from * Math.exp(end * along + rough * wander) * 100) / 100;
  });
}

/**
 * 141 steps from 100 to what the return makes of it in three years, wandering on the way as much as the fund's
 * kind does; the same for a name and a return every time
 */
export function growth(name: string, returned: number, kind: Kind): number[] {
  return path(name + written(returned), 100, 100 * Math.pow(1 + returned / 100, 3), roughness(kind));
}

/**
 * The prices to mark beside a curve drawn in rupees (101:15007 …): a round price at or just under the curve's
 * lowest, which the curve's wash stands on, and every second round price up from it. The frame's curve runs from
 * about Rs37.2 to Rs41.7 and is marked at 37, 39 and 43.
 */
export function scale(low: number, high: number): { base: number; step: number; decimals: number } {
  const rough = Math.max(high - low, 0.0001) / 4;
  const power = Math.pow(10, Math.floor(Math.log10(rough)));
  const unit = [5, 2, 1].map((times) => times * power).find((each) => each <= rough * 1.0001) ?? power;
  const base = Math.floor(low / unit + 0.0001) * unit;
  return { base, step: unit * 2, decimals: unit >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(unit))) };
}

/** The twenty companies in an order of the fund's own, at the frame's weights scaled to the fund's largest */
function holdingsFrom(dice: Dice): Holding[] {
  const order = dice.shuffled(companies.map((_, index) => index));
  const largest = dice.between(3.4, 7.2);
  return order.map((company, place) => ({
    id: place,
    name: companies[company].name,
    short: companies[company].short,
    logo: companies[company].logo,
    sector: companies[company].sector,
    share: rounded((drawnShares[place] / drawnShares[0]) * largest * 100) / 100,
  }));
}

function sectorsFrom(dice: Dice, kind: Kind): { name: string; share: number }[] {
  return sectorsFor(kind)
    .map((sector) => ({ name: sector.name, share: rounded((sector.share + dice.between(-0.8, 0.8)) * 100) / 100 }))
    .sort((a, b) => b.share - a.share);
}

function sample(
  name: string, house: string, logo: ImageName, kind: Kind, returned: number, nav: string, expense: string,
  sip: string, rating: string, size: string, managers: [string, string][],
): MutualFund {
  const dice = new Dice(name);
  const holdings = holdingsFrom(dice);
  const sectors = sectorsFrom(dice, kind);
  return {
    name, title: name, house, mark: { kind: 'tile', image: logo }, kind, returned,
    facts: [
      { label: 'Nav', value: nav },
      { label: 'Expense ratio', value: expense },
      { label: 'Min SIP', value: sip },
      { label: 'Rating', value: rating },
      { label: 'Fund size', value: size },
    ],
    holdings,
    sectors,
    managers: managers.map(([manager, since], offset) => ({
      portrait: offset === 0 ? 'MFDetailManager1' : 'MFDetailManager2', name: manager, since,
    })),
    series: growth(name, returned, kind),
    span: '3Y',
    regular: false,
  };
}

/** The kind a fund from the list of active funds is, as the sample funds' kinds go (Swift `MutualFund.kind(of:)`) */
export function kindOf(fund: ListedFund): Kind {
  if (fund.assetClass === 'Debt') return 'debt';
  if (fund.assetClass !== 'Equity') return 'hybrid';
  if (fund.capFocus === 'Small cap') return 'small';
  if (fund.capFocus === 'Mid cap') return 'mid';
  if (fund.capFocus === 'Large cap') return 'large';
  if (fund.category.includes('Sectoral') || fund.category.includes('Thematic')) return 'sectoral';
  if (fund.category.includes('Contra') || fund.category.includes('Value')) return 'contra';
  return 'flexi';
}

/**
 * A page for a fund from the list of active funds (`ListedFund`). Its name, house, NAV and return are the list's.
 * The list has nothing on a fund's costs, size, holdings, sectors or managers, so those are a sample made from
 * its name, as the homepage funds' are; its rating is its score within its category. A Regular plan has the
 * Direct one's sample with a higher expense ratio, by what the plan costs more.
 */
export function listed(fund: ListedFund): MutualFund {
  const kind = kindOf(fund);
  const dice = new Dice(fund.listedName);
  const holdings = holdingsFrom(dice);
  const sectors = sectorsFrom(dice, kind);
  const people = dice.shuffled([
    'Arjun Mehta', 'Kavya Iyer', 'Rohan Kulkarni', 'Neha Bansal', 'Vikram Desai', 'Ananya Rao', 'Sameer Nair', 'Ishita Sen',
    'Rahul Menon', 'Divya Kapoor', 'Manish Gupta', 'Sneha Pillai', 'Karthik Reddy', 'Pooja Shah', 'Dev Khanna', 'Ritu Saxena',
  ]);
  const months = ['January', 'March', 'May', 'July', 'September', 'November'];
  const returned = rounded(fund.headline * 10) / 10;
  // In the order Swift draws them: the facts' three, then each manager's month and year
  const expense = dice.between(0.18, 1.12) + (fund.regular ? fund.regularCost : 0);
  const sip = ['Rs100', 'Rs500', 'Rs1,000'][Math.trunc(dice.between(0, 2.999))];
  const size = dice.between(180, 9800);
  const managers: Manager[] = [0, 1].map((place) => {
    const month = months[Math.trunc(dice.between(0, 5.999))];
    const year = Math.trunc(dice.between(2014, 2025.999));
    return { portrait: place === 0 ? 'MFDetailManager1' : 'MFDetailManager2', name: people[place], since: `${month} ${year} - Active` };
  });
  return {
    name: fund.name, title: fund.name, house: fund.house, mark: { kind: 'tile', image: fund.logo }, kind, returned,
    facts: [
      { label: 'Nav', value: `Rs${fund.nav.toFixed(2)}` },
      { label: 'Expense ratio', value: `${expense.toFixed(2)}%` },
      { label: 'Min SIP', value: sip },
      { label: 'Rating', value: fund.score.toFixed(1) },
      { label: 'Fund size', value: `Rs${size.toFixed(0)} Cr` },
    ],
    holdings,
    sectors,
    managers,
    series: growth(fund.listedName, returned, kind),
    // The return is the list's headline: over three years, or the longest shorter stretch the fund has run
    span: fund.threeYear !== undefined ? '3Y' : fund.oneYear !== undefined ? '1Y' : 'All',
    regular: fund.regular,
    code: fund.id,
  };
}

/**
 * Figma 101:15002, as drawn. The frame writes its holdings' shares again beside its sectors, and they are kept
 * so. Its curve is not the frame's, which is drawn at Rs37 to Rs43 over a NAV of Rs247.02: it is made for the
 * fund's return and NAV, as the other funds' are.
 */
export const kotak: MutualFund = {
  name: 'Kotak Mahindra Cap - Direct Growth',
  title: 'Kotak Mahindra Cap - Direct Growth',
  house: 'Kotak Mahindra',
  mark: { kind: 'tile', image: 'MFHomeKotak' },
  kind: 'large',
  returned: 18.7,
  facts: [
    { label: 'Nav', value: 'Rs247.02' },
    { label: 'Expense ratio', value: '0.02%' },
    { label: 'Min SIP', value: 'Rs500' },
    { label: 'Rating', value: '5' },
    { label: 'Fund size', value: 'Rs500' },
  ],
  holdings: companies.map((company, place) => ({ id: place, ...company, share: drawnShares[place] })),
  sectors: [
    { name: 'Banking', share: 6.42 }, { name: 'Pharma', share: 5.18 }, { name: 'Automobile', share: 4.76 },
    { name: 'Commodities', share: 4.31 }, { name: 'Energy', share: 3.95 },
  ],
  managers: [
    { portrait: 'MFDetailManager1', name: 'Priya Ranjan', since: 'July 2023 - Active' },
    { portrait: 'MFDetailManager2', name: 'Priya Ranjan', since: 'July 2023 - Active' },
  ],
  series: growth('Kotak Mahindra Cap - Direct Growth', 18.7, 'large'),
  span: '3Y',
  ratingAsDrawn: 4.7,
  chargesAsDrawn: [
    { label: 'Expense ratio', value: '0.51%' }, { label: 'Exist load', value: 'None' },
    { label: 'Stamp duty on investment', value: '0.005%' }, { label: 'Tax implication', value: '0.005%' },
  ],
  regular: false,
};

let made: MutualFund[] | null = null;

/** The drawn fund and the homepages' funds. Made the first time they are asked for. */
export function allFunds(): MutualFund[] {
  made ??= [
    kotak,
    sample('HDFC Small Cap Fund', 'HDFC', 'MFHomeHDFC', 'small', 27.6, 'Rs142.38', '0.68%', 'Rs100', '4', 'Rs36,294 Cr',
      [['Arjun Mehta', 'June 2014 - Active'], ['Kavya Iyer', 'May 2022 - Active']]),
    sample('Quant Small Cap Fund', 'Quant', 'MFHomeQuant', 'small', 24.6, 'Rs268.71', '0.64%', 'Rs1,000', '5', 'Rs29,629 Cr',
      [['Rohan Kulkarni', 'February 2020 - Active'], ['Neha Bansal', 'November 2023 - Active']]),
    sample('Tata Small Cap Fund', 'Tata', 'MFHomeTata', 'small', 23.2, 'Rs41.92', '0.34%', 'Rs100', '4', 'Rs11,164 Cr',
      [['Vikram Desai', 'November 2018 - Active'], ['Ananya Rao', 'October 2023 - Active']]),
    sample('Nippon India Small Cap', 'Nippon India', 'MFHomeNippon', 'small', 22.4, 'Rs178.55', '0.63%', 'Rs100', '4', 'Rs66,602 Cr',
      [['Sameer Nair', 'January 2017 - Active'], ['Ishita Sen', 'February 2023 - Active']]),
    sample('SBI Small Cap Fund', 'SBI', 'MFHomeSBI', 'small', 20.9, 'Rs189.04', '0.72%', 'Rs500', '3', 'Rs35,563 Cr',
      [['Rahul Menon', 'November 2013 - Active'], ['Divya Kapoor', 'March 2024 - Active']]),
    sample('Bandhan Small Cap Fund', 'Bandhan', 'MFHomeBandhan', 'small', 20.3, 'Rs48.26', '0.39%', 'Rs100', '5', 'Rs14,062 Cr',
      [['Manish Gupta', 'January 2023 - Active'], ['Sneha Pillai', 'December 2023 - Active']]),
    sample('Axis Small Cap Fund', 'Axis', 'MFHomeAxis', 'small', 19.6, 'Rs118.63', '0.56%', 'Rs100', '4', 'Rs26,143 Cr',
      [['Karthik Reddy', 'November 2016 - Active'], ['Pooja Shah', 'August 2023 - Active']]),
    sample('Kotak Small Cap Fund', 'Kotak', 'MFHomeKotak', 'small', 18.8, 'Rs296.15', '0.52%', 'Rs100', '3', 'Rs17,508 Cr',
      [['Harsh Agarwal', 'October 2023 - Active'], ['Meera Joshi', 'January 2024 - Active']]),
    sample('HDFC Mid Cap Fund', 'HDFC', 'MFHomeHDFC', 'mid', 26.1, 'Rs203.47', '0.71%', 'Rs100', '5', 'Rs83,105 Cr',
      [['Siddharth Bose', 'June 2007 - Active'], ['Tanvi Malhotra', 'June 2023 - Active']]),
    sample('Parag Parikh Flexi Cap', 'PPFAS', 'MFHomePPFAS', 'flexi', 21.4, 'Rs89.36', '0.63%', 'Rs1,000', '5', 'Rs1,03,868 Cr',
      [['Rajesh Varma', 'May 2013 - Active'], ['Aditi Chawla', 'January 2016 - Active']]),
    sample('SBI Contra Fund', 'SBI', 'MFHomeSBI', 'contra', 22.9, 'Rs412.80', '0.66%', 'Rs500', '5', 'Rs46,654 Cr',
      [['Dev Khanna', 'May 2018 - Active'], ['Ritu Saxena', 'December 2023 - Active']]),
    sample('ICICI Pru Large Cap', 'ICICI Prudential', 'MFHomeICICI', 'large', 18.7, 'Rs118.05', '0.86%', 'Rs100', '5', 'Rs71,840 Cr',
      [['Anil Thomas', 'September 2018 - Active'], ['Shreya Ghosh', 'July 2022 - Active']]),
    sample('Motilal Oswal Midcap', 'Motilal Oswal', 'MFHomeMotilal', 'mid', 27.3, 'Rs112.94', '0.70%', 'Rs500', '3.1', 'Rs33,053 Cr',
      [['Nikhil Jain', 'July 2020 - Active'], ['Priyanka Dutta', 'October 2024 - Active']]),
    // The funds the second homepage draws (47:6749), with the ratings it gives them
    sample('Nippon Pru Large Cap', 'Nippon India', 'MFHomeNippon', 'large', 18.7, 'Rs96.41', '0.74%', 'Rs100', '3.1', 'Rs41,750 Cr',
      [['Sameer Nair', 'August 2019 - Active'], ['Ishita Sen', 'February 2023 - Active']]),
    sample('Nippon Pru Large Cap', 'Aditya Birla', 'MFHomeAdityaBirla', 'large', 18.7, 'Rs538.20', '0.98%', 'Rs100', '2.9', 'Rs30,235 Cr',
      [['Gaurav Sethi', 'November 2021 - Active'], ['Lata Krishnan', 'April 2024 - Active']]),
    sample('Axis Pru Large Cap', 'Axis', 'MFHomeAxis', 'large', 18.7, 'Rs67.83', '0.69%', 'Rs100', '4.5', 'Rs33,412 Cr',
      [['Karthik Reddy', 'November 2016 - Active'], ['Pooja Shah', 'August 2023 - Active']]),
    sample('Edelweiss Mid Cap', 'Edelweiss', 'MFHomeEdelweiss', 'mid', 25.4, 'Rs108.17', '0.39%', 'Rs100', '3.1', 'Rs10,028 Cr',
      [['Tarun Bhatia', 'October 2021 - Active'], ['Mira Fernandes', 'March 2024 - Active']]),
    sample('Invesco India Mid Cap', 'Invesco', 'MFHomeInvesco', 'mid', 24.2, 'Rs186.55', '0.55%', 'Rs500', '3.1', 'Rs7,406 Cr',
      [['Aditya Kohli', 'September 2020 - Active'], ['Sana Qureshi', 'November 2023 - Active']]),
    sample('ICICI Pru Infrastructure', 'ICICI Prudential', 'MFHomeICICI', 'sectoral', 31.2, 'Rs209.76', '1.14%', 'Rs100', '4.5', 'Rs7,920 Cr',
      [['Anil Thomas', 'June 2017 - Active'], ['Shreya Ghosh', 'May 2023 - Active']]),
    sample('Bandhan Infrastructure', 'Bandhan', 'MFHomeBandhan', 'sectoral', 29.6, 'Rs58.34', '0.84%', 'Rs100', '4.5', 'Rs1,676 Cr',
      [['Manish Gupta', 'January 2024 - Active'], ['Sneha Pillai', 'June 2024 - Active']]),
    sample('Quant Infrastructure', 'Quant', 'MFHomeQuant', 'sectoral', 27.8, 'Rs41.09', '0.71%', 'Rs1,000', '4.5', 'Rs3,304 Cr',
      [['Rohan Kulkarni', 'February 2022 - Active'], ['Neha Bansal', 'November 2023 - Active']]),
    sample('Axis Midcap Fund', 'Axis', 'MFHomeAxis', 'mid', 22.8, 'Rs127.46', '0.54%', 'Rs100', '4', 'Rs31,147 Cr',
      [['Karthik Reddy', 'November 2016 - Active'], ['Pooja Shah', 'August 2023 - Active']]),
  ];
  return made;
}

/**
 * The fund of that name, or the drawn one if there is none. The first homepage draws one name under two houses'
 * logos, so the logo decides between them where it can.
 */
export function fundNamed(name: string, logo?: ImageName): MutualFund {
  const funds = allFunds();
  return funds.find((fund) => fund.name === name && logoOf(fund) === logo) ?? funds.find((fund) => fund.name === name) ?? kotak;
}

/** The page for a fund of that name: one of the drawn or sample funds, or one from the list of active funds */
export function pageNamed(name: string): MutualFund | undefined {
  const drawn = allFunds().find((fund) => fund.name === name);
  if (drawn) return drawn;
  const found = MutualFundCatalogue.funds.find((fund) => fund.name === name);
  return found ? listed(found) : undefined;
}

/** The page of the same fund's Direct plan, for a Regular one */
export function directPlan(fund: MutualFund): MutualFund | undefined {
  if (!fund.regular || fund.code === undefined) return undefined;
  const direct = MutualFundCatalogue.fund(fund.code);
  return direct ? listed(direct) : undefined;
}

/**
 * The name without the house at its start, as the page's bar writes it under the house's name once the page has
 * scrolled (105:19744, "Asset allocation fund"); the whole name where it does not start with it
 */
export function shortName(fund: MutualFund): string {
  if (!fund.name.toLowerCase().startsWith(`${fund.house.toLowerCase()} `)) return fund.name;
  const rest = fund.name.slice(fund.house.length).trim();
  return rest.length === 0 ? fund.name : rest.slice(0, 1).toUpperCase() + rest.slice(1);
}

/** The house's square logo */
export function logoOf(fund: MutualFund): ImageName | undefined {
  return fund.mark.image;
}

/** What a row of Basics says: "0.51%" */
export function fact(fund: MutualFund, label: string): string {
  return fund.facts.find((each) => each.label === label)?.value ?? '';
}

/** The fund's Decade rating out of five, which the page writes under the name and again at its foot */
export function ratingOf(fund: MutualFund): number {
  if (fund.ratingAsDrawn !== undefined) return fund.ratingAsDrawn;
  const written = fact(fund, 'Rating');
  const value = Number(written);
  return written !== '' && Number.isFinite(value) ? value : 4;
}

/**
 * 101:15195: the rows of Fund charges, with the frame's wording ("Exist load"). The expense ratio is the one in
 * Basics; the rest are the frame's own figures, the same for every fund.
 */
export function chargesOf(fund: MutualFund): { label: string; value: string }[] {
  return fund.chargesAsDrawn ?? [
    { label: 'Expense ratio', value: fact(fund, 'Expense ratio') }, { label: 'Exist load', value: 'None' },
    { label: 'Stamp duty on investment', value: '0.005%' }, { label: 'Tax implication', value: '0.005%' },
  ];
}

/**
 * The fund's charges as its page lists them (541:10996): each with its figure, where it has one, and what is said
 * of it, where anything is. The expense ratio is the fund's own; the rest is the frame's, as written, the same for
 * every fund (Swift `chargeLines`)
 */
export function chargeLinesOf(fund: MutualFund): { label: string; value?: string; note?: string }[] {
  return [
    { label: 'Expense ratio', value: fact(fund, 'Expense ratio') },
    { label: 'Exit load', note: 'For units above 10% of the investment, exit load of 2% if redeemed within 365 days and 1% if redeemed after 365 days but on or before 730 days.' },
    { label: 'Stamp duty on investment', value: '0.005%', note: 'from July 1st 2020' },
    { label: 'Tax implication', value: '20% STCG, 12.5% LTCG', note: 'If you redeem within one year, returns are taxed at 20%. If you redeem after one year, returns exceeding Rs 1.25 Lakh in a financial year are taxed at 12.5%' },
  ];
}

/**
 * How the fund's money is split by the size of the companies it is in, the largest share first, for the ring on
 * its page (541:12064). Sample figures by the fund's kind: the list of funds has none (Swift `capSplit`)
 */
export function capSplitOf(fund: MutualFund): { name: string; share: number }[] {
  switch (fund.kind) {
    case 'large': return [{ name: 'Large cap', share: 66 }, { name: 'Mid cap', share: 24 }, { name: 'Small cap', share: 10 }];
    case 'mid': return [{ name: 'Mid cap', share: 62 }, { name: 'Large cap', share: 22 }, { name: 'Small cap', share: 16 }];
    case 'small': return [{ name: 'Small cap', share: 64 }, { name: 'Mid cap', share: 25 }, { name: 'Large cap', share: 11 }];
    case 'flexi': case 'contra': case 'sectoral': return [{ name: 'Large cap', share: 52 }, { name: 'Mid cap', share: 29 }, { name: 'Small cap', share: 19 }];
    case 'hybrid': case 'debt': return [{ name: 'Large cap', share: 58 }, { name: 'Mid cap', share: 27 }, { name: 'Small cap', share: 15 }];
  }
}

/**
 * The same fund with another return, and the growth that goes with it: a fund is opened with the figure that was
 * tapped
 */
export function returning(fund: MutualFund, returned: number): MutualFund {
  if (returned === fund.returned) return fund;
  return { ...fund, returned, series: growth(fund.name, returned, fund.kind) };
}

/** The fund's NAV now, in rupees, read from its Basics row ("Rs247.02") */
export function navOf(fund: MutualFund): number {
  const text = fact(fund, 'Nav');
  const value = Number(text.replace(/[^0-9.]/g, ''));
  return text && Number.isFinite(value) ? value : 100;
}

// MARK: Periods

/** A stretch of the fund's past the chart can show (101:15011) */
export type Period = '1M' | '6M' | '1Y' | '3Y' | '5Y' | 'All';
export const PERIODS: Period[] = ['1M', '6M', '1Y', '3Y', '5Y', 'All'];

/** As a screen reader says it */
export const SPOKEN: Record<Period, string> = {
  '1M': '1 month', '6M': '6 months', '1Y': '1 year', '3Y': '3 years', '5Y': '5 years', All: 'All time',
};

/** The fund's growth over a period, as the chart draws it */
export type Chart = {
  period: Period;
  /** What 100 put in at the start of the period has been worth since, at 141 even steps up to now */
  series: number[];
  /** How long the period is, in years */
  years: number;
  /** The return over it, in percent: a year where the period is a year or more, the whole of it where it is less */
  returned: number;
};

/** How many years the fund has run, which is what "All" covers. Sample: from the fund's name. */
export function ageOf(fund: MutualFund): number {
  const dice = new Dice(`${fund.name} age`);
  return rounded(dice.between(6, 11) * 2) / 2;
}

/**
 * Every period's curve for a fund (iOS `chart(for:)`, once for each period).
 *
 * The three years the fund carries are as drawn (or, for a sample fund, as made for its return). The shorter
 * periods are their last stretch, with a day-by-day grain between the three years' points that leaves the points
 * themselves where they are. The longer ones go further back along a path made for the fund, which arrives at the
 * three years' start. Every period is counted from 100 at its own start, as the frame's is.
 */
export function chartsFor(fund: MutualFund): Record<Period, Chart> {
  const { series, name } = fund;
  const last = series.length - 1;
  const rough = roughness(fund.kind);
  const age = ageOf(fund);
  const dice = new Dice(`${name} before`);
  // Before the three years: steadier growth, at a rate of the fund's own
  const earlier = path(`${name} earlier`, 100 / Math.pow(1 + dice.between(0.07, 0.16), age - 3), 100, rough * 1.3);
  // The grain inside each step of the three years, which is about eight days: a value for each day between,
  // joined by straight lines, and nothing at the step's two ends
  const days = 8;
  const grainDice = new Dice(`${name} grain`);
  const grain: number[][] = [];
  for (let step = 0; step < last; step += 1) {
    const inside = [0];
    for (let day = 1; day < days; day += 1) inside.push(grainDice.between(-1, 1));
    inside.push(0);
    grain.push(inside);
  }

  const worth = (ago: number): number => {
    if (ago <= 3) {
      const place = ((3 - ago) / 3) * last;
      const step = Math.min(Math.trunc(place), last - 1);
      const within = place - step;
      const line = series[step] + (series[step + 1] - series[step]) * within;
      const day = Math.min(Math.trunc(within * days), days - 1);
      const ripple = grain[step][day] + (grain[step][day + 1] - grain[step][day]) * (within * days - day);
      return line * (1 + rough * 0.045 * ripple);
    }
    const place = ((age - ago) / (age - 3)) * last;
    const step = Math.min(Math.max(Math.trunc(place), 0), last - 1);
    return earlier[step] + (earlier[step + 1] - earlier[step]) * (place - step);
  };

  const chart = (period: Period): Chart => {
    const years = { '1M': 1.0 / 12, '6M': 0.5, '1Y': 1, '3Y': 3, '5Y': 5, All: age }[period];
    const start = worth(years);
    const rebased = period === '3Y'
      ? series
      : series.map((_, step) => rounded((worth(years * (1 - step / last)) / start) * 10_000) / 100);
    const grown = rebased[last] / rebased[0];
    const returned = period === '3Y' ? fund.returned : years >= 1 ? (Math.pow(grown, 1 / years) - 1) * 100 : (grown - 1) * 100;
    return { period, series: rebased, years, returned };
  };

  return { '1M': chart('1M'), '6M': chart('6M'), '1Y': chart('1Y'), '3Y': chart('3Y'), '5Y': chart('5Y'), All: chart('All') };
}

/** "24.6%" */
export const percent = (value: number) => `${value.toFixed(1)}%`;

// MARK: - Where a fund stands among its like

/** The best first: the better score, then the better return, then by name (Swift's tuple ordering) */
const byScore = (a: ListedFund, b: ListedFund) =>
  b.score - a.score || b.headline - a.headline || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
const sameFund = (one: MutualFund, other: MutualFund) => one.name === other.name && one.house === other.house;

/**
 * The funds one fund is ranked among, the best first, and where it stands among them: what the dial on a fund's
 * page (`FundRankBadge`) turns through. A fund from the list of active funds stands among the Direct plans of its
 * SEBI category, by the score the list gives them (`ListedFund.score`, which is from their returns); one of the
 * homepage's sample funds stands among the samples of its kind and, since those are few, the list's best funds of
 * that kind with them, by rating and then by return.
 *
 * There are 40 ranks at most (`most`), as the owner asked: the 40 best of the fund's like. A fund that stands lower
 * than that among them is not left off its own dial: it has the 40th place, in place of the fund that stands there.
 * (Swift `FundRanking` in `MutualFundData.swift`; `FundRanking.of(fund)` is `FundRanking.of(fund)` here too.)
 */
export class FundRanking {
  /** The most ranks there are */
  static readonly most = 40;
  /** The ranks that are the best ones: the first seven. After them a fund's dial says so (`FundDial.fallen`) */
  static readonly best = 7;
  /** The most a fund after the best ranks scores, and the least the last of them does */
  static readonly fallenScores = { most: 3.4, least: 1.0 };

  private static made = new Map<string, FundRanking>();

  /** The ranking a fund is in, worked out once for each fund */
  static of(fund: MutualFund): FundRanking {
    // By its scheme code where it has one: two schemes of the list can have one name
    const key = fund.code !== undefined ? `code ${fund.code}` : `${fund.name}/${fund.house}`;
    const before = FundRanking.made.get(key);
    if (before) return before;
    const ranking = new FundRanking(fund);
    FundRanking.made.set(key, ranking);
    return ranking;
  }

  /**
   * What a fund's peers have returned on average: the other funds' mean. Where there are no others, or their mean
   * is the fund's own return, it is a sample: the fund's return in the proportion the frame draws (12.5% beside
   * 13.8%, 541:11319), so that the two lines are two
   */
  static average(others: number[], own: number): number {
    const mean = others.length === 0 ? own : others.reduce((sum, each) => sum + each, 0) / others.length;
    return Math.abs(mean - own) < 0.05 ? rounded(((own * 12.5) / 13.8) * 10) / 10 : rounded(mean * 10) / 10;
  }

  /** A catalogue category as the funds in it are called: "Small Cap Fund" is "Small cap funds" */
  static calledCategory(category: string): string {
    let words = category.trim();
    for (const ending of [' Funds', ' Fund']) if (words.endsWith(ending)) words = words.slice(0, -ending.length);
    return `${words.slice(0, 1).toUpperCase()}${words.slice(1).toLowerCase()} funds`;
  }

  /** A sample fund's kind as its funds are called */
  static calledKind(kind: Kind): string {
    const called: Record<Kind, string> = {
      small: 'Small cap funds', mid: 'Mid cap funds', large: 'Large cap funds', flexi: 'Flexi cap funds',
      contra: 'Contra funds', sectoral: 'Sectoral funds', hybrid: 'Hybrid funds', debt: 'Debt funds',
    };
    return called[kind];
  }

  private readonly listedPeers?: ListedFund[];
  private readonly samplePeers?: MutualFund[];
  /** How many funds there are, the fund itself among them */
  readonly count: number;
  /** What the funds are, as it is said of a fund's rank among them: "Small cap funds" */
  readonly among: string;
  /** What the funds have returned a year on average, in percent, for the line a fund's chart sets beside its own */
  readonly average: number;

  /** The funds as the chart's line names them: "small cap" */
  get noun(): string {
    const words = this.among.endsWith(' funds') ? this.among.slice(0, -6) : this.among;
    return words.slice(0, 1).toLowerCase() + words.slice(1);
  }

  private constructor(fund: MutualFund) {
    const code = fund.code;
    const listedFund = code !== undefined ? MutualFundCatalogue.fund(code) : undefined;
    if (code !== undefined && listedFund) {
      let group = MutualFundCatalogue.filtered({ assetClass: listedFund.assetClass, category: listedFund.category }).sort(byScore);
      if (group.length > FundRanking.most) {
        const own = group.find((each) => each.id === code);
        group = group.slice(0, FundRanking.most);
        if (own && !group.some((each) => each.id === code)) group[FundRanking.most - 1] = own;
      }
      this.listedPeers = group;
      this.count = Math.max(group.length, 1);
      this.among = FundRanking.calledCategory(listedFund.category);
      this.average = FundRanking.average(group.filter((each) => each.id !== code).map((each) => each.headline), listedFund.headline);
    } else {
      let group = allFunds().filter((each) => each.kind === fund.kind);
      if (!group.some((each) => sameFund(each, fund))) group.push(fund);
      // The samples of a kind are a handful: the list's best funds of that kind are ranked with them, as many as
      // would fill the ranks
      group = group.concat(
        MutualFundCatalogue.funds.filter((each) => kindOf(each) === fund.kind).sort(byScore).slice(0, FundRanking.most).map(listed),
      );
      // No two with the same name, a sample before the list's fund of its name
      const seen = new Set<string>();
      group = group.filter((each) => {
        const name = each.name.toLowerCase();
        if (seen.has(name)) return false;
        seen.add(name);
        return true;
      });
      group.sort((a, b) => ratingOf(b) - ratingOf(a) || b.returned - a.returned || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      if (group.length > FundRanking.most) {
        const own = group.find((each) => sameFund(each, fund));
        group = group.slice(0, FundRanking.most);
        if (own && !group.some((each) => sameFund(each, fund))) group[FundRanking.most - 1] = own;
      }
      this.samplePeers = group;
      this.count = Math.max(group.length, 1);
      this.among = FundRanking.calledKind(fund.kind);
      this.average = FundRanking.average(group.filter((each) => !sameFund(each, fund)).map((each) => each.returned), fund.returned);
    }
  }

  /** Where a fund stands, 1 the best. A fund that is not among them stands first */
  rank(fund: MutualFund): number {
    const place = this.listedPeers
      ? this.listedPeers.findIndex((each) => each.id === fund.code)
      : (this.samplePeers ?? []).findIndex((each) => sameFund(each, fund));
    return Math.max(place, 0) + 1;
  }

  /**
   * The score a fund has where it stands, for its dial and what is said of its rank. Among the best ranks it is the
   * fund's own rating. After them the owner asked for it to be less: it is no more than a score that goes down
   * evenly from 3.4 at the eighth rank to 1 at the last, and the fund's own rating where that is lower still
   */
  score(fund: MutualFund): number {
    const rank = this.rank(fund);
    if (rank <= FundRanking.best) return ratingOf(fund);
    const down = (rank - FundRanking.best - 1) / Math.max(this.count - FundRanking.best - 1, 1);
    const most = FundRanking.fallenScores.most - (FundRanking.fallenScores.most - FundRanking.fallenScores.least) * down;
    return Math.min(ratingOf(fund), rounded(most * 10) / 10);
  }

  /** The fund that stands at `rank`, which is kept within the ranks there are */
  fundAt(rank: number): MutualFund | undefined {
    const place = Math.min(Math.max(rank, 1), this.count) - 1;
    if (this.listedPeers) return place < this.listedPeers.length ? listed(this.listedPeers[place]) : undefined;
    return this.samplePeers?.[place];
  }
}
