import { AppUser } from '../ds';
import type { ChatWidget } from './ChatWidgets';

// iOS `ChatMessage` in `ChatExperience.swift`, and `ChatQuote` in `ChatReply.swift`.

/** The advisor's name, as the composer writes it */
export const ADVISOR = 'Akshima';

/**
 * What a message replies to, carried with it as context: the words of the message replied to (or, for a widget,
 * what it shows), and whose it was. No frame draws replies; these follow how the chat draws the rest of itself.
 */
export type ChatQuote = {
  /** The message replied to, which a tap on the quote goes back to */
  id: string;
  text: string;
  fromAgent: boolean;
  /** The widget replied to, when it is one: in the field it is the message's context (`widgetContext`) */
  widget?: ChatWidget;
};

export type ChatMessage = {
  id: string;
  text: string;
  fromAgent: boolean;
  /** The agent's widget (`ChatWidget`) in place of words */
  widget?: ChatWidget;
  /** The message this one replies to, shown at its top as context */
  replyTo?: ChatQuote;
};

let count = 0;
/** A message, with an id of its own (Swift's `UUID()`) */
export function message(text: string, fromAgent: boolean, more: Partial<Pick<ChatMessage, 'widget' | 'replyTo'>> = {}): ChatMessage {
  count += 1;
  return { id: `message-${count}`, text, fromAgent, ...more };
}

/** A widget the agent sends after an answer: the fund's returns (20:1425) unless another is named */
export const fundWidget = (kind: ChatWidget = 'returns') => message('', true, { widget: kind });

/** Whose a quote was, as it names them */
export const whoOf = (quote: ChatQuote) => (quote.fromAgent ? ADVISOR : 'You');

/** 10:747, 10:665: the question first, then the agent's answer, as the frame has them */
export const seedMessages = (): ChatMessage[] => [
  message('Why do you think this happened with my fund? why did you not remind me?', false),
  message('Siddarth, For the next few weeks the number will move around a bit, up and down. That’s normal and it doesn’t mean anything yet. The part that matters is the 1st of every month, and that’s already handled.', true),
];

/** Punctuation (Swift's `isPunctuation`, Unicode's P categories) or a space; ASCII and the usual quotes where an engine has no property escapes */
const ENDING: RegExp = (() => {
  try {
    return new RegExp('[\\p{P}\\s]', 'u');
  } catch {
    return /[!-/:-@[-`{-~\s‘’“”…–—¡¿]/;
  }
})();

/**
 * What a new chat is called after its first message: the message's first words, up to four and to 22 letters
 * (what the header's pill has room for beside the squares), without the punctuation at their end and with a
 * capital first. A message with no words in it leaves it "New chat".
 */
export function chatName(from: string): string {
  let name = '';
  for (const word of from.split(/\s+/).filter((each) => each.length > 0).slice(0, 4)) {
    const longer = name.length === 0 ? word : `${name} ${word}`;
    if (!(Array.from(longer).length <= 22 || name.length === 0)) break;
    name = longer;
  }
  let letters = Array.from(name).slice(0, 22);
  while (letters.length > 0 && ENDING.test(letters[letters.length - 1])) letters = letters.slice(0, -1);
  if (letters.length === 0) return 'New chat';
  return letters[0].toUpperCase() + letters.slice(1).join('');
}

/** How the agent opens a new conversation */
export const OPENING = `Morning ${AppUser.name}. Markets opened a little shaky today, but your portfolio is holding steady. Want me to walk you through what moved?`;

/** Placeholder agent answers, cycled in order */
export const AGENT_REPLIES = [
  'Good question. Most of the dip came from large tech stocks cooling off this month — your fund holds a lot of them, so it moved with them.',
  'I didn’t flag it because short swings like this are expected for this fund. I’ll ping you if it drops more than 8% in a week.',
  'Your SIP on the 1st buys more units when prices are lower, so a dip like this quietly works in your favour.',
  'Want me to show how this fund did in past dips and how long it took to recover?',
  'Got it. I’ll keep an eye on it and send you a short note every Friday.',
];
