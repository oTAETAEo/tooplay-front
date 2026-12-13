import { Platform, type ViewStyle } from 'react-native';

/** 사진·영상 위 흰 아이콘의 옅은 그림자 반경(pt). 쇽 오른쪽 버튼, 프로필 격자 표시가 함께 쓴다 */
export const ICON_SHADOW_RADIUS = 3;

/**
 * 흰 아이콘 둘레의 그림자. 아이콘을 감싸는 View에 준다. 반경은 기본 ICON_SHADOW_RADIUS이고,
 * 흰 바탕에서도 읽혀야 하는 작은 글자는 진한 색(mediaShadowStrong)과 더 큰 반경을 넘긴다.
 * iOS는 배경 없는 뷰의 그림자가 내용(아이콘) 모양을 따른다.
 * Android는 그림자 속성이 배경이 있어야 그려져서 filter의 dropShadow를 쓴다.
 */
export function iconShadow(color: string, radius: number = ICON_SHADOW_RADIUS): ViewStyle {
  return Platform.select<ViewStyle>({
    ios: {
      shadowColor: color,
      shadowOpacity: 1,
      shadowRadius: radius,
      shadowOffset: { width: 0, height: 1 },
    },
    default: {
      filter: [
        {
          dropShadow: { offsetX: 0, offsetY: 1, standardDeviation: radius, color },
        },
      ],
    },
  });
}
