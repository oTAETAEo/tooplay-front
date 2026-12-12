import { useImage, useTypeface } from '@shopify/react-native-skia';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useTheme } from '@/shared/theme';

import { postEditKeys } from '../queries';
import type { EditorFonts, EditorLook } from './edited-photo';
import { loadWorkingImage } from './skia-photo';

/** 작업본 쿼리. 편집 화면과 다음(결과 파일 만들기)이 같은 작업본을 쓴다 */
export function workingImageQuery(uri: string) {
  return {
    queryKey: postEditKeys.workingImage(uri),
    queryFn: () => loadWorkingImage(uri),
    staleTime: Infinity,
  };
}

/** 지금 사진의 작업본을 Skia 이미지로. 영상이면 uri를 null로 넘긴다 */
export function useWorkingImage(uri: string | null) {
  const query = useQuery({ ...workingImageQuery(uri ?? ''), enabled: uri !== null });
  const image = useImage(query.data?.uri ?? null);
  return { image, isError: query.isError };
}

/** 사진 위 글자와 스티커 글꼴(Pretendard JP) */
export function useEditorFonts(): EditorFonts | null {
  const bold = useTypeface(require('@/assets/fonts/PretendardJP-Bold.otf'));
  const regular = useTypeface(require('@/assets/fonts/PretendardJP-Medium.otf'));
  return useMemo(() => (bold && regular ? { bold, regular } : null), [bold, regular]);
}

/** 사진 위에 그릴 색. 미디어 색이라 테마와 상관없다 */
export function useEditorLook(): EditorLook {
  const { colors } = useTheme();
  return useMemo(
    () => ({
      textColors: {
        white: colors.mediaText,
        black: colors.mediaTextBlack,
        red: colors.mediaTextRed,
        yellow: colors.mediaTextYellow,
        green: colors.mediaTextGreen,
        blue: colors.mediaTextBlue,
      },
      stickerText: colors.mediaText,
      stickerShadow: colors.mediaShadow,
    }),
    [colors],
  );
}
