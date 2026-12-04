// The first onboarding's chat as the second onboarding runs it, on the phone it draws, and the research pieces
// it's made of.
export { EmbeddedChat, type EmbeddedChatProps } from './EmbeddedChat';
export { advicePrompts, allTopics, equityYear, type Topic } from './topics';

export {
  analysisDuration, cardShadow, cardShadowRadius, CountTile, researchCounts, researchDuration, ResearchSheet,
  ResearchSheetStyles, ResearchTimer, type ResearchCount, type ResearchSheetProps, type ResearchSheetStyle,
} from './ResearchSheet';
export { ResearchLive, researchLiveCardWidth, type ResearchLiveProps } from './ResearchLive';
export {
  equityTimeline, phaseCardHeight, phaseSource, phaseStatus, portfolioDuration, portfolioTimeline, timeline,
  type Phase, type TimelineStep,
} from './phases';
export {
  FundChart, HoldingBars, NAVLineChart, percent, PhaseVisual, ResearchFacts, ReturnsTable, rupees, SectorBlocks,
  type NAVLineChartProps, type VisualProps,
} from './visuals';
export { researchSources, SourceLogo, type ResearchSource } from './sources';
export {
  MorningstarMark, ReportPreparingCard, ReportPreparingCardSize, type ReportPreparingCardProps,
} from './cards';
export { ChatBubble, sentTime, TypingBubble, type ChatBubbleProps, type ChatMessage } from './bubbles';
export { Arriving, Crossfade, Pulsing, Shimmering, useElapsed, useNow } from './effects';
export { SidewaysRail, type SidewaysRailProps } from './SidewaysRail';
