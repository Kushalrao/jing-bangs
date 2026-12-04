import type { ImageName } from '../ds';

/**
 * One scheme from the list of active mutual funds in India: 1,150 Direct plan, Growth option schemes with their
 * classification, returns and NAV (a fund's Regular plan is made from its Direct one, `regularPlan`). It is the
 * list that search and categorisation in the mutual funds pages are built on. (iOS `MutualFundCatalogue.swift`.)
 *
 * The list is a copy, in `assets/data/mutual_funds.json` (brought over by `scripts/import-assets.mjs` from the iOS
 * project's `Resources/mutual_funds.json`), of the owner's sheet "Active mutual funds in India — metadata and
 * returns" (read on 2026-11-23; its NAVs are of 20 and 22 November 2026).
 *
 * The category pages list it, and the second homepage's lists are drawn from it. The first homepage
 * (`EXPO_PUBLIC_MF_HOME=v1`) still draws the frames' own funds (`MutualFund`), with the figures the frames give
 * them.
 *
 * What Swift computes on the struct (`house`, `logo`, `headline`, `kindLine`, `score`, `regularCost`) is worked
 * out once here and kept on the fund, so a row reads `fund.headline` as the Swift does.
 */
export type ListedFund = {
  /** The AMFI scheme code */
  id: number;
  /** The scheme's name without its plan and option: "HDFC Small Cap Fund" */
  name: string;
  /** The name as listed: "HDFC Small Cap Fund - Direct Plan - Growth" */
  listedName: string;
  /** "Equity", "Debt", "Hybrid", "Solution oriented" or "Life cycle" */
  assetClass: string;
  /** The SEBI category: "Small Cap Fund", "Liquid Fund", "Sectoral/ Thematic" … */
  category: string;
  /** "Large cap", "Mid cap", "Small cap", "Flexi cap (any)" …, "Not cap-specific", or "n/a" outside equity */
  capFocus: string;
  /** Returns in percent; the three- and five-year ones are a year (CAGR). A fund younger than a period has none. */
  oneYear?: number;
  threeYear?: number;
  fiveYear?: number;
  /** A year since the fund began, in percent */
  sinceInception: number;
  /** The fund house, as listed: "HDFC Mutual Fund" */
  amc: string;
  /** When the Direct plan began, "yyyy-MM-dd" */
  inception: string;
  nav: number;
  /** The day the NAV is of, "yyyy-MM-dd" */
  navDate: string;
  isin?: string;
  /** It is the fund's Regular plan (`regularPlan`), not the Direct one the list has */
  regular: boolean;

  /** The fund house without "Mutual Fund": "HDFC" */
  house: string;
  /** The fund house's logo, for the houses the app has one for */
  logo?: ImageName;
  /** The return to show for it: a year over three years, or over the longest shorter stretch it has run */
  headline: number;
  /**
   * What the Regular plan costs more than the Direct one each year, in percentage points: 0.5 to 1.1, more for
   * equity than for debt as it is in the market, and the same for a fund every time. A sample figure.
   */
  regularCost: number;
  /** How it is classed, as a list row writes it: "Direct • Equity • Small cap" */
  kindLine: string;
  /**
   * How it has done beside the other funds of its SEBI category, from 1 to 5. It is made here from the list's
   * returns, for the row's figure and dots: it is not a rating agency's rating.
   */
  score: number;
};

type Listed = {
  s: number; n: string; f: string; a: string; c: string; m: string;
  y1?: number; y3?: number; y5?: number; si: number; h: string; d: string; v: number; vd: string; i?: string;
};

/** Swift's `.rounded()`: to the nearest whole number, a half going away from zero */
const rounded = (value: number) => Math.sign(value) * Math.round(Math.abs(value));

/**
 * The image sets the app has for fund houses (Figma 8:2540, "AMC Logos"), by the house's listed name: every one of
 * the list's 54. The frame has two more, for houses the list has no fund from: `MFHomeAngelOne` and `MFHomeILFS`.
 */
