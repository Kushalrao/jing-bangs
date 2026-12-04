import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppRoot } from './src/app/AppRoot';
import { ColorScale } from './src/ds';
import { MutualFundsHome } from './src/mutualfunds/MutualFundsHome';
import { OnboardingFlowV2 } from './src/onboarding/OnboardingFlowV2';

/**
 * What a run opens on, as the iOS prototype's launch arguments do it (`MutualFundsPrototypeApp.swift`).
 *
 * With nothing set the app opens under its four tabs, Home · Chats · Portfolio · Explore, on Home (iOS: a plain
 * launch, `plainArea = .tabs`, or `-tabs`); `EXPO_PUBLIC_TAB=chats`, `portfolio` or `explore` opens it on another
 * (`-tab portfolio`). `EXPO_PUBLIC_PORTFOLIO_PAGE=1` opens the mutual funds' portfolio page (`FundPortfolioPage`)
 * pushed over the tabs (`-portfolioPage`); its back button goes back to them.
 *
 * `EXPO_PUBLIC_MF=1`, or any `EXPO_PUBLIC_MF_…` variable, opens the mutual funds homepage pushed over the tabs
 * from the start (`-mf`, any `-mf…` flag); its house button goes back to the tabs. The first time the explore page
 * is up the introduction to mutual funds is over it (`FundsIntro`); a launch with any `EXPO_PUBLIC_MF_…` variable
 * but `EXPO_PUBLIC_MF_INTRO` has none (`-mfNoIntro`, `-mfFund` …), and `EXPO_PUBLIC_MF_INTRO=1` asks for it
 * (`-mfIntro`). `EXPO_PUBLIC_MF_FUND=1` opens it
 * with the drawn fund's page already pushed over it (`-mfFund`). The pages read three more themselves, as the Swift
 * views read their own launch arguments: `EXPO_PUBLIC_MF_FUND_V2=1` draws fund pages in the sheet layout
 * (`-mfFundV2`), `EXPO_PUBLIC_MF_PORTFOLIO=1` opens the mutual funds homepage on "Portfolio" (`-mfPortfolio`), and
 * `EXPO_PUBLIC_MF_INVESTMENT=1` opens it with a held fund's investment details pushed over that (`-mfInvestment`).
 * `EXPO_PUBLIC_MF_HOME=v1` opens the first mutual funds homepage on its own, with the fund houses' map
 * (`-mfHomeV1`).
 *
 * `EXPO_PUBLIC_ONBOARDING=1`, or any of the onboarding's own variables, opens the second onboarding, which leads
 * into the tabs (`-onboarding`, `-onboardingStep 20 -onboardingV2Stage 7`):
 *
 *   EXPO_PUBLIC_ONBOARDING_STEP=20 EXPO_PUBLIC_ONBOARDING_V2_STAGE=7 npx expo start
 *
 * Step 0 is the intro, 20 the opening; the opening's frames are 0 (welcome) to 13 (connect).
 * `EXPO_PUBLIC_ONBOARDING_INTRO=v1` runs the first onboarding's intro, with the PAN looked up, in place of the
 * second's own (`-onboardingIntroV1`). `EXPO_PUBLIC_ONBOARDING_INTRO_START` opens the second's intro part-way:
 * `mobile` (`-onboardingPhone`), `otp` (`-onboardingOTP`), `kyc` (the PAN still being looked up,
 * `-onboardingIdentity`) or `pan` (found already, `-onboardingPAN`).
 */
const startStep = process.env.EXPO_PUBLIC_ONBOARDING_STEP === '20' ? 20 : 0;
const startStage = Number(process.env.EXPO_PUBLIC_ONBOARDING_V2_STAGE ?? 0) || 0;
const firstIntro = process.env.EXPO_PUBLIC_ONBOARDING_INTRO === 'v1';
const introStarts = ['mobile', 'otp', 'kyc', 'pan'] as const;
const introStart = introStarts.find((each) => each === process.env.EXPO_PUBLIC_ONBOARDING_INTRO_START);
const set = (value: string | undefined) => value !== undefined && value !== '' && value !== '0';
const opensOnboarding = [
  process.env.EXPO_PUBLIC_ONBOARDING, process.env.EXPO_PUBLIC_ONBOARDING_STEP,
  process.env.EXPO_PUBLIC_ONBOARDING_V2_STAGE, process.env.EXPO_PUBLIC_ONBOARDING_INTRO,
  process.env.EXPO_PUBLIC_ONBOARDING_INTRO_START,
].some(set);
const opensFund = process.env.EXPO_PUBLIC_MF_FUND === '1';
const firstHome = process.env.EXPO_PUBLIC_MF_HOME === 'v1';
/** Any `-mf…` flag but `-mf` and `-mfIntro`: the explore page has no introduction over it */
const fundsFlags = [
  process.env.EXPO_PUBLIC_MF_FUND, process.env.EXPO_PUBLIC_MF_FUND_V2, process.env.EXPO_PUBLIC_MF_PORTFOLIO,
  process.env.EXPO_PUBLIC_MF_INVESTMENT, process.env.EXPO_PUBLIC_MF_RANK, process.env.EXPO_PUBLIC_MF_NO_INTRO,
];
const opensOnMutualFunds = [process.env.EXPO_PUBLIC_MF, process.env.EXPO_PUBLIC_MF_INTRO, ...fundsFlags].some(set);
const introducesFunds = !fundsFlags.some(set);
const opensOnFundPortfolio = set(process.env.EXPO_PUBLIC_PORTFOLIO_PAGE);
const tabs = ['home', 'chats', 'portfolio', 'explore'] as const;
const startTab = tabs.find((each) => each === process.env.EXPO_PUBLIC_TAB) ?? 'home';

export default function App() {
  // The onboarding shows only when asked for; it leads into the app
  const [onboarded, setOnboarded] = useState(!opensOnboarding);
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <View style={styles.root}>
          {firstHome ? (
            // The first mutual funds homepage, with the fund houses' map, kept on its own
            <MutualFundsHome opensFund={opensFund} />
          ) : onboarded ? (
            <AppRoot
              opensOnMutualFunds={opensOnMutualFunds}
              opensFund={opensFund}
              startsOn={startTab}
              introducesFunds={introducesFunds}
              opensOnFundPortfolio={opensOnFundPortfolio}
            />
          ) : (
            <OnboardingFlowV2 onFinish={() => setOnboarded(true)} startStep={startStep} startStage={startStage} firstIntro={firstIntro} introStart={introStart} />
          )}
        </View>
        <StatusBar style="dark" />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ColorScale.surfaceBase },
});
