import React, { createContext, useContext } from 'react';

import type { FundCategory } from '../mutualfunds/MutualFundCategory';

// What SwiftUI hands down the app's tree in its environment (iOS `AppRoot`, `RootView`, `AppTabsView`,
// `ChatZoomTransition.swift`, `AppFootNav.swift`), as one React context. Every value has a default that does
// nothing, as the Swift keys' defaults do, so a page drawn on its own still works.

/** A part of the app that is pushed in over its tabs (iOS `AppArea` in `AppPortfolio.swift`) */
export type AppArea =
  /** The mutual funds' homepage, on what is held ("Portfolio") or on everything ("All") */
  | { kind: 'mutualFunds'; held: boolean }
  /** The fixed deposits' page, on "Your deposits" or on everything (not in the clone) */
  | { kind: 'fixedDeposits'; held: boolean }
  /** The mutual funds' portfolio page (`FundPortfolioPage`) */
  | { kind: 'fundPortfolio' }
  /** A kind of mutual fund's page (`MutualFundCategory`), whose back comes back to the tabs */
  | { kind: 'fundCategory'; category: FundCategory }
  /** A bank's fixed deposits page, whose back comes back to the tabs (not in the clone) */
  | { kind: 'depositBank'; bank: string }
  /** The fixed deposits' page, narrowed to what someone is after (not in the clone) */
  | { kind: 'depositIntent'; intent: string };

/** A frame on the screen, in points from the screen's top leading corner (status bar included) */
export type ScreenRect = { x: number; y: number; width: number; height: number };

/** Where a chat page grows out of: an icon's frame on the screen and its colour (iOS `ChatSource`) */
export type ChatSource = {
  frame: ScreenRect;
  fill: string;
  /** A brand-new conversation: no history, the agent opens it */
  fresh?: boolean;
  /** In a brand-new conversation, the agent opens it; without it the chat stays empty. Default true. */
  greets?: boolean;
  /** The chat's field is being typed in once the page is open */
  focuses?: boolean;
};

/** One of the app's four tabs, in the bar's order (iOS `AppTab`, Figma `rN4tByoQwh7z7cbpkByZjC` node 42:3099) */
export type AppTab = 'home' | 'chats' | 'portfolio' | 'explore';

/** Where a page under the app's tabs is scrolled to: how far down, and how far down it can go (iOS `FootScroll`) */
export type FootScroll = { down: number; most: number };

export type AppShell = {
  /** Pushes a part of the app in over the tabs (the Portfolio tab's cards) */
  openArea: (area: AppArea) => void;
  /** How often a page over the tabs has asked for the homepage; the tabs go to it when this changes */
  homeAsked: number;
  /**
   * The foot's bars of tabs are changing between the app's and the mutual funds' (`AppFootNav`): the pages' own
   * bars, and the mutual funds' own pill, are not drawn meanwhile
   */
  footCarried: boolean;
  /** Pushes the profile in over the app's tabs (the homepage's greeting) */
  openProfile: () => void;
  /** The page is under the app's tabs, whose bar is at its foot in place of the page's own */
  underAppTabs: boolean;
  /** Opens the chat page, expanding it out of the tapped icon */
  openChat: (source: ChatSource) => void;
  /** Raises the market-mood dial (the + button) */
  openMoodDial: () => void;
  /** A page under the app's tabs tells the foot where it is scrolled to (iOS `\.footScrolled`) */
  footScrolled: (spot: FootScroll) => void;
};

const nothing = () => {};

export const DEFAULT_SHELL: AppShell = {
  openArea: nothing,
  homeAsked: 0,
  footCarried: false,
  openProfile: nothing,
  underAppTabs: false,
  openChat: nothing,
  openMoodDial: nothing,
  footScrolled: nothing,
};

const Shell = createContext<AppShell>(DEFAULT_SHELL);

/** What the app hands down to this page (SwiftUI's `@Environment(\.openChat)` and the rest) */
export const useAppShell = () => useContext(Shell);

/** Hands down some of the shell's values, keeping the rest from further up (SwiftUI's `.environment(…)`) */
export function AppShellProvider({ value, children }: { value: Partial<AppShell>; children: React.ReactNode }) {
  const outer = useContext(Shell);
  return <Shell.Provider value={{ ...outer, ...value }}>{children}</Shell.Provider>;
}
