import React from 'react';
import { View } from 'react-native';

import { AppUser, At, ColorScale, hex, Img } from '../../ds';
import { Shimmering } from './effects';
import { ownLine, T } from './type';

/** "Data from Morningstar" (286:16524): the wordmark and a grey line, wherever data's being fetched or shown */
export function MorningstarMark() {
  return (
    <View
      accessible
      accessibilityLabel="Data from Morningstar"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 3, height: 15 }}
    >
      <Img name="MorningstarMark" width={46} height={13} />
      <T size={12} color="rgba(0,0,0,0.35)">Data from Morningstar</T>
    </View>
  );
}

export const ReportPreparingCardSize = { width: 295, height: 301 };

export type ReportPreparingCardProps = {
  title: string;
  subject: string;
  /** It's done: "Ready", and still */
  ready?: boolean;
};

/**
 * A report on its way (1027:11737), 295 × 301: the looker-out over its title and the line it opens with, and at
 * the foot "Preparing" and what it's on, a band of light crossing the word while the work goes on
 */
export function ReportPreparingCard({ title, subject, ready = false }: ReportPreparingCardProps) {
  // 15pt on 21pt lines; half of what that adds to a line is taken back off the top, where iOS adds none
  const spare = (21 - ownLine('walsheim', 15)) / 2;
  return (
    <View
      accessible
      style={{
        width: ReportPreparingCardSize.width, height: ReportPreparingCardSize.height, borderRadius: 29,
        backgroundColor: '#FFFFFF', overflow: 'hidden',
      }}
    >
      {/* 1027:11740: the picture, 186 × 149 in a 285 × 145 box, a little up and left of its middle */}
      <At
        x={5}
        y={5}
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        style={{ width: 285, height: 145, borderRadius: 22, backgroundColor: hex(0xf2f2f2), overflow: 'hidden' }}
      >
        {/* The picture's own ground is a shade lighter than the box; darkened onto it, so no edge shows */}
        <View style={{ position: 'absolute', left: (285 - 186) / 2 - 4.5, top: (145 - 149) / 2 - 7.5, mixBlendMode: 'darken' }}>
          <Img name="ReportPreparingArt" width={186} height={149} />
        </View>
      </At>

      {/* A longer topic than the frame's is set a little smaller to stay on its line */}
      <At x={15} y={167} style={{ width: 265, height: 31, justifyContent: 'center' }}>
        <T face="reckless" size={23} color={ColorScale.contentPrimary} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {title}
        </T>
      </At>

      <At x={15} y={201 - spare} style={{ width: 265 + 2 }}>
        <T size={15} line={21} color="rgba(0,0,0,0.7)">
          {`${AppUser.name}, For the next few weeks the number`}
        </T>
      </At>

      <At x={15} y={256} style={{ width: 265, height: 1, backgroundColor: hex(0xdfdcda) }} />

      <At x={15} y={266} style={{ width: 265, height: 19, flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <Shimmering active={!ready}>
          <T size={13} color={ColorScale.contentSecondary}>{ready ? 'Ready' : 'Preparing'}</T>
        </Shimmering>
        <T size={13} color={ColorScale.contentDisabled} numberOfLines={1} style={{ flexShrink: 1 }}>
          {subject}
        </T>
      </At>

      <View
        pointerEvents="none"
        style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: 29, borderWidth: 2, borderColor: 'rgba(0,0,0,0.03)' }}
      />
    </View>
  );
}
