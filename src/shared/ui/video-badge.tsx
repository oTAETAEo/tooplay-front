import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/shared/theme';

import { Icon } from './icon';

/** 동영상 썸네일 가운데에 겹치는 재생 표시. 부모 크기를 꽉 채운다. */
export function VideoBadge() {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View style={[StyleSheet.absoluteFill, styles.center]} accessibilityLabel={t('common.video')}>
      <Icon name="playCircle" size={48} color={colors.textInverse} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
