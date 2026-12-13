import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import type { ShokTile } from '@/shared/api/shok-tiles';
import { useSkeletonTiming } from '@/shared/lib/use-skeleton-timing';
import { useTheme } from '@/shared/theme';
import { AppText } from '@/shared/ui';

import { useShokPost } from '../queries';
import { ShokItem } from './shok-item';
import { ShokSkeleton } from './shok-skeleton';

type ShokViewerPageProps = {
  /** 격자 목록의 한 칸. 글 내용을 받는 동안 미리보기를 보인다 */
  tile: ShokTile;
  width: number;
  height: number;
  active: boolean;
  /** 지금 글과 앞뒤 글만 글 내용을 받고 동영상을 미리 불러 둔다 */
  preload: boolean;
  /** 내 사용자 id. 내 글에는 팔로우 버튼을 보이지 않는다 */
  myUserId: number | null;
  dotsTop: number;
  /** 상태 표시줄 높이. 댓글 시트가 올라오면 미디어가 그 아래로 줄어든다 */
  topInset: number;
  /** 아래 안전 영역 높이. 탭 바 없이 화면 끝까지 그리므로 아래 글자와 버튼을 그만큼 올린다 */
  bottomInset: number;
  onToggleLike: (postId: number, liked: boolean) => void;
  onToggleFollow: (userId: number, following: boolean) => void;
  onOpen: (postId: number) => void;
  onAuthorPress: (userId: number) => void;
};

/**
 * 이어 보기의 한 장. 격자 칸에는 미리보기만 있어 글 내용(GET /post/shok/{postId})을 따로 받아 쇽 탭과 같은 모양으로 그린다.
 * 받는 동안은 미리보기를 꽉 채워 보이고(잠깐 넘게 걸리면 그 위에 글자·버튼 뼈대), 볼 수 없게 된 글(404 등)은 그 자리에 문구를 보인다.
 */
export function ShokViewerPage({
  tile,
  width,
  height,
  active,
  preload,
  myUserId,
  ...itemProps
}: ShokViewerPageProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const post = useShokPost(tile.postId, { enabled: preload });
  // 받는 동안 미리보기 위에 글자·버튼 뼈대를 겹친다. 앞뒤 글은 미리 받아 두어 넘겨 왔을 때는 대개 이미 글이 있다.
  // 받지 않는 글(preload가 아닌 먼 글)은 받는 중이 아니므로 뼈대를 보이지 않는다
  const loadingPhase = useSkeletonTiming(preload && !post.data && !post.isError);

  const frame = { width, height, backgroundColor: colors.mediaBackground };
  if (post.isError)
    return (
      <View style={[frame, styles.center]}>
        <AppText variant="m" style={{ color: colors.mediaText }}>
          {t('shok.unavailable')}
        </AppText>
      </View>
    );

  const previewUrl = tile.previewMedia?.previewUrl;
  return (
    // 뼈대가 페이드아웃하는 동안 아래에 글이 그려지도록 같은 틀 안에 둔다
    <View style={frame}>
      {post.data && loadingPhase === 'content' ? (
        <ShokItem
          post={post.data}
          width={width}
          height={height}
          active={active}
          preload={preload}
          canFollow={post.data.social != null && post.data.author?.userId !== myUserId}
          {...itemProps}
        />
      ) : previewUrl ? (
        <Image
          testID="shok-viewer-preview"
          source={{ uri: previewUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
      ) : null}
      {loadingPhase === 'skeleton' ? <ShokSkeleton bottomInset={itemProps.bottomInset} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
