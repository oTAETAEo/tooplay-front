import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import { GENDERS, type Gender } from '../types';

/** 시안: 세 칸 같은 너비, 사이 10, 높이 44 */
const GAP = 10;
const HEIGHT = 44;

type GenderSelectorProps = {
  value: Gender | null;
  onChange: (value: Gender | null) => void;
};

/** 남성, 여성, 선택안함 중 하나. 선택안함은 null(서버에 보내지 않음) */
export function GenderSelector({ value, onChange }: GenderSelectorProps) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();
  const options = [
    ...GENDERS.map((gender) => ({
      value: gender,
      label: t(`profileSetup.genderOption.${gender}`),
    })),
    { value: null, label: t('profileSetup.genderOption.none') },
  ];

  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.label}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={[
              styles.option,
              {
                borderRadius: radius.md,
                borderColor: selected ? colors.accent : colors.border,
                backgroundColor: colors.surface,
              },
            ]}
          >
            <AppText variant="s" style={{ color: selected ? colors.accent : colors.textSecondary }}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: GAP,
  },
  option: {
    flex: 1,
    height: HEIGHT,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
