import {
  launchImageLibraryAsync,
  UIImagePickerPreferredAssetRepresentationMode,
} from 'expo-image-picker';
import { useTranslation } from 'react-i18next';
import { Alert, Linking } from 'react-native';

import { readLocalFileSize } from '@/shared/api/upload';
import { useToast } from '@/shared/ui';

import { toPickedPhoto } from './photo-file';
import { ensurePhotoLibraryPermission } from '@/shared/lib/photo-permission';
import type { PickedPhoto } from './types';

/**
 * "사진 등록"을 눌렀을 때: 사진 보관함 권한 확인 → 앨범 열기 → 정사각형으로 자르기 → 서버 조건 확인.
 * - 이번에만 거절: 토스트로 안내(다음에 누르면 다시 묻는다)
 * - 다시 물을 수 없음(영구 거절): 기기 설정을 여는 창을 띄운다
 */
export function useProfilePhotoPicker(onPicked: (photo: PickedPhoto) => void) {
  const { t } = useTranslation();
  const toast = useToast();

  return async function pickPhoto() {
    const permission = await ensurePhotoLibraryPermission();
    if (permission === 'denied') {
      toast.show(t('profileSetup.photo.permissionDenied'));
      return;
    }
    if (permission === 'blocked') {
      Alert.alert(t('profileSetup.photo.blockedTitle'), t('profileSetup.photo.blockedMessage'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('profileSetup.photo.openSettings'), onPress: () => Linking.openSettings() },
      ]);
      return;
    }

    try {
      const result = await launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        // Android만 적용된다. iOS 자르기는 항상 정사각형이다
        aspect: [1, 1],
        quality: 0.8,
        // iOS: HEIC 원본 대신 서버가 다루기 쉬운 JPEG로 받는다
        preferredAssetRepresentationMode: UIImagePickerPreferredAssetRepresentationMode.Compatible,
      });
      if (result.canceled) return;

      const asset = result.assets[0];
      const fileSize = asset.fileSize || (await readLocalFileSize(asset.uri));
      const picked = toPickedPhoto({ ...asset, fileSize });
      if (!picked.ok) {
        toast.show(t(`profileSetup.photo.${picked.reason}`));
        return;
      }
      onPicked(picked.photo);
    } catch {
      toast.show(t('profileSetup.photo.unknownSize'));
    }
  };
}
