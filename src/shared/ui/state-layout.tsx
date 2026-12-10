import { View, type ViewProps } from 'react-native';

import { useTheme } from '@/shared/theme';

/** 로딩, 에러, 빈 화면이 공통으로 쓰는 가운데 정렬 틀. 화면 전체 또는 목록 영역을 채운다. */
export function StateLayout({ style, ...rest }: ViewProps) {
  const { layout, spacing } = useTheme();

  return (
    <View
      style={[
        {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: layout.screenMargin,
          gap: spacing.xs,
        },
        style,
      ]}
      {...rest}
    />
  );
}