const LOGOS: Record<string, ImageName> = {
  '360 ONE Mutual Fund': 'MFHomeThreeSixtyOne', 'Abakkus Mutual Fund': 'MFHomeAbakkus',
  'Aditya Birla Sun Life Mutual Fund': 'MFHomeAdityaBirla', 'AlphaGrep Mutual Fund': 'MFHomeAlphaGrep',
  'ASK MUTUAL FUND': 'MFHomeASK', 'Axis Mutual Fund': 'MFHomeAxis', 'Bajaj Finserv Mutual Fund': 'MFHomeBajaj',
  'Bandhan Mutual Fund': 'MFHomeBandhan', 'Bank of India Mutual Fund': 'MFHomeBankOfIndia',
  'Baroda BNP Paribas Mutual Fund': 'MFHomeBaroda', 'Canara Robeco Mutual Fund': 'MFHomeCanara',
  'Capitalmind Mutual Fund': 'MFHomeCapitalmind', 'Carnelian Mutual Fund': 'MFHomeCarnelian',
  'Choice Mutual Fund': 'MFHomeChoice', 'DSP Mutual Fund': 'MFHomeDSP', 'Edelweiss Mutual Fund': 'MFHomeEdelweiss',
  'Franklin Templeton Mutual Fund': 'MFHomeFranklin', 'Groww Mutual Fund': 'MFHomeGroww',
  'HDFC Mutual Fund': 'MFHomeHDFC', 'Helios Mutual Fund': 'MFHomeHelios', 'HSBC Mutual Fund': 'MFHomeHSBC',
  'ICICI Prudential Mutual Fund': 'MFHomeICICI', 'Invesco Mutual Fund': 'MFHomeInvesco', 'ITI Mutual Fund': 'MFHomeITI',
  'Jio BlackRock Mutual Fund': 'MFHomeJioBlackRock', 'JM Financial Mutual Fund': 'MFHomeJM',
  'Kotak Mahindra Mutual Fund': 'MFHomeKotak', 'Lakshya Mutual Fund': 'MFHomeLakshya', 'LIC Mutual Fund': 'MFHomeLIC',
  'Mahindra Manulife Mutual Fund': 'MFHomeMahindra', 'Mirae Asset Mutual Fund': 'MFHomeMirae',
  'Monarch Mutual Fund': 'MFHomeMonarch', 'Motilal Oswal Mutual Fund': 'MFHomeMotilal', 'Navi Mutual Fund': 'MFHomeNavi',
  'Nippon India Mutual Fund': 'MFHomeNippon', 'NJ Mutual Fund': 'MFHomeNJ', 'Old Bridge Mutual Fund': 'MFHomeOldBridge',
  'PGIM India Mutual Fund': 'MFHomePGIM', 'PPFAS Mutual Fund': 'MFHomePPFAS', 'quant Mutual Fund': 'MFHomeQuant',
  'Quantum Mutual Fund': 'MFHomeQuantum', 'Samco Mutual Fund': 'MFHomeSamco', 'SBI Mutual Fund': 'MFHomeSBI',
  'Shriram Mutual Fund': 'MFHomeShriram', 'Sundaram Mutual Fund': 'MFHomeSundaram', 'Tata Mutual Fund': 'MFHomeTata',
  'Taurus Mutual Fund': 'MFHomeTaurus', 'The Wealth Company Mutual Fund': 'MFHomeWealthCompany',
  'Trust Mutual Fund': 'MFHomeTrust', 'Unifi Mutual Fund': 'MFHomeUnifi', 'Union Mutual Fund': 'MFHomeUnion',
  'UTI Mutual Fund': 'MFHomeUTI', 'WhiteOak Capital Mutual Fund': 'MFHomeWhiteOak',
  'Zerodha CASE Mutual Fund': 'MFHomeZerodha',
};

const MASK = (BigInt(1) << BigInt(64)) - BigInt(1);

