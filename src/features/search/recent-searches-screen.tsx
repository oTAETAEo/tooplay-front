import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';

import { getErrorMessage } from '@/shared/i18n';
import { openProfile } from '@/shared/lib/profile-routes';
import { fontFamily, useTheme } from '@/shared/theme';
import { AppText, EmptyView, ErrorView, Icon, LoadingView, useToast } from '@/shared/ui';

import { RecentSearchItem } from './components/recent-search-item';
import {
  useAddRecentSearch,
  useAllRecentSearches,
  useClearRecentSearches,
  useDeleteRecentSearch,
  useRefreshSearchRelations,
} from './queries';
import type { RecentSearch, SearchUser } from './types';

/** 위쪽 머리 높이(팔로워 목록 머리와 같다) */
const HEADER_HEIGHT = 52;
const BACK_ICON_SIZE = 28;
/** 가운데 제목이 양옆 버튼과 겹치지 않게 비우는 너비(뒤로 아이콘 폭) */
const SIDE_WIDTH = 72;

type RecentSearchesScreenProps = {
  onBack: () => void;
};

/**
 * 최근 검색 모두 보기(검색 탭의 "모두 보기"로 연다). 탭 바가 없는 쌓이는 화면이다.
 * 사람 줄은 프로필을 열고, 검색어 줄은 검색 탭으로 돌아가 그 검색어의 쇽 결과를 보인다.
 */
export function RecentSearchesScreen({ onBack }: RecentSearchesScreenProps) {
  const { t } = useTranslation();
  const { colors, layout } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const recent = useAllRecentSearches();

  const showError = (error: unknown) => {
    toast.show(getErrorMessage(error));
  };
  const addRecent = useAddRecentSearch();
  const deleteRecent = useDeleteRecentSearch({ onError: showError });
  const clearRecent = useClearRecentSearches({ onError: showError });

  // 프로필에서 팔로우를 바꾸고 돌아오면 관계 표시가 맞게 다시 받는다. 처음 보일 때는 건너뛴다
  const refreshRelations = useRefreshSearchRelations();
  const focusedBefore = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!focusedBefore.current) {
        focusedBefore.current = true;
        return;
      }
      refreshRelations();
    }, [refreshRelations]),
  );

  const items = uniqueByRecentId(recent.data?.pages.flatMap((page) => page.items) ?? []);

  const confirmClear = () => {
    Alert.alert(t('search.clearAllConfirm'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.confirm'), style: 'destructive', onPress: () => clearRecent.mutate() },
    ]);
  };

  const openUser = (user: SearchUser) => {
    addRecent.mutate({ type: 'USER', userId: user.userId });
    openProfile(user.userId);
  };

  const openKeyword = (keyword: string) => {
    addRecent.mutate({ type: 'KEYWORD', keyword });
    // 검색 탭으로 돌아가며 그 검색어를 넘긴다. 검색 탭이 받아 쇽 결과로 바꾼다
    router.dismissTo({ pathname: '/search', params: { keyword } });
  };

  const body = () => {
    if (recent.isPending) return <LoadingView />;
    if (recent.isError && !recent.data)
      return <ErrorView error={recent.error} onRetry={() => recent.refetch()} />;
    return (
      <FlatList<RecentSearch>
        testID="all-recent-list"
        data={items}
        keyExtractor={(item) => String(item.recentId)}
        renderItem={({ item }) => (
          <RecentSearchItem
            item={item}
            onPressUser={openUser}
            onPressKeyword={openKeyword}
            onRemove={(recentId) => deleteRecent.mutate(recentId)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <EmptyView title={t('search.recentEmpty')} />
          </View>
        }
        ListFooterComponent={recent.isFetchingNextPage ? <LoadingView /> : undefined}
        onEndReached={() => {
          if (recent.hasNextPage && !recent.isFetchingNextPage)
            recent.fetchNextPage().then((result) => {
              if (result.isError) showError(result.error);
            });
        }}
        onEndReachedThreshold={0.5}
        contentContainerStyle={{ paddingBottom: insets.bottom }}
        keyboardShouldPersistTaps="handled"
      />
    );
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: colors.surface }]}>
      <View style={[styles.header, { paddingHorizontal: layout.screenMargin }]}>
        <AppText
          variant="m"
          accessibilityRole="header"
          numberOfLines={1}
          style={[
            styles.title,
            { fontFamily: fontFamily.semiBold, left: SIDE_WIDTH, right: SIDE_WIDTH },
          ]}
        >
          {t('search.recentTitle')}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          hitSlop={8}
          onPress={() => {
            Keyboard.dismiss();
            onBack();
          }}
        >
          <Icon name="chevronLeft" size={BACK_ICON_SIZE} color={colors.text} />
        </Pressable>
        {items.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={confirmClear}
            hitSlop={8}
            style={({ pressed }) => [styles.clear, { opacity: pressed ? 0.5 : 1 }]}
          >
            <AppText variant="s" style={{ color: colors.primary }}>
              {t('search.clearAll')}
            </AppText>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.body}>{body()}</View>
    </SafeAreaView>
  );
}

/** 쪽 사이에 새 기록이 끼면 같은 줄이 두 번 올 수 있다. 같은 key가 두 번 나오면 목록이 깨진다 */
function uniqueByRecentId(items: RecentSearch[]) {
  const seen = new Set<number>();
  return items.filter((item) =>
    seen.has(item.recentId) ? false : (seen.add(item.recentId), true),
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { flex: 1 },
  header: { height: HEADER_HEIGHT, flexDirection: 'row', alignItems: 'center' },
  title: { position: 'absolute', textAlign: 'center' },
  clear: { marginLeft: 'auto' },
  empty: { paddingVertical: 48 },
});
