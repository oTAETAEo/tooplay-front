import { Image } from 'expo-image';
import { VideoView, useVideoPlayer, type VideoPlayer } from 'expo-video';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/shared/theme';

import { Icon } from './icon';
import { VideoBadge } from './video-badge';

/** 소리 버튼 동그라미 지름과 아이콘 크기(pt). 인스타그램 피드의 소리 버튼 크기를 따랐다 */
export const MUTE_BUTTON_SIZE = 28;
const MUTE_ICON_SIZE = 16;
/** 소리 버튼과 영상 오른쪽, 아래 끝 사이 */
const MUTE_BUTTON_MARGIN = 12;

/**
 * 네이티브 플레이어의 소리를 바꾼다. 플레이어는 React 상태가 아닌 바깥 객체라 effect에서 바꿔야 하는데,
 * 컴포넌트 안에서 훅이 준 값의 속성을 바로 바꾸면 React Compiler 린트(react-hooks/immutability)가 막는다.
 */
function setPlayerMuted(player: VideoPlayer, muted: boolean) {
  player.muted = muted;
}

type InlineVideoProps = {
  url: string;
  /** 영상 밑에 늘 깔아 두는 그림. 플레이어가 없거나 첫 장면이 나오기 전에 보인다 */
  thumbnailUrl: string | null;
  /** 지금 장이나 바로 앞뒤 장이면 true. 이때만 플레이어를 만들어 미리 받아 둔다 */
  preload: boolean;
  /** 화면에 보이는 지금 장일 때만 true. 그때만 재생한다 */
  active: boolean;
  /** 소리 꺼짐 상태. 화면이 들고 있다가 같은 화면의 다른 영상에도 넘긴다 */
  muted: boolean;
  onToggleMuted: () => void;
  /** 소리 버튼 자리를 바꿀 때 준다(기본은 오른쪽 아래). 다른 버튼과 겹치는 화면에서 쓴다 */
  muteButtonStyle?: StyleProp<ViewStyle>;
};

/**
 * 홈 피드와 글 상세에 끼워 넣는 동영상 한 개(ADR-0013). 인스타그램 피드처럼 보이는 동안 반복 재생하고,
 * 오른쪽 아래 버튼으로 소리를 켜고 끈다. 영상을 누르면 멈추고 다시 누르면 이어서 튼다. 부모 크기를 꽉 채운다.
 *
 * 썸네일은 늘 맨 밑에 그대로 두고, 플레이어만 preload일 때 그 위에 얹는다. 영상 뷰는 첫 장면 전까지 투명해서
 * 썸네일이 비친다. 썸네일을 지웠다 다시 만들면 그림을 다시 읽는 동안 칸 배경이 하얗게 비쳐 깜빡이기 때문이다.
 */
export function InlineVideo({ thumbnailUrl, preload, ...playerProps }: InlineVideoProps) {
  return (
    <View style={StyleSheet.absoluteFill}>
      {thumbnailUrl ? (
        <Image
          testID="inline-video-thumbnail"
          source={{ uri: thumbnailUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
        />
      ) : null}
      {preload ? <InlinePlayer {...playerProps} /> : <VideoBadge />}
    </View>
  );
}

type InlinePlayerProps = Omit<InlineVideoProps, 'thumbnailUrl' | 'preload'>;

/** 플레이어와 영상 뷰, 누르기, 소리 버튼. 이 컴포넌트가 있는 동안만 플레이어가 있다(useVideoPlayer가 빠질 때 해제). */
function InlinePlayer({ url, active, muted, onToggleMuted, muteButtonStyle }: InlinePlayerProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const player = useVideoPlayer(url, (created) => {
    created.loop = true;
    created.muted = muted;
  });
  const [pausedByUser, setPausedByUser] = useState(false);
  const [wasActive, setWasActive] = useState(active);

  // 다른 글(장)로 넘어갔다 돌아오면 사용자가 멈춘 것은 잊고 다시 재생한다(이전 값과 비교해 그리는 중에 바꾼다).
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
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(pausedByUser || !active ? 'common.play' : 'common.pause')}
        onPress={() => setPausedByUser((paused) => !paused)}
        style={StyleSheet.absoluteFill}
      >
        <VideoView
          player={player}
          nativeControls={false}
          contentFit="cover"
          allowsPictureInPicture={false}
          // 멈췄을 때 iOS가 영상 속 글자 인식(Live Text) 버튼을 오른쪽 아래에 띄워 소리 버튼을 가린다
          allowsVideoFrameAnalysis={false}
          // Android에서 cover 뷰가 겹치면 밖으로 삐져나오는 문제가 있어 textureView를 쓴다(expo-video 문서)
          surfaceType="textureView"
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
        {/* 사용자가 멈췄거나 재생하지 않는(미리 받아 둔) 영상은 썸네일처럼 재생 표시를 겹친다 */}
        {!active || pausedByUser ? <VideoBadge /> : null}
      </Pressable>
      {active ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(muted ? 'common.unmute' : 'common.mute')}
          onPress={onToggleMuted}
          hitSlop={MUTE_BUTTON_MARGIN}
          style={[styles.muteButton, { backgroundColor: colors.mediaControl }, muteButtonStyle]}
        >
          <Icon
            name={muted ? 'volumeOff' : 'volumeUp'}
            size={MUTE_ICON_SIZE}
            color={colors.textInverse}
          />
        </Pressable>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  muteButton: {
    position: 'absolute',
    right: MUTE_BUTTON_MARGIN,
    bottom: MUTE_BUTTON_MARGIN,
    width: MUTE_BUTTON_SIZE,
    height: MUTE_BUTTON_SIZE,
    borderRadius: MUTE_BUTTON_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
