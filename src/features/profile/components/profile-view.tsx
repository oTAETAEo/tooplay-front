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
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { MyProfile } from '@/shared/api/me';
import type { ProfileScope } from '@/shared/api/user';
import { getErrorMessage } from '@/shared/i18n';
import { useOpenPost } from '@/shared/lib/post-routes';
import { useTheme } from '@/shared/theme';
import { SWIPE_FAIL_Y } from '@/shared/lib/page-swipe';
import { AppText, ErrorView, Icon, LoadingView, useToast } from '@/shared/ui';
// 제스처 라이브러리를 불러오므로 shared/ui 묶음에 넣지 않는다(묶음을 쓰는 모든 테스트가 제스처 네이티브 연결을 타지 않게)
import { useTabPagerSwipe } from '@/shared/ui/tab-pager-swipe';

import type { ProfileGridItem, ProfileGridPage, ProfileGridTab } from '../types';
import { GRID_TAB_ORDER, clampSwipe, swipeActiveOffsetX, swipeTargetTab } from './grid-swipe';
import { GridTabs } from './grid-tabs';
import { GridTile } from './grid-tile';
import { PrivateProfileNotice } from './private-profile-notice';
import { ProfileNotice } from './profile-notice';
import { ProfileHeader, type ProfileAction, type ProfileFollowStat } from './profile-header';

/** 잠긴 화면과 빈 격자 안내 위아래의 최소 틈. 작은 기기에서도 머리와 붙지 않게 둔다 */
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
/** 놓은 뒤 격자가 제자리(또는 옆 탭)로 가는 시간(ms). 탭을 눌러 바꿀 때도 같다 */
const SETTLE_MS = 220;
/** 화면 왼쪽 가장자리 이만큼(pt)은 격자 넘기기를 받지 않는다. iOS의 가장자리에서 밀어 뒤로 가기를 남긴다 */
const BACK_EDGE = 24;

type GridResult = UseInfiniteQueryResult<InfiniteData<ProfileGridPage>>;

