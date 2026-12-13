import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useTheme } from '@/shared/theme';
import { AppText, Icon } from '@/shared/ui';

import { addTags, MAX_TAGS, splitTagInput } from '../edit-form';

/** 입력칸 높이와 밑줄(프로필 폼 입력칸과 같다) */
const INPUT_HEIGHT = 44;
/** 태그 하나의 글자 수. 서버 제한은 명세에 없어 화면에서만 둔다 */
const TAG_MAX_LENGTH = 30;
const CHIP_HEIGHT = 32;
const CHIP_ICON = 16;

type TagInputProps = {
  value: string[];
  onChange: (tags: string[]) => void;
  /** 입력칸의 글(아직 칩이 아닌 것). 폼이 들고 있어 완료를 누르지 않고 저장해도 태그에 들어간다 */
  draft: string;
  onDraftChange: (draft: string) => void;
};

/**
 * 태그 칩과 입력칸. 완료(엔터)를 누르거나, 띄어쓰기·쉼표를 치거나, 입력칸을 벗어나면 칩이 된다(`#` 붙여 저장).
 * 붙여 넣은 글도 띄어쓰기·쉼표로 나눈다. 대소문자만 다른 같은 태그는 다시 넣지 않고,
 * 10개가 차면 입력칸을 막는다. 칩을 누르면 뺀다.
 */
export function TagInput({ value, onChange, draft, onDraftChange }: TagInputProps) {
  const { t } = useTranslation();
  const { colors, typography, radius, scheme } = useTheme();
  const full = value.length >= MAX_TAGS;

  const add = (inputs: string[]) => {
    const next = addTags(value, inputs);
    if (next.length !== value.length) onChange(next);
    return next;
  };

  const commit = () => {
    add([draft]);
    onDraftChange('');
  };

  const onChangeText = (text: string) => {
    const { complete, rest } = splitTagInput(text);
    const next = complete.length > 0 ? add(complete) : value;
    // 붙여 넣다 10개가 차면 남은 글은 버린다(입력칸이 막혀 지울 수 없다)
    onDraftChange(next.length >= MAX_TAGS ? '' : rest);
  };

  return (
    <View>
      {value.length > 0 && (
        <View style={styles.chips}>
          {value.map((tag) => (
            <Pressable
              key={tag}
              onPress={() => onChange(value.filter((item) => item !== tag))}
              accessibilityRole="button"
              accessibilityLabel={t('postEdit.removeTag', { tag })}
              style={[
                styles.chip,
                { backgroundColor: colors.surfaceSubtle, borderRadius: radius.full },
              ]}
            >
              <AppText variant="xs">{tag}</AppText>
              <Icon name="close" size={CHIP_ICON} color={colors.textSecondary} />
            </Pressable>
          ))}
        </View>
      )}
      <TextInput
        value={draft}
        onChangeText={onChangeText}
        onSubmitEditing={commit}
        onBlur={commit}
        submitBehavior="submit"
        editable={!full}
        maxLength={TAG_MAX_LENGTH}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="done"
        placeholder={t('postEdit.tagsPlaceholder')}
        selectionColor={colors.link}
        placeholderTextColor={colors.textDisabled}
        keyboardAppearance={scheme}
        accessibilityLabel={t('postEdit.tagsLabel')}
        style={[typography.s, styles.input, { color: colors.text, borderColor: colors.border }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  chip: {
    height: CHIP_HEIGHT,
    paddingLeft: 12,
    paddingRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  input: { height: INPUT_HEIGHT, borderBottomWidth: 1 },
});
