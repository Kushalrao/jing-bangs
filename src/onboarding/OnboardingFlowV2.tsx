import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AdvisorPicturedProvider, easeInOut, Haptics, linear, Presence } from '../ds';
import { FLOW_DURATION, OnboardingWelcomeV2, Stage } from './v2/OnboardingWelcomeV2';
import { OnboardingIntro, OnboardingIntroV2 } from './v2/parts';

export type OnboardingFlowV2Props = {
  /** Called when the last step is done */
  onFinish: () => void;
  /** Starts the flow at this step (0, or 20 for the opening); otherwise from the top (iOS: `-onboardingStep N`) */
  startStep?: 0 | 20;
  /** Opens the opening on this frame, 0 to 13 (iOS: `-onboardingV2Stage N`) */
  startStage?: Stage;
  /** The first onboarding's intro, with the PAN looked up and found, in place of this one's (iOS: `-onboardingIntroV1`) */
  firstIntro?: boolean;
  /**
   * Opens this onboarding's own intro on a later frame (iOS: `-onboardingPhone`, `-onboardingOTP`,
   * `-onboardingIdentity` for 'kyc', the KYC card with the PAN card still being looked up, and `-onboardingPAN`
   * for 'pan', with it found)
   */
  introStart?: 'welcome' | 'mobile' | 'otp' | 'kyc' | 'pan';
};

/**
 * The second onboarding: its own intro (`OnboardingIntroV2`: the welcome, the number, the code and the KYC
 * details, with the PAN card looked up in lines), and then its own opening (step 20, `OnboardingWelcomeV2`), which
 * runs from its welcome through the chat, the research and the report on the phone it draws, to the hold and swipe
 * gestures and the reading levels. That is all of it: the last frame ends the onboarding.
 */
export function OnboardingFlowV2({ onFinish, startStep = 0, startStage, firstIntro = false, introStart }: OnboardingFlowV2Props) {
  const [step, setStep] = useState<number>(startStep);

  const advance = useCallback(() => {
    Haptics.tap();
    if (step === 0) setStep(20);
    // After the opening there is nothing more: the onboarding is done
    else onFinish();
  }, [onFinish, step]);

  return (
    // The onboardings keep the advisor's picture where the app has the agent's face (`AgentFace`)
    <AdvisorPicturedProvider>
    <View style={StyleSheet.absoluteFill}>
      {/* Stays put while the next screen's colour flows up over it, then goes */}
      <Presence
        show={step === 0}
        enter={{ opacity: 0, motion: easeInOut(0.4) }}
        exit={{ opacity: 0, motion: linear(0.01, FLOW_DURATION) }}
        style={StyleSheet.absoluteFill}
      >
        {/* Its own way in (1341:1275 onwards); the first onboarding's is kept, and comes back with `firstIntro` */}
        {firstIntro ? <OnboardingIntro onContinue={advance} /> : <OnboardingIntroV2 onContinue={advance} start={introStart} />}
      </Presence>
      {/* Its own opening (1267:12910 onwards), right after the intro: it brings its ground in, flowing up over it */}
      <Presence show={step === 20} exit={{ opacity: 0, motion: easeInOut(0.4) }} style={StyleSheet.absoluteFill}>
        <OnboardingWelcomeV2 onContinue={advance} startStage={startStage} />
      </Presence>
    </View>
    </AdvisorPicturedProvider>
  );
}
