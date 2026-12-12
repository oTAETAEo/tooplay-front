import { readLocalFileSize } from '@/shared/api/upload';

import { toPickedMedia, type MediaRejectReason } from './media-file';
import { resolveLibraryAsset, type LibraryAsset } from './media-library';
import type { PickedMedia } from './types';

/** 고르기 화면에서 고른 칸(고른 순서)과 큰 미리보기에 보이는 칸 */
export type LibrarySelection = { selected: LibraryAsset[]; previewId: string | null };

/**
 * 격자 칸을 눌렀을 때(인스타그램 새 게시물 화면처럼).
 * 한 장 고르기(multiple false)에서는 누른 칸 하나만 고르고 미리보기로 보인다.
 * 여러 장 고르기:
 * - 고르지 않은 칸: 남은 칸이 있으면 순서 끝에 넣고 미리보기로 보인다. 없으면 그대로 두고 limitReached.
 * - 고른 칸인데 미리보기가 아님: 미리보기로만 보인다.
 * - 미리보기 중인 고른 칸: 빼고, 남은 마지막 칸을 미리보기로 보인다.
 */
export function toggleLibrarySelection(
  state: LibrarySelection,
  asset: LibraryAsset,
  limit: number,
  multiple: boolean,
): { selection: LibrarySelection; limitReached: boolean } {
  if (!multiple) {
    return { selection: { selected: [asset], previewId: asset.id }, limitReached: false };
  }
  const isSelected = state.selected.some((item) => item.id === asset.id);
  if (!isSelected) {
    if (state.selected.length >= limit) return { selection: state, limitReached: true };
    return {
      selection: { selected: [...state.selected, asset], previewId: asset.id },
      limitReached: false,
    };
  }
  if (state.previewId !== asset.id) {
    return { selection: { ...state, previewId: asset.id }, limitReached: false };
  }
  const selected = state.selected.filter((item) => item.id !== asset.id);
  return {
    selection: { selected, previewId: selected.at(-1)?.id ?? null },
    limitReached: false,
  };
}

/** 여러 장 고르기를 끌 때: 미리보기 중인 한 장만 남긴다 */
export function collapseToPreview(state: LibrarySelection): LibrarySelection {
  const preview = state.selected.find((item) => item.id === state.previewId);
  return preview
    ? { selected: [preview], previewId: preview.id }
    : { selected: [], previewId: null };
}

/**
 * 고른 칸을 올릴 파일로 바꾼다(고른 순서 그대로). 실제 파일을 꺼내고(iCloud면 내려받음) 크기를 읽어
 * 서버 조건(형식, 사진 20MB, 영상 50MB)을 확인한다. 맞지 않거나 꺼내지 못한 칸은 빼고 첫 이유를 돌려준다.
 * accepted는 통과한 칸(picked와 같은 순서).
 */
export async function pickLibraryMedia(assets: LibraryAsset[]): Promise<{
  picked: PickedMedia[];
  accepted: LibraryAsset[];
  rejected: MediaRejectReason | null;
}> {
  const results = await Promise.all(
    assets.map(async (asset) => {
      try {
        const file = await resolveLibraryAsset(asset);
        if (!file.uri) return { ok: false as const, reason: 'unknownSize' as const };
        const fileSize = await readLocalFileSize(file.uri).catch(() => undefined);
        const checked = toPickedMedia({ ...file, uri: file.uri, fileSize });
        return checked.ok
          ? { ...checked, media: { ...checked.media, previewUri: asset.uri } }
          : checked;
      } catch {
        return { ok: false as const, reason: 'unknownSize' as const };
      }
    }),
  );

  const picked: PickedMedia[] = [];
  const accepted: LibraryAsset[] = [];
  let rejected: MediaRejectReason | null = null;
  results.forEach((result, index) => {
    if (result.ok) {
      picked.push(result.media);
      accepted.push(assets[index]);
    } else rejected ??= result.reason;
  });
  return { picked, accepted, rejected };
}
