import { LinearGradient } from 'expo-linear-gradient';
import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TopFundsWidget } from '../chat/ChatWidgets';
import { FundReturnsWidget } from '../chat/FundReturnsWidget';
import { ChatWidgetPlaceProvider } from '../chat/widgetSurface';
import { BorderTokens, ColorScale, DsText, GapText, hex, Haptics, ImageName, images, Img, shadow, SpacingScale } from '../ds';
import { dsShadow } from '../mutualfunds/parts';
import { FRAME_TOP, PageTopRule } from './AppHome';
import { TabGround } from './AppPortfolio';
import { useAppShell } from './AppShell';
import { APP_FIELD_RISE, footScrollOf } from './AppTabs';

// iOS `AppChats.swift`: `ChatTopic`, `TabChat`, `AppChatsPage`, `ChatTopicChip`, `TabChatRow`, `ChatLogoMark`,
// `ChatWidgetsPeek`.

/**
 * What a chat is about, as the Chats tab's chips have it (70:1975), in the frame's order, with the chip's orb: the
 * frame gives each topic an orb the mutual funds' kinds already have. "All" is every chat (iOS `ChatTopic`)
 */
const TOPICS = [
  { title: 'All', orb: 'MFDetailOrbMarket' },
  { title: 'Mutual funds', orb: 'MFHome2ChipEquity' },
  { title: 'Insurance', orb: 'MFHome2ChipSmallCap' },
  { title: 'Stocks', orb: 'MFHome2ChipMidCap' },
  { title: 'Fixed deposits', orb: 'MFHome2ChipDebt' },
  { title: 'Loans', orb: 'MFHome2ChipBanking' },
  { title: 'Tax', orb: 'MFHome2ChipTechnology' },
  { title: 'Gold', orb: 'MFHome2ChipLargeCap' },
  { title: 'Real estate', orb: 'MFHome2ChipRealEstate' },
  { title: 'Savings', orb: 'MFHome2ChipLiquid' },
] as const satisfies readonly { title: string; orb: ImageName }[];
type ChatTopic = (typeof TOPICS)[number]['title'];

/** A chat in the Chats tab's list (iOS `TabChat`) */
type TabChat = {
  id: number;
  name: string;
  time: string;
  period: string;
  preview: string;
  /** How many of its messages are unread: none for a chat that has been read */
  unread: number;
  /** The chat's widgets are shown under it (70:1905) */
  widgets: boolean;
  topic: ChatTopic;
  /** Whose logo the chat has (84:2714, 84:2690, 84:2702), an image's name, and whose it is */
  logo: string;
  house: string;
};

/** 42:3322: the frame's four chats. Its first two are the same chat, the first with its widgets under it */
const CHATS: TabChat[] = [
  { id: 0, name: 'Parag Pariekh', time: '2:45', period: 'PM', preview: 'Did you know snake plants can improve indoor air quality significantly?', unread: 2, widgets: true, topic: 'Mutual funds', logo: 'MFHomePPFAS', house: 'PPFAS Mutual Fund' },
  { id: 1, name: 'Parag Pariekh', time: '2:45', period: 'PM', preview: 'Did you know snake plants can improve indoor air quality significantly?', unread: 2, widgets: false, topic: 'Mutual funds', logo: 'MFHomePPFAS', house: 'PPFAS Mutual Fund' },
  { id: 2, name: 'SBI Mutual fund discussion', time: '9:14', period: 'AM', preview: 'Have you heard of Calathea? It’s a patterned tropical houseplant…', unread: 0, widgets: false, topic: 'Mutual funds', logo: 'MFHomeSBI', house: 'SBI Mutual Fund' },
  { id: 3, name: 'Term insurance', time: '11:05', period: 'AM', preview: 'I just got a Monstera deliciosa, also known as the Swiss cheese plant. It’s amazing!', unread: 0, widgets: false, topic: 'Insurance', logo: 'MFHoldHDFCBank', house: 'HDFC Bank' },
];

