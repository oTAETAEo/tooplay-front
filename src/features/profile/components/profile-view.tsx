import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import type { InfiniteData, UseInfiniteQueryResult, UseQueryResult } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { MyProfile } from '@/shared/api/me';
import type { ProfileScope } from '@/shared/api/user';
import { getErrorMessage } from '@/shared/i18n';
import { useOpenPost } from '@/shared/lib/post-routes';
import { useTheme } from '@/shared/theme';
import { AppText, EmptyView, ErrorView, Icon, LoadingView, useToast } from '@/shared/ui';

import type { ProfileGridItem, ProfileGridPage, ProfileGridTab } from '../types';
import { GridTabs } from './grid-tabs';
import { GridTile } from './grid-tile';
import { PrivateProfileNotice } from './private-profile-notice';
import { ProfileHeader, type ProfileAction, type ProfileFollowStat } from './profile-header';

/** 잠긴 화면 위아래의 최소 틈. 작은 기기에서도 머리와 붙지 않게 둔다(격자 빈 화면의 48과 같다) */
const LOCKED_MIN_GAP = 48;

/** 위쪽 제목 줄 높이 */
const TITLE_BAR_HEIGHT = 52;
/** 격자 칸 사이 간격. 인스타그램 프로필 캡처(폭 924px, 2026-12-13)에서 약 2.4px, 360pt 폭으로 약 1pt */
const GRID_GAP = 1;
const GRID_COLUMNS = 3;
/**
 * 칸의 세로/가로 비율. 같은 캡처에서 전체(격자) 탭 칸은 307×410px(3:4), 쇽(릴스) 탭 칸은 307×546px(9:16)이다.
 * 쇽은 세로 영상이 많아 길게, 전체는 사진 글도 섞여 덜 길게 보인다.
 */
const TILE_ASPECT: Record<ProfileGridTab, number> = { all: 4 / 3, shok: 16 / 9 };
/** 뒤로 가기 버튼의 누르는 영역. 아이콘(24)은 가운데 두고, 아이콘 왼쪽 끝이 화면 여백에 맞도록 당긴다 */
const BACK_TOUCH = 44;
const BACK_ICON = 24;

type GridResult = UseInfiniteQueryResult<InfiniteData<ProfileGridPage>>;

type ProfileViewProps = {
  /** 머리(사진, 닉네임, 숫자). 내 정보와 남의 프로필이 같은 모양이다 */
  profile: UseQueryResult<MyProfile>;
  /** 탭마다의 격자. 쇽 탭 격자는 탭을 처음 열 때부터 받는다(부르는 쪽이 enabled로 정한다) */
  grids: Record<ProfileGridTab, GridResult>;
  /** 지금 고른 격자 탭 */
  tab: ProfileGridTab;
  onTabChange: (tab: ProfileGridTab) => void;
  /**
   * 전체 | 쇽 탭을 그릴지. 기본은 그린다. 남의 프로필은 쇽 글이 있을 때만 그리고, 없으면 탭 없이 전체 격자만 둔다
   * (사용자 결정, 2026-12-13)
   */
  showTabs?: boolean;
  /** 볼 수 없는 계정이면 그 회원의 프로필 공개 범위. 있으면 격자 대신 잠긴 화면을 그린다(격자는 부르지 않는다) */
  lockedScope?: ProfileScope;
  /** 머리 아래 버튼. 내 프로필은 프로필 편집, 남의 프로필은 팔로우. 없으면 버튼을 그리지 않는다 */
  action?: ProfileAction;
  /** 팔로워·팔로잉·친구 숫자를 누르면 부른다. 없으면(볼 수 없는 남의 계정) 숫자를 누를 수 없다 */
  onStatPress?: (stat: ProfileFollowStat) => void;
  /** 탭 위에 쌓아 연 화면이면 뒤로 가기. 있으면 제목 왼쪽에 뒤로 가기 버튼을 둔다(탭 화면은 없음) */
  onBack?: () => void;
  /**
   * 새 미디어를 올려 처리 중인 내 글. 격자에 있으면 그 칸을, 없으면(갤러리 v2는 처리 중인 글을 뺀다) 맨 앞에
   * 스켈레톤 칸을 둔다(사용자 결정, 2026-12-12). 남의 프로필은 넘기지 않는다
   */
  processingPostIds?: readonly number[];
};

