import BottomSheet, {
  BottomSheetBackdrop,
  BottomSheetFlatList,
  type BottomSheetBackdropProps,
  useBottomSheet,
} from '@gorhom/bottom-sheet';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedKeyboard,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useMyProfile } from '@/shared/api/me';
import { getErrorMessage } from '@/shared/i18n';
import { radius, spacing, useTheme } from '@/shared/theme';
import { AppText, EmptyView, ErrorView, LoadingView, useToast } from '@/shared/ui';

import { CommentInput } from './components/comment-input';
import { CommentItem } from './components/comment-item';
import { EmojiBar } from './components/emoji-bar';
import { canDeleteComment } from './permissions';
import { useComments, useCreateComment, useDeleteComment, useReportComment } from './queries';
import type { PostComment } from './types';
import { footerOffset, openListHeight } from './footer-offset';
import { useKeyboardInset } from './use-keyboard-inset';

/** 처음엔 화면의 70%로 열고, 끌어 올리면 상태 표시줄 아래까지 늘어난다 */
const OPEN_RATIO = 0.7;
const SNAP_POINTS = [`${OPEN_RATIO * 100}%`, '100%'];
/** 머리("댓글") 글자 줄 높이 */
const HEADER_ROW_HEIGHT = 48;
/** 손잡이(grabber) 크기. iOS 시트의 손잡이(36×5)와 같게 했다 */
const GRABBER_WIDTH = 36;
const GRABBER_HEIGHT = 5;
/** 손잡이 위 여백 */
const GRABBER_TOP_GAP = spacing.sm;
/** 머리 전체 높이. 아래 영역 위치를 계산하려고 고정해 둔다 */
const HEADER_HEIGHT = GRABBER_TOP_GAP + GRABBER_HEIGHT + HEADER_ROW_HEIGHT;

/**
 * gorhom은 footerComponent를 컴포넌트로 그린다. 그리는 함수가 바뀌면 아래 영역을 새로 만들어 입력 중인 글과 포커스를 잃으니,
 * 함수는 한 번만 만들고 바뀌는 내용(입력창 값 등)은 이 컨텍스트로 넘긴다.
 */
const FooterContentContext = createContext<ReactNode>(null);
function FooterContent() {
  return useContext(FooterContentContext);
}
/**
 * 이모지 줄과 입력창을 시트 아래에 붙이고, 키보드가 오르내리면 키보드를 프레임마다 따라간다(footer-offset.ts).
 * gorhom의 BottomSheetFooter는 키보드보다 먼저 한 번에 움직여서 쓰지 않는다.
 */
function KeyboardSyncedFooter() {
  const { animatedPosition } = useBottomSheet();
  const keyboard = useAnimatedKeyboard();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const footerHeight = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: footerOffset({
          // 시트는 상태 표시줄 아래 영역에 놓인다(topInset)
          containerHeight: windowHeight - insets.top,
          sheetTop: animatedPosition.value,
          headerHeight: HEADER_HEIGHT,
          footerHeight: footerHeight.value,
          keyboardHeight: keyboard.height.value,
          safeBottom: insets.bottom,
          keyboardGap: spacing.sm,
        }),
      },
    ],
  }));
  return (
    <Animated.View
      onLayout={(event) => footerHeight.set(event.nativeEvent.layout.height)}
      style={[styles.footerContainer, style]}
    >
      <FooterContent />
    </Animated.View>
  );
}
function renderFooter() {
  return <KeyboardSyncedFooter />;
}

type CommentsSheetScreenProps = {
  postId: number;
  /** 글 작성자. 글 작성자는 남의 댓글도 지울 수 있다 */
  postAuthorId: number | null;
  postAuthorName: string | null;
  /** 모르면 null(삭제 메뉴를 보여 주고 서버에 맡긴다) */
  myUserId: number | null;
  /** 댓글을 쓰거나 지웠을 때. 라우트 파일이 피드의 댓글 수를 맞춘다 */
  onCommentCountChange: (delta: 1 | -1) => void;
  /** 시트를 끝까지 내려 닫았을 때. 라우트 파일이 화면을 닫는다 */
  onClose: () => void;
};

/**
 * 댓글 바텀시트. 인스타그램 댓글 시트를 본떴다.
 * app/_layout에서 투명한 화면(transparentModal)으로 띄우고, 그 위에 gorhom 바텀시트를 그린다.
 * iOS 26의 기본 시트(formSheet)는 70% 높이에서 화면 가장자리에서 떠 보여서, iOS와 Android가 같게 보이도록 직접 그린다(ADR-0008).
 * 답글과 댓글 좋아요는 백엔드에 없어서 두지 않는다(docs/superpowers/specs/2026-12-12-post-comments-sheet-design.md).
 */
