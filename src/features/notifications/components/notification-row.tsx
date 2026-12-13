import { Image } from 'expo-image';
import { useRef } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';

import { formatRelativeTime } from '@/shared/lib/date';
import { fontFamily, radius, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import type { NotificationView } from '../presentation';
import type { AppNotification } from '../types';
import { NotificationAvatar } from './notification-avatar';

/** 오른쪽 글 썸네일 한 변. 인스타그램 캡처(3배, 폭 924px)에서 약 120px을 360pt 폭으로 옮긴 값 */
const THUMBNAIL_SIZE = 44;
/** 밀었을 때 나오는 삭제 버튼 폭 */
const DELETE_WIDTH = 80;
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
      rightThreshold={DELETE_WIDTH / 2}
      overshootRight={false}
      renderRightActions={() => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('notifications.delete')}
          onPress={remove}
          style={[styles.delete, { backgroundColor: colors.danger }]}
        >
          <AppText variant="s" style={{ color: colors.onPrimary, fontFamily: fontFamily.semiBold }}>
            {t('notifications.delete')}
          </AppText>
        </Pressable>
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
            backgroundColor: highlighted ? colors.notificationUnread : colors.surface,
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
        <AppText variant="s" numberOfLines={MAX_LINES} style={styles.text}>
          {view.serverMessage ?? (
            <Trans
              i18nKey={view.messageKey}
              values={{ name: view.name }}
              components={{
                b: <AppText variant="s" style={{ fontFamily: fontFamily.semiBold }} />,
              }}
            />
          )}
          <AppText variant="s" tone="secondary">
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
  delete: { width: DELETE_WIDTH, alignItems: 'center', justifyContent: 'center' },
});
