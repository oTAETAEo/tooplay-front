import { StyleSheet, Switch, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

/** 줄 최소 높이(스위치 31 + 위아래 여백) */
const ROW_MIN_HEIGHT = 44;

type ToggleRowProps = {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  /** 이름 아래 작은 안내 */
  hint?: string;
  disabled?: boolean;
};

/** 이름과 켜고 끄는 스위치 한 줄 */
export function ToggleRow({ label, value, onChange, hint, disabled = false }: ToggleRowProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <AppText variant="s" tone={disabled ? 'secondary' : undefined}>
          {label}
        </AppText>
        {hint && (
          <AppText variant="xs" style={{ color: colors.textDisabled }}>
            {hint}
          </AppText>
        )}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        accessibilityLabel={label}
        trackColor={{ false: colors.border, true: colors.accent }}
        ios_backgroundColor={colors.border}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: ROW_MIN_HEIGHT, gap: 12 },
  text: { flex: 1, gap: 2 },
});
