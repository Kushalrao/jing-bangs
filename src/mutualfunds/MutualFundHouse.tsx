import React from 'react';
import { Pressable, View } from 'react-native';

import { ColorScale, DsText, GapText, Haptics, ImageName, RadiusTokens, SpacingScale } from '../ds';
import { DsSurface, FundHouseLogo } from './parts';

/**
 * The fund house's card at the foot of a fund's page (Figma `sub7vIn6sMBlHb4SIWHyek` node 286:10328), 474 tall:
 * the house's logo, its name on two lines, when it was incorporated, three facts (what it manages, its phone and
 * its address) and two outlined pills, "View fund" and "Fund obkective", as the frame writes them. (iOS
 * `MutualFundHouse.swift`.)
 *
 * The logo and the name are the house of the fund whose page it is. The app has nothing else on a house, so the
 * date and the three facts are the frame's own (Mahindra Manulife's, as written) for every house: samples. The
 * pills do nothing yet: no frame draws what they open.
 */
export function FundHouseCard({ house, logo }: {
  /** The house's name without "Mutual Fund": "Kotak Mahindra" */
  house: string;
  /** The house's logo */
  logo?: ImageName;
}) {
  return (
    <DsSurface fill={ColorScale.surfaceWidget} radius={RadiusTokens.radius23}>
      {/* Gap: 20.5 over the logo and 24.6 under the pills, no spacing tokens */}
      <View style={{ alignItems: 'center', paddingTop: 20.5, paddingBottom: 24.6 }}>
        {/* 286:10331: the logo on its tile, 51 across */}
        <FundHouseLogo name={logo} side={51} house={house} />
        {/* 286:10329, 251 across. Gap: Reckless Medium 35/39 has no text style (H2 is Regular 35/51).
            Gap: 12.5 under the logo, no spacing token */}
        <GapText
          family="reckless" medium size={35} lineHeight={39} color={ColorScale.contentPrimary} align="center"
          accessibilityRole="header" style={{ width: 251 + 2, marginTop: 12.5 }}
        >
          {house}
        </GapText>
        {/* 286:10330. Gap: P4 on the 21 pt line this file gives it (the token's line is 23).
            Gap: 11 under the name, no spacing token */}
        <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentTertiary} numberOfLines={1} style={{ marginTop: 11 }}>
          Date of incorporation: 5 Aug 1994
        </GapText>
        {/* Gap: the facts are 50 apart, 21 under each; their names start 49 in; 24 under the date; no spacing tokens */}
        <View style={{ alignSelf: 'stretch', gap: 21, paddingLeft: 49, marginTop: 24 }}>
          <Fact name="Total AUM"><Figure>Rs51,91,100 Cr</Figure></Fact>
          <Fact name="Phone"><Figure>022-61152100</Figure></Fact>
          <Fact name="Address">
            {/* 286:10346, 176 across, as written. Gap: P4 on the 21 pt line this file gives it */}
            <GapText family="walsheim" size={15} lineHeight={21} color={ColorScale.contentTertiary} style={{ width: 176 + 2 }}>
              The capital Building, Behind ICICI Bank, G Bloack
            </GapText>
          </Fact>
        </View>
        {/* 286:10334: the two pills share the row, 17 apart.
            Gap: 17 between the pills, 27 from the card's edges and 22 under the address; no spacing tokens */}
        <View style={{ alignSelf: 'stretch', flexDirection: 'row', gap: 17, paddingHorizontal: 27, marginTop: 22 }}>
          <Pill title="View fund" />
          <Pill title="Fund obkective" />
        </View>
      </View>
    </DsSurface>
  );
}

/** 286:10341: a fact's name, in a column 125 across, and what it is after it */
function Fact({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <View accessible style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
      {/* Gap: P2 on the 27 pt line this file gives it (the token's line is 29) */}
      <GapText family="walsheim" size={19} lineHeight={27} color={ColorScale.contentTertiary} numberOfLines={1} style={{ width: 125 }}>
        {name}
      </GapText>
      {children}
    </View>
  );
}

/** 286:10344. Gap: Rg 21/29 has no text style */
function Figure({ children }: { children: string }) {
  return <GapText family="walsheim" size={21} lineHeight={29} color={ColorScale.contentPrimary} numberOfLines={1}>{children}</GapText>;
}

/**
 * 541:11062, 541:11065 (286:10335 before them, which had a chevron after the words): an outlined pill 46.4 tall
 * with its words in the middle. The two share the row evenly.
 * Gap: the frame gives the outline a shadow, which a 0.7 pt line with nothing inside it does not show.
 */
function Pill({ title }: { title: string }) {
  return (
    <Pressable
      onPress={() => Haptics.tap()}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={{ flex: 1 }}
    >
      <DsSurface radius="capsule" border={ColorScale.borderStrong} shadowed={null}>
        <View style={{ height: 46.4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SpacingScale.spaceMdLg }}>
          <DsText variant="h6" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{title}</DsText>
        </View>
      </DsSurface>
    </Pressable>
  );
}
