import Svg, { Path } from 'react-native-svg';

/**
 * 아이콘 모양. Google Material Symbols(Outlined, 굵기 400, 24px)의 SVG 경로를 그대로 옮겼다.
 * 출처: https://github.com/google/material-design-icons (symbols/web/<이름>/materialsymbolsoutlined)
 * 라이선스: Apache License 2.0
 * 새 아이콘은 같은 곳에서 가져와 이름(snake_case를 camelCase로)과 경로를 추가한다.
 */
const PATHS = {
  description:
    'M320-240h320v-80H320v80Zm0-160h320v-80H320v80ZM240-80q-33 0-56.5-23.5T160-160v-640q0-33 23.5-56.5T240-880h320l240 240v480q0 33-23.5 56.5T720-80H240Zm280-520v-200H240v640h480v-440H520ZM240-800v200-200 640-640Z',
  shieldLock:
    'M480-80q-139-35-229.5-159.5T160-516v-244l320-120 320 120v244q0 152-90.5 276.5T480-80Zm0-84q104-33 172-132t68-220v-189l-240-90-240 90v189q0 121 68 220t172 132Zm0-316Zm-80 160h160q17 0 28.5-11.5T600-360v-120q0-17-11.5-28.5T560-520v-40q0-33-23.5-56.5T480-640q-33 0-56.5 23.5T400-560v40q-17 0-28.5 11.5T360-480v120q0 17 11.5 28.5T400-320Zm40-200v-40q0-17 11.5-28.5T480-600q17 0 28.5 11.5T520-560v40h-80Z',
  chevronRight: 'M504-480 320-664l56-56 240 240-240 240-56-56 184-184Z',
} as const;

export type IconName = keyof typeof PATHS;

type IconProps = {
  name: IconName;
  /** 한 변 길이(pt). Material Symbols 기본은 24 */
  size?: number;
  /** useTheme()의 colors 값을 넘긴다 */
  color: string;
};

/** 꾸밈용 아이콘. 스크린 리더에는 읽히지 않으니, 뜻이 있으면 감싸는 쪽에 라벨을 단다. */
export function Icon({ name, size = 24, color }: IconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 -960 960 960"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Path d={PATHS[name]} fill={color} />
    </Svg>
  );
}
