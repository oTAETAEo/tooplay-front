import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { fontFamily, useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

type EditFieldProps = {
  label: string;
  /** 이름 줄 오른쪽(글자 수 등) */
  accessory?: string;
  /** 칸 아래 안내 문구 */
  hint?: string;
  /** 칸 아래 에러 문구(이미 번역됨). 있으면 안내 문구 대신 보인다 */
  error?: string;
  children: ReactNode;
};

/** 이름 줄 아래 8에 칸, 그 아래 6에 안내나 에러(프로필 폼의 칸과 같은 간격) */
export function EditField({ label, accessory, hint, error, children }: EditFieldProps) {
  const { colors } = useTheme();
  const note = error ?? hint;

  return (
    <View>
      <View style={styles.labelRow}>
        <AppText variant="s" style={styles.label}>
          {label}
        </AppText>
        {accessory && (
          <AppText variant="xs" style={[styles.accessory, { color: colors.textDisabled }]}>
            {accessory}
          </AppText>
        )}
      </View>
      <View style={styles.control}>{children}</View>
      {note && (
        <AppText
          variant="xs"
          accessibilityLiveRegion={error ? 'polite' : undefined}
          style={[styles.note, { color: error ? colors.danger : colors.textDisabled }]}
        >
          {note}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  labelRow: { flexDirection: 'row', alignItems: 'center', minHeight: 24 },
  label: { fontFamily: fontFamily.semiBold },
  accessory: { marginLeft: 'auto' },
  control: { marginTop: 8 },
  note: { marginTop: 6 },
});