function regularCostOf(id: number, assetClass: string): number {
  const part = Number((((BigInt(id) * BigInt(2_246_822_519)) & MASK) >> BigInt(12)) % BigInt(1000)) / 1000;
  const most = assetClass === 'Debt' ? 0.5 : 1.1;
  const least = assetClass === 'Debt' ? 0.2 : 0.5;
  return rounded((least + (most - least) * part) * 100) / 100;
}

function kindLineOf(category: string, assetClass: string, regular: boolean): string {
  const words = category.split(' Fund').join('').split(' ').filter((word) => word.length > 0).map((word, place) => {
    // Sentence case, as the frames write it, with initials left alone ("ELSS", "PSU")
    const initials = word.length > 1 && word === word.toUpperCase() && /\p{L}/u.test(word);
    if (initials) return word;
    return place === 0 ? word.slice(0, 1).toUpperCase() + word.slice(1).toLowerCase() : word.toLowerCase();
  });
  return `${regular ? 'Regular' : 'Direct'} • ${assetClass} • ${words.join(' ')}`;
}

const headlineOf = (fund: { threeYear?: number; oneYear?: number; sinceInception: number }) =>
  fund.threeYear ?? fund.oneYear ?? fund.sinceInception;

/** What a search is matched against, in lower case: the name, the house, and how the fund is classed */
const haystack = (fund: ListedFund) => `${fund.name} ${fund.house} ${fund.category} ${fund.assetClass} ${fund.capFocus}`.toLowerCase();

let loaded: ListedFund[] | null = null;
let byCode: Map<number, ListedFund> | null = null;

/** Every fund, in the sheet's order. Read, and each fund's score worked out, the first time it is asked for. */
function load(): ListedFund[] {
  if (loaded) return loaded;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const rows = require('../../assets/data/mutual_funds.json') as Listed[];
  const funds: ListedFund[] = rows.map((row) => ({
    id: row.s, name: row.n, listedName: row.f, assetClass: row.a, category: row.c, capFocus: row.m,
    oneYear: row.y1, threeYear: row.y3, fiveYear: row.y5, sinceInception: row.si,
    amc: row.h, inception: row.d, nav: row.v, navDate: row.vd, isin: row.i, regular: false,
    house: row.h.replace(/ Mutual Fund/gi, ''),
    logo: LOGOS[row.h],
    headline: row.y3 ?? row.y1 ?? row.si,
    regularCost: regularCostOf(row.s, row.a),
    kindLine: kindLineOf(row.c, row.a, false),
    score: 3,
  }));
  // Each fund's score: where its return stands among its category's, the lowest 1 and the highest 5, to one decimal
  const groups = new Map<string, ListedFund[]>();
  for (const fund of funds) {
    const key = `${fund.assetClass}/${fund.category}`;
    const group = groups.get(key);
    if (group) group.push(fund);
    else groups.set(key, [fund]);
  }
  for (const group of groups.values()) {
    const ordered = [...group].sort((a, b) => a.headline - b.headline);
    ordered.forEach((fund, place) => {
      const standing = ordered.length > 1 ? place / (ordered.length - 1) : 0.5;
      fund.score = rounded((1 + 4 * standing) * 10) / 10;
    });
  }
  loaded = funds;
  byCode = new Map(funds.map((fund) => [fund.id, fund]));
  return funds;
}

/**
 * The fund's Regular plan, the one sold through a distributor, whose commission its investors pay for each year.
 * The list has Direct plans only, so this is made from the Direct one: the same fund with every return lower by
 * what the plan costs more (`regularCost`). It keeps the Direct plan's scheme code, NAV and score. Its figures
 * are sample figures, not the Regular plan's real ones.
 */
export function regularPlan(fund: ListedFund): ListedFund {
  if (fund.regular) return fund;
  const less = (value: number | undefined) => (value === undefined ? undefined : value - fund.regularCost);
  const plan: ListedFund = {
    ...fund, regular: true,
    oneYear: less(fund.oneYear), threeYear: less(fund.threeYear), fiveYear: less(fund.fiveYear),
    sinceInception: fund.sinceInception - fund.regularCost,
    kindLine: kindLineOf(fund.category, fund.assetClass, true),
  };
  plan.headline = headlineOf(plan);
  return plan;
}

