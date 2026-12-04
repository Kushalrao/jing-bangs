import * as ExpoHaptics from 'expo-haptics';
import { Platform } from 'react-native';

const { ImpactFeedbackStyle, AndroidHaptics } = ExpoHaptics;

/** Nothing to wait for and nothing to do if the device has no haptics */
const quiet = (promise: Promise<void>) => { promise.catch(() => {}); };

const impact = (style: ExpoHaptics.ImpactFeedbackStyle) => quiet(ExpoHaptics.impactAsync(style));
const android = (type: ExpoHaptics.AndroidHaptics) => quiet(ExpoHaptics.performAndroidHapticsAsync(type));
const isAndroid = Platform.OS === 'android';

/**
 * The iOS prototype's haptics, by the same names. iOS takes an intensity for each knock; Android has a fixed set
 * of effects, so each call is given the nearest one.
 */
export const Haptics = {
  /** iOS warms its generators up before a gesture; there is nothing to warm here */
  prepare() {},

  /** Picker, chip and button taps */
  tap() {
    if (isAndroid) android(AndroidHaptics.Virtual_Key);
    else quiet(ExpoHaptics.selectionAsync());
  },

  /** Something coming to rest */
  settle() {
    if (isAndroid) android(AndroidHaptics.Context_Click);
    else impact(ImpactFeedbackStyle.Soft);
  },

  /** A gesture crossing (or uncrossing) the point where letting go counts */
  thresholdCrossed() {
    if (isAndroid) android(AndroidHaptics.Segment_Tick);
    else impact(ImpactFeedbackStyle.Light);
  },

  /** One beat of a gesture under way (a hold building, a swipe travelling), `strength` 0 to 1 */
  beat(strength: number) {
    if (isAndroid) android(strength > 0.5 ? AndroidHaptics.Segment_Tick : AndroidHaptics.Segment_Frequent_Tick);
    else impact(ImpactFeedbackStyle.Light);
  },

  /** A gesture landing: two strong knocks, the second after a 200 ms break */
  landed() {
    impact(ImpactFeedbackStyle.Heavy);
    setTimeout(() => impact(ImpactFeedbackStyle.Heavy), 220);
  },

  /** A widget lifting out of the page on a long press */
  lift() {
    if (isAndroid) android(AndroidHaptics.Long_Press);
    else impact(ImpactFeedbackStyle.Medium);
  },

  /** One grain of the identity card settling as the reveal sweeps down it */
  revealGrain(_intensity: number) {
    if (isAndroid) android(AndroidHaptics.Segment_Frequent_Tick);
    else impact(ImpactFeedbackStyle.Soft);
  },

  /** The identity card fully revealed */
  revealSettled() {
    impact(ImpactFeedbackStyle.Medium);
  },

  /** The page snapping into the top card */
  collapse() {
    impact(ImpactFeedbackStyle.Medium);
  },

  /** A card or a bar opening out */
  expand() {
    if (isAndroid) android(AndroidHaptics.Context_Click);
    else impact(ImpactFeedbackStyle.Soft);
  },

  /** A tab of the app's own bar (Homepage · Portfolio · Chats) chosen: a firm knock */
  tabTop() {
    if (isAndroid) android(AndroidHaptics.Confirm);
    else impact(ImpactFeedbackStyle.Medium);
  },

  /** A tab inside a part of the app chosen (the mutual funds' All · Portfolio · For you): a light tick */
  tabInner() {
    if (isAndroid) android(AndroidHaptics.Segment_Tick);
    else impact(ImpactFeedbackStyle.Light);
  },

  /** One bar of a meter lighting up */
  meterTick(_intensity: number) {
    if (isAndroid) android(AndroidHaptics.Clock_Tick);
    else impact(ImpactFeedbackStyle.Soft);
  },
};
