import { Image } from 'expo-image';
import { VideoView, useVideoPlayer, type VideoPlayer } from 'expo-video';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/shared/theme';
import { Icon } from '@/shared/ui';

import type { ShokPostMedia } from '../types';

/** 멈췄을 때 가운데에 보이는 재생 표시 크기 */
const PAUSED_ICON_SIZE = 64;

type ShokVideoProps = {
  media: ShokPostMedia;
  /** 지금 보이는 글의 지금 장이고 쇽 탭이 보일 때만 true. 그때만 재생한다 */
  active: boolean;
  muted: boolean;
};

/**
 * 쇽 동영상 한 개. 화면을 꽉 채우고 반복 재생한다. 누르면 멈추고 다시 누르면 이어서 튼다.
 * 플레이어는 이 컴포넌트가 화면에 있는 동안만 있다(useVideoPlayer가 빠질 때 해제한다).
 * 첫 장면이 그려지기 전까지는 썸네일을 덮어 검은 화면이 보이지 않게 한다.
 */
export function ShokVideo({ media, active, muted }: ShokVideoProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const player = useVideoPlayer(media.url, (created) => {
    created.loop = true;
    created.muted = muted;
  });
  const [pausedByUser, setPausedByUser] = useState(false);
  const [firstFrameShown, setFirstFrameShown] = useState(false);
  const [wasActive, setWasActive] = useState(active);

  // 다른 글로 넘어갔다 돌아오면 사용자가 멈춘 것은 잊고 다시 재생한다(이전 값과 비교해 그리는 중에 바꾼다).
  if (wasActive !== active) {
    setWasActive(active);
    if (!active) setPausedByUser(false);
  }

  useEffect(() => {
    setPlayerMuted(player, muted);
  }, [player, muted]);

  useEffect(() => {
    if (active && !pausedByUser) player.play();
    else player.pause();
  }, [player, active, pausedByUser]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(pausedByUser ? 'shok.play' : 'shok.pause')}
      onPress={() => setPausedByUser((paused) => !paused)}
      style={StyleSheet.absoluteFill}
    >
      <VideoView
        player={player}
        nativeControls={false}
        contentFit="cover"
        allowsPictureInPicture={false}
        // Android에서 cover 뷰가 겹치면 밖으로 삐져나오는 문제가 있어 textureView를 쓴다(expo-video 문서)
        surfaceType="textureView"
        onFirstFrameRender={() => setFirstFrameShown(true)}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />
      {!firstFrameShown && media.thumbnailUrl ? (
        <Image
          source={{ uri: media.thumbnailUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
      ) : null}
      {pausedByUser ? (
        <View style={styles.paused} pointerEvents="none">
          <Icon name="playArrowFill" size={PAUSED_ICON_SIZE} color={colors.textInverse} />
        </View>
      ) : null}
    </Pressable>
  );
}

/**
 * 플레이어 소리를 켜고 끈다. expo-video는 속성에 값을 넣어 바꾸는데, React Compiler 린트는 훅이 돌려준 값을
 * 컴포넌트 안에서 바꾸는 것을 막아서 함수로 뺐다.
 */
function setPlayerMuted(player: VideoPlayer, muted: boolean) {
  player.muted = muted;
}

const styles = StyleSheet.create({
  paused: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
