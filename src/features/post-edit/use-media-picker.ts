import {
  launchImageLibraryAsync,
  UIImagePickerPreferredAssetRepresentationMode,
} from 'expo-image-picker';
import { useTranslation } from 'react-i18next';
import { Alert, Linking } from 'react-native';

import { readLocalFileSize } from '@/shared/api/upload';
import { ensurePhotoLibraryPermission } from '@/shared/lib/photo-permission';
import { useToast } from '@/shared/ui';

import { toPickedMedia, type MediaRejectReason } from './media-file';
import type { PickedMedia } from './types';

/** 사진을 다시 압축할 때의 화질. 원본이 20MB를 넘는 일을 줄인다 */
const PHOTO_QUALITY = 0.9;

/**
 * 더하기 칸을 눌렀을 때: 사진 보관함 권한 확인 → 앨범을 여러 장 고르기로 열기(남은 칸까지, 고른 순서 번호) → 서버 조건 확인.
 * 조건에 맞지 않는 파일만 빼고 나머지는 넣는다. 뺀 파일이 있으면 첫 이유를 토스트로 알린다.
 * 권한 거절 안내는 프로필 사진 고르기와 같다.
 */
export function useMediaPicker(onPicked: (media: PickedMedia[]) => void) {
  const { t } = useTranslation();
  const toast = useToast();

  return async function pickMedia(remaining: number) {
    if (remaining <= 0) return;
    const permission = await ensurePhotoLibraryPermission();
    if (permission === 'denied') {
      toast.show(t('postEdit.media.permissionDenied'));
      return;
    }
    if (permission === 'blocked') {
      Alert.alert(t('postEdit.media.blockedTitle'), t('postEdit.media.blockedMessage'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('postEdit.media.openSettings'), onPress: () => Linking.openSettings() },
      ]);
      return;
    }

    const result = await launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      orderedSelection: true,
      quality: PHOTO_QUALITY,
      // iOS: HEIC 원본 대신 서버가 다루기 쉬운 JPEG로 받는다
      preferredAssetRepresentationMode: UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    if (result.canceled) return;

    const picked: PickedMedia[] = [];
    let rejected: MediaRejectReason | null = null;
    // Android는 selectionLimit를 지키지 않을 수 있어 남은 칸까지만 쓴다
    for (const asset of result.assets.slice(0, remaining)) {
      let fileSize = asset.fileSize;
      if (!fileSize) fileSize = await readLocalFileSize(asset.uri).catch(() => undefined);
      const checked = toPickedMedia({ ...asset, fileSize });
      if (checked.ok) picked.push(checked.media);
      else rejected ??= checked.reason;
    }
    if (rejected) toast.show(t(`postEdit.media.${rejected}`));
    if (picked.length > 0) onPicked(picked);
  };
}