/** The chats about a topic, in the list's order */
const chatsAbout = (topic: ChatTopic) => (topic === 'All' ? CHATS : CHATS.filter((chat) => chat.topic === topic));

const HEAD_INK = hex(0x33302d); // Gap: #33302D, "Chats", is unbound
const GROUND = hex(0xfcfcfc); // Gap: #FCFCFC, the page's ground, is unbound
/** 84:2688: what the chats are for */
const ABOUT = 'Get informed financial advice backed by verified research and SEBI-registered wealth advisors at Decade.';

/**
 * The app's Chats tab (iOS `AppChatsPage`, Figma `rN4tByoQwh7z7cbpkByZjC` node 42:3217): the tabs' top (the rule and
 * "Chats", H1 in the unbound #33302D), under it a line on what the chats are for (84:2688), a row of chips for what
 * a chat is about, which scrolls sideways, and the chats, 13 apart.
 *
 * A chip chosen is white with a black edge and its name in H6; the others are white with a pale edge. The frame
 * draws "All" chosen and says nothing of the others: here a chip narrows the list to the chats about it, with a line
 * in the list's place where there are none. A chat is a white card with a hairline: the logo of whose it is about
 * with the agent's icon at its corner, its name, when it was last written in, and the start of its last message. One
 * with unread messages has its name in medium, its time in green, its message in the primary ink and a green round
 * with how many. The first has the chat's widgets under it (`ChatWidgetsPeek`). A tap on a chat opens the chat
 * window out of it.
 */
export function AppChatsPage() {
  const insets = useSafeAreaInsets();
  const { footScrolled, openChat } = useAppShell();
  const [topic, setTopic] = useState<ChatTopic>('All');
  const chats = chatsAbout(topic);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: GROUND }}
      showsVerticalScrollIndicator={false}
      overScrollMode="never"
      scrollEventThrottle={16}
      onScroll={(event) => footScrolled(footScrollOf(event))}
      contentContainerStyle={{
        // 42:3542 is 87 down the frame, 43 under its status bar. Gap: 43, no spacing token
        paddingTop: insets.top + 43,
        // Room under the last chat for the advisor's field and the bar of tabs. Gap: clear of the foot
        paddingBottom: APP_FIELD_RISE + 40,
      }}
    >
      <TabGround shift={insets.top - FRAME_TOP} />
      {/* 42:3542: H1's type in the unbound #33302D */}
      <GapText family="reckless" size={45} lineHeight={49} color={HEAD_INK} numberOfLines={1} accessibilityRole="header" style={{ marginLeft: SpacingScale.spaceXl }}>
        Chats
      </GapText>
      {/* 84:2688: 7 under "Chats", 21 in from each side. Gap: P4 on a 21 pt line (the token's line is 23) */}
      <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentTertiary} style={{ marginHorizontal: SpacingScale.spaceXl, marginTop: SpacingScale.spaceSm }}>
        {ABOUT}
      </GapText>
      {/* 70:1975: the chips, 9 apart, from 19 in, in a row that scrolls sideways, 29 under the line. Their shadows
          are not cut off at the row's edge: the row has room over and under for them */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        overScrollMode="never"
        style={{ marginTop: SpacingScale.space3xl - 20, marginBottom: -20 }}
        contentContainerStyle={{ paddingHorizontal: 19, paddingVertical: 20, gap: SpacingScale.spaceMd, alignItems: 'center' }}
      >
        {TOPICS.map((each) => (
          <ChatTopicChip
            key={each.title}
            title={each.title}
            orb={each.orb}
            chosen={each.title === topic}
            onPress={() => {
              if (each.title === topic) return;
              Haptics.tabInner();
              setTopic(each.title);
            }}
          />
        ))}
      </ScrollView>
      {/* 42:3322: the chats, 13 apart, 23 under the chips. Gap: 23, no spacing token */}
      <View style={{ gap: SpacingScale.spaceMdLg, paddingHorizontal: SpacingScale.spaceLg, marginTop: 23 }}>
        {chats.map((chat) => (
          <TabChatRow
            key={chat.id}
            chat={chat}
            onOpen={(frame) => {
              Haptics.tap();
              openChat({ frame, fill: ColorScale.surfaceWidget });
            }}
          />
        ))}
        {chats.length === 0 && (
          // No frame draws a topic with no chats
          <DsText variant="p4" color="contentTertiary" align="center" style={{ marginTop: SpacingScale.space3xl }}>
            {`No chats about ${topic.toLowerCase()} yet`}
          </DsText>
        )}
      </View>
      <PageTopRule />
    </ScrollView>
  );
}

