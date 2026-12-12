import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/shared/theme';

import { Icon } from './icon';

type AvatarProps = {
  /** 사진 주소. 없으면 옅은 바탕 위에 사람 아이콘을 그린다 */
  uri?: string | null;
  /** 원 지름(pt) */
  size: number;
  /** 사진이 없을 때 사람 아이콘 크기. 기본은 지름의 0.6배(지름 36이면 22) */
  iconSize?: number;
  /** 테두리처럼 쓰는 쪽마다 다른 모양 */
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** 동그란 작성자 사진. 피드, 글 상세, 쇽, 댓글이 같이 쓴다. */
export function Avatar({
  uri,
  size,
  iconSize = Math.round(size * 0.6),
  style,
  testID,
}: AvatarProps) {
  const { colors } = useTheme();

  return (
    <View
      testID={testID}
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.surfaceSubtle,
        },
        style,
      ]}
    >
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <Icon name="personFill" size={iconSize} color={colors.textDisabled} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
