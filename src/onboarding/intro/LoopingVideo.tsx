import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';

/** The film that fills the card's media area, and the same film on black, for the black version */
export const IntroVideos = {
  watch_movement: require('../../../assets/video/watch_movement.mp4') as number,
  watch_movement_black: require('../../../assets/video/watch_movement_black.mp4') as number,
};

/** A muted, endlessly looping video from the app bundle, filling its frame. */
export function LoopingVideo({ name, style }: { name: keyof typeof IntroVideos; style?: StyleProp<ViewStyle> }) {
  const player = useVideoPlayer(IntroVideos[name], (made) => {
    made.loop = true;
    made.muted = true;
    // Plays alongside whatever else is playing and never takes over audio
    made.audioMixingMode = 'mixWithOthers';
    made.play();
  });
  return <VideoView player={player} contentFit="cover" nativeControls={false} pointerEvents="none" style={style} />;
}