const CHOSEN_EDGE = '#000000'; // Gap: #000000, the chosen chip's edge, is unbound
// Gap: 0 2.2 54.4 3.9 at 7%, the chosen chip's shadow, is not a Shadow style; drawn without its spread
const CHOSEN_SHADE = shadow(0.07, 2 * 27.2, 2.243);

/**
 * 70:2205, 70:1978: a chip of the Chats tab (iOS `ChatTopicChip`), its orb and its name in a white pill 51 tall with
 * an edge of 1. Chosen (70:2205), the edge is black, the name is H6 and the shadow is closer; not chosen, the edge is
 * the subtle border, the name is P4 on a 21 pt line and the shadow is Shadow/1. "All" has its orb 10 in; the others
 * have theirs 16 in.
 */
function ChatTopicChip({ title, orb, chosen, onPress }: { title: ChatTopic; orb: ImageName; chosen: boolean; onPress: () => void }) {
  const all = title === 'All';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ selected: chosen }}
      style={[
        {
          height: 51, borderRadius: 25.5, backgroundColor: ColorScale.surfaceWidget,
          flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceMd,
          // Gap: 9 before "All"'s orb and 15 before the others', 15 after the name, and the edge; no spacing tokens
          paddingLeft: all ? 10 : 16, paddingRight: 16,
          // Gap: a chip's edge is 1, not the hairline
          borderWidth: 1, borderColor: chosen ? CHOSEN_EDGE : ColorScale.borderSubtle,
        },
        chosen ? CHOSEN_SHADE : dsShadow('shadow1'),
      ]}
    >
      {/* The orb's drawing is 44.18 across around its 27, with its own soft shadow on white. For "All", whose
          drawing has a black ground round it, only the orb's round is drawn */}
      <View
        importantForAccessibility="no-hide-descendants"
        style={{ width: 27, height: 27, alignItems: 'center', justifyContent: 'center', overflow: all ? 'hidden' : 'visible', borderRadius: all ? 13.5 : 0 }}
      >
        <Img name={orb} width={44.18} height={44.18} style={{ position: 'absolute', left: (27 - 44.18) / 2, top: (27 - 44.18) / 2 }} />
      </View>
      {chosen ? (
        // 70:2215
        <DsText variant="h6" numberOfLines={1}>{title}</DsText>
      ) : (
        // Gap: P4 on a 21 pt line (the token's line is 23)
        <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentPrimary} numberOfLines={1}>{title}</GapText>
      )}
    </Pressable>
  );
}

const NAME_INK = '#000000'; // Gap: #000000, a chat's name, is unbound
const READ_TIME = hex(0xe0e0e2); // Gap: #E0E0E2, a read chat's time, is unbound
const UNREAD_TIME = hex(0x00a800); // Gap: #00A800, an unread chat's time, is unbound
const READ_INK = hex(0x8c8c8c); // Gap: #8C8C8C, a read chat's message, is unbound
const COUNT_GROUND = hex(0x3fd519); // Gap: #3FD519, the unread round, is unbound

/**
 * 42:3467, 70:1765, 42:3323: a chat of the Chats tab (iOS `TabChatRow`), a white card with a hairline and corners of
 * 30: the logo of whose it is about (`ChatLogoMark`), 14 before the words; the chat's name with its time at the
 * trailing end, and 2 under them the start of its last message. Unread, the name is medium, the time green, the
 * message in the primary ink, with a green round 12 after it for how many are unread. `onOpen` is told where the
 * card is on screen.
 */
