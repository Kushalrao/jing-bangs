import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppUser, BorderTokens, ColorScale, DsText, Haptics, Img, RadiusTokens, SpacingScale } from '../ds';
import { dsShadow } from '../mutualfunds/parts';
import { useAppShell } from './AppShell';

// iOS `ProfileButton` and `ProfilePage` in `AppTabs.swift`.

/**
 * The way to the profile, at the homepage's top trailing corner: a white round with the first letter of who the
 * app is talking to, since there is no picture of them. 41 across, its tap target 44.
 */
export function ProfileButton() {
  const { openProfile } = useAppShell();
  return (
    <Pressable
      onPress={() => {
        Haptics.tap();
        openProfile();
      }}
      accessibilityRole="button"
      accessibilityLabel="Profile"
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
    >
      <View style={[{ width: 41, height: 41, borderRadius: 20.5, backgroundColor: ColorScale.surfaceWidget, alignItems: 'center', justifyContent: 'center' }, dsShadow('shadow1')]}>
        <DsText variant="h6">{AppUser.name.slice(0, 1)}</DsText>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 20.5, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]} />
      </View>
    </Pressable>
  );
}

/**
 * The chat window's back button (`ChatHeader`): its drawing carries its own soft shadow, 237.3 around the 45,
 * with the round 3.7 above the drawing's middle. 45 × 57 to tap.
 */
export function ChatBackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        Haptics.tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel="Back"
      style={{ width: 45, height: 57, alignItems: 'center', justifyContent: 'center', overflow: 'visible' }}
    >
      <Img
        name="ChatBack"
        width={237.302}
        height={237.302}
        style={{ position: 'absolute', left: (45 - 237.302) / 2, top: (57 - 237.302) / 2 + 3.698 }}
      />
    </Pressable>
  );
}

/** The profile, which no frame draws yet: a back button, its name, and who the app is talking to */
export function ProfilePage({ onBack }: { onBack: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: ColorScale.surfaceBase, paddingTop: insets.top }}>
      <View style={{ height: 63, justifyContent: 'center', paddingLeft: SpacingScale.spaceMdLg }}>
        <ChatBackButton onPress={onBack} />
      </View>
      <View style={{ paddingHorizontal: SpacingScale.spaceLg, paddingTop: SpacingScale.spaceMd, gap: SpacingScale.space3xl }}>
        <DsText variant="h2" accessibilityRole="header">Profile</DsText>
        <View style={{ borderRadius: RadiusTokens.radius23, backgroundColor: ColorScale.surfaceWidget }}>
          <View style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius23 }, dsShadow('shadow1')]} pointerEvents="none" />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: SpacingScale.spaceMdLg, padding: SpacingScale.spaceLg }}>
            <View
              importantForAccessibility="no-hide-descendants"
              style={{ width: 51, height: 51, borderRadius: 25.5, backgroundColor: ColorScale.surfaceSunken2, alignItems: 'center', justifyContent: 'center' }}
            >
              <DsText variant="h5">{AppUser.name.slice(0, 1)}</DsText>
            </View>
            <DsText variant="h5">{AppUser.name}</DsText>
          </View>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: RadiusTokens.radius23, borderWidth: BorderTokens.hairline, borderColor: ColorScale.borderSubtle }]} />
        </View>
      </View>
    </View>
  );
}