type ProfileViewProps = {
  /** 머리(사진, 닉네임, 숫자). 내 정보와 남의 프로필이 같은 모양이다 */
  profile: UseQueryResult<MyProfile>;
  /** 탭마다의 격자. 두 탭 격자를 나란히 그려 두므로 쇽 격자도 처음부터 받는다 */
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
 *
 * 두 탭 격자는 화면 폭만큼 떨어뜨려 나란히 두고(각자 머리를 담은 목록), 격자를 옆으로 밀면 둘이 함께 손가락을
 * 따라간다(사용자 요청, 2026-12-13). 머리는 목록마다 하나씩 있고, 둘 다 움직이지 않게 거꾸로 밀어 둔다.
 * 목록은 자기 영역 밖을 잘라 그리므로 넘기는 동안 두 머리가 반씩 보이며 하나로 이어진다. 그러려면 두 목록의 세로
 * 위치가 같아야 해서 밀기 시작할 때 옆 목록을 지금 목록 위치로 옮기고, 목록이 짧아도 머리를 다 올릴 만큼은
 * 스크롤되게 내용 최소 높이를 둔다.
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
  const { colors, layout } = useTheme();
  const { width } = useWindowDimensions();

  const contentsHidden = lockedScope != null;
  const tabsVisible = showTabs && !contentsHidden;
  // 탭이 없으면 언제나 전체 격자다(쇽 탭을 보던 중 쇽 글이 사라져도)
  const tab: ProfileGridTab = tabsVisible ? selectedTab : 'all';
  const tabIndex = GRID_TAB_ORDER.indexOf(tab);
  const pages = tabsVisible ? GRID_TAB_ORDER : ALL_ONLY;

  // 넘기기 위치(pt). 0이면 전체, -width면 쇽 격자가 화면에 있다. 탭이 바뀌면 그 탭 자리로 미끄러진다
  const offset = useSharedValue(-tabIndex * width);
  useEffect(() => {
    offset.set(withTiming(-tabIndex * width, { duration: SETTLE_MS }));
  }, [offset, tabIndex, width]);

  // 목록 인스턴스. 제스처에서 옆 목록의 세로 위치를 옮길 때 쓴다(화면에는 쓰지 않는다)
  const [lists] = useState(() => new Map<ProfileGridTab, FlatList<ProfileGridItem> | null>());
  // 목록마다의 세로 위치와 머리 높이. 제스처가 읽으니 화면을 다시 그리지 않는 공유 값에 둔다
  const scrollY = useSharedValue<Record<ProfileGridTab, number>>({ all: 0, shok: 0 });
  const headerHeight = useSharedValue(0);
  // 목록 내용 최소 높이(머리 + 목록 영역). 옆 목록이 짧아 지금 목록과 같은 위치로 못 가면 머리가 어긋나 보인다
  const [pagerHeight, setPagerHeight] = useState(0);
  const [headerLayoutHeight, setHeaderLayoutHeight] = useState(0);
  const minContentHeight = tabsVisible ? headerLayoutHeight + pagerHeight : 0;
  // 옆 탭 목록을 지금 목록과 같은 세로 위치로 옮긴다. 그래야 넘기는 동안 두 격자의 위아래가 맞는다
  const alignPages = () => {
    for (const page of pages) {
      if (page !== tab)
        lists.get(page)?.scrollToOffset({ offset: scrollY.get()[tab], animated: false });
    }
  };
  // 격자를 옆으로 미는 중인지. 목록은 통째로 옆으로 움직여 오른쪽 끝의 세로 스크롤 바도 함께 끌려가 보이니
  // (사용자 제보, 2026-12-13) 미는 동안은 세로 스크롤과 스크롤 바를 끈다. 인스타그램도 옆으로 밀 때는 위아래로 가지 않는다
  const [swiping, setSwiping] = useState(false);
  const changeTab = (next: ProfileGridTab) => {
    if (next === tab) return;
    alignPages();
    onTabChange(next);
  };

  // 끄는 동안은 JS에서 따라가도 transform 하나라 충분하다(runOnJS)
  const swipe = Gesture.Pan()
    .runOnJS(true)
    .withTestId('profile-grid-swipe')
    .enabled(tabsVisible)
    .activeOffsetX(swipeActiveOffsetX(tab))
    .failOffsetY([-SWIPE_FAIL_Y, SWIPE_FAIL_Y])
    .hitSlop({ left: -BACK_EDGE })
    .onTouchesDown((event, manager) => {
      // 머리 부분에서 시작한 밀기는 격자를 넘기지 않는다(머리 밀기는 아래 탭 이동이나 뒤로 가기다)
      const y = event.allTouches[0]?.y ?? 0;
      if (y < headerHeight.get() - scrollY.get()[tab]) manager.fail();
    })
    .onStart(() => {
      alignPages();
      setSwiping(true);
    })
    .onUpdate((event) => {
      offset.set(-tabIndex * width + clampSwipe(tab, event.translationX, width));
    })
    .onEnd((event) => {
      const target = swipeTargetTab(tab, event.translationX, event.velocityX, width);
      if (target) onTabChange(target);
      else offset.set(withTiming(-tabIndex * width, { duration: SETTLE_MS }));
    })
    // 놓았을 때뿐 아니라 취소되거나 시작 전에 실패해도 부른다
    .onFinalize(() => setSwiping(false));

  const body = () => {
    if (profile.isPending) return <LoadingView />;
    if (profile.isError && !profile.data)
      return <ErrorView error={profile.error} onRetry={() => profile.refetch()} />;
    return (
      <GestureDetector gesture={swipe}>
        <View
          style={styles.pager}
          onLayout={(event) => setPagerHeight(event.nativeEvent.layout.height)}
        >
          {pages.map((page, index) => (
            <GridPage
              key={page}
              tab={page}
              index={index}
              active={page === tab}
              grid={grids[page]}
              profile={profile}
              offset={offset}
              lockedScope={lockedScope}
              processingPostIds={processingPostIds}
              listRef={(list) => {
                lists.set(page, list);
              }}
              onScrollY={(y) => scrollY.set({ ...scrollY.get(), [page]: y })}
              minContentHeight={minContentHeight}
              swiping={swiping}
              emptyMinHeight={Math.max(0, pagerHeight - headerLayoutHeight)}
              onHeaderHeight={(height) => {
                if (page !== tab) return;
                headerHeight.set(height);
                setHeaderLayoutHeight(height);
              }}
              header={
                <HeaderSwipeArea enabled={page === tab}>
                  <ProfileHeaderBlock
                    data={profile.data}
                    action={action}
                    onStatPress={onStatPress}
                    tabs={
                      tabsVisible ? (
                        <GridTabs tab={tab} onChange={changeTab} pagerOffset={offset} />
                      ) : null
                    }
                  />
                </HeaderSwipeArea>
              }
            />
          ))}
        </View>
      </GestureDetector>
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

type GridPageProps = {
  tab: ProfileGridTab;
  /** 나란히 둔 자리(0이 왼쪽) */
  index: number;
  /** 지금 보이는 탭인지. 아니면 누를 수 없고 스크린 리더도 건너뛴다 */
  active: boolean;
  grid: GridResult;
  profile: UseQueryResult<MyProfile>;
  offset: SharedValue<number>;
  lockedScope?: ProfileScope;
  processingPostIds: readonly number[];
  header: ReactNode;
  /** 목록 내용 최소 높이(0이면 두지 않는다) */
  minContentHeight: number;
  /** 격자를 옆으로 미는 중이면 세로 스크롤과 스크롤 바를 끈다 */
  swiping: boolean;
  /** 빈 격자 안내의 최소 높이. 머리 아래 화면에 보이는 자리다 */
  emptyMinHeight: number;
  listRef: (list: FlatList<ProfileGridItem> | null) => void;
  onScrollY: (y: number) => void;
  onHeaderHeight: (height: number) => void;
};

/** 한 탭의 목록(머리 + 격자). 나란히 둔 자리만큼 옆에 두고, 넘기기 위치를 따라 움직인다 */
function GridPage({
  tab,
  index,
  active,
  grid,
  profile,
  offset,
  lockedScope,
  processingPostIds,
  header,
  minContentHeight,
  swiping,
  emptyMinHeight,
  listRef,
  onScrollY,
  onHeaderHeight,
}: GridPageProps) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const openPost = useOpenPost();
  // 당겨서 새로고침 표시는 사람이 당겼을 때만 켠다. 다른 화면이 프로필을 다시 받게 할 때(팔로워 삭제, 팔로우 등)
  // 켜면, 이 화면이 가려진 동안 표시가 켜졌다 꺼져 iOS가 목록을 아래로 밀어 둔 채 멈춘다.
  const [pulling, setPulling] = useState(false);
  const contentsHidden = lockedScope != null;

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

  const pageStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: index * width + offset.value }],
  }));
  // 머리는 목록이 움직여도 화면에 가만히 있게 거꾸로 민다(옆 목록의 머리도 같은 자리에 겹친다)
  const headerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -(index * width + offset.value) }],
  }));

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
    // 잠긴 화면과 같은 모양에 아이콘만 바꾼다(사용자 요청, 2026-12-13). 머리 아래 보이는 자리의 가운데에 둔다
    return (
      <View
        style={[
          styles.locked,
          { minHeight: emptyMinHeight, paddingBottom: LOCKED_MIN_GAP + spacing.lg },
        ]}
      >
        <ProfileNotice
          icon={tab === 'shok' ? 'motionPlayThin' : 'photoCameraThin'}
          testID="profile-grid-empty"
          title={t(tab === 'shok' ? 'profile.shokGridEmpty' : 'profile.gridEmpty')}
        />
      </View>
    );
  };

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, active && styles.activePage, pageStyle]}
      pointerEvents={active ? 'auto' : 'none'}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
    >
      <FlatList<ProfileGridItem>
        ref={listRef}
        testID={active ? 'profile-grid' : undefined}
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
          <Animated.View
            style={headerStyle}
            onLayout={(event) => onHeaderHeight(event.nativeEvent.layout.height)}
          >
            {header}
          </Animated.View>
        }
        ListEmptyComponent={emptyGrid()}
        ListFooterComponent={
          grid.isFetchingNextPage ? (
            <ActivityIndicator style={styles.footer} color={colors.accent} />
          ) : undefined
        }
        // 잠긴 화면은 머리 아래 남은 자리의 가운데에 둔다
        contentContainerStyle={
          contentsHidden
            ? styles.fill
            : minContentHeight > 0
              ? { minHeight: minContentHeight }
              : undefined
        }
        columnWrapperStyle={styles.row}
        scrollEnabled={!swiping}
        showsVerticalScrollIndicator={!swiping}
        onScroll={(event) => onScrollY(event.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}
        // 상태 표시줄을 눌러 맨 위로 가기는 보이는 목록만 한다
        scrollsToTop={active}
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
    </Animated.View>
  );
}