function TabChatRow({ chat, onOpen }: { chat: TabChat; onOpen: (frame: { x: number; y: number; width: number; height: number }) => void }) {
  const card = useRef<React.ComponentRef<typeof View>>(null);
  const unread = chat.unread > 0;
  const label = unread
    ? `${chat.name}, ${chat.unread} unread, ${chat.time} ${chat.period}. ${chat.preview}`
    : `${chat.name}, ${chat.time} ${chat.period}. ${chat.preview}`;
  // Gap: radius 30 has no radius token
  return (
    <Pressable
      onPress={() => card.current?.measureInWindow((x, y, width, height) => onOpen({ x, y, width, height }))}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View ref={card} collapsable={false} style={{ borderRadius: 30, overflow: 'hidden', backgroundColor: ColorScale.surfaceWidget }}>
        {/* Gap: 14 from the picture to the words, 20 inside the card, 16 over and under, no spacing tokens */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 16 }}>
          <ChatLogoMark logo={chat.logo} house={chat.house} />
          <View style={{ flex: 1, gap: SpacingScale.space2xs }}>
            {/* A long name runs under the time, as the frame's does */}
            <View style={{ height: 19, justifyContent: 'center' }}>
              <View style={{ position: 'absolute', left: 0, top: 0, width: 400, height: 19, justifyContent: 'center' }}>
                {/* Gap: GT Walsheim 17/19, medium when unread, has no text style */}
                <GapText family="walsheim" medium={unread} size={17} lineHeight={19} color={NAME_INK} numberOfLines={1}>{chat.name}</GapText>
              </View>
              {/* Gap: SF Pro Regular 15/17, the frame's own face for the time, has no text style. 1 between the time
                  and its half of the day */}
              <View style={{ flexDirection: 'row', gap: 1, alignSelf: 'flex-end' }}>
                <Text allowFontScaling={false} style={[styles.time, { color: unread ? UNREAD_TIME : READ_TIME }]}>{chat.time}</Text>
                <Text allowFontScaling={false} style={[styles.time, { color: unread ? UNREAD_TIME : READ_TIME }]}>{chat.period}</Text>
              </View>
            </View>
            {/* Gap: 12 from the message to the round, no spacing token */}
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
              {/* Gap: GT Walsheim Rg 15/21 (P4 on a 21 pt line) has no text style */}
              <GapText family="walsheim" size={15} lineHeight={21} color={unread ? ColorScale.contentPrimary : READ_INK} style={{ flex: 1 }}>
                {chat.preview}
              </GapText>
              {unread && (
                // 70:1695: 22 tall, and as wide for one figure. Gap: Md 13/16 has no text style; 7 beside the figure
                <View style={{ minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 7, backgroundColor: COUNT_GROUND, alignItems: 'center', justifyContent: 'center' }}>
                  <GapText family="walsheim" medium size={13} lineHeight={16} color={NAME_INK} numberOfLines={1}>{`${chat.unread}`}</GapText>
                </View>
              )}
            </View>
          </View>
        </View>
        {chat.widgets && <ChatWidgetsPeek />}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 30, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]} />
      </View>
    </Pressable>
  );
}

/**
 * 42:3468: what a chat has before its words, 50 × 50 (iOS `ChatLogoMark`): the logo of whose it is about on its white
 * tile (84:2714: 47 across with corners of 10 and an edge of 1, the logo 37 across with corners of 6) and, over its
 * trailing lower corner, the agent's icon on a white square 18 across (42:3530, 84:2716).
 */