/** The values, each once, the commonest first; ties in A to Z order */
function commonest(values: string[]): string[] {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(([value]) => value);
}

const byName = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Funds in the order a category page lists them: the better three-year return first, then the funds too young to
 * have one, by the return they do have
 */
function ranked(funds: ListedFund[]): ListedFund[] {
  return [...funds].sort((a, b) =>
    (a.threeYear !== undefined ? 0 : 1) - (b.threeYear !== undefined ? 0 : 1) || b.headline - a.headline || byName(a.name, b.name));
}

/** A typed word that asks for Regular plans: "regular", or its start from three letters on */
const asksForRegular = (word: string) => word.length >= 3 && 'regular'.startsWith(word);

/**
 * The funds a typed search finds, best first. Every word typed must be found, in the name, the house or how the
 * fund is classed ("hdfc small", "liquid", "flexi parag"). A name that starts with what was typed comes first,
 * then a name with a word that does, then the rest; within each, the better three-year return.
 *
 * The list has Direct plans, and those are what is found. "regular" among the words (or its start, from "reg")
 * asks for Regular plans instead: the funds the other words find, each as its Regular plan (`regularPlan`), and
 * every fund where there are no other words. No fund in the list has a word that starts so.
 */
function search(text: string, limit = 50): ListedFund[] {
  const all = text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 0);
  const words = all.filter((word) => !asksForRegular(word));
  if (words.length !== all.length) {
    const found = words.length === 0 ? ranked(load()) : search(words.join(' '), limit);
    return found.slice(0, limit).map(regularPlan);
  }
  if (words.length === 0) return [];
  const typed = words.join(' ');
  const found: { fund: ListedFund; rank: number }[] = [];
  for (const fund of load()) {
    const hay = haystack(fund);
    if (!words.every((word) => hay.includes(word))) continue;
    const name = fund.name.toLowerCase();
    const parts = name.split(' ').filter((part) => part.length > 0);
    const rank = name.startsWith(typed) ? 0 : words.every((word) => parts.some((part) => part.startsWith(word))) ? 1 : 2;
    found.push({ fund, rank });
  }
  const three = (fund: ListedFund) => fund.threeYear ?? -Infinity;
  return found
    .sort((a, b) => a.rank - b.rank || (three(b.fund) === three(a.fund) ? 0 : three(b.fund) > three(a.fund) ? 1 : -1) || byName(a.fund.name, b.fund.name))
    .slice(0, limit)
    .map((each) => each.fund);
}

/** The list of active mutual funds, and the ways into it that search and categorisation need */
export const MutualFundCatalogue = {
  /** Every fund, in the sheet's order */
  get funds(): ListedFund[] {
    return load();
  },

  /** The asset classes, the one with most funds first */
  get assetClasses(): string[] {
    return commonest(load().map((fund) => fund.assetClass));
  },

  /** The fund houses, as listed, the one with most funds first */
  get amcs(): string[] {
    return commonest(load().map((fund) => fund.amc));
  },

  /** The SEBI categories, the one with most funds first; of one asset class, or of all */
  categories(assetClass?: string): string[] {
    return commonest(load().filter((fund) => assetClass === undefined || fund.assetClass === assetClass).map((fund) => fund.category));
  },

  /** The funds that fit every filter given (Swift: `funds(assetClass:category:capFocus:amc:)`) */
  filtered(by: { assetClass?: string; category?: string; capFocus?: string; amc?: string }): ListedFund[] {
    return load().filter((fund) =>
      (by.assetClass === undefined || fund.assetClass === by.assetClass) && (by.category === undefined || fund.category === by.category)
      && (by.capFocus === undefined || fund.capFocus === by.capFocus) && (by.amc === undefined || fund.amc === by.amc));
  },

  search,
  ranked,

  /** The fund with that scheme code */
  fund(code: number): ListedFund | undefined {
    load();
    return byCode?.get(code);
  },

  logos: LOGOS,
};