export function CommentsSheetScreen({
  postId,
  postAuthorId,
  postAuthorName,
  myUserId,
  onCommentCountChange,
  onClose,
}: CommentsSheetScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const keyboardInset = useKeyboardInset();
  const toast = useToast();
  const [text, setText] = useState('');
  /** 아래에 붙은 이모지 줄과 입력창의 높이. 목록은 이만큼 아래를 비워야 끝까지 보인다 */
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
      <BottomSheetFlatList
        data={list}
        keyExtractor={(comment) => String(comment.id)}
        renderItem={({ item }) => <CommentItem comment={item} onLongPress={openMenu} />}
        onEndReached={() => {
          if (comments.hasNextPage && !comments.isFetchingNextPage) comments.fetchNextPage();
        }}
        onEndReachedThreshold={0.5}
        ListFooterComponent={comments.isFetchingNextPage ? <LoadingView /> : undefined}
        ListEmptyComponent={
          // 목록은 끝까지 올린 높이로 그려지므로, 처음 열린 높이에서 보이는 목록 가운데에 문구를 둔다
          <View
            testID="comment-empty"
            style={{
              height: openListHeight({
                containerHeight: windowHeight - insets.top,
                openRatio: OPEN_RATIO,
                headerHeight: HEADER_HEIGHT,
                footerHeight,
                safeBottom: insets.bottom,
              }),
            }}
          >
            <EmptyView title={t('comments.empty')} description={t('comments.emptyDescription')} />
          </View>
        }
        testID="comment-list"
        keyboardShouldPersistTaps="handled"
        // 목록을 끌어 시트를 내리기 시작하면 키보드도 바로 내린다
        keyboardDismissMode="on-drag"
        contentContainerStyle={[
          // 키보드가 있으면 목록 끝이 키보드에 가리지 않게 그만큼 더 비운다
          { paddingBottom: footerHeight + keyboardInset + spacing.sm },
        ]}
      />
    );
  })();

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} />
    ),
    [],
  );

  // 손잡이 자리에 머리("댓글")를 둔다. 머리를 잡고 끌면 시트가 따라온다
  const renderHeader = useCallback(
    () => (
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={[styles.grabber, { backgroundColor: colors.textDisabled }]} />
        <View style={styles.headerRow}>
          <AppText variant="m" accessibilityRole="header">
            {t('comments.title')}
          </AppText>
        </View>
      </View>
    ),
    [colors, t],
  );

  // 이모지 줄과 입력창은 시트 아래에 붙고, 키보드가 올라오면 gorhom이 키보드 위로 올린다
  const footer = (
    <View
      onLayout={(event) => setFooterHeight(event.nativeEvent.layout.height)}
      style={[
        styles.footer,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
      ]}
    >
      {/* 아래 영역은 홈 인디케이터나 키보드 위에 떠 있다. 그 아래로 목록이 비치지 않게 바탕을 이어 칠한다 */}
      <View style={[styles.footerUnderlay, { backgroundColor: colors.surface }]} />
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
  );

  return (
    <View style={styles.container}>
      <FooterContentContext.Provider value={footer}>
        <BottomSheet
          index={0}
          snapPoints={SNAP_POINTS}
          enableDynamicSizing={false}
          // 끝까지 늘려도 상태 표시줄은 가리지 않는다
          topInset={insets.top}
          enablePanDownToClose
          onClose={onClose}
          // 입력창을 누르면 시트를 끝까지 올리고, 시트를 끌기 시작하면 키보드를 내린다
          keyboardBehavior="extend"
          keyboardBlurBehavior="restore"
          enableBlurKeyboardOnGesture
          android_keyboardInputMode="adjustResize"
          backdropComponent={renderBackdrop}
          handleComponent={renderHeader}
          footerComponent={renderFooter}
          backgroundStyle={{ backgroundColor: colors.surface, borderRadius: radius.lg }}
        >
          {body}
        </BottomSheet>
      </FooterContentContext.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  // 투명한 화면 전체. 시트 뒤의 피드가 비쳐 보인다
  container: { flex: 1 },
  header: {
    height: HEADER_HEIGHT,
    alignItems: 'center',
    paddingTop: GRABBER_TOP_GAP,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  grabber: { width: GRABBER_WIDTH, height: GRABBER_HEIGHT, borderRadius: GRABBER_HEIGHT / 2 },
  headerRow: { height: HEADER_ROW_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  footerContainer: { position: 'absolute', top: 0, left: 0, right: 0 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth },
  // 화면 아래 끝까지 덮을 만큼 넉넉한 높이
  footerUnderlay: { position: 'absolute', top: '100%', left: 0, right: 0, height: 1000 },
});
