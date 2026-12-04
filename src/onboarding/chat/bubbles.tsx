import React from 'react';
import { View } from 'react-native';
import Animated, { SharedValue, useAnimatedStyle } from 'react-native-reanimated';

import { hex, Img, shadow } from '../../ds';
import { useNow } from './effects';
import { ownLine, T } from './type';

export type ChatMessage = { text: string; fromAgent: boolean };

/** When the message went, as a time ("h:mm a") */
export function sentTime(date = new Date()) {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  return `${hours % 12 === 0 ? 12 : hours % 12}:${minutes < 10 ? '0' : ''}${minutes} ${hours < 12 ? 'AM' : 'PM'}`;
}

export type ChatBubbleProps = {
  message: ChatMessage;
  /** When it was sent, shown under it on its own side */
  timestamp?: string;
  /** The room it has across: the agent's sit at its left, the user's at its right, 15 in */
  width: number;
};

/** A message in the chat: the agent's grey on the left, the user's black on the right, each with its tail */
export function ChatBubble({ message, timestamp, width }: ChatBubbleProps) {
  const agent = message.fromAgent;
  const pad = agent ? 15 : 17;
  // 17pt with 2 between the lines. Android puts a line's extra height round every line, the first and last too,
  // so that half a gap is taken back off the top and the foot. Android also sets text a hair wider than iOS, so
  // the 265 the words have is given 2 of slack to break where they do there.
  const line = ownLine('walsheim', 17) + 2;
  return (
    <View style={{ width, paddingHorizontal: 15, alignItems: agent ? 'flex-start' : 'flex-end' }}>
      <View
        style={[
          {
            padding: pad, paddingBottom: pad + (agent ? 6 : 0), borderRadius: 25,
            backgroundColor: agent ? hex(0xedecec) : hex(0x212121),
          },
          shadow(0.03, 15, 3),
        ]}
      >
        <View style={{ width: 265, marginVertical: -1 }}>
          <T size={17} line={line} color={agent ? 'rgba(0,0,0,0.71)' : 'rgba(255,255,255,0.87)'} style={{ width: 267 }}>
            {message.text}
          </T>
        </View>
        {agent ? (
          // 717:11331 + 717:11333
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: -8.45, width: 30, height: 17 }}>
            <Img
              name="BubbleTail"
              width={24.3238}
              height={14.976}
              style={{ position: 'absolute', left: 1.97, top: 0, transform: [{ rotate: '7.22deg' }] }}
            />
            <Img
              name="Vector83Grey"
              width={15.4967}
              height={8.07787}
              style={{ position: 'absolute', left: 14.85, top: 0.08, transform: [{ rotate: '7.34deg' }] }}
            />
          </View>
        ) : (
          // 717:11336
          <View pointerEvents="none" style={{ position: 'absolute', right: 0, bottom: -6, width: 24, height: 14 }}>
            <Img name="UserBubbleTail" width={24} height={14} />
          </View>
        )}
      </View>
      {timestamp ? (
        // 10pt under the bubble, just clear of its tail, as under every message in the chat
        <T
          size={13}
          line={19}
          color={hex(0x89898d)}
          style={[{ marginTop: 10 }, agent ? { marginLeft: 4 } : { marginRight: 4 }]}
        >
          {timestamp}
        </T>
      ) : null}
    </View>
  );
}

function Dot({ index, now }: { index: number; now: SharedValue<number> }) {
  const animated = useAnimatedStyle(() => {
    const phase = (Math.sin(now.value * 5 - index * 0.8) + 1) / 2;
    return { opacity: 0.25 + 0.35 * phase, transform: [{ translateY: -3 * phase }] };
  });
  return <Animated.View style={[{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#000000' }, animated]} />;
}

/** Three dots pulsing in an agent bubble */
export function TypingBubble({ width }: { width: number }) {
  const now = useNow();
  return (
    <View style={{ width, paddingHorizontal: 15, alignItems: 'flex-start' }}>
      <View
        style={{
          flexDirection: 'row', gap: 6, paddingHorizontal: 20, paddingVertical: 18, borderRadius: 22,
          backgroundColor: hex(0xedecec),
        }}
      >
        {[0, 1, 2].map((index) => <Dot key={index} index={index} now={now} />)}
      </View>
    </View>
  );
}
