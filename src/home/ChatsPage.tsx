import { LinearGradient } from 'expo-linear-gradient';
import React, { useState } from 'react';
import { LayoutChangeEvent, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppShell } from '../app/AppShell';
import { At, hex, Haptics, ImageName, Img } from '../ds';
import { T } from '../onboarding/chat/type';
import { BackgroundBlobs, CHAT_PREVIEWS, ChatRow, HomeNavBar, PressScaleStyle } from './parts';

// iOS `HomeView.swift`.

// MARK: - Categories (938:19011…19015)

type HomeCategory = {
  id: string;
  title: string;
  /** Label width in Figma (titles wider than this wrap onto two lines), 2 more for Android's wider setting */
  labelWidth?: number;
  /** Centre of the circle */
  center: { x: number; y: number };
  colors: string[];
  locations: number[];
  horizontal: boolean;
  image: ImageName;
  imageSize: { width: number; height: number };
  imageOffset: { x: number; y: number };
  clipsImage: boolean;
  opensFund?: boolean;
};

/** Circles are 1.1× the Figma 90pt */
const SCALE = 1.1;
const DIAMETER = 90 * SCALE;
/** How much taller each row gets; rows keep their Figma tops (142 / 300) plus the growth of the rows above */
const GROWTH = DIAMETER - 90;

const CATEGORIES: HomeCategory[] = [
  {
    id: 'bank', title: 'Bank accounts', labelWidth: 62 + 2, center: { x: 72, y: 142 + DIAMETER / 2 },
    colors: ['#4C3F43', '#9A595D', '#EB4618'], locations: [0, 0.53809, 1],
    horizontal: false, image: 'HomeBank', imageSize: { width: 123, height: 82 }, imageOffset: { x: 0.5, y: -1 }, clipsImage: false,
  },
  {
    // The 90° gradient's stops run past 100%; this is its visible 0…100% stretch
    id: 'insurance', title: 'Insurance', center: { x: 195, y: 142 + DIAMETER / 2 },
    colors: ['#FFCB41', '#FFC189', '#F9C08F'], locations: [0, 0.91163, 1],
    horizontal: true, image: 'HomeUmbrella', imageSize: { width: 76, height: 76 }, imageOffset: { x: 0, y: 0 }, clipsImage: true,
  },
  {
    id: 'loans', title: 'Loans', center: { x: 318, y: 142 + DIAMETER / 2 },
    colors: ['#FFC189', '#BBCDB6', '#B0CBC3'], locations: [0.087568, 0.57611, 1],
    horizontal: true, image: 'HomeHourglass', imageSize: { width: 58, height: 67 }, imageOffset: { x: 0, y: 0.5 }, clipsImage: true,
  },
  {
    id: 'investments', title: 'Investments portfolio', labelWidth: 84 + 2, center: { x: 72, y: 300 + GROWTH + DIAMETER / 2 },
    colors: ['#FFCB41', '#B6B7CD'], locations: [0, 0.93026],
    horizontal: true, image: 'HomePlant', imageSize: { width: 79, height: 79 }, imageOffset: { x: 0.5, y: 0.5 }, clipsImage: true,
    opensFund: true,
  },
  {
    id: 'cards', title: 'Credit cards', center: { x: 195, y: 300 + GROWTH + DIAMETER / 2 },
    colors: ['#3F4C48', '#9A9259', '#988A2F'], locations: [0, 0.53809, 1],
    horizontal: false, image: 'HomeCards', imageSize: { width: 78, height: 65 }, imageOffset: { x: 0, y: 0.5 }, clipsImage: true,
  },
];

/** GT Walsheim's own line is 1.145 of its size; `.lineSpacing(1)` adds 1 between lines */
const LABEL_LINE = 15 * 1.145 + 1;

function CategoryArtwork({ category }: { category: HomeCategory }) {
  const { width, height } = category.imageSize;
  const { x, y } = category.imageOffset;
  const placed = { position: 'absolute' as const, left: (DIAMETER - width) / 2 + x, top: (DIAMETER - height) / 2 + y };
  if (category.id === 'loans') {
    // image 134 is cropped inside its 58 × 67 slot
    return (
      <View style={[placed, { width, height, overflow: 'hidden', transform: [{ scale: SCALE }] }]}>
        <Img
          name={category.image}
          width={58 * 3.6571}
          height={67 * 2.1027}
          style={{ position: 'absolute', left: 58 * -0.1952, top: 67 * -0.9733 }}
        />
      </View>
    );
  }
  // Each drawing has its slot's own proportions, so filling the slot is drawing it at the slot's size
  return <Img name={category.image} width={width} height={height} style={[placed, { transform: [{ scale: SCALE }] }]} />;
}

