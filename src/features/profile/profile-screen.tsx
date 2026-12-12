import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useMyProfile } from '@/shared/api/me';
import { getErrorMessage } from '@/shared/i18n';
import { useOpenPost } from '@/shared/lib/post-routes';
import { useTheme } from '@/shared/theme';
import { AppText, EmptyView, ErrorView, LoadingView, useToast } from '@/shared/ui';

import { GridTile } from './components/grid-tile';
import { ProfileHeader } from './components/profile-header';
import { useMyProfileGrid } from './queries';
import type { ProfileGridItem } from './types';

/** 위쪽 제목 줄 높이 */
const TITLE_BAR_HEIGHT = 52;
/** 격자 칸 사이 간격(인스타그램 프로필 격자처럼 거의 붙인다) */
const GRID_GAP = 1;
const GRID_COLUMNS = 3;

/**
 * 내 프로필 탭(docs/superpowers/specs/2026-12-12-my-profile-design.md).
 * 인스타그램처럼 머리 아래 3열 격자를 둔다. 칸 하나가 글 하나이고, 쇽·여러 장 표시는 칸이 붙인다.
 */
export function ProfileScreen() {
  const { t } = useTranslation();
  const { colors, layout } = useTheme();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const openPost = useOpenPost();

  const profile = useMyProfile();
  const grid = useMyProfileGrid();
  // 당겨서 새로고침 표시는 사람이 당겼을 때만 켠다. 다른 화면이 내 프로필을 다시 받게 할 때(팔로워 삭제 등)
  // 켜면, 이 화면이 가려진 동안 표시가 켜졌다 꺼져 iOS가 목록을 아래로 밀어 둔 채 멈춘다.
  const [pulling, setPulling] = useState(false);

  // 페이지 사이에 새 글이 올라오면 같은 글이 두 번 올 수 있다. 같은 key가 두 번 나오면 목록이 깨진다.
  const items = uniqueByPostId(grid.data?.pages.flatMap((page) => page.items) ?? []);
  const tileSize = (width - GRID_GAP * (GRID_COLUMNS - 1)) / GRID_COLUMNS;

  // 이미 칸이 보이는 상태에서 실패하면 목록은 두고 토스트로만 알린다.
  const showError = (result: { isError: boolean; error: unknown }) => {
    if (result.isError) toast.show(getErrorMessage(result.error));
  };

  const emptyGrid = () => {
    if (grid.isPending) return <ActivityIndicator style={styles.state} color={colors.accent} />;
    if (grid.isError)
      return (
        <View style={styles.state}>
          <ErrorView error={grid.error} onRetry={() => grid.refetch()} />
        </View>
      );
    return (
      <View style={styles.state}>
        <EmptyView title={t('profile.gridEmpty')} />
      </View>
    );
  };

  const body = () => {
    if (profile.isPending) return <LoadingView />;
    if (profile.isError && !profile.data)
      return <ErrorView error={profile.error} onRetry={() => profile.refetch()} />;
    return (
      <FlatList<ProfileGridItem>
        testID="profile-grid"
        data={items}
        numColumns={GRID_COLUMNS}
        keyExtractor={(item) => String(item.postId)}
        renderItem={({ item }) => <GridTile item={item} size={tileSize} onPress={openPost} />}
        ListHeaderComponent={
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <ProfileHeader
              profile={profile.data}
              onEditPress={() => toast.show(t('common.comingSoon'))}
              onStatPress={(tab) => router.push({ pathname: '/follows', params: { tab } })}
            />
          </View>
        }
        ListEmptyComponent={emptyGrid()}
        ListFooterComponent={
          grid.isFetchingNextPage ? (
            <ActivityIndicator style={styles.footer} color={colors.accent} />
          ) : undefined
        }
        columnWrapperStyle={styles.row}
        onEndReached={() => {
          if (grid.hasNextPage && !grid.isFetchingNextPage) grid.fetchNextPage().then(showError);
        }}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            onRefresh={() => {
              setPulling(true);
              Promise.all([
                profile.refetch().then(showError),
                // 칸이 없으면 격자 자리의 에러 화면이 이미 알리므로 토스트를 겹쳐 띄우지 않는다
                grid.refetch().then((result) => {
                  if (items.length > 0) showError(result);
                }),
              ]).finally(() => setPulling(false));
            }}
            tintColor={colors.accent}
          />
        }
      />
    );
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: colors.surface }]}>
      <View style={[styles.titleBar, { paddingHorizontal: layout.screenMargin }]}>
        <AppText variant="l" accessibilityRole="header">
          {t('profile.title')}
        </AppText>
      </View>
      <View style={styles.body}>{body()}</View>
    </SafeAreaView>
  );
}

function uniqueByPostId(items: ProfileGridItem[]) {
  const seen = new Set<number>();
  return items.filter((item) => (seen.has(item.postId) ? false : (seen.add(item.postId), true)));
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  titleBar: { height: TITLE_BAR_HEIGHT, justifyContent: 'center' },
  body: { flex: 1 },
  header: { borderBottomWidth: StyleSheet.hairlineWidth, marginBottom: GRID_GAP },
  row: { gap: GRID_GAP, marginBottom: GRID_GAP },
  state: { paddingVertical: 48 },
  footer: { paddingVertical: 16 },
});
