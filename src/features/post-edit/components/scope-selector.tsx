import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import { ACTIVITY_SCOPES, type ActivityScope } from '../types';

/** 네 칸 같은 너비, 사이 8, 높이 44(프로필 폼의 성별 선택과 같은 모양) */
const GAP = 8;
const HEIGHT = 44;
/** 쇽에 올려 전체 공개로 고정되었을 때 */
const DISABLED_OPACITY = 0.5;

type ScopeSelectorProps = {
  value: ActivityScope;
  onChange: (value: ActivityScope) => void;
  /** 쇽에 올리면 서버가 전체 공개로 바꾸므로 고를 수 없다 */
  disabled?: boolean;
};

/** 글 공개 범위: 전체 공개, 팔로워, 친구, 비공개 중 하나 */
export function ScopeSelector({ value, onChange, disabled = false }: ScopeSelectorProps) {
  const { t } = useTranslation();
  const { colors, radius } = useTheme();

  return (
    <View
      style={[styles.row, disabled && styles.disabled]}
      accessibilityRole="radiogroup"
      accessibilityState={{ disabled }}
    >
      {ACTIVITY_SCOPES.map((scope) => {
        const selected = scope === value;
        return (
          <Pressable
            key={scope}
            onPress={() => onChange(scope)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled }}
            style={[
              styles.option,
              {
                borderRadius: radius.md,
                borderColor: selected ? colors.accent : colors.border,
                backgroundColor: colors.surface,
              },
            ]}
          >
            <AppText
              variant="xs"
              numberOfLines={1}
              style={{ color: selected ? colors.accent : colors.textSecondary }}
            >
              {t(`postEdit.scope.${scope}`)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: GAP },
  disabled: { opacity: DISABLED_OPACITY },
  option: {
    flex: 1,
    height: HEIGHT,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
