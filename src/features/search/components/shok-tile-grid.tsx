import type { ComponentType, ReactElement } from 'react';
import { FlatList, useWindowDimensions, View } from 'react-native';

import type { ShokTile as ShokTileData } from '@/shared/api/shok-tiles';
import { LoadingView } from '@/shared/ui';

import { ShokTile } from './shok-tile';

/** 칸 사이 간격(pt). 시안(924px폭)의 칸 306×411px 사이 약 1px 틈 근거 */
const TILE_GAP = 1;
const COLUMNS = 3;

type ShokTileGridProps = {
  tiles: ShokTileData[];
  onPressTile: (postId: number) => void;
  onEndReached: () => void;
  refreshing?: boolean;
  onRefresh?: () => void;
  ListEmptyComponent?: ComponentType | ReactElement;
  /** 다음 쪽을 받는 중이면 맨 아래에 로딩을 보인다 */
  footerLoading: boolean;
  testID?: string;
};

/** 3열 쇽 격자. 칸 너비는 화면 폭에서 칸 사이 틈 두 개를 빼고 셋으로 나눈다 */
export function ShokTileGrid({
  tiles,
  onPressTile,
  onEndReached,
  refreshing,
  onRefresh,
  ListEmptyComponent,
  footerLoading,
  testID,
}: ShokTileGridProps) {
  const { width } = useWindowDimensions();
  const tileWidth = (width - (COLUMNS - 1) * TILE_GAP) / COLUMNS;

  return (
    <FlatList
      testID={testID}
      data={tiles}
      keyExtractor={(tile) => String(tile.postId)}
      numColumns={COLUMNS}
      columnWrapperStyle={{ gap: TILE_GAP }}
      ItemSeparatorComponent={() => <View style={{ height: TILE_GAP }} />}
      renderItem={({ item }) => <ShokTile tile={item} width={tileWidth} onPress={onPressTile} />}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.5}
      refreshing={refreshing}
      onRefresh={onRefresh}
      ListEmptyComponent={ListEmptyComponent}
      ListFooterComponent={footerLoading ? <LoadingView /> : undefined}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
    />
  );
}
