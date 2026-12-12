import { LinearGradient } from 'expo-linear-gradient';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import type { ShokPost } from '../types';
import { ShokActions } from './shok-actions';
import { ShokAuthor } from './shok-author';
import { ShokMedia } from './shok-media';

/** 시안(shok-mockup.png, 2.5배) 아래 글자 왼쪽 여백 60px ÷ 2.5 */
const TEXT_LEFT = 24;
/** 시안 오른쪽 버튼, 팔로우 버튼의 오른쪽 여백 41px ÷ 2.5 */
const RIGHT = 16;
/** 기록 줄(백엔드에 값이 없어 숨김) 대신 본문 아래를 비우는 높이 */
const BOTTOM = 24;
/** 글자가 읽히도록 아래에서부터 까는 그라데이션 높이(아이템 높이 비율) */
const SCRIM_RATIO = 0.5;

type ShokItemProps = {
  post: ShokPost;
  width: number;
  height: number;
  active: boolean;
  preload: boolean;
  muted: boolean;
  canFollow: boolean;
  /** 미디어가 여러 장일 때 장 위치 점의 위쪽 위치 */
  dotsTop: number;
  onToggleLike: (postId: number, liked: boolean) => void;
  onToggleFollow: (userId: number, following: boolean) => void;
  onOpen: (postId: number) => void;
};

/**
 * 쇽 글 한 장(docs/superpowers/specs/2026-12-12-shok-feed-design.md의 배치 스케치).
 * 미디어를 꽉 채우고 아래에 작성자와 글, 오른쪽에 버튼을 겹친다.
 */
export const ShokItem = memo(function ShokItem({
  post,
  width,
  height,
  active,
  preload,
  muted,
  canFollow,
  dotsTop,
  onToggleLike,
  onToggleFollow,
  onOpen,
}: ShokItemProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const title = post.activity?.title;
  const body = post.activity?.body;
  const inverse = { color: colors.textInverse };

  return (
    <View
      testID="shok-item"
      style={{ width, height, backgroundColor: colors.mediaBackground, overflow: 'hidden' }}
    >
      <ShokMedia
        media={post.media}
        width={width}
        height={height}
        active={active}
        preload={preload}
        muted={muted}
        dotsTop={dotsTop}
      />
      <LinearGradient
        colors={[colors.mediaScrimClear, colors.mediaScrim]}
        style={[styles.scrim, { height: height * SCRIM_RATIO }]}
        pointerEvents="none"
      />
      <View style={styles.overlay} pointerEvents="box-none">
        <View style={styles.actions} pointerEvents="box-none">
          <ShokActions post={post} onToggleLike={onToggleLike} />
        </View>
        <View style={styles.info} pointerEvents="box-none">
          <ShokAuthor post={post} canFollow={canFollow} onToggleFollow={onToggleFollow} />
          {title || body ? (
            <Pressable
              accessibilityRole="button"
              accessibilityHint={t('shok.openPost')}
              onPress={() => onOpen(post.id)}
              style={styles.texts}
            >
              {title ? (
                <AppText variant="xl" numberOfLines={1} style={inverse}>
                  {title}
                </AppText>
              ) : null}
              {body ? (
                <AppText variant="s" numberOfLines={2} style={inverse}>
                  {body}
                </AppText>
              ) : null}
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  overlay: { position: 'absolute', left: 0, right: 0, bottom: BOTTOM, gap: 24 },
  actions: { alignItems: 'flex-end', paddingRight: RIGHT },
  info: { paddingLeft: TEXT_LEFT, paddingRight: RIGHT, gap: 10 },
  texts: { gap: 4 },
});
