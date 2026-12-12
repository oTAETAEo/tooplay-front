import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getErrorMessage } from '@/shared/i18n';
import { useTheme } from '@/shared/theme';
import { EmptyView, ErrorView, Icon, LoadingView, useToast } from '@/shared/ui';

import { useFollowList } from '../queries';
import type { FollowOwner, FollowTab, FollowUser } from '../types';
import { SEARCH_DEBOUNCE_MS, useDebouncedValue } from '@/shared/lib/use-debounced-value';
import { FollowRow } from './follow-row';

/** 검색창 높이. 사용자가 준 인스타그램 캡처(3배, 폭 924px)에서 약 92px을 360pt 폭으로 옮긴 값 */
const SEARCH_HEIGHT = 36;
const SEARCH_ICON_SIZE = 20;

type FollowListPageProps = {
  /** 누구의 목록인지 */
  owner: FollowOwner;
  tab: FollowTab;
  /** 가로 목록 한 장의 폭 */
  width: number;
  /** 있으면 줄마다 X를 둔다. 친구 탭과 남의 목록은 넘기지 않는다 */
  onRemovePress?: (user: FollowUser) => void;
  /** 줄을 누르면 부른다 */
  onUserPress: (user: FollowUser) => void;
};

/** 탭 한 장. 검색어와 목록은 탭마다 따로 가진다. */
export function FollowListPage({
  owner,
  tab,
  width,
  onRemovePress,
  onUserPress,
}: FollowListPageProps) {
  const { t } = useTranslation();
  const { colors, spacing, radius, layout, typography } = useTheme();
  const toast = useToast();
  const insets = useSafeAreaInsets();

  const [text, setText] = useState('');
  const keyword = useDebouncedValue(text.trim(), SEARCH_DEBOUNCE_MS);
  const list = useFollowList(owner, tab, keyword);
  // 당겨서 새로고침 표시는 사람이 당겼을 때만 켠다. X로 지운 뒤 목록을 다시 받을 때마다 켜면 목록이 출렁인다
  const [pulling, setPulling] = useState(false);

  // 페이지 사이에 관계가 바뀌면 같은 사람이 두 번 올 수 있다. 같은 key가 두 번 나오면 목록이 깨진다.
  const users = uniqueByUserId(list.data?.pages.flatMap((page) => page.items) ?? []);
  const removeLabel =
    tab === 'followers'
      ? t('follows.removeFollower')
      : tab === 'followings'
        ? t('follows.unfollow')
        : undefined;

  // 이미 줄이 보이는 상태에서 실패하면 목록은 두고 토스트로만 알린다.
  const showError = (result: { isError: boolean; error: unknown }) => {
    if (result.isError) toast.show(getErrorMessage(result.error));
  };

  const body = () => {
    if (list.isPending) return <LoadingView />;
    if (list.isError && !list.data)
      return <ErrorView error={list.error} onRetry={() => list.refetch()} />;
    return (
      <FlatList<FollowUser>
        testID={`follow-list-${tab}`}
        data={users}
        keyExtractor={(item) => String(item.userId)}
        renderItem={({ item }) => (
          <FollowRow
            user={item}
            removeLabel={removeLabel}
            onRemovePress={onRemovePress}
            onPress={onUserPress}
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <EmptyView title={keyword ? t('follows.searchEmpty') : t(`follows.empty.${tab}`)} />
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
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        // 탭 바가 없는 화면이라 목록 끝이 홈 인디케이터에 겹치지 않게 띄운다
        contentContainerStyle={{ paddingBottom: insets.bottom }}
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
    <View style={{ width, flex: 1 }}>
      <View
        style={[
          styles.search,
          {
            marginHorizontal: layout.screenMargin,
            marginVertical: spacing.sm,
            paddingHorizontal: spacing.sm,
            gap: spacing.xs,
            borderRadius: radius.full,
            backgroundColor: colors.secondaryButton,
          },
        ]}
      >
        <Icon name="search" size={SEARCH_ICON_SIZE} color={colors.textSecondary} />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t('follows.search')}
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel={t('follows.search')}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={[styles.input, typography.s, { color: colors.text }]}
        />
      </View>
      <View style={styles.body}>{body()}</View>
    </View>
  );
}

function uniqueByUserId(users: FollowUser[]) {
  const seen = new Set<number>();
  return users.filter((user) => (seen.has(user.userId) ? false : (seen.add(user.userId), true)));
}

const styles = StyleSheet.create({
  search: { height: SEARCH_HEIGHT, flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, paddingVertical: 0 },
  body: { flex: 1 },
  empty: { paddingVertical: 48 },
  footer: { paddingVertical: 16 },
});
