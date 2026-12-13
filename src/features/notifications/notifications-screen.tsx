import { useEffect, useRef, useState } from 'react';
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

type NotificationsScreenProps = {
  /** 댓글 알림은 내 글의 댓글 시트를 연다. 시트가 내 글인지(삭제 권한) 이 값으로 안다 */
  myUserId: number | null;
  onBack: () => void;
};

/**
 * 홈 종으로 여는 알림 화면(ADR-0014). 인스타그램 알림 화면처럼 오늘 / 이번 주 / 이번 달 / 이전 활동으로 나눈다.
 * 처음 받은 목록에서 안 읽은 줄을 기억해 옅게 강조하고, 서버에는 모두 읽음을 한 번 보낸다.
 */
export function NotificationsScreen({ myUserId, onBack }: NotificationsScreenProps) {
  const { t } = useTranslation();
  const { colors, layout, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const openPost = useOpenPost();
  const list = useNotificationList();
  const { mutate: markAllRead } = useReadAllNotifications();
  const remove = useDeleteNotification({ onError: (error) => toast.show(getErrorMessage(error)) });
  // 처음 받은 목록에서 안 읽은 알림 id. 모두 읽음 뒤 다시 받아도 강조는 이 값으로 그대로 둔다
  const [unreadIds, setUnreadIds] = useState<ReadonlySet<number> | null>(null);
  const markedRef = useRef(false);
  // 당겨서 새로고침 표시는 사람이 당겼을 때만 켠다
  const [pulling, setPulling] = useState(false);

  const items = uniqueById(list.data?.pages.flatMap((page) => page.items) ?? []);

  const firstPage = list.data?.pages[0];
  if (firstPage && unreadIds === null) {
    setUnreadIds(new Set(firstPage.items.filter((item) => !item.isRead).map((item) => item.id)));
  }
  // 안 읽은 알림이 있었으면 서버에 모두 읽음을 한 번 보낸다(홈 종의 점이 꺼진다)
  useEffect(() => {
    if (!unreadIds || unreadIds.size === 0 || markedRef.current) return;
    markedRef.current = true;
    markAllRead();
  }, [unreadIds, markAllRead]);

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
            style={{
              fontFamily: fontFamily.semiBold,
              paddingHorizontal: layout.screenMargin,
              paddingTop: spacing.md,
              paddingBottom: spacing.sm,
            }}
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
              highlighted={unreadIds?.has(item.id) ?? false}
              onPress={view.target ? () => open(view.target) : undefined}
              onDelete={() => remove.mutate(item.id)}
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
            <ActivityIndicator style={styles.footer} color={colors.accent} />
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
        <AppText accessibilityRole="header" style={typography.l}>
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
  footer: { paddingVertical: 16 },
});
