import React, { createContext, useContext } from 'react';
import { Image, StyleProp, View, ViewStyle } from 'react-native';

import { images, type ImageName } from '../assets/images';

const AdvisorPictured = createContext(false);

/**
 * The advisor is shown by her picture, as in the onboardings, where the app has the agent's face (iOS
 * `\.advisorPictured`). The onboardings wrap themselves in this.
 */
export function AdvisorPicturedProvider({ children }: { children: React.ReactNode }) {
  return <AdvisorPictured.Provider value>{children}</AdvisorPictured.Provider>;
}

export type AgentFaceProps = {
  /** Her picture as it was here, an image set's name: what the onboardings still have */
  picture: ImageName;
  /**
   * How much of the picture's drawing is the face itself: less than 1 where her round is drawn with a ring round
   * it, so the agent's face is the size her round was
   */
  face?: number;
  /** Her picture was cut to a round here */
  round?: boolean;
  /** The frame it fills, as her picture did; left out, the picture's own size */
  width?: number;
  height?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * The agent's face wherever the app showed the advisor's picture small: the peach face in profile the black field
 * over the tabs has (`AppAgentIcon`, Figma `rN4tByoQwh7z7cbpkByZjC` node 51:5058), which the owner asked for
 * everywhere in her picture's place. It fills the frame it is given, as her picture did. (iOS `AgentFace.swift`.)
 *
 * The onboardings are about meeting her and are built round her portrait, so they keep her picture: under
 * `AdvisorPicturedProvider` this draws the picture as it was.
 */
export function AgentFace({ picture, face = 1, round = false, width, height, style }: AgentFaceProps) {
  const pictured = useContext(AdvisorPictured);
  const asset = images[picture];
  const wide = width ?? asset.width;
  const tall = height ?? asset.height;
  if (pictured) {
    return (
      <Image
        source={asset.source}
        fadeDuration={0}
        style={[{ width: wide, height: tall }, round ? { borderRadius: Math.min(wide, tall) / 2 } : null, style as never]}
      />
    );
  }
  return (
    <View style={[{ width: wide, height: tall }, style]}>
      <Image
        source={images.AppAgentIcon.source}
        fadeDuration={0}
        style={{ width: wide, height: tall, transform: [{ scale: face }] }}
      />
    </View>
  );
}