function ChatLogoMark({ logo, house }: { logo: string; house: string }) {
  const known = logo in images;
  return (
    <View importantForAccessibility="no-hide-descendants" style={{ width: 50, height: 50 }}>
      {/* Gap: radius 10, the tile's, and its edge of 1, not the hairline */}
      <View
        style={{
          width: 47, height: 47, borderRadius: 10, borderWidth: 1, borderColor: ColorScale.borderSubtle,
          backgroundColor: ColorScale.surfaceWidget, alignItems: 'center', justifyContent: 'center',
        }}
      >
        {/* Gap: radius 6, the logo's, has no radius token */}
        <View style={{ width: 37, height: 37, borderRadius: 6, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: known ? undefined : ColorScale.surfaceSunken1 }}>
          {known ? (
            <Img name={logo as ImageName} width={37} height={37} style={{ resizeMode: 'contain' }} />
          ) : (
            // No frame draws a chat without its logo: its first letter on the sunken surface
            <DsText variant="h6" color="contentSecondary">{house.slice(0, 1).toUpperCase()}</DsText>
          )}
        </View>
      </View>
      {/* 84:2716: the agent's icon, drawn 29 across, here 18. Gap: radius 5.625 has no radius token */}
      <View style={{ position: 'absolute', left: 31, top: 31, width: 18, height: 18, borderRadius: 5.625, overflow: 'hidden', backgroundColor: ColorScale.surfaceWidget }}>
        <Img name="AppAgentIcon" width={18} height={18} />
      </View>
    </View>
  );
}

/** The chat's widgets are 299 across */
const WIDGET_WHOLE = 299;
const PEEK_TALL = 179;
const PEEK_TOP = hex(0xfcf1e3, 0.74); // Gap: #FCF1E3 74%, the top of the widgets' ground, is unbound
const PEEK_FOOT = hex(0xfbf2d6, 0.74); // Gap: #FBF2D6 74%, its foot, is unbound
const PEEK_EDGE = 'rgba(0,0,0,0.05)'; // Gap: black 5%, the ground's edge, is unbound

/**
 * 70:1905: the chat's widgets, under the chat in its card, 179 tall (iOS `ChatWidgetsPeek`): on a warm ground with
 * corners of 17 at its top and a faint edge (70:1906, #FCF1E3 to #FBF2D6 at 74%), the returns of one fund
 * (`FundReturnsWidget`, 252 across here, turned 2.8 degrees back) and over it the top funds of a kind
 * (`TopFundsWidget`, 218 across, turned 5.9 degrees on), both cut off at the card's foot. They are the chat's own
 * widgets, drawn small: nothing in them answers a tap here.
 */
function ChatWidgetsPeek() {
  // Gap: radius 17 has no radius token; the card's own corners cut the ground's foot
  const corners = { borderTopLeftRadius: 17, borderTopRightRadius: 17 };
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[{ height: PEEK_TALL, overflow: 'hidden' }, corners]}>
      <LinearGradient colors={[PEEK_TOP, PEEK_FOOT]} style={StyleSheet.absoluteFill} />
      {/* The frame has the two on white, where the chat has them on the agent's ground */}
      <ChatWidgetPlaceProvider value={{ width: WIDGET_WHOLE, opened: false, onWhite: true }}>
        {/* 70:1907: its corner 35.7 in and 27.8 down, turned about that corner */}
        <View
          style={{
            position: 'absolute', left: 35.73, top: 27.766, width: WIDGET_WHOLE,
            transformOrigin: [0, 0, 0], transform: [{ rotate: '-2.758deg' }, { scale: 252 / WIDGET_WHOLE }],
          }}
        >
          <FundReturnsWidget />
        </View>
        {/* 70:1932: its corner 115 in and 9.1 down, turned about that corner */}
        <View
          style={{
            position: 'absolute', left: 115, top: 9.086, width: WIDGET_WHOLE,
            transformOrigin: [0, 0, 0], transform: [{ rotate: '5.927deg' }, { scale: 218 / WIDGET_WHOLE }],
          }}
        >
          <TopFundsWidget />
        </View>
      </ChatWidgetPlaceProvider>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, corners, { borderWidth: BorderTokens.hairline, borderBottomWidth: 0, borderColor: PEEK_EDGE }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  time: { fontSize: 15, lineHeight: 17 },
});
