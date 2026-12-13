import { LinearGradient } from 'expo-linear-gradient';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { getMediaSheetTop, mediaShrink } from '@/shared/lib/media-sheet';
import { useTheme } from '@/shared/theme';
import { AppText, WorkoutStats } from '@/shared/ui';
import { TabSwipeArea } from '@/shared/ui/tab-pager-swipe';

import type { ShokPost } from '../types';
import { ShokActions } from './shok-actions';
import { ShokAuthor } from './shok-author';
import { ShokMedia } from './shok-media';

/** 아래 글자 왼쪽 여백. 시안(60px ÷ 2.5 = 24)보다 화면 왼쪽에 붙였다(사용자 결정, 2026-12-12) */
export const TEXT_LEFT = 12;
/** 시안 오른쪽 버튼, 팔로우 버튼의 오른쪽 여백 41px ÷ 2.5 */
export const RIGHT = 16;
/** 본문(과 기록 줄) 아래 여백 */
export const BOTTOM = 24;
/** 오른쪽 버튼 줄과 아래 글자 묶음 사이 */
export const OVERLAY_GAP = 24;
/** 작성자 줄, 제목·본문, 기록 줄 사이 */
export const INFO_GAP = 10;
/** 제목과 본문 사이 */
export const TEXT_GAP = 4;
/** 글자가 읽히도록 아래에서부터 까는 그라데이션 높이(아이템 높이 비율) */
export const SCRIM_RATIO = 0.5;

type ShokItemProps = {
  post: ShokPost;
  width: number;
  height: number;
  active: boolean;
  preload: boolean;
  canFollow: boolean;
  /** 미디어가 여러 장일 때 장 위치 점의 위쪽 위치 */
  dotsTop: number;
  /** 상태 표시줄 높이. 댓글 시트가 올라오면 미디어가 그 아래로 줄어든다 */
  topInset: number;
  onToggleLike: (postId: number, liked: boolean) => void;
  onToggleFollow: (userId: number, following: boolean) => void;
  onOpen: (postId: number) => void;
  /** 작성자(사진, 닉네임)를 누르면 그 회원 id로 부른다. 작성자를 모르면 누를 수 없다 */
  onAuthorPress?: (userId: number) => void;
  /**
   * 아래 글자와 버튼을 더 올릴 높이. 쇽 탭은 아래에 탭 바가 있어 0이고, 탭 바 없이 화면 끝까지 그리는
   * 이어 보기는 아래 안전 영역(홈 막대, 둥근 모서리)만큼 올린다
   */
  bottomInset?: number;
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
  canFollow,
  dotsTop,
  topInset,
  onToggleLike,
  onToggleFollow,
  onOpen,
  onAuthorPress,
  bottomInset = 0,
}: ShokItemProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const title = post.activity?.title;
  const body = post.activity?.body;
  const onMedia = { color: colors.mediaText };
  const authorId = post.author?.userId;

  // 댓글 시트가 올라오면 인스타그램 릴스처럼 미디어를 시트 위 공간에 맞게 줄이고, 그 위의 버튼과 글자는 숨긴다.
  // 시트를 끄는 동안 매 프레임 바뀌므로 화면 배치를 다시 하지 않고 transform만 바꾼다(shared/lib/media-sheet)
  const sheetTop = getMediaSheetTop();
  const frameStyle = useAnimatedStyle(() => {
    const { scale, translateY, borderRadius } = mediaShrink({
      sheetTop: sheetTop.value,
      topInset,
      height,
    });
    return { transform: [{ translateY }, { scale }], borderRadius };
  });
  const overlayStyle = useAnimatedStyle(() => ({
    opacity: mediaShrink({ sheetTop: sheetTop.value, topInset, height }).overlayOpacity,
  }));

  return (
    <View
      testID="shok-item"
      style={{ width, height, backgroundColor: colors.mediaBackground, overflow: 'hidden' }}
    >
      <Animated.View
        testID="shok-media-frame"
        style={[{ width, height }, styles.frame, frameStyle]}
      >
        <ShokMedia
          media={post.media}
          width={width}
          height={height}
          active={active}
          preload={preload}
          dotsTop={dotsTop}
        />
      </Animated.View>
      <Animated.View
        testID="shok-overlay"
        style={[StyleSheet.absoluteFill, overlayStyle]}
        pointerEvents="box-none"
      >
        <LinearGradient
          colors={[colors.mediaScrimClear, colors.mediaScrim]}
          style={[styles.scrim, { height: height * SCRIM_RATIO }]}
          pointerEvents="none"
        />
        <View
          testID="shok-item-overlay"
          style={[styles.overlay, { bottom: BOTTOM + bottomInset }]}
          pointerEvents="box-none"
        >
          <View style={styles.actions} pointerEvents="box-none">
            <ShokActions post={post} onToggleLike={onToggleLike} />
          </View>
          <View style={styles.info} pointerEvents="box-none">
            {/* 작성자 줄을 옆으로 끌면 밑에 깔린 사진 대신 아래 탭이 넘어간다(홈 글의 작성자 줄과 같다, ADR-0015).
                이어 보기처럼 탭 위에 쌓은 화면에서는 아무 일도 하지 않는다 */}
            <TabSwipeArea testID="shok-author-swipe">
              <ShokAuthor
                post={post}
                canFollow={canFollow}
                onToggleFollow={onToggleFollow}
                onAuthorPress={
                  authorId != null && onAuthorPress ? () => onAuthorPress(authorId) : undefined
                }
              />
            </TabSwipeArea>
            {title || body ? (
              <Pressable
                accessibilityRole="button"
                accessibilityHint={t('shok.openPost')}
                onPress={() => onOpen(post.id)}
                style={styles.texts}
              >
                {title ? (
                  <AppText variant="m" numberOfLines={1} style={onMedia}>
                    {title}
                  </AppText>
                ) : null}
                {body ? (
                  <AppText variant="s" numberOfLines={2} style={onMedia}>
                    {body}
                  </AppText>
                ) : null}
              </Pressable>
            ) : null}
            {/* 홈 피드와 같은 운동 기록 줄. 사진·영상 위라 흰 글자로 쓴다 */}
            <WorkoutStats
              stats={post.stats}
              deviceName={post.dataSource?.deviceName}
              onPress={() => onOpen(post.id)}
              accessibilityHint={t('shok.openPost')}
              appearance="media"
            />
          </View>
        </View>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  // 줄어들 때 둥근 모서리 밖으로 미디어가 삐져나오지 않게 자른다
  frame: { overflow: 'hidden' },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  overlay: { position: 'absolute', left: 0, right: 0, gap: OVERLAY_GAP },
  actions: { alignItems: 'flex-end', paddingRight: RIGHT },
  info: { paddingLeft: TEXT_LEFT, paddingRight: RIGHT, gap: INFO_GAP },
  texts: { gap: TEXT_GAP },
});
