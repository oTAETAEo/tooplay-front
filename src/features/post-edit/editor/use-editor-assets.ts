import { Skia, useImage, useTypeface } from '@shopify/react-native-skia';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useTheme } from '@/shared/theme';

import { postEditKeys } from '../queries';
import type { EditorFonts, EditorLook } from './edited-photo';
import { loadWorkingImage } from './skia-photo';
import { PRETENDARD } from './text-fonts';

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

/**
 * 사진 위 글자와 스티커 글꼴(Pretendard JP). 스티커는 굵게·보통(Medium)을 바로 쓰고,
 * 글자 문단은 굵기별로 등록한 곳(provider)에서 찾는다(기본 700, 라이트 400).
 */
export function useEditorFonts(): EditorFonts | null {
  const bold = useTypeface(require('@/assets/fonts/PretendardJP-Bold.otf'));
  const medium = useTypeface(require('@/assets/fonts/PretendardJP-Medium.otf'));
  const light = useTypeface(require('@/assets/fonts/PretendardJP-Regular.otf'));
  return useMemo(() => {
    if (!bold || !medium || !light) return null;
    const provider = Skia.TypefaceFontProvider.Make();
    for (const typeface of [bold, medium, light]) provider.registerFont(typeface, PRETENDARD);
    return { bold, regular: medium, provider };
  }, [bold, medium, light]);
}

/** 사진 위에 그릴 색. 미디어 색이라 테마와 상관없다 */
export function useEditorLook(): EditorLook {
  const { colors } = useTheme();
  return useMemo(
    () => ({
      textInk: { light: colors.mediaText, dark: colors.mediaTextBlack },
      stickerText: colors.mediaText,
      stickerShadow: colors.mediaShadow,
    }),
    [colors],
  );
}
