import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { fontFamily, useTheme } from '@/shared/theme';
import { AppText, Icon, type IconName } from '@/shared/ui';

type FormFieldProps = {
  label: string;
  icon?: IconName;
  /** 이름 줄 오른쪽(이메일 "연동완료" 표시 등) */
  accessory?: ReactNode;
  /** 입력칸 아래 안내 문구 */
  hint?: string;
  error?: string;
  /** 테스트에서 에러 문구를 찾을 때 쓴다 */
  errorTestID?: string;
  children: ReactNode;
};

/** 시안: 이름 줄(아이콘 24, 글자 사이 4) 아래 8에 입력칸 */
export function FormField({
  label,
  icon,
  accessory,
  hint,
  error,
  errorTestID,
  children,
}: FormFieldProps) {
  const { colors } = useTheme();

  return (
    <View>
      <View style={styles.labelRow}>
        {icon && <Icon name={icon} color={colors.accent} />}
        <AppText variant="s" style={[styles.label, icon && styles.labelWithIcon]}>
          {label}
        </AppText>
        {accessory && <View style={styles.accessory}>{accessory}</View>}
      </View>
      <View style={styles.control}>{children}</View>
      {hint && (
        <AppText variant="xs" style={[styles.note, { color: colors.textDisabled }]}>
          {hint}
        </AppText>
      )}
      {error && (
        <AppText
          variant="xs"
          testID={errorTestID}
          accessibilityLiveRegion="polite"
          style={[styles.note, { color: colors.danger }]}
        >
          {error}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 24,
  },
  label: {
    fontFamily: fontFamily.semiBold,
  },
  labelWithIcon: {
    marginLeft: 4,
  },
  accessory: {
    marginLeft: 'auto',
  },
  control: {
    marginTop: 8,
  },
  note: {
    marginTop: 6,
  },
});
