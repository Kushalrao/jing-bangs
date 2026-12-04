/** Something to research first (225:11836): what the user sends, how the agent answers, and the plan's title */
export type Topic = {
  title: string;
  reply: string;
  plan: string;
  /** What it's called once it's picked, pinned over the chat (269:3110) */
  short?: string;
  /** The line over the question on its card (1080:14025) */
  label?: string;
};

/** The one the research and its report are written for */
export const equityYear: Topic = {
  title: 'How have equity mutual funds done over the last year and what does that tell us about the future?',
  reply: 'Good place to start. I’ll compare a year of returns across equity fund categories, see which held up and which slipped, and what that tells us.',
  plan: 'Equity mutual funds, the last year',
  short: 'Mutual funds performance',
};

export const allTopics: Topic[] = [
  {
    title: 'Build me a mutual fund portfolio',
    reply: 'Happy to. I’ll look at how each kind of fund has done, what it costs and how far it can fall, and work out a mix of funds that holds together.',
    plan: 'Building a mutual fund portfolio',
    short: 'A mutual fund portfolio',
  },
  equityYear,
  {
    title: 'Can mutual funds still make me wealthy?',
    reply: 'A fair question. I’ll set long-run fund returns against inflation, fixed deposits and the index, and see what steady investing has really added up to.',
    plan: 'Mutual funds and building wealth',
    short: 'Wealth from mutual funds',
  },
  {
    title: 'How do I know if my mutual fund portfolio is good?',
    reply: 'I’ll go through what makes a portfolio hold up: how its funds rank, where they overlap, what they cost and how they’ve done against their benchmarks.',
    plan: 'What makes a good portfolio',
    short: 'A good fund portfolio',
    label: 'Fixed deposit',
  },
  {
    title: 'Do Fixed deposits really make sense in 2027?',
    reply: 'I’ll look at where deposit rates stand against inflation and tax, and set them beside debt funds and other safe options for the year ahead.',
    plan: 'Fixed deposits in 2027',
    short: 'Fixed deposits in 2027',
    label: 'Mutual funds market',
  },
  {
    title: 'How can I invest 10 Lakh for maximum returns in 5 years, and what are the risks?',
    reply: 'I’ll compare what five years has done for deposits, debt and equity funds, and how much each can fall along the way, so the returns come with their risks.',
    plan: '10 Lakh over 5 years',
    short: 'Investing 10 Lakh for 5 years',
    label: 'Fixed deposit',
  },
];

/**
 * What a user might ask once advice is personal; the first from 256:15542
 * in two rows (294:16526)
 */
export const advicePrompts: string[] = [
  'How can I improve my portfolio for better profits?',
  'Which of my funds are holding me back?',
  'How much should I invest each month?',
  'Am I taking too much risk for my goals?',
  'Are my funds overlapping too much?',
  'Should I switch any fund to a direct plan?',
];