/**
 * 프로필 화면의 틀(docs/superpowers/specs/2026-12-12-my-profile-design.md, 2026-12-12-user-profile-design.md).
 * 인스타그램처럼 머리 아래 전체 | 쇽 탭과 3열 격자를 둔다. 칸 하나가 글 하나이고, 전체 칸은 3:4, 쇽 칸은 9:16이다.
 * 내 프로필(ProfileScreen)과 남의 프로필(UserProfileScreen)이 데이터와 버튼만 바꿔 함께 쓴다.
 */
export function ProfileView({
  profile,
  grids,
  tab: selectedTab,
  onTabChange,
  showTabs = true,
  lockedScope,
  action,
  onStatPress,
  onBack,
  processingPostIds = NO_PROCESSING,
}: ProfileViewProps) {
  const { t } = useTranslation();
  const { colors, layout, spacing } = useTheme();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const openPost = useOpenPost();
  // 당겨서 새로고침 표시는 사람이 당겼을 때만 켠다. 다른 화면이 프로필을 다시 받게 할 때(팔로워 삭제, 팔로우 등)
  // 켜면, 이 화면이 가려진 동안 표시가 켜졌다 꺼져 iOS가 목록을 아래로 밀어 둔 채 멈춘다.
  const [pulling, setPulling] = useState(false);

  const contentsHidden = lockedScope != null;
  // 탭이 없으면 언제나 전체 격자다(쇽 탭을 보던 중 쇽 글이 사라져도)
  const tab: ProfileGridTab = showTabs ? selectedTab : 'all';
  const grid = grids[tab];

  // 페이지 사이에 새 글이 올라오면 같은 글이 두 번 올 수 있다. 같은 key가 두 번 나오면 목록이 깨진다.
  const loaded = uniqueByPostId(grid.data?.pages.flatMap((page) => page.items) ?? []);
  // 처리 중인 글은 쇽인지 아직 모르니 전체 탭에만 둔다
  const items = contentsHidden
    ? []
    : tab === 'all'
      ? withProcessingTiles(loaded, processingPostIds)
      : loaded;
  const tileWidth = (width - GRID_GAP * (GRID_COLUMNS - 1)) / GRID_COLUMNS;
  const tileHeight = tileWidth * TILE_ASPECT[tab];

  // 쇽 탭은 서버가 쇽만 걸러 주지 않으면 앱이 거른 페이지가 비어 올 수 있다. 칸이 없으면 목록 끝에 닿지 않으니
  // 남은 페이지를 이어 받는다(빈 화면 문구는 끝까지 받은 뒤에만 보인다)
  const needsMore =
    !contentsHidden &&
    items.length === 0 &&
    grid.isSuccess &&
    grid.hasNextPage &&
    !grid.isFetchingNextPage;
  const { fetchNextPage } = grid;
  useEffect(() => {
    if (needsMore) fetchNextPage();
  }, [needsMore, fetchNextPage]);

  // 이미 칸이 보이는 상태에서 실패하면 목록은 두고 토스트로만 알린다.
  const showError = (result: { isError: boolean; error: unknown }) => {
    if (result.isError) toast.show(getErrorMessage(result.error));
  };

  const emptyGrid = () => {
    if (lockedScope)
      return (
        // 눈에 보이는 위아래 틈을 맞춘다(사용자 요청, 2026-12-12). 위는 머리 버튼 아래부터, 아래는 화면 끝까지다.
        // 구분선 위 여백(spacing.lg)도 빈칸으로 보이니 아래에 그만큼 더한다
        <View style={[styles.locked, { paddingBottom: LOCKED_MIN_GAP + spacing.lg }]}>
          <PrivateProfileNotice scope={lockedScope} />
        </View>
      );
    if (grid.isPending) return <ActivityIndicator style={styles.state} color={colors.accent} />;
    if (grid.isError)
      return (
        <View style={styles.state}>
          <ErrorView error={grid.error} onRetry={() => grid.refetch()} />
        </View>
      );
    // 거른 페이지가 비어 남은 페이지를 받는 중이다
    if (grid.hasNextPage) return <ActivityIndicator style={styles.state} color={colors.accent} />;
    return (
      <View style={styles.state}>
        <EmptyView title={t(tab === 'shok' ? 'profile.shokGridEmpty' : 'profile.gridEmpty')} />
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
        renderItem={({ item }) => (
          <GridTile
            item={item}
            width={tileWidth}
            height={tileHeight}
            onPress={openPost}
            processing={tab === 'all' && processingPostIds.includes(item.postId)}
            showBadge={tab === 'all'}
          />
        )}
        ListHeaderComponent={
          contentsHidden || !showTabs ? (
            // 볼 수 없는 계정, 쇽 글이 없는 남의 계정은 탭 없이 머리 아래 구분선만 둔다
            <View style={[styles.header, { borderBottomColor: colors.border }]}>
              <ProfileHeader profile={profile.data} action={action} onStatPress={onStatPress} />
            </View>
          ) : (
            // 탭 줄이 구분선을 그리고, 칸은 그 바로 아래에서 시작한다(캡처에서 구분선과 첫 줄 사이 틈이 없다)
            <View>
              <ProfileHeader
                profile={profile.data}
                action={action}
                onStatPress={onStatPress}
                bottomSpacing={spacing.sm}
              />
              <GridTabs tab={tab} onChange={onTabChange} />
            </View>
          )
        }
        ListEmptyComponent={emptyGrid()}
        ListFooterComponent={
          grid.isFetchingNextPage ? (
            <ActivityIndicator style={styles.footer} color={colors.accent} />
          ) : undefined
        }
        // 잠긴 화면은 머리 아래 남은 자리의 가운데에 둔다
        contentContainerStyle={contentsHidden ? styles.fill : undefined}
        columnWrapperStyle={styles.row}
        onEndReached={() => {
          if (!contentsHidden && grid.hasNextPage && !grid.isFetchingNextPage)
            grid.fetchNextPage().then(showError);
        }}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            onRefresh={() => {
              setPulling(true);
              Promise.all([
                profile.refetch().then(showError),
                // 비공개면 격자를 부르지 않는다(refetch는 꺼 둔 쿼리도 부른다).
                // 칸이 없으면 격자 자리의 에러 화면이 이미 알리므로 토스트를 겹쳐 띄우지 않는다
                contentsHidden
                  ? undefined
                  : grid.refetch().then((result) => {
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
        {onBack && (
          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            hitSlop={4}
            style={styles.back}
          >
            <Icon name="chevronLeft" color={colors.text} />
          </Pressable>
        )}
        <AppText variant="l" accessibilityRole="header">
          {t('profile.title')}
        </AppText>
      </View>
      <View style={styles.body}>{body()}</View>
    </SafeAreaView>
  );
}

const NO_PROCESSING: readonly number[] = [];

/** 격자에 없는 처리 중인 글을 맨 앞에 빈 칸으로 더한다(최근에 올린 순서가 앞) */
function withProcessingTiles(items: ProfileGridItem[], processingPostIds: readonly number[]) {
  const missing = processingPostIds
    .filter((postId) => !items.some((item) => item.postId === postId))
    .reverse()
    .map((postId): ProfileGridItem => ({
      postId,
      title: null,
      thumbnail: null,
      contentType: null,
      mediaCount: 0,
      isShok: false,
    }));
  return missing.length > 0 ? [...missing, ...items] : items;
}

function uniqueByPostId(items: ProfileGridItem[]) {
  const seen = new Set<number>();
  return items.filter((item) => (seen.has(item.postId) ? false : (seen.add(item.postId), true)));
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  titleBar: { height: TITLE_BAR_HEIGHT, flexDirection: 'row', alignItems: 'center' },
  back: {
    width: BACK_TOUCH,
    height: BACK_TOUCH,
    marginLeft: -(BACK_TOUCH - BACK_ICON) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1 },
  header: { borderBottomWidth: StyleSheet.hairlineWidth, marginBottom: GRID_GAP },
  row: { gap: GRID_GAP, marginBottom: GRID_GAP },
  state: { paddingVertical: 48 },
  fill: { flexGrow: 1 },
  locked: { flex: 1, justifyContent: 'center', paddingTop: LOCKED_MIN_GAP },
  footer: { paddingVertical: 16 },
});
