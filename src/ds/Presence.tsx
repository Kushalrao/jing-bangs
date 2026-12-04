import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StyleProp, ViewProps, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { animate, easeIn, easeOut, Motion } from './motion';

/** How something looks when it isn't there: where it comes in from, or goes out to */
export type Look = {
  opacity?: number;
  x?: number;
  y?: number;
  scale?: number;
  /** Gaussian blur, points */
  blur?: number;
};

/** One half of a SwiftUI transition: the look it starts from (or ends at) and the animation that takes it there */
export type Edge = Look & { motion: Motion };

export type PresenceProps = {
  show: boolean;
  /** How it comes in. Left out, it is simply there. */
  enter?: Edge;
  /** How it goes. Left out, it is simply gone. */
  exit?: Edge;
  /** Comes in with its transition even when it is there from the first render */
  animateOnMount?: boolean;
  style?: StyleProp<ViewStyle>;
  pointerEvents?: ViewProps['pointerEvents'];
  children: React.ReactNode;
  /** Told once it has gone and been taken out */
  onGone?: () => void;
};

/**
 * SwiftUI's `if shown { view.transition(.asymmetric(insertion:removal:)) }`: what's inside comes in with one look
 * and animation, and stays mounted while it goes out with another.
 */
export function Presence({ show, enter, exit, animateOnMount = false, style, pointerEvents, children, onGone }: PresenceProps) {
  const [mounted, setMounted] = useState(show);
  /** 0: as it comes in from, 1: there */
  const arrived = useSharedValue(show && !(animateOnMount && enter) ? 1 : 0);
  /** 0: there, 1: as it goes out to */
  const left = useSharedValue(0);
  const first = useRef(true);
  const latest = useRef({ enter, exit, onGone });
  latest.current = { enter, exit, onGone };
  /** Counts the changes, so an exit that finishes after it has been shown again doesn't take it out */
  const run = useRef(0);

  // Mounted in the same pass as it is asked for, so nothing is seen at rest before its arrival begins
  useLayoutEffect(() => {
    if (show) setMounted(true);
  }, [show]);

  useEffect(() => {
    const { enter: coming, exit: going } = latest.current;
    const id = ++run.current;
    if (first.current) {
      first.current = false;
      if (show && animateOnMount && coming) animate(arrived, 1, coming.motion);
      return;
    }
    if (show) {
      left.value = 0;
      if (coming) {
        arrived.value = 0;
        animate(arrived, 1, coming.motion);
      } else {
        arrived.value = 1;
      }
    } else if (going) {
      animate(left, 1, going.motion, () => {
        if (run.current !== id) return;
        setMounted(false);
        latest.current.onGone?.();
      });
    } else {
      setMounted(false);
      latest.current.onGone?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show]);

  const from: Look = enter ?? {};
  const to: Look = exit ?? {};
  const fromOpacity = from.opacity ?? 1;
  const fromX = from.x ?? 0;
  const fromY = from.y ?? 0;
  const fromScale = from.scale ?? 1;
  const fromBlur = from.blur ?? 0;
  const toOpacity = to.opacity ?? 1;
  const toX = to.x ?? 0;
  const toY = to.y ?? 0;
  const toScale = to.scale ?? 1;
  const toBlur = to.blur ?? 0;
  const blurs = fromBlur > 0 || toBlur > 0;

  const animated = useAnimatedStyle(() => {
    const a = arrived.value;
    const l = left.value;
    const blur = fromBlur * Math.max(0, 1 - a) + toBlur * Math.max(0, l);
    return {
      opacity: Math.max(0, Math.min(1, (fromOpacity + (1 - fromOpacity) * a) * (1 + (toOpacity - 1) * l))),
      transform: [
        { translateX: fromX * (1 - a) + toX * l },
        { translateY: fromY * (1 - a) + toY * l },
        { scale: (fromScale + (1 - fromScale) * a) * (1 + (toScale - 1) * l) },
      ],
      ...(blurs ? { filter: [{ blur }] } : null),
    };
  });

  if (!mounted) return null;
  return (
    <Animated.View style={[style, animated]} pointerEvents={show ? pointerEvents ?? 'box-none' : 'none'}>
      {children}
    </Animated.View>
  );
}

export type SwapProps = Omit<PresenceProps, 'show' | 'children' | 'onGone' | 'animateOnMount'> & {
  /** What's showing; a change of key takes the old out and brings the new in. `null` shows nothing. */
  id: string | number | null;
  children: React.ReactNode;
};

type SwapItem = { id: string | number; node: React.ReactNode; enter?: Edge; exit?: Edge };

/**
 * SwiftUI's `.id(key).transition(...)`: when the key changes, what was showing goes out with its removal while
 * what replaces it comes in with its insertion, the two overlapping. Each keeps the transition it was last given,
 * so one key can come and go differently from the next.
 */
export function Swap({ id, children, enter, exit, ...rest }: SwapProps) {
  const [items, setItems] = useState<SwapItem[]>(id === null ? [] : [{ id, node: children, enter, exit }]);
  /** What was showing at the first render is simply there; everything after it arrives */
  const initial = useRef<string | number | null | undefined>(id);

  // The current entry always carries the latest children; departed ones keep what they last showed
  let shown = items;
  if (id !== null) {
    const current: SwapItem = { id, node: children, enter, exit };
    const index = items.findIndex((item) => item.id === id);
    shown = index === -1 ? [...items, current] : items.map((item, i) => (i === index ? current : item));
  }
  useEffect(() => {
    if (id !== initial.current) initial.current = undefined;
    setItems(shown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return (
    <>
      {shown.map((item) => (
        <Presence
          key={item.id}
          show={item.id === id}
          animateOnMount={item.id !== initial.current}
          onGone={() => setItems((all) => all.filter((other) => other.id !== item.id))}
          enter={item.enter}
          exit={item.exit}
          {...rest}
        >
          {item.node}
        </Presence>
      ))}
    </>
  );
}

/** A plain fade, in and out */
export const fade = (seconds = 0.3): { enter: Edge; exit: Edge } => ({
  enter: { opacity: 0, motion: easeOut(seconds) },
  exit: { opacity: 0, motion: easeIn(seconds) },
});
