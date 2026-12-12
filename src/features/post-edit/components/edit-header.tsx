import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/shared/theme';
import { AppText, Icon } from '@/shared/ui';

/** 상단 바: 높이 48, 닫기 버튼 터치 영역 44(프로필 편집 머리와 같은 수치) */
const HEADER_HEIGHT = 48;
const CLOSE_TOUCH = 44;
const CLOSE_LEFT = 10;

type EditHeaderProps = {
  onClose: () => void;
};

/** 글 수정 화면의 머리: 안전 영역, 닫기 버튼, 가운데 제목, 아래 선 */
export function EditHeader({ onClose }: EditHeaderProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  return (
    <View style={[styles.header, { paddingTop: insets.top, borderBottomColor: colors.border }]}>
      <View style={styles.bar}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('postEdit.close')}
          style={styles.close}
        >
          <Icon name="close" color={colors.text} />
        </Pressable>
        <AppText variant="l" accessibilityRole="header">
          {t('postEdit.title')}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { borderBottomWidth: StyleSheet.hairlineWidth },
  bar: { height: HEADER_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  close: {
    position: 'absolute',
    left: CLOSE_LEFT,
    width: CLOSE_TOUCH,
    height: CLOSE_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
