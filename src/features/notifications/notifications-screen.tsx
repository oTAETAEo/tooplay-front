import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { notificationKeys } from '@/shared/api/notifications';
import { getErrorMessage } from '@/shared/i18n';
import { openPostComments, useOpenPost } from '@/shared/lib/post-routes';
import { openProfile } from '@/shared/lib/profile-routes';
import { uniqueById } from '@/shared/lib/unique';
import { fontFamily, useTheme } from '@/shared/theme';
import { AppText, EmptyView, ErrorView, Icon, LoadingView, useToast } from '@/shared/ui';

import { NotificationRow } from './components/notification-row';
import {
  groupNotifications,
  toNotificationView,
  type NotificationSectionKey,
  type NotificationTarget,
} from './presentation';
import { useDeleteNotification, useNotificationList, useReadAllNotifications } from './queries';
import type { AppNotification } from './types';

/** 위쪽 머리 높이(팔로우 목록 머리와 같다) */
const HEADER_HEIGHT = 52;
const BACK_ICON_SIZE = 28;
/**
 * 제목 글자 크기. 인스타그램 알림 캡처(폭 428pt 기기)의 굵은 제목 x높이 12.0pt에 맞춘 값
 * (Pretendard Bold 22pt의 x높이 11.7pt). typography.xl(24)과 같은 굵기로 크기만 줄인다.
 */
const TITLE_FONT_SIZE = 22;

type NotificationsScreenProps = {
  /** 댓글 알림은 내 글의 댓글 시트를 연다. 시트가 내 글인지(삭제 권한) 이 값으로 안다 */
  myUserId: number | null;
  onBack: () => void;
};

/**
 * 홈 종으로 여는 알림 화면(ADR-0014). 인스타그램 알림 화면처럼 오늘 / 이번 주 / 이번 달 / 이전 활동으로 나눈다.
 * 연 뒤 받은 목록에서 안 읽은 줄을 기억해 옅게 강조하고, 서버에는 모두 읽음을 보낸다.
 */
