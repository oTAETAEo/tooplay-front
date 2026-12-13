import { zodResolver } from '@hookform/resolvers/zod';
import { usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getErrorMessage } from '@/shared/i18n';
import { useRecolorInput } from '@/shared/lib/use-recolor-input';
import { useTheme } from '@/shared/theme';
import { AppText, ErrorView, LoadingView, PrimaryButton, useToast } from '@/shared/ui';

import { EditField } from './components/edit-field';
import { EditHeader } from './components/edit-header';
import { MediaStrip } from './components/media-strip';
import { MediaFlow } from './components/media-flow';
import { ScopeSelector } from './components/scope-selector';
import { TagInput } from './components/tag-input';
import { ToggleRow } from './components/toggle-row';
import {
  CONTENT_MAX_LENGTH,
  hasEditChanges,
  MAX_TAGS,
  postEditFormSchema,
  toEditFormValues,
  type PostEditFormInput,
  type PostEditFormValues,
} from './edit-form';
import { MAX_POST_MEDIA } from './media-file';
import { usePostEdit, useSavePostEdit } from './queries';
import {
  GRAPH_KEYS,
  type EditMediaItem,
  type GraphKey,
  type PickedMedia,
  type PostEditInfo,
} from './types';

/** 입력칸 높이와 밑줄 두께(프로필 폼과 같다) */
const INPUT_HEIGHT = 44;
/** 본문 칸의 최소 높이(네 줄 정도) */
const CONTENT_MIN_HEIGHT = 96;
/** 칸 사이 */
const FIELD_GAP = 24;
/** 화면 위 선에서 미디어 줄까지 */
const TOP = 16;
/** 버튼 아래 최소 여백(홈 인디케이터가 없는 기기) */
const BUTTON_BOTTOM = 22;

type PostEditScreenProps = {
  postId: number;
  onClose: () => void;
};

/**
 * 글 수정(docs/superpowers/specs/2026-12-13-post-edit-design.md). 미디어 줄과 글·설정 칸을 한 화면에 둔다.
 * 지금 값을 받아 오는 동안과 실패는 여기서, 폼은 받은 뒤에 그린다.
 */
export function PostEditScreen({ postId, onClose }: PostEditScreenProps) {
  const { colors } = useTheme();
  const info = usePostEdit(postId);

  if (info.data) return <EditForm postId={postId} info={info.data} onClose={onClose} />;
  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <EditHeader onClose={onClose} />
      {info.isError ? <ErrorView error={info.error} onRetry={info.refetch} /> : <LoadingView />}
    </View>
  );
}

/** 이번 화면에서 새로 넣은 미디어의 key(업로드 slotId). 서버 미디어(media-<id>)와 겹치지 않게 앞을 바꾼다 */
let nextNewMediaKey = 1;
const newMediaKey = () => `new-${nextNewMediaKey++}`;

/** 종목에서 쓰지 않는 그래프는 감춘다(러닝은 파워, 사이클링은 페이스를 서버가 끈다) */
function graphKeysFor(activityType: string | null): readonly GraphKey[] {
  const type = activityType?.toLowerCase();
  if (type === 'running') return GRAPH_KEYS.filter((key) => key !== 'power');
  if (type === 'cycling') return GRAPH_KEYS.filter((key) => key !== 'pace');
  return GRAPH_KEYS;
}

