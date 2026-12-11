import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { layout } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import type { HomePost } from '../types';

const BODY_LINES = 2;

/** 제목 한 줄과 본문 두 줄. 본문이 넘치면 "더보기"로 펼친다. */
export function PostText({
  activity,
  onOpen,
}: {
  activity: HomePost['activity'];
  /** 제목이나 본문을 누르면 부른다 */
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const title = activity?.title;
  const body = activity?.body;

  if (!title && !body) return null;

  return (
    <View style={styles.box}>
      {/* 제목과 본문만 글 상세를 연다. "더보기"는 따로 눌러야 해서 바깥에 둔다.
          accessible={false}: 안의 글을 화면 낭독기가 하나씩 읽게 둔다 */}
      <Pressable accessible={false} accessibilityHint={t('home.openPost')} onPress={onOpen}>
        {title ? (
          <AppText variant="m" numberOfLines={1}>
            {title}
          </AppText>
        ) : null}
        {body ? (
          <View>
            {/* 잘리지 않은 줄 수를 재는 보이지 않는 복사본 */}
            <AppText
              testID="post-body-measure"
              variant="s"
              style={styles.measure}
              onTextLayout={(e) => setOverflows(e.nativeEvent.lines.length > BODY_LINES)}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              {body}
            </AppText>
            <AppText
              testID="post-body"
              variant="s"
              numberOfLines={expanded ? undefined : BODY_LINES}
            >
              {body}
            </AppText>
          </View>
        ) : null}
      </Pressable>
      {body && overflows && !expanded ? (
        <Pressable accessibilityRole="button" onPress={() => setExpanded(true)} hitSlop={6}>
          <AppText variant="s" tone="secondary">
            {t('home.more')}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { paddingHorizontal: layout.screenMargin, gap: 4 },
  measure: { position: 'absolute', opacity: 0, left: 0, right: 0 },
});
