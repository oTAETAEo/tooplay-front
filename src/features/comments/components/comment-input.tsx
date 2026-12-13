import { Image } from 'expo-image';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useRecolorInput } from '@/shared/lib/use-recolor-input';
import { layout, radius, spacing, useTheme } from '@/shared/theme';
import { AppText, Icon } from '@/shared/ui';

import { COMMENT_MAX_LENGTH } from '../api';

/** 시안의 입력창 왼쪽 내 사진 */
const AVATAR_SIZE = 36;
/**
 * 입력창 한 줄 높이. 지정하지 않으면 iOS에서 이모지가 들어간 줄만 이모지 글꼴의 큰 줄 높이를
 * 따라 커지고, 입력창이 커서를 보이게 하려고 글을 위로 밀어 올린다. 글자 크기(s, 15)에
 * 이모지가 잘리지 않는 높이로 고정한다.
 */
const INPUT_LINE_HEIGHT = 20;

type CommentInputProps = {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  /** 보내는 중에는 게시를 막아 두 번 보내지 않게 한다 */
  submitting: boolean;
  placeholder: string;
  avatarUrl: string | null;
};

/** 내 사진, 댓글 입력창, 게시 버튼. 공백뿐인 내용은 보낼 수 없다(백엔드 @NotBlank). */
export function CommentInput({
  value,
  onChangeText,
  onSubmit,
  submitting,
  placeholder,
  avatarUrl,
}: CommentInputProps) {
  const { t } = useTranslation();
  const { colors, typography } = useTheme();
  const canSubmit = value.trim().length > 0 && !submitting;
  // 앱을 켠 채 라이트·다크가 바뀌면 이미 쓴 글자도 새 색으로 그리게 입력창을 새로 만든다
  const { key: inputKey, setInput, onFocus, onBlur } = useRecolorInput(colors.text);

  return (
    <View style={styles.row}>
      <View style={[styles.avatar, { backgroundColor: colors.surfaceSubtle }]}>
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <Icon name="personFill" size={22} color={colors.textDisabled} />
        )}
      </View>
      <View style={[styles.field, { borderColor: colors.border }]}>
        <BottomSheetTextInput
          key={inputKey}
          ref={setInput}
          onFocus={onFocus}
          onBlur={onBlur}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          maxLength={COMMENT_MAX_LENGTH}
          multiline
          style={[typography.s, styles.input, { color: colors.text }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('comments.post')}
          accessibilityState={{ disabled: !canSubmit }}
          disabled={!canSubmit}
          onPress={onSubmit}
          hitSlop={8}
        >
          <AppText variant="s" style={{ color: canSubmit ? colors.accent : colors.textDisabled }}>
            {t('comments.post')}
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + spacing.xs,
    paddingHorizontal: layout.screenMargin,
    paddingVertical: spacing.sm,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingLeft: spacing.md,
    paddingRight: spacing.md,
    minHeight: 44,
  },
  // 여러 줄이 되어도 너무 커지지 않게 한다(위아래 여백 16 + 4줄 × 20 = 96)
  input: {
    flex: 1,
    maxHeight: 96,
    paddingVertical: spacing.sm,
    lineHeight: INPUT_LINE_HEIGHT,
  },
});
