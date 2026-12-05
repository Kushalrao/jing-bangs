# Onboarding V2 — React Native clone (handoff notes)

This project is a React Native (Expo, Android-first) clone of an iOS SwiftUI prototype, `MutualFundsPrototype`.
It began with the "Onboarding V2" flow, took in the mutual funds pages on 2026-11-22, and on 2026-11-28 the app
around them: its tabs (four since 2026-12-04: Home · Chats · Portfolio · Explore), the homepage, the Chats page, the
profile, and the chat window that grows out of the advisor's field. The goal is a faithful 1:1 port: same layout numbers, same copy, same
timings and springs, same order of things. Still out of scope: the fixed deposits pages, the older fund page a home
or chats entry opens on iOS (`FundExperienceView`, `MutualFundScreen`), and the earlier home pages behind flags.

Last updated 2026-12-04.

## Hard rules

1. **Never write under `/Users/kushal/interactions/`.** That directory holds the iOS source
   (`/Users/kushal/interactions/MutualFundsPrototype`) and is a read-only reference. Do not create, edit, move or
   delete anything there, and do not run anything there that writes: no builds, no `git` writes, no formatters, no
   installs. Reading files, `stat`, `diff` against a copy, and the two import scripts in `scripts/` (which only
   read it) are fine. This is a standing instruction from the owner.
