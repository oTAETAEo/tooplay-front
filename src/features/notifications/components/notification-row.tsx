import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';

import { formatRelativeTime } from '@/shared/lib/date';
import { fontFamily, radius, useTheme } from '@/shared/theme';
import { AppText, Icon } from '@/shared/ui';

import type { NotificationView } from '../presentation';
import type { AppNotification } from '../types';
import { NotificationAvatar } from './notification-avatar';

/** 오른쪽 글 썸네일 한 변. 인스타그램 캡처(3배, 폭 924px)에서 약 120px을 360pt 폭으로 옮긴 값 */
const THUMBNAIL_SIZE = 44;
/**
 * 문장 글자 크기. 인스타그램 알림 캡처(폭 428pt 기기)에서 잰 글자 높이에 맞춘 값.
 * 영문 x높이 6.5pt(SF 12pt)와 한글 높이 10.3pt에, Pretendard 12pt(x높이 6.4pt, 한글 10.7pt)가 가장 가깝다.
 * 굵기도 인스타그램처럼 문장은 Regular, 닉네임은 SemiBold, 시간은 같은 크기의 보조 글자로 둔다.
 */
const MESSAGE_FONT_SIZE = 12;
/** 휴지통 버튼. 인스타그램 밀기 캡처(3배 원본)에서 132px 정사각형(44pt), 모서리 약 12pt */
const DELETE_BUTTON_SIZE = 44;
/** 줄과 휴지통 사이, 휴지통과 화면 오른쪽 끝 사이. 같은 캡처에서 48px(16pt) */
const DELETE_GAP = 16;
/** 밀었을 때 나오는 영역 폭 */
const ACTION_WIDTH = DELETE_GAP + DELETE_BUTTON_SIZE + DELETE_GAP;
/** 휴지통 아이콘. 캡처의 휴지통 그림 높이 22pt에 맞춘 크기(Material 아이콘은 24칸 중 18칸을 쓴다) */
const DELETE_ICON_SIZE = 28;
/** 밀고 있는 줄은 오른쪽 모서리가 둥근 카드로 보인다. 같은 캡처에서 약 45px(15pt) */
const SWIPING_CARD_RADIUS = 15;
/** 문장 줄 수 제한. 인스타그램처럼 길면 셋째 줄에서 자른다 */
const MAX_LINES = 3;

type NotificationRowProps = {
  item: AppNotification;
  view: NotificationView;
  /** 화면을 열었을 때 안 읽은 알림이었는지. 옅은 바탕으로 강조한다 */
  highlighted: boolean;
  /** 누를 곳이 있을 때만 넘긴다 */
  onPress?: () => void;
  onDelete: () => void;
};

/** 알림 한 줄: 사진(종류 표시), 문장과 상대 시간, 글 썸네일. 왼쪽으로 밀면 삭제 */
export function NotificationRow({
  item,
  view,
  highlighted,
  onPress,
  onDelete,
}: NotificationRowProps) {
  const { t } = useTranslation();
  const { colors, spacing, layout } = useTheme();
  const swipeRef = useRef<SwipeableMethods>(null);
  // 미는 동안과 열려 있는 동안은 줄을 카드로 보인다(인스타그램처럼)
  const [swiping, setSwiping] = useState(false);
  const time = formatRelativeTime(item.createdAt);
  // 스크린 리더는 굵게 표시 없이 읽는다
  const message =
    view.serverMessage ?? t(view.messageKey, { name: view.name }).replace(/<\/?b>/g, '');

  const remove = () => {
    swipeRef.current?.close();
    onDelete();
  };

  return (
    <ReanimatedSwipeable
      ref={swipeRef}
      friction={2}
      rightThreshold={ACTION_WIDTH / 2}
      overshootRight={false}
      onSwipeableOpenStartDrag={() => setSwiping(true)}
      onSwipeableWillOpen={() => setSwiping(true)}
      onSwipeableClose={() => setSwiping(false)}
      renderRightActions={() => (
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('notifications.delete')}
            onPress={remove}
            style={({ pressed }) => [
              styles.deleteButton,
              { backgroundColor: colors.swipeDelete, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Icon name="delete" size={DELETE_ICON_SIZE} color={colors.onPrimary} />
          </Pressable>
        </View>
      )}
    >
      <Pressable
        testID={`notification-row-${item.id}`}
        accessible
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={t('notifications.rowLabel', { message, time })}
        accessibilityActions={[{ name: 'delete', label: t('notifications.delete') }]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'delete') onDelete();
        }}
        disabled={!onPress}
        onPress={onPress}
        style={({ pressed }) => [
          styles.row,
          {
            paddingHorizontal: layout.screenMargin,
            paddingVertical: spacing.sm,
            gap: spacing.md,
            backgroundColor: swiping
              ? colors.surfaceSubtle
              : highlighted
                ? colors.notificationUnread
                : colors.surface,
            borderTopRightRadius: swiping ? SWIPING_CARD_RADIUS : 0,
            borderBottomRightRadius: swiping ? SWIPING_CARD_RADIUS : 0,
            opacity: pressed ? 0.6 : 1,
          },
        ]}
      >
        {/* 강조 표시(테스트와 확인용). absolute로 두어 줄의 gap 한 칸을 차지하지 않게 한다 */}
        {highlighted ? (
          <View
            testID={`notification-unread-${item.id}`}
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <NotificationAvatar kind={view.kind} uri={view.avatarUri} />
        <AppText numberOfLines={MAX_LINES} style={[styles.text, styles.message]}>
          {view.serverMessage ?? (
            <Trans
              i18nKey={view.messageKey}
              values={{ name: view.name }}
              components={{
                b: <AppText style={[styles.message, { fontFamily: fontFamily.semiBold }]} />,
              }}
            />
          )}
          <AppText tone="secondary" style={styles.message}>
            {t('notifications.timeSuffix', { time })}
          </AppText>
        </AppText>
        {view.thumbnailUri ? (
          <Image
            source={{ uri: view.thumbnailUri }}
            style={[styles.thumbnail, { backgroundColor: colors.surfaceSubtle }]}
            contentFit="cover"
          />
        ) : null}
      </Pressable>
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1 },
  thumbnail: { width: THUMBNAIL_SIZE, height: THUMBNAIL_SIZE, borderRadius: radius.sm / 2 },
  message: {
    fontFamily: fontFamily.regular,
    fontSize: MESSAGE_FONT_SIZE,
    letterSpacing: MESSAGE_FONT_SIZE * -0.02,
  },
  actions: {
    width: ACTION_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButton: {
    width: DELETE_BUTTON_SIZE,
    height: DELETE_BUTTON_SIZE,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
