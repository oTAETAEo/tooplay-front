import type { ComponentRef, RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { AppText, Icon } from '@/shared/ui';

/** 둥근 칸 높이와 돋보기 크기. 팔로우 목록 검색창(follow-list-page)과 같은 값 */
const SEARCH_HEIGHT = 36;
const SEARCH_ICON_SIZE = 20;
/** 북마크 아이콘 크기 */
const BOOKMARK_ICON_SIZE = 24;
/** 쇽 검색어 최대 길이. 백엔드가 100자를 넘는 검색어는 400(G002/V004)으로 거절한다(team-tooplay/backend#555) */
export const SEARCH_KEYWORD_MAX = 100;

type SearchBarProps = {
  value: string;
  onChangeText: (text: string) => void;
  /** 입력칸에 커서가 있으면 true. 오른쪽이 북마크에서 취소로 바뀐다 */
  focused: boolean;
  onFocus: () => void;
  onCancel: () => void;
  onSubmit: () => void;
  onBookmarkPress: () => void;
  /** 화면이 입력칸을 blur, focus할 때 쓴다 */
  inputRef: RefObject<ComponentRef<typeof TextInput> | null>;
};

/** 검색 탭 맨 위 검색창. 오른쪽은 입력 중이면 취소, 아니면 저장한 글(북마크) 버튼 */
export function SearchBar({
  value,
  onChangeText,
  focused,
  onFocus,
  onCancel,
  onSubmit,
  onBookmarkPress,
  inputRef,
}: SearchBarProps) {
  const { t } = useTranslation();
  const { colors, spacing, layout, radius, typography } = useTheme();

  return (
    <View
      style={[
        styles.row,
        { paddingHorizontal: layout.screenMargin, paddingVertical: spacing.sm, gap: spacing.md },
      ]}
    >
      <View
        style={[
          styles.search,
          {
            paddingHorizontal: spacing.sm,
            gap: spacing.xs,
            borderRadius: radius.full,
            backgroundColor: colors.secondaryButton,
          },
        ]}
      >
        <Icon name="search" size={SEARCH_ICON_SIZE} color={colors.textSecondary} />
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          onFocus={onFocus}
          onSubmitEditing={onSubmit}
          placeholder={t('search.search')}
          placeholderTextColor={colors.textSecondary}
          accessibilityLabel={t('search.search')}
          maxLength={SEARCH_KEYWORD_MAX}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={[styles.input, typography.s, { color: colors.text }]}
        />
      </View>
      {focused ? (
        <Pressable
          accessibilityRole="button"
          onPress={onCancel}
          hitSlop={8}
          style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
        >
          <AppText variant="s">{t('common.cancel')}</AppText>
        </Pressable>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('search.bookmark')}
          onPress={onBookmarkPress}
          hitSlop={8}
          style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
        >
          <Icon name="bookmark" size={BOOKMARK_ICON_SIZE} color={colors.text} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  search: { flex: 1, height: SEARCH_HEIGHT, flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, paddingVertical: 0 },
});