type ProfileHeaderBlockProps = {
  data: MyProfile;
  action?: ProfileAction;
  onStatPress?: (stat: ProfileFollowStat) => void;
  /** 탭 줄. 없으면(볼 수 없는 계정, 쇽 글이 없는 남의 계정) 머리 아래 구분선만 둔다 */
  tabs: ReactNode;
};

function ProfileHeaderBlock({ data, action, onStatPress, tabs }: ProfileHeaderBlockProps) {
  const { colors, spacing } = useTheme();
  if (!tabs)
    return (
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <ProfileHeader profile={data} action={action} onStatPress={onStatPress} />
      </View>
    );
  // 탭 줄이 구분선을 그리고, 칸은 그 바로 아래에서 시작한다(캡처에서 구분선과 첫 줄 사이 틈이 없다)
  return (
    <View>
      <ProfileHeader
        profile={data}
        action={action}
        onStatPress={onStatPress}
        bottomSpacing={spacing.sm}
      />
      {tabs}
    </View>
  );
}

type HeaderSwipeAreaProps = {
  enabled: boolean;
  children: ReactNode;
};

/**
 * 머리(사진, 숫자, 버튼, 탭 줄)를 옆으로 끌면 아래 탭이 손가락을 따라 옆 탭(쇽, 기록)으로 넘어간다
 * (인스타그램처럼, 사용자 요청 2026-12-13, ADR-0015). 탭 위에 쌓아 연 프로필은 아래 탭 안이 아니라 끌 것이 없고,
 * 머리를 오른쪽으로 밀면 밀어서 뒤로 가기가 된다. 목록마다 머리가 있어 제스처도 따로 만든다
 */
function HeaderSwipeArea({ enabled, children }: HeaderSwipeAreaProps) {
  const tabSwipe = useTabPagerSwipe();
  const swipe = (tabSwipe ?? Gesture.Pan()).enabled(enabled && tabSwipe != null);
  return (
    <GestureDetector gesture={swipe}>
      <View>{children}</View>
    </GestureDetector>
  );
}

const NO_PROCESSING: readonly number[] = [];
const ALL_ONLY: readonly ProfileGridTab[] = ['all'];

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
  pager: { flex: 1, overflow: 'hidden' },
  // 지금 탭 목록을 위에 둔다. 겹친 옆 목록의 머리가 누르기를 가로채지 않게
  activePage: { zIndex: 1 },
  header: { borderBottomWidth: StyleSheet.hairlineWidth, marginBottom: GRID_GAP },
  row: { gap: GRID_GAP, marginBottom: GRID_GAP },
  state: { paddingVertical: 48 },
  fill: { flexGrow: 1 },
  locked: { flex: 1, justifyContent: 'center', paddingTop: LOCKED_MIN_GAP },
  footer: { paddingVertical: 16 },
});