function EditForm({
  postId,
  info,
  onClose,
}: {
  postId: number;
  info: PostEditInfo;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { colors, typography, layout, scheme } = useTheme();
  // 앱을 켠 채 라이트·다크가 바뀌면 본문에 이미 쓴 글자도 새 색으로 그리게 입력창을 새로 만든다
  const contentRecolor = useRecolorInput(colors.text);
  const save = useSavePostEdit(postId);
  // 폼을 처음 만들 때의 서버 값. 저장하면 이 화면은 곧 닫히므로 그대로 둔다
  const [initial] = useState(() => toEditFormValues(info));
  const [saved, setSaved] = useState(false);
  // 막기 해제가 화면에 퍼지기 전에 닫혀도 확인 창이 뜨지 않게, 저장 성공을 ref로도 들고 있다
  const savedRef = useRef(false);

  const { control, handleSubmit, setValue, getValues } = useForm<
    PostEditFormInput,
    unknown,
    PostEditFormValues
  >({
    resolver: zodResolver(postEditFormSchema),
    defaultValues: initial,
  });
  const values = useWatch({ control }) as PostEditFormInput;
  const media = values.media;
  const changed = hasEditChanges(initial, values);

  const setMedia = (next: EditMediaItem[]) => {
    setValue('media', next, { shouldValidate: false });
    // 쇽은 미디어가 있어야 한다. 마지막 미디어를 빼면 쇽도 끈다
    if (next.length === 0) setValue('shokVisibility', false);
  };

  const [pickerOpen, setPickerOpen] = useState(false);
  const addPicked = (picked: PickedMedia[]) => {
    setPickerOpen(false);
    const added = picked.map((item): EditMediaItem => ({
      kind: 'new',
      key: newMediaKey(),
      ...item,
    }));
    if (added.length > 0) setMedia([...getValues('media'), ...added].slice(0, MAX_POST_MEDIA));
  };

  const moveMedia = (from: number, to: number) => {
    const next = [...getValues('media')];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setMedia(next);
  };

  // 저장이 끝나 막기가 풀린 다음에 닫는다(막은 채로 닫으면 확인 창이 뜬다)
  useEffect(() => {
    if (saved) onClose();
  }, [saved, onClose]);

  // 나갈 때는 repeat()을 부른다. 막기를 먼저 풀고 막았던 이동을 다시 보낸다(프로필 편집과 같다)
  usePreventRemove(changed && !saved, ({ repeat }) => {
    if (savedRef.current) {
      repeat();
      return;
    }
    Alert.alert(t('postEdit.leaveTitle'), undefined, [
      { text: t('postEdit.keepEditing'), style: 'cancel' },
      { text: t('postEdit.leave'), style: 'destructive', onPress: repeat },
    ]);
  });

  const onSubmit = async (form: PostEditFormValues) => {
    try {
      const result = await save.mutateAsync(form);
      toast.show(t(result.hasNewMedia ? 'postEdit.savedProcessing' : 'postEdit.saved'));
      savedRef.current = true;
      setSaved(true);
    } catch (error) {
      toast.show(getErrorMessage(error));
    }
  };
  // 저장을 빠르게 두 번 누르면 버튼이 꺼지기 전에 두 번 보낼 수 있어 ref로 한 번만 받는다
  const submittingRef = useRef(false);
  const submit = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    try {
      await handleSubmit(onSubmit)();
    } finally {
      submittingRef.current = false;
    }
  };

  const errorText = (message?: string) =>
    message ? t(`postEdit.errors.${message}` as 'postEdit.errors.titleTooShort') : undefined;
  const inputStyle = [
    typography.s,
    styles.input,
    { color: colors.text, borderColor: colors.border },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <EditHeader onClose={onClose} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[
          styles.content,
          {
            paddingHorizontal: layout.screenMargin,
            paddingBottom: Math.max(insets.bottom, BUTTON_BOTTOM),
          },
        ]}
      >
        <EditField
          label={t('postEdit.media.label')}
          // 순서 바꾸기 안내는 두 개 이상일 때만 보인다
          hint={t(media.length > 1 ? 'postEdit.media.hint' : 'postEdit.media.count', {
            n: media.length,
            max: MAX_POST_MEDIA,
          })}
        >
          <MediaStrip
            items={media}
            onAdd={() => setPickerOpen(true)}
            onRemove={(key) => setMedia(getValues('media').filter((item) => item.key !== key))}
            onMove={moveMedia}
          />
        </EditField>

        <Controller
          control={control}
          name="title"
          render={({ field, fieldState }) => (
            <EditField
              label={t('postEdit.titleLabel')}
              error={errorText(fieldState.error?.message)}
            >
              <TextInput
                ref={field.ref}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                placeholder={t('postEdit.titlePlaceholder')}
                selectionColor={colors.link}
                placeholderTextColor={colors.textDisabled}
                keyboardAppearance={scheme}
                accessibilityLabel={t('postEdit.titleLabel')}
                style={[inputStyle, fieldState.error && { borderColor: colors.danger }]}
              />
            </EditField>
          )}
        />

        <Controller
          control={control}
          name="content"
          render={({ field, fieldState }) => (
            <EditField
              label={t('postEdit.contentLabel')}
              accessory={t('postEdit.contentCount', {
                n: field.value.length,
                max: CONTENT_MAX_LENGTH,
              })}
              error={errorText(fieldState.error?.message)}
            >
              <TextInput
                key={contentRecolor.key}
                ref={(node) => {
                  field.ref(node);
                  contentRecolor.setInput(node);
                }}
                value={field.value}
                onChangeText={field.onChange}
                onFocus={contentRecolor.onFocus}
                onBlur={() => {
                  contentRecolor.onBlur();
                  field.onBlur();
                }}
                multiline
                maxLength={CONTENT_MAX_LENGTH}
                placeholder={t('postEdit.contentPlaceholder')}
                selectionColor={colors.link}
                placeholderTextColor={colors.textDisabled}
                keyboardAppearance={scheme}
                accessibilityLabel={t('postEdit.contentLabel')}
                style={[inputStyle, styles.contentInput]}
              />
            </EditField>
          )}
        />

        <Controller
          control={control}
          name="tags"
          render={({ field, fieldState }) => (
            <EditField
              label={t('postEdit.tagsLabel')}
              accessory={t('postEdit.tagsCount', { n: field.value.length, max: MAX_TAGS })}
              error={errorText(fieldState.error?.message)}
            >
              <TagInput
                value={field.value}
                onChange={field.onChange}
                draft={values.tagDraft}
                onDraftChange={(draft) => setValue('tagDraft', draft)}
              />
            </EditField>
          )}
        />

        <Controller
          control={control}
          name="shokVisibility"
          render={({ field, fieldState }) => (
            <View>
              <ToggleRow
                label={t('postEdit.shokLabel')}
                hint={t(media.length > 0 ? 'postEdit.shokHint' : 'postEdit.shokNeedsMedia')}
                value={field.value}
                onChange={field.onChange}
                disabled={media.length === 0}
              />
              {fieldState.error && (
                <AppText
                  variant="xs"
                  accessibilityLiveRegion="polite"
                  style={{ color: colors.danger }}
                >
                  {errorText(fieldState.error.message)}
                </AppText>
              )}
            </View>
          )}
        />

        <EditField label={t('postEdit.scopeLabel')}>
          <Controller
            control={control}
            name="activityScope"
            render={({ field }) => (
              <ScopeSelector
                // 쇽에 올리면 서버가 전체 공개로 바꾸므로 그렇게 보이고 고를 수 없다
                value={values.shokVisibility ? 'PUBLIC' : field.value}
                onChange={field.onChange}
                disabled={values.shokVisibility}
              />
            )}
          />
        </EditField>

        <EditField label={t('postEdit.graphLabel')}>
          {graphKeysFor(info.activityType).map((key) => (
            <Controller
              key={key}
              control={control}
              name={`graphVisibility.${key}`}
              render={({ field }) => (
                <ToggleRow
                  label={t(`postEdit.graph.${key}`)}
                  value={field.value}
                  onChange={field.onChange}
                />
              )}
            />
          ))}
        </EditField>

        <PrimaryButton
          label={t(save.isPending ? 'postEdit.saving' : 'postEdit.save')}
          onPress={() => void submit()}
          disabled={!changed || save.isPending || saved}
        />
      </ScrollView>

      <MediaFlow
        visible={pickerOpen}
        remaining={MAX_POST_MEDIA - media.length}
        postId={postId}
        onClose={() => setPickerOpen(false)}
        onDone={addPicked}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingTop: TOP, gap: FIELD_GAP },
  input: { minHeight: INPUT_HEIGHT, borderBottomWidth: 1 },
  contentInput: { minHeight: CONTENT_MIN_HEIGHT, paddingTop: 12, textAlignVertical: 'top' },
});