2. All work happens in this directory, `/Users/kushal/onboarding v2 react`. **The path contains spaces: quote it.**
3. It is a git repository since 2026-12-04, pushed to the public GitHub repo `Kushalrao/jing-bangs` (branch `main`). Commit and push only when the owner asks.
4. Run `npx tsc --noEmit` and `npx expo lint` before calling anything done. Expected today: 0 type errors, and
   lint at `0 errors, 157 warnings` (the warnings are React Compiler readiness rules, downgraded on purpose in
   `eslint.config.js`; Reanimated's `value.value = …` trips them).
5. The iOS source is the spec, and **it changes** (see "Keeping in sync with iOS"). When asked to "update",
   "sync", or "make changes as per the original", that means: find what changed in the Swift and port it.

## Where things stand

- **Synced on 2026-12-04 to the Swift as it stood at 16:05 IST that day** (table below), by six parallel agents
  (dial, fund page, research and rank sheet, explore homepage, portfolio page and switch plan, app shell) and a lead
  (data layer, `AgentFace`, reconciling). What came in:
  - **Four tabs** (Home, Chats, Portfolio, Explore): `src/app/AppHome.tsx` (`AppHomePage`, which took `HomeV5`'s
    place), `AppChats.tsx`, `AppExplore.tsx`, the rebuilt `AppPortfolio.tsx`; the new foot (white bar of tabs and the
    black advisor field over it), which draws in beside the chosen tab as a page scrolls down.
  - **The fund dial** (`MutualFundRankBadge.tsx`, `FundRankBadge` and `FundDial`, Skia): turn it through up to 40
    ranks (`FundRanking` in `data.ts`), held at 1.2x, flip to "by advisory", taken apart under Research.
  - **The fund page**: tabs "Market" and "Research" only ("For you" and the calculator are gone, as on iOS); new
    Market cards (`MutualFundCards.tsx`); "Fund rank & review" out of the dial (`MutualFundRankSheet.tsx`); the
    research article (`MutualFundResearch.tsx`).
  - **The explore homepage**: a new top with the dial (`MutualFundsHomeHero.tsx`), a field fixed in the bar with the
    page fading under it (`@react-native-masked-view`, already in the APK), the categories grid, and the three-step
    introduction the first time it is up (`MutualFundsIntro.tsx`).
  - **The mutual funds portfolio page** (`MutualFundPortfolioPage.tsx`, from the Portfolio tab's "Mutual Funds" card)
    and **Switch fund plan** (`MutualFundSwitchPlan.tsx`).
  - **`AgentFace`** (`src/ds/AgentFace.tsx`): the agent's face in the advisor's picture's place everywhere but the
    onboarding, which is wrapped in `AdvisorPicturedProvider`.
- `FundRanking` was run against the Swift (40 funds' rankings, averages, scores and peers): identical.
- Run on the emulator on 2026-12-04, in stills: Home, Chats, Portfolio and Explore tabs; "Explore all" with the
  intro's three steps and the explore page under it, scrolled; a listed fund's page (Market cards, chart with the
  category average, holdings, cap split), its Research tab with the dial taken apart, the rank sheet; the mutual
  funds portfolio page rising, and Switch fund plan and back.
- Not yet checked from that sync: **anything in motion** (dial turning, flip, ripple, the foot drawing in, the
  sheet's snapping on the portfolio page, the switch plan's cards flying in, the intro's zoom), holds and swipes of
  the new cards, a kind's page from the Explore tab and back, the Chats tab's zoom into a chat, the Samsung.
- Fixed deposits are still out of the clone: the Explore tab's deposit rows and the Portfolio tab's deposits card
  do nothing.

The notes below are from earlier syncs; where they speak of three tabs or the "For you" tab, the paragraph above
supersedes them.

- **A plain launch opens the app under its three tabs** (`AppRoot` → `AppTabs`), as on iOS since 2026-11-25. The
  Portfolio tab's mutual funds card pushes the mutual funds homepage in over the tabs, with the bars of tabs
  carried between them (`AppFootNav`); its house button goes back. A tap on the advisor's pill over the tabs grows
  the chat window out of it (`ChatZoom`, `ChatExperience`).
- Synced on 2026-11-28 to the Swift as it stood at 19:08 IST that day, by three parallel agents (mutual funds
  changes, home and chats, chat window) and a lead (the shell). New: `src/app/`, `src/home/`, `src/chat/`; the
  mutual funds homepage lost its top bar for a foot row (house button + All · Portfolio · For you); the fund page
  gained the rank badge, new tabs, "For you", the calculator and the fund house card.
- Run on the emulator on 2026-11-28, in stills: the homepage under the tabs, scrolled, and its pull-down search;
  the Portfolio tab; the mutual funds card opening the funds homepage (mid-carry and settled) and its house button
  back; the Chats tab; the chat window from the pill, a message sent and answered, and closed; the fund page
  opened from launch with its badge, market content and calculator; Android back from the fund page to the funds
  homepage to the tabs.
- Not in the clone, and so a tap that does nothing here: the Portfolio tab's fixed deposits card, and a home or
  chats entry that opens the older fund page on iOS.
- Before that, everything was synced on 2026-11-25 to the Swift as it stood that morning (table of files and dates below). It
  was a large sync, done by four parallel agents and a lead: the 1,150-fund catalogue, the rebuilt explore
  homepage with search, the stretch picker and category pages, the portfolio and investment pages, the rebuilt
  fund page with its chart, pop-ups, hold and swipe, and Regular plan, and the onboarding's new compare tabs and
  PAN lookup.
- Run on the emulator on 2026-11-25, in stills: the explore homepage top to bottom; a fund's page (card layout)
  top to bottom, its chart and holdings pop-ups, a hold lifting a card with its questions, a swipe sending a card
  to the composer, back; search (the field rising into the bar, all funds, "reg hdfc small" finding Regular plans,
  a Regular plan's page with "Regular" in red and its notice); two category pages; the stretch picker open; the
  Portfolio tab, its chart on 1Y and read with a finger, a held fund's investment page and back; the first
  homepage with the drawn fund in the sheet layout; onboarding stage 8 from a direct start, a tab tapped; the KYC
  card's lookup through to Gender and a live Continue.
- The sample data was run against the Swift, compiled on its own: 160 lines of output from `data.ts` and
  `catalogue.ts` (listed funds' pages and their Regular plans, every period's chart, search, ranking, scores, the
  chart scale) and 49 from the portfolio's arithmetic, all identical.
- Typecheck and lint pass.

Not yet checked (app shell, home, chats, chat window, 2026-11-28):

- **Anything in motion, frame by frame:** the bars carried between the tabs and the funds homepage, the chat
  window's zoom in and out, the advisory cards' dismissal, the pull-search's page easing back.
- In the chat window: replies by swipe, the widgets opening out of the header's squares, voice, attachments.
- The profile push; the mood dial (opened from the Chats page's + only off the tabs); a chats row (it opens the
  older fund page on iOS, not ported).
- On the fund page: the rank badge's tap and drag, "For you", the calculator's slider and One time.
- Holding and swiping a fund row on the mutual funds homepage to the advisor.
- The Samsung: none of this sync has been seen on it. Watch the homepage's pattern cards off the tabs (a dot
  sphere of about 9,600 points a frame) and the chat window's full-screen blur.

Not yet checked (mutual funds, from 2026-11-25):

- **Anything in motion.** The pages were looked at in stills. The push with the carried foot bar, the pop-ups
  opening out of their cards, the search field's flight, the tab pill, "Regular" being painted and the stretch
  picker growing out of its words were not watched frame by frame.
- Picking a stretch in the picker and the lists re-sorting; "For you"; a kind chip opening its page; a category
  page's own search; the sectors pop-up; "View Direct Fund"; the composer from "Ask advisor".
- **The Samsung (384 dp).** None of this sync has been seen on it. Two things are specific to it: the tabs in the
  homepage's bar should scroll sideways, and the 364-wide chart is scaled to fit its card below 390.
- **Pinching the fund houses' map open** (first homepage), dragging it once open. `adb` cannot send two fingers.
- The drag in from the leading edge that takes a page back (Android's own back was checked).
- Reduce Motion.
- Android's back at the root of the app leaves it, as any Android app does.

Not yet checked (onboarding):

- **The owner's Samsung phone.** Nothing since 2026-11-21 has been seen on it. Smoothness of the two heaviest
  animations there is the main open risk: the marks flying in before the advisor (`WorldBefore`, 57 animated
  views) and the research run (`ResearchRun`, about 27 views with an animated blur each).
- Side by side against the iOS app running. Not done, because building the iOS app would write build output
  into the read-only directory.
- Reduce Motion paths, the terms sheet from the new intro, and the gender pop-up menu were written but not
  exercised.
- The new intro's heading is broken as "Personal wealth / advisor for / life decisions" on a guess at how iOS
  wraps it (`WELCOME_LINES` in `src/onboarding/intro/OnboardingIntroV2.tsx`).
- Tapping the shade behind the swipe composer's keyboard to close it was never confirmed (a test tap landed on
  the keyboard, which is meant to absorb taps).

## Running it

Stack: Expo SDK 58, React Native 0.88.1 (New Architecture), React 19.3, TypeScript 6 strict. It needs a
**development build** (not Expo Go): package `com.kushal.prototype.onboardingv2`, scheme `exp+onboarding-v2://`.

```bash
export ANDROID_HOME="$HOME/Library/Android/sdk"; export PATH="$ANDROID_HOME/platform-tools:$PATH"

# Emulator (AVD "onboarding_v2": Pixel 7, Android 15, 411 x 914 dp, 1080 x 2400 px, 2.625 px per dp)
"$ANDROID_HOME/emulator/emulator" -avd onboarding_v2 -no-snapshot-save -no-boot-anim &

# Build, install and start Metro (only needed the first time, or after native dependencies change)
npx expo run:android --device onboarding_v2

# Otherwise, with the app already installed: just the dev server
npx expo start --dev-client

# Open the installed app against the dev server
adb shell am force-stop com.kushal.prototype.onboardingv2
adb shell am start -a android.intent.action.VIEW \
  -d "exp+onboarding-v2://expo-development-client/?url=http%3A%2F%2F10.0.2.2%3A8081"     # emulator
```

On the phone (Samsung SM-E076B, serial `R9ZL80CZAFF`, Android 16, 384 dp wide; it has the debug APK from
2026-11-19, which is still valid because no native dependency has been added since):

```bash
adb -s R9ZL80CZAFF reverse tcp:8081 tcp:8081
adb -s R9ZL80CZAFF shell am start -a android.intent.action.VIEW \
  -d "exp+onboarding-v2://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081"
```

The phone must be plugged in and unlocked; check with `adb devices`.

### Starting part-way through

`App.tsx` reads these variables, which mirror the iOS launch arguments:

| Variable | iOS argument | Meaning |
| --- | --- | --- |
| none | none, or `-tabs` | The app under its four tabs, on the homepage |
| `EXPO_PUBLIC_TAB=portfolio` / `chats` / `explore` | `-tab portfolio` / `chats` / `explore` | The tabs, on another |
| `EXPO_PUBLIC_PORTFOLIO_PAGE=1` | `-portfolioPage` | The mutual funds' portfolio page (`FundPortfolioPage`) pushed over the tabs |
| `EXPO_PUBLIC_MF_NO_INTRO=1` / `EXPO_PUBLIC_MF_INTRO=1` | `-mfNoIntro` / `-mfIntro` | The explore page without / with its introduction |
| `EXPO_PUBLIC_MF_RESEARCH=1` | `-mfResearch` | Fund pages open on "Research"; read in `MutualFundDetail.tsx` |
| `EXPO_PUBLIC_MF=1` (or any `EXPO_PUBLIC_MF_…` below) | `-mf` (any `-mf…`) | The mutual funds homepage pushed over the tabs from the start |
| `EXPO_PUBLIC_MF_HOME=v1` | `-mfHomeV1` | The first mutual funds homepage (`MutualFundsHome`) on its own, with the fund houses' map |
| `EXPO_PUBLIC_MF_FUND=1` | `-mfFund` | The mutual funds homepage with the drawn fund's page (Kotak) already pushed over it |
| `EXPO_PUBLIC_MF_FUND_V2=1` | `-mfFundV2` | Fund pages in the sheet layout (101:15002) instead of the card one; read in `MutualFundDetail.tsx` |
| `EXPO_PUBLIC_MF_PORTFOLIO=1` | `-mfPortfolio` | The second homepage on its "Portfolio" tab; read in `MutualFundsHomeV2.tsx` |
| `EXPO_PUBLIC_MF_INVESTMENT=1` | `-mfInvestment` | That, with a held fund's investment details pushed over it |
| `EXPO_PUBLIC_ONBOARDING_INTRO_START=…` | `-onboardingPhone` / `-onboardingOTP` / `-onboardingIdentity` / `-onboardingPAN` | Open the intro on `mobile`, `otp`, `kyc` (PAN still being looked up) or `pan` (found) |
| `EXPO_PUBLIC_ONBOARDING=1` | `-onboarding` | The second onboarding from its first screen, leading into the tabs (any variable below does this too) |
| `EXPO_PUBLIC_ONBOARDING_STEP=20` | `-onboardingStep 20` | Skip the intro, start at the opening |
| `EXPO_PUBLIC_ONBOARDING_V2_STAGE=N` | `-onboardingV2Stage N` | Open the opening on frame N (0 to 13, see below) |
| `EXPO_PUBLIC_ONBOARDING_INTRO=v1` | `-onboardingIntroV1` | Use the first onboarding's intro instead of V2's own |

`EXPO_PUBLIC_*` values are inlined when Metro bundles, so changing them means restarting Metro. While
iterating it is quicker to hard-code the two `const startStep` / `const startStage` lines in `App.tsx` with a
`// TESTING` comment, and put them back afterwards (`grep -c TESTING App.tsx` must be 0 when done).

### Looking at it

- Fast Refresh keeps React state, so a changed start stage does not apply until the app is force-stopped and
  reopened. After editing `App.tsx` the first reopen can take 20 to 30 seconds to show anything.
- Stills: `adb exec-out screencap -p > shot.png`. A still taken mid-transition can be misleading.
- For anything that moves, record and cut into frames, then read the contact sheet:
  `adb shell screenrecord --time-limit 12 /sdcard/x.mp4`, `adb pull`, then
  `ffmpeg -i x.mp4 -vf "fps=4,scale=270:-1" f%03d.png`.
- Taps: `adb shell input tap X Y` in pixels (dp x 2.625 on the emulator). Continue is at about (538, 1995).
  A long press is `adb shell input swipe X Y X Y 1600`.
- The grey gear at the top right of screenshots is the Expo dev client's own button, not part of the app.

## The flow

`src/onboarding/OnboardingFlowV2.tsx` runs two steps:

- **Step 0 — the intro** (`OnboardingIntroV2`): welcome with a drawn phone and a self-running chat, mobile
  number, one-time password, KYC details. The KYC card looks the PAN up (`PanLookup`: lines run down, unfurl into
  ruled rows and resolve into the PAN card); once it is found the card grows, Gender rises in under it and
  Continue wakes. Continue then shows a green tick and goes on 1.1 s later.
- **Step 20 — the opening** (`OnboardingWelcomeV2`): 14 stages on one ground. `onContinue` from the MFCentral
  sheet ends the onboarding.

| N | `Stage` | Heading | What is on it | How it moves on |
| --- | --- | --- | --- | --- |
| 0 | `welcome` | Welcome to new standard of wealth advisory | Four promise cards, 2 x 2 | Continue |
| 1 | `simplest` | Proactive, so you don't miss | Phone with findings told one at a time (`FindingsTurn`) | Continue |
| 2 | `research` | Analysis backed by research | A book with turning pages (`TurningBook`), no phone | Continue |
| 3 | `meet` | Meet your personal advisor | 57 marks fly in and away (`WorldBefore`), she arrives over them, then heading, "Hello" pill, and her "Ask your advisor" pill with "Tap to try!" | Tap the pill (skips stage 4) |
| 4 | `access` | Access your advisor anytime | Kept in the enum, **no longer gone through** | — |
| 5 | `typing` | (tick) | Pill rides up over a keyboard, both drawn on the page | By itself after 1.9 s |
| 6 | `topics` | Tell your advisor to research on a topic | Phone with six prompts, "Select any topic" | Tap a prompt |
| 7 | `chat` | (tick) | Phone shows the research run (`ResearchRun`); the real chat runs unseen under it at 40x | By itself after 4.75 s, once the report is up |
| 8 | `simple` | We do the work so you don't have to | Two tabs over the phone, "Research" and "What you read" (`CompareTabs`). The report rests in full under "Research" for 0.9 s, then the line comes in from the right by its handle to a quarter across (`CompareLayer`); a tab sends the line to its side; dragged fully left the heading becomes "Decades of research, simplified for you". The phone sits lower here (279, not 217) | Continue |
| 9 | `usage` | Lets see how to use the app | Words alone, no phone | By itself after 1.9 s |
| 10 | `hold` | Hold any widget to get curious | Hold widget on the phone | By itself: tick, 0.6 s, widget settles back, on |
| 11 | `swipe` | Swipe and get specific | Swipe widget; composer opens on the drawn phone | By itself: tick, 1.1 s, on |
| 12 | `levels` | Adjust to what feels comfortable | Reading-level card and BEGINNER / FAMILIAR / PRO slider | Continue |
| 13 | `connect` | All set! Connect your portfolio & get insights | Portrait, three questions, "Connect mutual funds" → MFCentral sheet | Sheet's button ends the flow |

## Code map

```
App.tsx                         entry; start-stage variables; "Onboarding done" screen
scripts/import-assets.mjs       iOS Assets.xcassets, fonts, JSON, video → assets/ and src/assets/images.ts
scripts/import-tokens.mjs       iOS design-token Swift files → src/ds/tokens.generated.ts
src/assets/images.ts            GENERATED index: images.Name = { source, width, height } in points
src/ds/                         shared helpers, see below (tokens.generated.ts is GENERATED)
src/onboarding/
  OnboardingFlowV2.tsx          step 0 → step 20
  intro/OnboardingIntroV2.tsx   the V2 intro (iOS OnboardingV2Intro.swift)
  intro/OnboardingIntro.tsx …   the first onboarding's intro (OTP card, PAN particle reveal); only behind the v1 switch
  v2/OnboardingWelcomeV2.tsx    the 14-stage screen: stage logic, page layout, and `AdvisorDevice` (the drawn phone)
  v2/pieces.tsx                 phone outline, pill, keyboard, arrows, DoneTick, AdvisorFlight, Portrait, WORDS, useSprung
  v2/FindingsTurn.tsx           stage 1 phone
  v2/TurningBook.tsx            stage 2 book (Skia picture per frame)
  v2/WorldBefore.tsx            stage 3 marks, and the advisor's arrival constants (`World`)
  v2/ResearchRun.tsx            stage 7 research picture with the deepening blur
  v2/CompareLayer.tsx           stage 8 line, simple version, focus blur (`useFocusBlur`)
  v2/DawnBackground.tsx         the ground (Skia), with the rising "flow" mask
  v2/ConfirmButton.tsx          Continue
  v2/parts.ts                   the only place v2/ imports the other folders from
  gestures/                     hold and swipe widgets (OnboardingV2Guides.tsx), HeldWidget, Composer, MSFTChartCard,
                                ComplexityCard (3 levels + sweep), ComplexitySlider, LevelsWidget, MFCentralImportSheet
  chat/                         the first onboarding's chat run embedded on the phone (EmbeddedChat), research sheet pieces
  report/                       the analysis report the chat ends on (ReportReel is no longer used by the flow)
```

```
src/app/                        the app's shell (iOS MutualFundsPrototypeApp.swift's AppRoot/RootView, AppTabs.swift,
                                AppFootNav.swift, AppPortfolio.swift, ChatZoomTransition.swift)
  AppRoot.tsx                   tabs; the mutual funds pushed over them with the bars carried; the chat window zoom;
                                the mood dial; the root's Android back (registered during its first render, so every
                                page's own handler is asked first)
  AppShell.tsx                  what SwiftUI's environment hands down (openChat, openArea, footCarried, underAppTabs…),
                                as one context: useAppShell(), AppShellProvider
  AppTabs.tsx                   the four tabs, AppFoot (bar + black advisor field, drawn in on scroll), profile push
  AppHome.tsx, AppChats.tsx,    the Home, Chats and Explore tabs' pages (AppHome.swift, AppChats.swift, AppExplore.swift)
  AppExplore.tsx
  FloatingTabBar.tsx            the Muse-like bar of tabs, shared with the mutual funds' foot row
  AppFootNav.tsx                FundsFootNav (house + All · Portfolio · For you) and the carried bars
  AppPortfolio.tsx, Profile.tsx, ChatZoom.tsx, TabGlyphs.tsx (hand-drawn SF Symbols for the bars)
src/home/                       HomeV5.tsx (Homepage tab: HomeV5View.swift), ChatsPage.tsx (Chats tab: HomeView.swift),
                                HomeAdvisory, QuickSearch (pull-down search), MoodDial, HomePatterns (the widget grid
                                drawn off the tabs), parts (ChatRow, HomeNavBar, blobs)
src/chat/                       the chat window: ChatExperience, ChatInputField (typing, voice, attachments, replies),
                                ChatWidgets, FundReturnsWidget, ChatReply, ChatHeader, messages
src/mutualfunds/
  data.ts                       a fund's page content: the drawn fund (kotak), sample funds, a listed fund's page, seeded
                                dice, each period's curve, the chart's price scale (MutualFundData.swift)
  catalogue.ts                  the 1,150 listed funds (assets/data/mutual_funds.json): filter, rank, search, scores,
                                Regular plans, fund houses' logos (MutualFundCatalogue.swift)
  MutualFundsHomeV2.tsx         the explore homepage a plain launch opens: bar with back and tabs, search rising into
                                the bar with its card of funds, category cards, ranked card, lists, "All mutual funds";
                                hosts the portfolio tab and pushes category and investment pages (MutualFundsHomeV2.swift)
  MutualFundSearch.tsx          FundSearchField, FlowRows, FundKindChip, FundPeriod and returnedOver, FundPeriodPicker,
                                FundColumns (MutualFundSearch.swift)
  MutualFundRow.tsx             the list row, ListedFundRow, and the rating (Tone, FundRatingMark, FundRatingDots); on iOS
                                these sit at the foot of MutualFundsHomeV2.swift
  MutualFundCategory.tsx        a category's page and the categories themselves, FUND_KINDS (MutualFundCategory.swift)
  MutualFundPortfolio.tsx       the portfolio page: chart of worth over invested, three figures, funds held; PortfolioFigure
                                (MutualFundPortfolio.swift); MutualFundPortfolioHistory.ts holds the frame's two lines
  MutualFundInvestment.tsx      a held fund's investment details (MutualFundInvestment.swift)
  MutualFundDetail.tsx          a fund's page in two layouts (card, sheet), its pop-ups, sticky bar and tabs, foot;
                                MutualFundFoot and FundPush, the wrapper a homepage pushes fund pages through, which also
                                draws the homepage's AdvisorBar (MutualFundDetail.swift)
  MutualFundGrowthChart.tsx     FundGrowthChart (sheet / card / popUp), FundGain, and the helpers the portfolio's chart
                                shares: useGrowthCurve, growthCurve, useChartDrag (MutualFundGrowthChart.swift)
  MutualFundRankBadge.tsx       the dial: FundRankBadge and FundDial (Still, Band, RankRing, constants), Skia
  MutualFundRankSheet.tsx       "Fund rank & review", out of the dial; MutualFundResearch.tsx the Research article
  MutualFundCards.tsx           the fund page's cards: FundSwitchAdvice, FundYourInvestment, holdings map, pie, minimums
  MutualFundsHomeHero.tsx       the explore page's top; MutualFundsIntro.tsx its three-step introduction
  MutualFundPortfolioPage.tsx   the mutual funds' portfolio page; MutualFundSwitchPlan.tsx "Switch fund plan"
  MutualFundRegular.tsx         a Regular plan's title painted red and its notice card (MutualFundRegular.swift)
  AdvisorBar.tsx                the pill and composer, AdvisorComposer, and a widget's hold and swipe: Askable,
                                WidgetGestures, SwipeShield, fundCard, advisoryCard (AdvisorBar.swift, parts of
                                MutualFundScreen.swift)
  MutualFundsHome.tsx           the first homepage, behind EXPO_PUBLIC_MF_HOME=v1: rule, map, title, tabs, runs, sections
  MutualFundsHouseMap.tsx       the fund houses' map: arrival, ticking figures, pinch and drag (MutualFundsHouseMap.swift)
  parts.tsx                     dsShadow, FundHouseLogo, gapStyle, RollingText (SwiftUI's numericText)
ios-snapshot/                   the Swift files as last ported, to diff the next sync against. Not built, not the spec.
```

Swift members of `MutualFund` and `ListedFund` are plain functions or fields here (`fundId(fund)`, `ratingOf(fund)`,
`fund.headline`); the headers of `data.ts` and `catalogue.ts` list them. Launch arguments a Swift view reads for
itself are read in the same place here, as a literal `process.env.EXPO_PUBLIC_…`.

`src/ds` gives you:

- `At` — absolute placement, the Swift `.at(x, y)`. `Img` — a catalog image by name. `PressScale` — a button.
- `GapText` / `DsText` — text at frame values or in a token style. `ColorScale` and the other generated tokens.
- `Presence` — SwiftUI's `if shown { … .transition(.asymmetric(insertion:removal:)) }`. `enter` and `exit` are
  `{ opacity, x, y, scale, blur, motion }`. `Swap` — SwiftUI's `.id(key).transition(…)`.
- Motions as data: `spring(response, dampingFraction, delay)`, `easeIn/easeOut/easeInOut/linear(duration, delay)`,
  `instant`; `animate(sharedValue, to, motion, done?)`; `sleep(seconds)`.
- `shadow(opacity, blur, y, spread)`, `hex(0xRRGGBB, opacity)`, `Haptics` (same names as the iOS helper).
- `AppUser.name` is the name in every greeting.

## Porting conventions

Follow these so new work matches what is there.

- **Layout.** Every frame is 390 wide, centred: `side = (screenWidth - 390) / 2`. A frame's y becomes
  `y - 44 + topInset` (the helper is `fy(y)`), because the frame's 44 of status bar is the device's own.
  Positions are absolute, copied from the Swift numbers.
- **Springs.** SwiftUI `.spring(response: r, dampingFraction: d)` → `spring(r, d)` (mass 1, stiffness
  `(2π/r)²`, damping `2·d·2π/r`). `.spring(duration: t, bounce: b)` → `spring(t, 1 - b)`.
- **Shadows.** SwiftUI `.shadow(radius: r)` → CSS blur `2r`: `shadow(opacity, 2 * r, y)`. Where the Swift
  comment says SwiftUI can't draw the spread, leave the spread out.
- **Blur.** SwiftUI `.blur(radius: r)` → `filter: [{ blur: r }]` (same number). It works on Android and can be
  animated with Reanimated.
- **Transitions.** `if x { view.transition(…) }` → `Presence`. A view SwiftUI is removing keeps drawing its
  last state; a `Presence` child keeps re-rendering. Where that shows, freeze the value it reads (see
  `deviceStage` in `OnboardingWelcomeV2.tsx`) or make the leaving state the animation's resting target.
- **State inside `withAnimation`** → a value that follows its target with the same spring: `useSprung(target)`.
- **Text.** Android sets text a hair wider than iOS. Give tight fixed-width blocks 2 pt more width so lines
  break where they do on iOS. `.fixedSize()` one-liners → `numberOfLines={1}` with no width.
- **Corners.** SwiftUI's continuous corners are drawn as plain rounded corners.
- **SF Symbols** are hand-drawn (`gestures/Glyphs.tsx`, `intro/parts.tsx`).
- **Comments** carry the Figma node ids from the Swift (`1267:15779` and so on) and its wording. Keep them.

Library facts that differ from older versions (read the typings in `node_modules`, not memory):

- Reanimated 4.7 with `react-native-worklets` 0.13: `scheduleOnRN(fn, …args)` replaces `runOnJS`. Physical
  springs need `mass: 1` (use `springConfig`). Do not pass dependency arrays to `useAnimatedStyle` and friends
  (it warns that they are ignored on native).
- Gesture Handler 3.3: hook gestures (`usePanGesture`, `useLongPressGesture`) with `GestureDetector`; events are
  flat (`event.translationX`); callbacks are `onBegin / onActivate / onUpdate / onDeactivate / onFinalize`.
- Skia 2.14: paths are built with `Skia.PathBuilder.Make()` … `.build()`. Per-frame drawing is a
  `createPicture` inside `useDerivedValue` (see `TurningBook.tsx`). `makeImageFromView` snapshots a view.
- React Native 0.88: `transformOrigin` takes pixel values outside the view's bounds; a `View` ref is typed
  `React.ComponentRef<typeof View>`.
- Fonts come from the `expo-font` config plugin; on Android the family name is the file name. They are trial
  cuts of GT Walsheim, Reckless and GT Super.
- There is no Expo Router here. It is one screen tree rendered from `App.tsx`.

## Keeping in sync with iOS

The owner edits the Swift in another session, sometimes several times a day and sometimes heavily. The clone is
synced to these versions (`Sources/` in the iOS project):

| File | Modified (IST) | Lines | Ported to |
| --- | --- | --- | --- |
| `OnboardingV2.swift` | 2026-11-20 16:14 | 85 | `src/onboarding/OnboardingFlowV2.tsx` |
| `OnboardingV2Welcome.swift` | 2026-11-24 05:00 | 3004 | `src/onboarding/v2/` |
| `OnboardingV2Intro.swift` | 2026-11-24 05:01 | 844 | `src/onboarding/intro/OnboardingIntroV2.tsx`, `PanLookup.tsx` |
| `OnboardingV2Guides.swift` | 2026-11-20 16:30 | 456 | `src/onboarding/gestures/OnboardingV2Guides.tsx`, `LevelsWidget.tsx` |
| `OnboardingComplexity.swift` | 2026-11-20 16:30 | 455 | `gestures/ComplexityCard.tsx`, `ComplexitySlider.tsx` |
| `OnboardingIntro.swift` | 2026-11-23 20:41 | 1044 | `src/onboarding/intro/OnboardingIntro.tsx` and its cards |
| `OnboardingDecadeWelcome.swift` | 2026-11-19 17:03 | 1896 | `src/onboarding/chat/` |
| `OnboardingResearch.swift` | 2026-11-19 16:13 | 528 | `src/onboarding/chat/` |
| `OnboardingResearchLive.swift` | 2026-11-19 16:13 | 826 | `src/onboarding/chat/` |
| `OnboardingAnalysis.swift` | 2026-11-20 13:31 | 1722 | `src/onboarding/report/` |
| `OnboardingAdvice.swift` | 2026-11-17 16:22 | 616 | `gestures/MFCentralImportSheet.tsx` |
| `OnboardingTerms.swift` | 2026-11-13 15:48 | 117 | `intro/OnboardingTermsSheet.tsx` |
| `HeldWidget.swift` | 2026-12-04 16:05 | 118 | `gestures/HeldWidget.tsx` |
| `Composer.swift` | 2026-12-04 16:05 | 320 | `gestures/Composer.tsx` |
| `MutualFundsHomeV2.swift` | 2026-12-03 00:38 | 1085 | `src/mutualfunds/MutualFundsHomeV2.tsx`, `MutualFundRow.tsx` |
| `MutualFundSearch.swift` | 2026-11-23 21:18 | 280 | `src/mutualfunds/MutualFundSearch.tsx` |
| `MutualFundCategory.swift` | 2026-11-30 15:08 | 381 | `src/mutualfunds/MutualFundCategory.tsx` |
| `MutualFundCatalogue.swift` | 2026-11-24 15:08 | 235 | `src/mutualfunds/catalogue.ts` |
| `MutualFundData.swift` | 2026-12-02 13:41 | 708 | `src/mutualfunds/data.ts` |
| `MutualFundDetail.swift` | 2026-12-04 16:05 | 2041 | `src/mutualfunds/MutualFundDetail.tsx` |
| `MutualFundGrowthChart.swift` | 2026-11-30 14:06 | 495 | `src/mutualfunds/MutualFundGrowthChart.tsx` |
| `MutualFundRegular.swift` | 2026-11-24 15:20 | 233 | `src/mutualfunds/MutualFundRegular.tsx` |
| `MutualFundPortfolio.swift` | 2026-11-25 22:59 | 686 | `src/mutualfunds/MutualFundPortfolio.tsx` |
| `MutualFundPortfolioHistory.swift` | 2026-11-25 00:43 | 49 | `src/mutualfunds/MutualFundPortfolioHistory.ts` |
| `MutualFundInvestment.swift` | 2026-12-04 16:05 | 286 | `src/mutualfunds/MutualFundInvestment.tsx` |
| `MutualFundsHome.swift` | 2026-11-25 09:52 | 479 | `src/mutualfunds/MutualFundsHome.tsx` |
| `MutualFundsHouseMap.swift` | 2026-11-23 09:32 | 504 | `src/mutualfunds/MutualFundsHouseMap.tsx`, `parts.tsx` |
| `AdvisorBar.swift` | 2026-12-02 10:57 | 305 | `src/mutualfunds/AdvisorBar.tsx` |
| `MutualFundScreen.swift` | 2026-12-03 00:19 | 1138 | only its widget gestures, in `AdvisorBar.tsx` |
| `MutualFundsPrototypeApp.swift` | 2026-12-04 16:05 | 419 | `App.tsx`, `src/app/AppRoot.tsx` |
| `AppTabs.swift` | 2026-12-03 17:26 | 644 | `src/app/AppTabs.tsx`, `FloatingTabBar.tsx`, `Profile.tsx` |
| `AppFootNav.swift` | 2026-12-02 23:41 | 114 | `src/app/AppFootNav.tsx` |
| `AppPortfolio.swift` | 2026-12-03 00:38 | 211 | `src/app/AppPortfolio.tsx` |
| `ChatZoomTransition.swift` | 2026-11-25 10:00 | 99 | `src/app/ChatZoom.tsx`, `AppShell.tsx` |
| `HomeV5View.swift` | 2026-11-25 12:23 | 1237 | `src/home/HomeV5.tsx`, `HomePatterns.tsx` |
| `HomeView.swift` | 2026-12-04 16:05 | 367 | `src/home/parts.tsx` (the Chats tab is now `AppChats`) |
| `HomeAdvisory.swift` | 2026-11-25 17:32 | 144 | `src/home/HomeAdvisory.tsx` |
| `QuickSearch.swift` | 2026-11-12 17:01 | 149 | `src/home/QuickSearch.tsx` |
| `MoodDial.swift` | 2026-11-05 15:59 | 213 | `src/home/MoodDial.tsx` |
| `ChatExperience.swift` | 2026-11-28 12:34 | 616 | `src/chat/ChatExperience.tsx`, `messages.ts` |
| `ChatInputField.swift` | 2026-12-04 16:05 | 995 | `src/chat/ChatInputField.tsx` |
| `ChatWidgets.swift` | 2026-12-03 13:55 | 411 | `src/chat/ChatWidgets.tsx`, `widgetSurface.tsx` |
| `ChatReply.swift` | 2026-11-28 12:25 | 188 | `src/chat/ChatReply.tsx` |
| `ChatHeader.swift` | 2026-12-04 16:05 | 153 | `src/chat/ChatHeader.tsx` |
| `FundReturnsWidget.swift` | 2026-11-26 18:44 | 209 | `src/chat/FundReturnsWidget.tsx` |
| `MutualFundCalculator.swift` | 2026-11-25 15:13 | 217 | not used by the Swift any more; `MutualFundCalculator.tsx` removed 2026-12-04 |
| `MutualFundHouse.swift` | 2026-11-30 14:06 | 98 | `src/mutualfunds/MutualFundHouse.tsx` |
| `MutualFundRankBadge.swift` | 2026-12-02 23:21 | 2282 | `src/mutualfunds/MutualFundRankBadge.tsx` |
| `MutualFundRankSheet.swift` | 2026-11-30 14:16 | 360 | `src/mutualfunds/MutualFundRankSheet.tsx` |
| `MutualFundResearch.swift` | 2026-11-30 14:52 | 854 | `src/mutualfunds/MutualFundResearch.tsx` |
| `MutualFundCards.swift` | 2026-12-02 14:27 | 530 | `src/mutualfunds/MutualFundCards.tsx` |
| `MutualFundsHomeHero.swift` | 2026-11-30 00:11 | 109 | `src/mutualfunds/MutualFundsHomeHero.tsx` |
| `MutualFundsIntro.swift` | 2026-12-02 16:52 | 303 | `src/mutualfunds/MutualFundsIntro.tsx` |
| `MutualFundPortfolioPage.swift` | 2026-12-02 00:05 | 832 | `src/mutualfunds/MutualFundPortfolioPage.tsx` |
| `MutualFundSwitchPlan.swift` | 2026-12-02 10:57 | 407 | `src/mutualfunds/MutualFundSwitchPlan.tsx` |
| `AppHome.swift` | 2026-12-03 00:27 | 319 | `src/app/AppHome.tsx` |
| `AppChats.swift` | 2026-12-03 15:15 | 371 | `src/app/AppChats.tsx` |
| `AppExplore.swift` | 2026-12-03 15:36 | 294 | `src/app/AppExplore.tsx` |
| `AgentFace.swift` | 2026-12-04 16:05 | 46 | `src/ds/AgentFace.tsx` |
| `ProgressiveBlur.swift` | 2026-12-03 17:25 | 75 | not drawn (no backdrop blur on Android): nothing behind the foot |
| `Resources/mutual_funds.json` | 2026-11-23 09:17 | 1,150 funds | `assets/data/mutual_funds.json` |


To sync:

1. Compare modification times with the table (`stat -f '%Sm %N' Sources/Onboarding*.swift Sources/MutualFund*.swift`),
   and look for new `Onboarding*.swift` and `MutualFund*.swift` files and new imagesets under `Resources/Assets.xcassets`.
   `diff -u ios-snapshot/X.swift /Users/kushal/interactions/MutualFundsPrototype/Sources/X.swift` shows exactly what
   changed since the last port. The iOS project is a git repository too (branch `mutual-funds`), but the owner's
   latest work is usually uncommitted, so the snapshot is the better base; if you do read its git, use
   `git --no-optional-locks` so nothing is written.
2. When the port is done, copy the Swift you ported from into `ios-snapshot/`. **Check the modification times
   again before you finish:** on 2026-11-25 two files changed while the sync was under way.
3. Read the changed Swift in full, including its doc comments: they describe intent and order of events.
4. Re-import assets if any were added: `node scripts/import-assets.mjs` (needs `rsvg-convert` for SVGs), and
   `node scripts/import-tokens.mjs` if the tokens changed. Both only read the iOS project.
5. Port, typecheck, lint, then run the changed frames on the emulator. For a sync this size, parallel agents work
   if the data layer is ported first, each agent owns named files, and the names and props they share are fixed
   in their briefs; only one of them (the lead) can use the emulator.
6. Update the table above.

`OnboardingAnalysis.swift`'s latest change (a `held` flag on `ReportReel`) was not ported: it is only used by
the `-researchGather` alternative below.

## Known differences from iOS

Deliberate or accepted; do not "fix" them without being asked.

- **Launch-flag alternatives not ported:** `-researchGather` (documents gathered into a report under "Analysis
  backed by research": `ReportAssembly`, `GatherField`, `DocSheet`) and `-reportSimple` (`SimpleMaking`,
  `DocStream`). Neither runs by default on iOS.
- **Reading-level sweep:** the card changes level behind a moving band of light, with the new words revealed
  behind the band as on iOS, but the glass distortion (a Metal shader) is not reproduced, and the band's
  `.plusLighter` blend is drawn as normal.
- **Report reveal (stage 7 → 8):** iOS runs a second, blurred copy of the chat and masks it away from the top.
  Here a snapshot of the report (`makeImageFromView`) is blurred in a Skia canvas and masked away the same way
  (`ReportHaze`). If the snapshot fails, the report simply fades in.
- **Marks before the advisor:** the 50 small ones cast no shadow and have no light spill (iOS skips the spill
  for them too); the 7 large ones have both. Positions use the same shuffle seed as iOS.
- **Blurred rows** in `ResearchRun` are clipped to their own bounds by Android, so the blur does not bleed into
  neighbours as it does on iOS.
- **Gender picker** on the KYC frame is a small pop-up menu over the field, standing in for the iOS system menu.
- **Chat fade** on the intro's phone is a gradient overlay in the screen's colour, not a mask.
- **Shade under the swipe composer's keyboard** only takes touches while composing.
- **First onboarding's intro** (v1 switch only): the heat-sweep warp is not ported; the PAN reveal draws 12,000
  particles and is a performance risk on slow phones.
- **Report scrolling** inside the phone is a custom pan scroller that approximates iOS's feel.
- Lint's React Compiler rules are warnings, not errors.
- **No backdrop blur anywhere on the mutual funds pages** (it needs a native module, and so a new build). Where
  iOS uses the system's thin material, the page under it is veiled instead: the fund page's and the investment
  page's foot, the cover behind a pop-up (the sunken ground at 94%), and the capsule under the fund page's stuck
  tabs (94%, so the words under it do not read through).
- **The drawn phone has no island** any more, as on iOS; `Island` is still in `v2/pieces.tsx`, unused.
- **Explore homepage:** rows re-sort at once when the stretch changes, and a tab's words and the ground change at
  once (iOS animates both); the search field's flight is one field moved between two measured places; a
  category's funds are drawn 24 more at a time as the scroll nears the end; its tall card's shadow is cast by
  stacked pieces.
- **Fund page:** a Regular plan's name is set word by word so "Regular" can be painted, and may break differently
  from iOS on some names; a tab's words change at once as its pill slides; below 390 dp wide the chart is scaled
  to fit its card.
- **Hold and swipe on a card:** the 1.015 press scale before a lift is left out; the swipe begins at 14 pt
  rightward and gives way to a scroll at 10 pt up or down.
- **Rolling figures** (`RollingText`, for SwiftUI's `.contentTransition(.numericText)`): changed digits slide and
  fade; SwiftUI also blurs them slightly as they go.
- **Advisor bar:** a page's own button beside the pill, and the stacked bar, belong to iOS pages that are not in
  the clone. The pill and card are centred on the screen (iOS draws them from the leading edge at fixed offsets).
- **Android's back button** closes what is up, innermost first: a lifted card or the composer, a pop-up, the
  Direct plan's page, a fund's page, the investment page, the stretch picker, a category's page, search. iOS has
  no equivalent.
- **Dates under the chart pill** follow the device's locale, as on iOS, so the order of day and month can differ
  between devices.

- **Sync of 2026-12-04:** the dial's `Markers` and `Numerals` (switched off on iOS) are not ported; its score's roll
  slides and fades without SwiftUI's blur; the room round the dial changes height at once; the flip and held scale are
  view transforms, so the dial may look soft while held. The tab bar's scroll-drawn foot moves on the same springs,
  but a tab's change is instant. Behind the foot iOS has a progressive backdrop blur (`ProgressiveBlur`); nothing is
  drawn here. The advisor's composer comes out of the 294 pill, not the 348 field. On the portfolio page the sheet
  rests by `snapToOffsets`, not iOS's soft spring, and a hold on the card's chart under the sheet does not lift it.
  `AdvisorFootBlur` is a deepening veil.
- **The dial's turn (2026-12-04, for smoothness):** the drag round the dial is followed on the UI thread
  (`MutualFundRankBadge.tsx`, the pan's worklets); the JS side is asked once to let it begin (`beginTurn`) and told
  as each rank goes by (`ticked`). The fund page changes the dial, name and bar at once and its cards a moment
  later (`cardsFund`, `useDeferredValue`, and the Market cards in a `useMemo`); on iOS they change in one pass. The
  coin's sideways flip is still driven from JS. On the emulator the drag drew about 31 to 37 frames a second both
  before and after, so the dial's own per-frame redraw (every path, paint and blurred shadow rebuilt each frame) is
  the likely limit that is left; caching its unchanging parts is not done.
- **A fund's page opening (2026-12-04, for speed):** the page's top (name, dial, tabs) comes in at the tap and the
  "Market" cards are made just after, in a transition, and fade in (`cardsIn` in `MutualFundDetail.tsx`); on iOS the
  page comes in whole. The fund pushed over the explore homepage is kept by `PushedFund` under the page
  (`MutualFundsHomeV2.tsx`), not in the page's own state, so a tap does not draw the whole homepage again first.
  On the emulator the page's first frame went from about 265 ms after the tap to about 135 (seven opens each).
- **The fund's name on its page:** on one line or two at its own 35; only a name too long for two lines is set
  smaller, as on iOS. Android had been setting every two-line name small enough for one, because two lines of 39
  come to a hair over the name's 78 in whole pixels; the name is now measured in more room than that.
- **"Fund rank & review" (2026-12-05, the owner's choice, not iOS's):** a tap on the dial brings the sheet up from the
  foot of the screen, whole, and it goes back down the same way (`RankSheetLayer`, `SHEET_RISE`, `SHEET_FALL` in
  `MutualFundDetail.tsx`); on iOS it opens out of the dial's own round. The dial is not carried by the sheet: a copy
  drawn over the sheet starts exactly over the page's and glides the short way into the sheet's place for it (a
  little up, 179 of its 200), and the two change over in one frame on the UI thread, at both ends (`lifted`,
  `dialAt`): seen together they cast the dial's shadow twice and it blinked. The waiting copy is at 1% (`0.01`), not
  clear, and the rise waits three frames, because Android draws a clear or a new canvas late. A tap lifts the dial
  to 1.1 of its size first (`DIAL_LIFTED`, on the page's own dial, at once), and it comes down to the sheet's 179 as
  the sheet arrives (`sheetGrow` is the size of both dials); going back it shrinks straight to the page's. The rise is started by the sheet
  once it is drawn (`onUp`), and the Market cards are not made again as the sheet comes and goes (`rankSheetUp`):
  before that the tap redrew the page first and the spring was over before the sheet showed (about 1.8 s from tap to
  sheet on the emulator, now about 70 ms).

## Things that cost time before

- **Android's back asks the latest-added handler first, and React runs a parent's effects after its children's.**
  A root that adds its handler in an effect is asked before the pages under it, and closed the whole mutual funds
  page from a fund's page. `AppRoot` adds its handler during its first render instead.
- A spring config built inside a worklet (`springConfig(…)` in a gesture callback) crashes on the UI thread;
  build it outside and close over it.
- **Three more ways a worklet breaks (2026-12-04), all only at run time; typecheck and lint pass them:**
  - A plain module helper called from a worklet (a Skia picture in `useDerivedValue`, `useAnimatedStyle`) must say
    `'worklet'` itself, or Reanimated throws "Tried to synchronously call a Remote Function" (`limeSweep`).
  - A default parameter that reads a module value (`about: Point = middle`) is not carried to the UI thread:
    "Property 'middle' doesn't exist". Default it inside the body.
  - A component with constants attached (`Object.assign(Component, { gap: 13 })`) reaches a worklet without them:
    they read as undefined, positions go NaN and the view sits at 0 (the advisor field did). Copy each into a local
    const outside the worklet.
- The emulator, Metro and background agents started from a Claude session stop when that session restarts. Start
  the emulator with `nohup … & disown` so it outlives the shell that started it.
- **A `flexGrow: 1` child inside a view with no size of its own, in a scroll, can be stretched thousands of points
  tall by Yoga.** `DsSurface`'s inner layer did this, and the "For you" tab's "How to execute?" pill measured 12,820
  tall. The inner layer now grows only when the surface is given a `style`. If a box is mysteriously tall, log its
  `onLayout` and its children's to find which layer grows.
- **The foot of a page over Android's three-button bar.** The frames' places assume iOS's 34 pt home indicator; a
  three-button bar is taller and opaque (48 dp on the Samsung). Every foot item goes through `footLift` in
  `src/ds/layout.tsx`, which keeps the frames' places at 34 or less and sits them 9 above a taller bar.
- Two devices on one Metro both run each edit; Fast Refresh also stopped applying edits on one of them mid-session
  (see below). Force-stop and reopen before trusting a measurement after several edits.
- `expo lint` keeps a cache in `.expo/cache/eslint` and reported an import as unresolved after the file appeared.
  Delete that folder (or run `npx expo lint --no-cache`) before believing such an error.

- The sample funds' figures come from seeded dice (`data.ts`), and the listed funds' order, scores and search
  from `catalogue.ts`. They were checked against the Swift by running both. If the Swift's `Dice`, `path`,
  `sample`, `listed` or the catalogue's sorting change, rerun that comparison rather than trusting a read-through:
  copy `MutualFundData.swift`, `MutualFundCatalogue.swift` and `mutual_funds.json` to a temporary folder with a
  `main.swift` that prints, and build with `xcrun --sdk macosx swiftc` (plain `swiftc` cannot find the standard
  library here). `Bundle.main` finds the JSON beside the binary. Run the TypeScript with
  `node --experimental-strip-types`, with the two files joined into one and the JSON `require` replaced.
- A row's return stood in a box as wide as "49.5%" and a wider figure ("20.4%" is wider in this face) was cut to
  "20.4…". A figure laid over a sized box needs room of its own to run out into.
- `adb shell input tap` straight after a swipe stops the fling instead of pressing, and a tap sent before the
  bundle has loaded goes nowhere, so the next `keyevent 4` leaves the app. Wait two or three seconds after a
  swipe, and check a screenshot before a run of taps.
- Android's `keyboardDidShow` gives the keyboard's height **less the navigation bar** it covers. Add
  `insets.bottom` back (see `AdvisorBar.tsx`) or anything placed above the keyboard sits 24 dp too low.
- Fast Refresh sometimes stops applying edits without saying so. If a change seems to have no effect, force-stop
  and reopen the app before debugging it.
- Whatever starts with a group of animated children must start in the same effect pass as they do. The map's
  seams were first started from a timer and ran a second ahead of the cells, which were waiting on a render.

- `create-expo-app` refuses a folder name with spaces; the project was scaffolded elsewhere and copied in.
- A hidden `TextInput` behind drawn digits must have `opacity: 0` and `fontSize: 1`, or Android shows its text.
- Mounting the full report is slow in a debug build and stalls the JS thread for a moment. Anything that must
  keep moving through that (the research run) is driven on the UI thread by Reanimated, not by JS timers.
- A `GestureDetector` does not clip its children's shadows on Android; an earlier guess that it did was wrong.
- `Presence` scales about the centre of its own box. Size that box round what should scale, not the screen.
- A drag handle inside an `overflow: hidden` parent loses touches outside the parent on Android. The compare
  line keeps its 56-wide touch target outside the clipped screen for that reason.
- Remount the drawn phone when it comes back after the "usage" page (`key` on `AdvisorDevice`), or the inner
  transitions of the previous stage replay as it rises.

## Suggested next steps

0. Ask the owner whether the fixed deposits pages (about 4,000 lines of Swift: `FixedDepositsHome.swift` and the
   `FixedDeposit*.swift` it opens) and the older fund page from home and chats should come in; until then their
   taps do nothing.
1. Run the mutual funds pages and the whole onboarding on the Samsung. Watch stage 3, stage 7 and the KYC
   lookup (a Skia picture redrawn every frame inside a shader layer) for dropped frames. If they stutter, the
   first things to try are fewer blurred rows in `ResearchRun` and `renderToHardwareTextureAndroid` on the
   large marks.
2. Compare each frame against the iOS app if the owner can supply screenshots or recordings.
3. Exercise the unchecked paths listed under "Where things stand".

## Expo rules (from the project template, still apply)

Expo ships breaking changes every SDK release. Before writing code that touches an Expo, EAS or React Native
API, read the `expo` major version in `package.json` and the matching docs at
`https://docs.expo.dev/versions/v<major>.0.0/`; for anything else start from https://docs.expo.dev/llms.txt.
Do not answer from memory.

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

- `android/` is generated (Continuous Native Generation). Never edit it by hand; configure native behaviour in
  `app.json` and config plugins. There is no `ios/` directory; the iOS side has not been built.
- Expo Go only includes its bundled native modules. After adding a library with native code the app needs a
  new development build (`npx expo run:android`), and the APK on the phone must be reinstalled.
- Prefer recommended Expo modules over third-party libraries.
- EAS (`npx eas-cli@latest build`) can build in the cloud if a signed or shareable build is ever needed. It has
  not been set up for this project.
