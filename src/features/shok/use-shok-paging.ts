import { useCallback, useState } from 'react';
import type { FlatListProps, LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** 미디어가 여러 장일 때 장 위치 점을 상태 표시줄 아래 이만큼 띄운다 */
const DOTS_TOP_GAP = 12;
/** 화면에 반쯤 넘게 보이는 글을 지금 글로 본다 */
export const SHOK_VIEWABILITY = { itemVisiblePercentThreshold: 60 };

type ViewableItemsChanged = NonNullable<FlatListProps<unknown>['onViewableItemsChanged']>;

/**
 * 쇽을 한 장씩 넘기는 목록(쇽 탭, 이어 보기)이 함께 쓰는 상태.
 * 글 한 장의 크기는 목록이 차지한 크기(onLayout)이고, 화면에 가장 많이 보이는 글이 지금 글(activeIndex)이다.
 */
export function useShokPaging(initialIndex = 0) {
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [activeIndex, setActiveIndex] = useState(initialIndex);

  // FlatList는 이 콜백이 바뀌면 에러를 낸다. 한 번만 만든다.
  const onViewableItemsChanged = useCallback<ViewableItemsChanged>(({ viewableItems }) => {
    const first = viewableItems.find((item) => item.isViewable);
    if (first?.index != null) setActiveIndex(first.index);
  }, []);

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
  }, []);

  // 글 한 장이 목록 높이 전체라 위치를 재지 않고 계산한다(initialScrollIndex도 이 값으로 바로 간다)
  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({ length: size.height, offset: size.height * index, index }),
    [size.height],
  );

  return {
    size,
    onLayout,
    activeIndex,
    setActiveIndex,
    onViewableItemsChanged,
    getItemLayout,
    dotsTop: insets.top + DOTS_TOP_GAP,
  };
}
