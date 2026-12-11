import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { Icon } from '@/shared/ui';

/** 시안: 사진 지름 104, 테두리 3. 카메라 버튼 지름 32, 중심이 사진 중심에서 오른쪽 32, 아래 33 */
const SIZE = 104;
const RING = 3;
const CAMERA_SIZE = 32;
const CAMERA_CENTER_OFFSET = { x: 32, y: 33 };

type ProfileAvatarProps = {
  uri: string | null;
  onPress: () => void;
};

export function ProfileAvatar({ uri, onPress }: ProfileAvatarProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('profileSetup.photo.label')}
      style={styles.container}
    >
      <View
        style={[
          styles.photo,
          {
            backgroundColor: colors.surfaceSubtle,
            borderColor: colors.surface,
            shadowColor: colors.shadow,
          },
        ]}
      >
        {uri ? (
          <Image testID="profile-photo" source={{ uri }} style={styles.image} contentFit="cover" />
        ) : (
          <Icon name="person" size={56} color={colors.textDisabled} />
        )}
      </View>
      <View
        style={[
          styles.camera,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            shadowColor: colors.shadow,
          },
        ]}
      >
        <Icon name="photoCamera" size={18} color={colors.textSecondary} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    width: SIZE,
    height: SIZE,
    alignSelf: 'center',
  },
  photo: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: RING,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  camera: {
    position: 'absolute',
    left: SIZE / 2 + CAMERA_CENTER_OFFSET.x - CAMERA_SIZE / 2,
    top: SIZE / 2 + CAMERA_CENTER_OFFSET.y - CAMERA_SIZE / 2,
    width: CAMERA_SIZE,
    height: CAMERA_SIZE,
    borderRadius: CAMERA_SIZE / 2,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
});
