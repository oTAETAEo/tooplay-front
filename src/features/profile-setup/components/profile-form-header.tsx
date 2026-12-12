import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/shared/theme';
import { AppText, Icon } from '@/shared/ui';

/** 상단 바: 높이 48, 뒤로 버튼 터치 영역 44(아이콘 왼쪽 20) */
const HEADER_HEIGHT = 48;
const BACK_TOUCH = 44;
const BACK_LEFT = 10;

type ProfileFormHeaderProps = {
  title: string;
};

/** 프로필 폼 화면(가입, 편집)의 머리: 안전 영역, 뒤로 버튼, 가운데 제목, 아래 선 */
export function ProfileFormHeader({ title }: ProfileFormHeaderProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  return (
    <View style={[styles.header, { paddingTop: insets.top, borderBottomColor: colors.border }]}>
      <View style={styles.headerBar}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          style={styles.back}
        >
          <Icon name="chevronLeft" color={colors.text} />
        </Pressable>
        <AppText variant="l" accessibilityRole="header">
          {title}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBar: {
    height: HEADER_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  back: {
    position: 'absolute',
    left: BACK_LEFT,
    width: BACK_TOUCH,
    height: BACK_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
