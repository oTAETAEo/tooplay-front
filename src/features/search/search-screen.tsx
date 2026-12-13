import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Keyboard, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { isSearchableKeyword, useShokTiles } from '@/shared/api/shok-tiles';
import { getErrorMessage } from '@/shared/i18n';
import { openProfile } from '@/shared/lib/profile-routes';
import { useOpenShokViewer } from '@/shared/lib/shok-routes';
import { uniqueBy } from '@/shared/lib/unique';
import { SEARCH_DEBOUNCE_MS, useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { fontFamily, useTheme } from '@/shared/theme';
import { AppText, EmptyView, ErrorView, LoadingView, useToast } from '@/shared/ui';

import { PersonRow } from './components/person-row';
import { RecentSearchItem } from './components/recent-search-item';
import { SearchBar } from './components/search-bar';
import { ShokTileGrid } from './components/shok-tile-grid';
import {
  useAddRecentSearch,
  useDeleteRecentSearch,
  useRecentSearchPreview,
  useRefreshSearchRelations,
  useUserSearch,
} from './queries';
import type { RecentSearch, SearchUser } from './types';

/** 검색 탭 한 화면 안의 상태. 둘러보기 → 최근 검색 → 계정 결과 → 쇽 결과 */
type SearchMode = 'explore' | 'recent' | 'accounts' | 'results';

type TilesQuery = ReturnType<typeof useShokTiles>;

type SearchScreenProps = {
  /** 최근 검색 모두 보기에서 검색어 줄을 누르고 돌아오면 그 검색어(라우트 params) */
  initialKeyword?: string;
};

/**
 * 검색 탭(docs/superpowers/specs/2026-12-12-search-tab-design.md).
 * 처음에는 공개 쇽 격자를 둘러보고, 검색창을 누르면 최근 검색, 글자를 치면 계정 결과,
 * 키보드 검색을 누르면 그 검색어의 쇽 결과 격자를 보인다. 취소하면 어디서든 둘러보기로 돌아간다.
 */
export function SearchScreen({ initialKeyword }: SearchScreenProps) {
  const { t } = useTranslation();
  const { colors, spacing, layout } = useTheme();
  const toast = useToast();
  const refreshRelations = useRefreshSearchRelations();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  // 검색어를 들고 열리면 처음부터 쇽 결과로 그린다. 둘러보기를 한 번 그렸다 바꾸면 둘러보기 요청이 헛나간다
  const [initialResults] = useState(() => searchableOrEmpty(initialKeyword));
  const [mode, setMode] = useState<SearchMode>(initialResults ? 'results' : 'explore');
  const [text, setText] = useState(initialResults);
  /** 키보드 검색으로 보낸 검색어(앞뒤 공백 없음). 쇽 결과 격자가 쓴다 */
  const [submitted, setSubmitted] = useState(initialResults);

  const showResults = (value: string) => {
    setText(value);
    setSubmitted(value);
    setMode('results');
  };

  // 모두 보기에서 검색어를 골라 돌아오면(dismissTo의 params) initialKeyword가 바뀌어 들어온다.
  // 그리는 중에 바로 그 검색어의 쇽 결과로 바꾼다(effect에서 바꾸면 한 번 더 그린다)
  const [appliedKeyword, setAppliedKeyword] = useState(initialKeyword);
  if (initialKeyword !== appliedKeyword) {
    setAppliedKeyword(initialKeyword);
    const value = searchableOrEmpty(initialKeyword);
    if (value) showResults(value);
  }
  // 탭을 다시 열 때 또 열리지 않게 params를 비운다
  useEffect(() => {
    if (initialKeyword !== undefined) router.setParams({ keyword: undefined });
  }, [initialKeyword]);

  // 지금 상태의 목록만 받는다. 둘러보기는 꺼도 캐시가 남아 돌아오면 그대로 보인다
  const explore = useShokTiles({}, { enabled: mode === 'explore' });
  const results = useShokTiles(
    { keyword: submitted },
    { enabled: mode === 'results' && submitted !== '' },
  );
  const keyword = useDebouncedValue(text.trim(), SEARCH_DEBOUNCE_MS);
  const users = useUserSearch(keyword, mode === 'accounts');
  const recent = useRecentSearchPreview({ enabled: mode === 'recent' });

  const addRecent = useAddRecentSearch();
  const deleteRecent = useDeleteRecentSearch({
    // 토스트는 화면 아래에 뜬다. 키보드에 가리니 내리고 띄운다
    onError: (error) => {
      Keyboard.dismiss();
      toast.show(getErrorMessage(error));
    },
  });
  const openShokViewer = useOpenShokViewer();

  // 프로필에서 팔로우를 바꾸고 돌아오면 관계 표시(팔로잉, 친구)가 맞게 다시 받는다.
  // 처음 보일 때는 쿼리가 막 시작했으니 건너뛴다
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

  const onFocus = () => setMode(text.trim() === '' ? 'recent' : 'accounts');

  const onChangeText = (next: string) => {
    setText(next);
    setMode(next.trim() === '' ? 'recent' : 'accounts');
  };

  const onSubmit = () => {
    const value = text.trim();
    if (!isSearchableKeyword(value)) return;
    showResults(value);
    addRecent.mutate({ type: 'KEYWORD', keyword: value });
  };

  const onCancel = () => {
    setText('');
    setSubmitted('');
    inputRef.current?.blur();
    Keyboard.dismiss();
    setMode('explore');
  };

  const openUser = (user: SearchUser) => {
    Keyboard.dismiss();
    addRecent.mutate({ type: 'USER', userId: user.userId });
    openProfile(user.userId);
  };

  const openRecentKeyword = (value: string) => {
    Keyboard.dismiss();
    showResults(value);
    addRecent.mutate({ type: 'KEYWORD', keyword: value });
  };

  const openAllRecent = () => {
    Keyboard.dismiss();
    router.push('/search/recent');
  };

  // 이미 목록이 보이는 상태에서 다음 쪽이 실패하면 목록은 두고 토스트로만 알린다
  const showError = (result: { isError: boolean; error: unknown }) => {
    if (result.isError) toast.show(getErrorMessage(result.error));
  };

  const tileGrid = (
    query: TilesQuery,
    {
      testID,
      emptyTitle,
      refreshable,
    }: { testID: string; emptyTitle: string; refreshable?: boolean },
  ) => {
    if (query.isPending) return <LoadingView />;
    if (query.isError && !query.data)
      return <ErrorView error={query.error} onRetry={() => query.refetch()} />;
    const tiles = uniqueBy(
      query.data?.pages.flatMap((page) => page.posts) ?? [],
      (tile) => tile.postId,
    );
    return (
      <ShokTileGrid
        testID={testID}
        tiles={tiles}
        onPressTile={(postId) =>
          openShokViewer({ postId, keyword: mode === 'results' ? submitted : undefined })
        }
        onEndReached={() => {
          if (query.hasNextPage && !query.isFetchingNextPage) query.fetchNextPage().then(showError);
        }}
        footerLoading={query.isFetchingNextPage}
        refreshing={refreshable ? query.isRefetching && !query.isFetchingNextPage : undefined}
        onRefresh={refreshable ? () => void query.refetch().then(showError) : undefined}
        ListEmptyComponent={
          <View style={styles.empty}>
            <EmptyView title={emptyTitle} />
          </View>
        }
      />
    );
  };

  const recentBody = () => {
    const items = recent.data?.items ?? [];
    return (
      <>
        <View
          style={[
            styles.recentHeader,
            { paddingHorizontal: layout.screenMargin, paddingVertical: spacing.md },
          ]}
        >
          <AppText
            variant="m"
            accessibilityRole="header"
            style={{ fontFamily: fontFamily.semiBold }}
          >
            {t('search.recentTitle')}
          </AppText>
          {items.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={openAllRecent}
              hitSlop={8}
              style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
            >
              <AppText variant="s" style={{ color: colors.accent }}>
                {t('search.seeAll')}
              </AppText>
            </Pressable>
          ) : null}
        </View>
        {recent.isPending ? (
          <LoadingView />
        ) : recent.isError ? (
          <ErrorView error={recent.error} onRetry={() => recent.refetch()} />
        ) : (
          <FlatList<RecentSearch>
            testID="recent-list"
            data={items}
            keyExtractor={(item) => String(item.recentId)}
            renderItem={({ item }) => (
              <RecentSearchItem
                item={item}
                onPressUser={openUser}
                onPressKeyword={openRecentKeyword}
                onRemove={(recentId) => deleteRecent.mutate(recentId)}
              />
            )}
            ListEmptyComponent={
              <View style={styles.empty}>
                <EmptyView title={t('search.recentEmpty')} />
              </View>
            }
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          />
        )}
      </>
    );
  };

  const accountsBody = () => {
    if (users.isPending) return <LoadingView />;
    if (users.isError && !users.data)
      return <ErrorView error={users.error} onRetry={() => users.refetch()} />;
    const people = uniqueBy(
      users.data?.pages.flatMap((page) => page.users) ?? [],
      (user) => user.userId,
    );
    return (
      <FlatList<SearchUser>
        testID="account-list"
        data={people}
        keyExtractor={(user) => String(user.userId)}
        renderItem={({ item }) => <PersonRow user={item} onPress={openUser} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <EmptyView title={t('search.noResults')} />
          </View>
        }
        ListFooterComponent={users.isFetchingNextPage ? <LoadingView /> : undefined}
        onEndReached={() => {
          if (users.hasNextPage && !users.isFetchingNextPage) users.fetchNextPage().then(showError);
        }}
        onEndReachedThreshold={0.5}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      />
    );
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: colors.surface }]}>
      <View
        style={
          mode === 'explore'
            ? undefined
            : { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }
        }
      >
        <SearchBar
          value={text}
          onChangeText={onChangeText}
          focused={mode !== 'explore'}
          onFocus={onFocus}
          onCancel={onCancel}
          onSubmit={onSubmit}
          onBookmarkPress={() => toast.show(t('common.comingSoon'))}
          inputRef={inputRef}
        />
      </View>
      {/* 둘러보기는 다른 상태에서도 그려 둔 채 숨긴다. 취소하고 돌아오면 보던 자리 그대로다 */}
      <View style={[styles.body, mode !== 'explore' && styles.hidden]}>
        {tileGrid(explore, {
          testID: 'explore-grid',
          emptyTitle: t('search.exploreEmpty'),
          refreshable: true,
        })}
      </View>
      {mode === 'recent' ? <View style={styles.body}>{recentBody()}</View> : null}
      {mode === 'accounts' ? <View style={styles.body}>{accountsBody()}</View> : null}
      {mode === 'results' ? (
        <View style={styles.body}>
          {tileGrid(results, { testID: 'results-grid', emptyTitle: t('search.noResults') })}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

/** 앞뒤 공백을 뺀 검색어. 검색할 수 없는 검색어(공백과 #만)나 없으면 빈 문자열 */
function searchableOrEmpty(keyword: string | undefined) {
  const value = keyword?.trim() ?? '';
  return isSearchableKeyword(value) ? value : '';
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { flex: 1 },
  hidden: { display: 'none' },
  recentHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  empty: { paddingVertical: 48 },
});
