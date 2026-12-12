import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { formatCount } from '@/shared/lib/number-format';
import { layout, useTheme } from '@/shared/theme';
import { AppText, Icon } from '@/shared/ui';

import type { LibraryAlbum } from '../media-library';

const ROW_HEIGHT = 56;

type AlbumListProps = {
  albums: LibraryAlbum[];
  /** 지금 보고 있는 앨범. null은 최근 항목(보관함 전체) */
  selectedId: string | null;
  onSelect: (album: { id: string | null; title: string }) => void;
};

/** 앨범 고르기 목록. 맨 위는 최근 항목(보관함 전체) */
export function AlbumList({ albums, selectedId, onSelect }: AlbumListProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const rows: { id: string | null; title: string; count: number | null }[] = [
    { id: null, title: t('postEdit.picker.recent'), count: null },
    ...albums,
  ];

  return (
    <FlatList
      data={rows}
      keyExtractor={(item) => item.id ?? 'recent'}
      renderItem={({ item }) => {
        const selected = item.id === selectedId;
        return (
          <Pressable
            onPress={() => onSelect(item)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={[styles.row, { borderBottomColor: colors.border }]}
          >
            <View style={styles.text}>
              <AppText variant="m" numberOfLines={1}>
                {item.title}
              </AppText>
              {item.count !== null && (
                <AppText variant="s" tone="secondary">
                  {t('postEdit.picker.albumCount', { n: formatCount(item.count) })}
                </AppText>
              )}
            </View>
            {selected && <Icon name="check" color={colors.primary} />}
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: ROW_HEIGHT,
    paddingHorizontal: layout.screenMargin,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1, gap: 2 },
});
