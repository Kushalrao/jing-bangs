import {
  Easing, EasingFunction, SharedValue, withDelay, withSpring, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

/**
 * SwiftUI's `.spring(response:dampingFraction:)` as a physical spring of mass 1: `response` is the period of the
 * undamped oscillation, `dampingFraction` the damping ratio.
 */
export function springConfig(response: number, dampingFraction: number) {
  const omega = (2 * Math.PI) / response;
  return { mass: 1, stiffness: omega * omega, damping: 2 * dampingFraction * omega };
}

/** SwiftUI's timing curves */
export const Curves = {
  linear: Easing.linear,
  easeIn: Easing.bezier(0.42, 0, 1, 1),
  easeOut: Easing.bezier(0, 0, 0.58, 1),
  easeInOut: Easing.bezier(0.42, 0, 0.58, 1),
} satisfies Record<string, EasingFunction | ReturnType<typeof Easing.bezier>>;

/** An animation, as data: what SwiftUI writes as `.spring(...)` or `.easeOut(duration:)`, with `.delay(...)` */
export type Motion =
  | { kind: 'spring'; response: number; damping: number; delay?: number }
  | { kind: 'timing'; duration: number; curve: keyof typeof Curves; delay?: number }
  | { kind: 'none' };

export const spring = (response: number, damping: number, delay = 0): Motion => ({ kind: 'spring', response, damping, delay });
export const easeIn = (duration: number, delay = 0): Motion => ({ kind: 'timing', duration, curve: 'easeIn', delay });
export const easeOut = (duration: number, delay = 0): Motion => ({ kind: 'timing', duration, curve: 'easeOut', delay });
export const easeInOut = (duration: number, delay = 0): Motion => ({ kind: 'timing', duration, curve: 'easeInOut', delay });
export const linear = (duration: number, delay = 0): Motion => ({ kind: 'timing', duration, curve: 'linear', delay });
export const instant: Motion = { kind: 'none' };
export const delayed = (motion: Motion, delay: number): Motion => (motion.kind === 'none' ? motion : { ...motion, delay });

/** How long until a motion has all but come to rest, seconds (a spring: about one and a half of its response) */
export function settleTime(motion: Motion): number {
  if (motion.kind === 'none') return 0;
  const delay = motion.delay ?? 0;
  return delay + (motion.kind === 'spring' ? motion.response * 1.5 : motion.duration);
}

/** Takes a shared value to `to` with a motion; `done` is told on the JS thread once it has finished */
export function animate(value: SharedValue<number>, to: number, motion: Motion, done?: (finished: boolean) => void) {
  const callback = done
    ? (finished?: boolean) => {
        'worklet';
        scheduleOnRN(done, finished ?? false);
      }
    : undefined;
  if (motion.kind === 'none') {
    value.value = to;
    done?.(true);
    return;
  }
  const animation = motion.kind === 'spring'
    ? withSpring(to, springConfig(motion.response, motion.damping), callback)
    : withTiming(to, { duration: motion.duration * 1000, easing: Curves[motion.curve] }, callback);
  value.value = motion.delay ? withDelay(motion.delay * 1000, animation) : animation;
}

/** Resolves after `seconds` */
export const sleep = (seconds: number) => new Promise<void>((resolve) => setTimeout(resolve, seconds * 1000));

/** A box shadow from Figma's drop-shadow values: colour at an opacity, offset, blur and spread */
export function shadow(opacity: number, blur: number, y = 0, spread = 0, x = 0, color = '0,0,0') {
  return { boxShadow: `${x}px ${y}px ${blur}px ${spread}px rgba(${color},${opacity})` } as const;
}

/** `#RRGGBB` from a number, as the iOS sources write colours (`Color(hex: 0xF3F4F2)`) */
export const hex = (value: number, opacity = 1) => {
  const r = (value >> 16) & 0xff;
  const g = (value >> 8) & 0xff;
  const b = value & 0xff;
  return opacity === 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${opacity})`;
};
