import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, FlatList, Keyboard, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMyProfile } from '@/shared/api/me';
import { getErrorMessage } from '@/shared/i18n';
import { spacing, useTheme } from '@/shared/theme';
import { AppText, EmptyView, ErrorView, LoadingView, useToast } from '@/shared/ui';

import { CommentInput } from './components/comment-input';
import { CommentItem } from './components/comment-item';
import { EmojiBar } from './components/emoji-bar';
import { canDeleteComment } from './permissions';
import { useComments, useCreateComment, useDeleteComment, useReportComment } from './queries';
import type { PostComment } from './types';
import { useKeyboardInset } from './use-keyboard-inset';

/** 머리("댓글") 글자 줄 높이 */
const HEADER_ROW_HEIGHT = 48;
/** 시트 손잡이(grabber)와 "댓글" 사이를 띄우는 여백. 시뮬레이터에서 손잡이에 붙어 보여서 더했다 */
const HEADER_TOP_GAP = spacing.sm;
/** 목록 위에 겹친 머리의 전체 높이 */
const HEADER_HEIGHT = HEADER_TOP_GAP + HEADER_ROW_HEIGHT;

type CommentsSheetScreenProps = {
  postId: number;
  /** 글 작성자. 글 작성자는 남의 댓글도 지울 수 있다 */
  postAuthorId: number | null;
  postAuthorName: string | null;
  /** 모르면 null(삭제 메뉴를 보여 주고 서버에 맡긴다) */
  myUserId: number | null;
  /** 댓글을 쓰거나 지웠을 때. 라우트 파일이 피드의 댓글 수를 맞춘다 */
  onCommentCountChange: (delta: 1 | -1) => void;
};

/**
 * 댓글 바텀시트(app/_layout에서 formSheet로 띄운다). 인스타그램 댓글 시트를 본떴다.
 * 답글과 댓글 좋아요는 백엔드에 없어서 두지 않는다(docs/superpowers/specs/2026-12-12-post-comments-sheet-design.md).
 */
export function CommentsSheetScreen({
  postId,
  postAuthorId,
  postAuthorName,
  myUserId,
  onCommentCountChange,
}: CommentsSheetScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardInset = useKeyboardInset();
  const toast = useToast();
  const [text, setText] = useState('');
  /** 아래에 겹쳐 둔 이모지 줄과 입력창의 높이. 목록은 이만큼 아래를 비워야 끝까지 보인다 */
  const [footerHeight, setFooterHeight] = useState(0);

  const showError = (error: unknown) => toast.show(getErrorMessage(error));
  const comments = useComments(postId);
  const create = useCreateComment(postId, {
    onSuccess: () => {
      setText('');
      onCommentCountChange(1);
    },
  });
  const remove = useDeleteComment(postId, {
    onSuccess: () => onCommentCountChange(-1),
    onError: showError,
  });
  const report = useReportComment(postId);
  const { data: me } = useMyProfile();

  const submit = () => {
    const content = text.trim();
    if (!content || create.isPending) return;
    create.mutate(content, { onError: showError });
  };

  const confirm = (message: string, action: string, onConfirm: () => void) =>
    Alert.alert(message, undefined, [
      { text: t('comments.cancel'), style: 'cancel' },
      { text: action, style: 'destructive', onPress: onConfirm },
    ]);

  const openMenu = (comment: PostComment) => {
    const deleteLabel = t('comments.delete');
    const reportLabel = t('comments.report');
    const buttons = [];
    if (canDeleteComment(comment, { myUserId, postAuthorId })) {
      buttons.push({
        text: deleteLabel,
        style: 'destructive' as const,
        onPress: () =>
          confirm(t('comments.deleteConfirm'), deleteLabel, () => remove.mutate(comment.id)),
      });
    }
    if (myUserId === null || comment.author?.id !== myUserId) {
      buttons.push({
        text: reportLabel,
        onPress: () =>
          confirm(t('comments.reportConfirm'), reportLabel, () =>
            report.mutate(comment.id, {
              onSuccess: () => toast.show(t('comments.reported')),
              onError: showError,
            }),
          ),
      });
    }
    buttons.push({ text: t('comments.cancel'), style: 'cancel' as const });
    Alert.alert('', undefined, buttons);
  };

  const list = comments.data?.pages.flatMap((page) => page.comments) ?? [];
  const body = (() => {
    if (comments.isPending) return <LoadingView />;
    if (comments.isError)
      return <ErrorView error={comments.error} onRetry={() => comments.refetch()} />;
    return (
      <FlatList
        data={list}
        keyExtractor={(comment) => String(comment.id)}
        renderItem={({ item }) => <CommentItem comment={item} onLongPress={openMenu} />}
        onEndReached={() => {
          if (comments.hasNextPage && !comments.isFetchingNextPage) comments.fetchNextPage();
        }}
        onEndReachedThreshold={0.5}
        ListFooterComponent={comments.isFetchingNextPage ? <LoadingView /> : undefined}
        ListEmptyComponent={
          <EmptyView title={t('comments.empty')} description={t('comments.emptyDescription')} />
        }
        testID="comment-list"
        keyboardShouldPersistTaps="handled"
        // 목록을 끌어 시트를 내리기 시작하면 키보드도 바로 내린다
        keyboardDismissMode="on-drag"
        contentContainerStyle={[
          { paddingTop: HEADER_HEIGHT, paddingBottom: footerHeight + keyboardInset + spacing.sm },
          list.length === 0 && styles.emptyList,
        ]}
      />
    );
  })();

  // 시트 구조는 features/terms/term-sheet-screen.tsx와 같다(iOS formSheet가 시트 안 ScrollView 크기를 덮어쓰는 문제).
  // 빈 View를 첫 자식으로 두고, 목록은 시트 전체를 채우고, 머리와 아래 영역은 목록 위에 겹쳐 둔다.
  // 머리를 목록 위에 따로 두면 iOS가 목록을 시트 맨 위(0, 0)에 붙여 첫 댓글이 머리 뒤에 겹친다(시뮬레이터에서 확인).
  // 키보드가 올라오면 아래 영역을 키보드 위로 올린다(use-keyboard-inset.ts).
  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <View collapsable={false} />
      <View style={styles.body}>{body}</View>
      {/* 머리를 잡아 시트를 내리기 시작하면 키보드도 바로 내린다.
          iOS는 시트를 다 내린 뒤에야 sheetDetentChange를 알려 주므로 끌기 시작한 순간을 여기서 잡는다 */}
      <View
        onTouchStart={() => Keyboard.dismiss()}
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <AppText variant="m" accessibilityRole="header">
          {t('comments.title')}
        </AppText>
      </View>
      <View
        onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}
        style={[
          styles.footer,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            bottom: keyboardInset,
            // 키보드가 홈 인디케이터를 가리므로 키보드가 있으면 안전 영역 대신 작은 여백만 둔다
            paddingBottom: keyboardInset > 0 ? spacing.sm : insets.bottom,
          },
        ]}
      >
        <EmojiBar onPick={(emoji) => setText((value) => value + emoji)} />
        <CommentInput
          value={text}
          onChangeText={setText}
          onSubmit={submit}
          submitting={create.isPending}
          placeholder={
            postAuthorName
              ? t('comments.placeholder', { name: postAuthorName })
              : t('comments.placeholderNoName')
          }
          avatarUrl={me?.profileImage ?? null}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: HEADER_HEIGHT,
    paddingTop: HEADER_TOP_GAP,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  body: { flex: 1 },
  emptyList: { flexGrow: 1 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
