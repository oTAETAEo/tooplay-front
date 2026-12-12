import { useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Keyboard,
  type FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getErrorMessage } from '@/shared/i18n';
import { formatCount } from '@/shared/lib/number-format';
import { openProfile } from '@/shared/lib/profile-routes';
import { fontFamily, useTheme } from '@/shared/theme';
import { AppText, Icon, useToast } from '@/shared/ui';

import { FollowListPage } from './components/follow-list-page';
import { FollowTabBar } from './components/follow-tab-bar';
import { useFollowOwner, useRemoveFollow } from './queries';
import { FOLLOW_TABS, type FollowOwner, type FollowTab, type FollowUser } from './types';

/** 위쪽 머리 높이(프로필 탭 제목 줄과 같다) */
const HEADER_HEIGHT = 52;
const BACK_ICON_SIZE = 28;

type FollowsScreenProps = {
  /** 누구의 목록인지. 내 목록만 X로 정리할 수 있다 */
  owner?: FollowOwner;
  /** 프로필에서 누른 숫자의 탭 */
  initialTab: FollowTab;
  onBack: () => void;
};

/**
 * 팔로워·팔로잉·친구 목록(docs/superpowers/specs/2026-12-12-follow-lists-design.md).
 * 남의 목록도 같은 화면이고 X만 없다(2026-12-12-user-follow-lists-design.md).
 * 탭 세 장을 가로로 넘기고, 탭 줄의 밑줄이 손가락을 따라 움직인다. 줄을 누르면 그 사람의 프로필을 연다.
 */
export function FollowsScreen({ owner = 'me', initialTab, onBack }: FollowsScreenProps) {
  const { t } = useTranslation();
  const { colors, layout } = useTheme();
  const { width } = useWindowDimensions();
  const toast = useToast();
  const profile = useFollowOwner(owner);
  const mine = owner === 'me';

  const initialIndex = FOLLOW_TABS.indexOf(initialTab);
  const [index, setIndex] = useState(initialIndex);
  // 가로 목록의 스크롤 위치. 처음 한 번만 만든다
  const [scrollX] = useState(() => new Animated.Value(initialIndex * width));
  const pagerRef = useRef<FlatList<FollowTab>>(null);

  // 토스트는 화면 아래에 뜬다. 검색 중이면 키보드에 가리니 내리고 띄운다
  // (확인 창을 띄우기 전에 내려도 창이 닫히면 iOS가 검색창에 키보드를 다시 올린다)
  const showError = (error: unknown) => {
    Keyboard.dismiss();
    toast.show(getErrorMessage(error));
  };
  const removeFollower = useRemoveFollow('followers', { onError: showError });
  const unfollow = useRemoveFollow('followings', { onError: showError });

  const counts: Record<FollowTab, number | undefined> = {
    followers: profile.data?.followerCount,
    followings: profile.data?.followingCount,
    friends: profile.data?.friendCount,
  };
  const labels = FOLLOW_TABS.map((tab) => {
    const name = t(`follows.tabs.${tab}`);
    const count = counts[tab];
    return count === undefined ? name : t('follows.tabWithCount', { n: formatCount(count), name });
  });

  const confirmRemove = (tab: 'followers' | 'followings', user: FollowUser) => {
    const isFollower = tab === 'followers';
    const message = isFollower
      ? t('follows.removeFollowerConfirm', { nickName: user.nickName })
      : t('follows.unfollowConfirm', { nickName: user.nickName });
    const action = isFollower ? t('follows.removeFollower') : t('follows.unfollow');
    const mutation = isFollower ? removeFollower : unfollow;
    Alert.alert(message, undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: action, style: 'destructive', onPress: () => mutation.mutate(user.userId) },
    ]);
  };

  const openUser = (user: FollowUser) => {
    // 검색하다 누르면 키보드가 다음 화면에 남는다
    Keyboard.dismiss();
    openProfile(user.userId);
  };

  const goToTab = (next: number) => {
    // 검색창마다 탭에 속한다. 키보드를 남기면 숨은 탭의 검색창에 글자가 들어간다
    Keyboard.dismiss();
    setIndex(next);
    pagerRef.current?.scrollToIndex({ index: next, animated: true });
  };

  const onMomentumScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width > 0) setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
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
            {
              fontFamily: fontFamily.semiBold,
              left: layout.screenMargin + BACK_ICON_SIZE,
              right: layout.screenMargin + BACK_ICON_SIZE,
            },
          ]}
        >
          {profile.data?.nickName ?? ''}
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          hitSlop={8}
          onPress={onBack}
        >
          <Icon name="chevronLeft" size={BACK_ICON_SIZE} color={colors.text} />
        </Pressable>
      </View>

      <FollowTabBar
        labels={labels}
        index={index}
        scrollX={scrollX}
        pageWidth={width}
        onPress={goToTab}
      />

      <Animated.FlatList<FollowTab>
        ref={pagerRef}
        testID="follows-pager"
        keyboardDismissMode="on-drag"
        data={FOLLOW_TABS}
        keyExtractor={(tab) => tab}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={initialIndex}
        getItemLayout={(_data, i) => ({ length: width, offset: width * i, index: i })}
        initialNumToRender={FOLLOW_TABS.length}
        keyboardShouldPersistTaps="handled"
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
          useNativeDriver: true,
        })}
        scrollEventThrottle={16}
        onMomentumScrollEnd={onMomentumScrollEnd}
        renderItem={({ item: tab }) => (
          <FollowListPage
            owner={owner}
            tab={tab}
            width={width}
            onRemovePress={
              mine && tab !== 'friends' ? (user) => confirmRemove(tab, user) : undefined
            }
            onUserPress={openUser}
          />
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { height: HEADER_HEIGHT, flexDirection: 'row', alignItems: 'center' },
  title: { position: 'absolute', textAlign: 'center' },
});