function CategoryButton({ category, onPress }: { category: HomeCategory; onPress: () => void }) {
  const radius = (category.clipsImage ? 18.5 : 9.25) * SCALE;
  return (
    <PressScaleStyle
      onPress={() => {
        Haptics.tap();
        onPress();
      }}
      accessibilityLabel={category.title}
      style={{ width: 124, alignItems: 'center', gap: 7 }}
    >
      <View
        style={{
          width: DIAMETER, height: DIAMETER, borderRadius: DIAMETER / 2,
          boxShadow: `0px ${5 * SCALE}px ${2 * radius}px 0px rgba(0,0,0,0.13)`,
        }}
      >
        <View style={{ width: DIAMETER, height: DIAMETER, borderRadius: DIAMETER / 2, overflow: 'hidden' }}>
          <LinearGradient
            colors={category.colors as [string, string, ...string[]]}
            locations={category.locations as [number, number, ...number[]]}
            start={{ x: 0, y: 0 }}
            end={category.horizontal ? { x: 1, y: 0 } : { x: 0, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          {category.clipsImage && <CategoryArtwork category={category} />}
        </View>
        {/* The bank's drawing isn't clipped to its circle: it spills past it (up to 40 out) */}
        {!category.clipsImage && <CategoryArtwork category={category} />}
      </View>
      <T
        size={15}
        line={LABEL_LINE}
        color={hex(0x8c8c8c)}
        align="center"
        numberOfLines={category.labelWidth === undefined ? 1 : undefined}
        style={category.labelWidth !== undefined ? { width: category.labelWidth } : undefined}
      >
        {category.title}
      </T>
    </PressScaleStyle>
  );
}

/**
 * Figma: "iPhone 14 Plus - 262" (node 928:18365) — the Chats home page. Tapping "Investments portfolio" or a chat
 * opens the fund page. Under the app's tabs (the Chats tab) it shows the chats alone: the quick-access circles
 * and their card are left out, and the list starts under the title.
 */
export function ChatsPage({ onOpenFund }: { onOpenFund: () => void }) {
  const { underAppTabs } = useAppShell();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [height, setHeight] = useState(window.height);
  const onLayout = (event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height);

  /**
   * How far up the chats are without the circles over them: "Last week" starts 127 from the top, where the
   * homepage has its first heading
   */
  const lift = underAppTabs ? 482 + GROWTH * 2 - 127 : 0;
  /** The frame's 44 of status bar is the device's own */
  const dy = insets.top - 44;
  // Room below the last chat for the floating nav. Under the app's tabs the advisor's pill is over the bar, and
  // the last chat clears both
  const frameHeight = 1040 + (underAppTabs ? 60 : 0) - lift;

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: hex(0xfcfcfc) }]} onLayout={onLayout}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center' }}>
        <View style={{ width: 390, height: frameHeight + dy, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', left: 0, top: dy, width: 390, height: frameHeight }}>
            <BackgroundBlobs width={390} height={frameHeight} />

            <At x={15} y={63}>
              {/* Figma: Reckless Standard S SemiBold 39 — only Medium is bundled */}
              <T face="reckless" size={39} color={hex(0x212121)} numberOfLines={1} accessibilityRole="header">Chats</T>
            </At>

            {!underAppTabs && (
              <>
                {/* White container behind the quick-access circles (938:19814) */}
                <At
                  x={15}
                  y={125}
                  style={{
                    width: 360, height: 327 + GROWTH * 2, borderRadius: 37, backgroundColor: 'white',
                    boxShadow: '0px 2px 42.5px 0px rgba(0,0,0,0.04)',
                  }}
                />
                {CATEGORIES.map((category) => (
                  <At key={category.id} x={category.center.x - 62} y={category.center.y - DIAMETER / 2}>
                    <CategoryButton category={category} onPress={() => { if (category.opensFund) onOpenFund(); }} />
                  </At>
                ))}
              </>
            )}

            <At x={15} y={482 + GROWTH * 2 - lift}>
              <T face="walsheimMedium" size={23} color="black" numberOfLines={1} accessibilityRole="header">Last week</T>
            </At>

            <At x={15} y={528 + GROWTH * 2 - lift} style={{ gap: 5 }}>
              {CHAT_PREVIEWS.map((chat) => <ChatRow key={chat.id} chat={chat} onPress={onOpenFund} />)}
            </At>
          </View>
        </View>
      </ScrollView>

      {/* Figma has it 114pt above the bottom; pulled 20pt lower */}
      <At x={17} y={height - 94}>
        <HomeNavBar />
      </At>
    </View>
  );
}