export function NotificationsScreen({ myUserId, onBack }: NotificationsScreenProps) {
  const { t } = useTranslation();
  const { colors, layout, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const openPost = useOpenPost();
  const queryClient = useQueryClient();
  const list = useNotificationList();
  const { mutate: markAllRead } = useReadAllNotifications();
  const remove = useDeleteNotification({ onError: (error) => toast.show(getErrorMessage(error)) });
  // 이 화면을 연 뒤 받은 목록에서 본 안 읽은 알림 id. 모두 읽음 뒤에도 강조는 이 값으로 그대로 둔다.
  // 화면을 다시 열면 캐시에 남은 예전 목록이 아니라 새로 받은 목록으로 정한다.
  const [unreadIds, setUnreadIds] = useState<ReadonlySet<number>>(() => new Set());
  // 모두 읽음을 보낸 목록(dataUpdatedAt). 같은 목록으로 두 번 보내지 않고, 실패해도 같은 목록으로 다시 보내지 않는다
  const markedAtRef = useRef<number | null>(null);
  // 지금 밀어 열린 줄을 닫는 함수. 다른 줄을 밀기 시작하면 이것을 불러 한 번에 한 줄만 열리게 한다
  const openRowCloseRef = useRef<(() => void) | null>(null);
  const handleSwipeStart = useCallback((close: () => void) => {
    if (openRowCloseRef.current && openRowCloseRef.current !== close) openRowCloseRef.current();
    openRowCloseRef.current = close;
  }, []);
  // 당겨서 새로고침 표시는 사람이 당겼을 때만 켠다
  const [pulling, setPulling] = useState(false);

  const items = uniqueById(list.data?.pages.flatMap((page) => page.items) ?? []);

  const fresh = list.isFetchedAfterMount;
  const freshUnread = fresh ? items.filter((item) => !item.isRead).map((item) => item.id) : [];
  if (freshUnread.some((id) => !unreadIds.has(id))) {
    setUnreadIds(new Set([...unreadIds, ...freshUnread]));
  }
  // 새로 받은 목록에 안 읽은 알림이 있거나(당겨서 새로고침으로 온 것 포함), 처음 열 때 홈 종에 점이 켜져
  // 있었으면(안 읽은 알림이 첫 페이지 아래에 있을 수 있다) 서버에 모두 읽음을 보낸다
  const freshUnreadCount = freshUnread.length;
  const dataUpdatedAt = list.dataUpdatedAt;
  useEffect(() => {
    if (!fresh || markedAtRef.current === dataUpdatedAt) return;
    const isFirst = markedAtRef.current === null;
    const dotOn = queryClient.getQueryData<boolean>(notificationKeys.hasUnread()) === true;
    if (freshUnreadCount === 0 && !(isFirst && dotOn)) return;
    markedAtRef.current = dataUpdatedAt;
    markAllRead();
  }, [fresh, freshUnreadCount, dataUpdatedAt, queryClient, markAllRead]);

  const open = (target: NotificationTarget) => {
    if (!target) return;
    if (target.screen === 'post') openPost(target.postId);
    else if (target.screen === 'comments')
      openPostComments({ postId: target.postId, authorId: myUserId });
    else openProfile(target.userId);
  };

  const showError = (result: { isError: boolean; error: unknown }) => {
    if (result.isError) toast.show(getErrorMessage(result.error));
  };

  const body = () => {
    if (list.isPending) return <LoadingView />;
    if (list.isError && !list.data)
      return <ErrorView error={list.error} onRetry={() => list.refetch()} />;
    return (
      <SectionList<AppNotification, { key: NotificationSectionKey }>
        testID="notification-list"
        sections={groupNotifications(items, new Date())}
        keyExtractor={(item) => String(item.id)}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <AppText
            accessibilityRole="header"
            variant="m"
            style={[
              styles.sectionHeader,
              {
                paddingHorizontal: layout.screenMargin,
                paddingTop: spacing.md,
                paddingBottom: spacing.sm,
              },
            ]}
          >
            {t(`notifications.sections.${section.key}`)}
          </AppText>
        )}
        renderItem={({ item }) => {
          const view = toNotificationView(item);
          return (
            <NotificationRow
              item={item}
              view={view}
              highlighted={unreadIds.has(item.id)}
              onPress={view.target ? () => open(view.target) : undefined}
              onDelete={() => remove.mutate(item.id)}
              onSwipeStart={handleSwipeStart}
            />
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <EmptyView title={t('notifications.empty')} />
          </View>
        }
        ListFooterComponent={
          list.isFetchingNextPage ? (
            <ActivityIndicator style={{ paddingVertical: spacing.md }} color={colors.accent} />
          ) : undefined
        }
        onEndReached={() => {
          if (list.hasNextPage && !list.isFetchingNextPage) list.fetchNextPage().then(showError);
        }}
        onEndReachedThreshold={0.5}
        // 탭 바가 없는 화면이라 목록 끝이 홈 인디케이터에 겹치지 않게 띄운다
        contentContainerStyle={{ paddingBottom: insets.bottom, flexGrow: 1 }}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            onRefresh={() => {
              setPulling(true);
              list
                .refetch()
                .then(showError)
                .finally(() => setPulling(false));
            }}
            tintColor={colors.accent}
          />
        }
      />
    );
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: colors.surface }]}>
      <View style={[styles.header, { paddingHorizontal: layout.screenMargin, gap: spacing.sm }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          hitSlop={8}
          onPress={onBack}
        >
          <Icon name="chevronLeft" size={BACK_ICON_SIZE} color={colors.text} />
        </Pressable>
        <AppText
          accessibilityRole="header"
          style={[
            typography.xl,
            { fontSize: TITLE_FONT_SIZE, letterSpacing: TITLE_FONT_SIZE * -0.02 },
          ]}
        >
          {t('notifications.title')}
        </AppText>
      </View>
      {body()}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { height: HEADER_HEIGHT, flexDirection: 'row', alignItems: 'center' },
  empty: { flex: 1, justifyContent: 'center' },
  sectionHeader: { fontFamily: fontFamily.semiBold },
});
