import {
  getMediaLibraryPermissionsAsync,
  requestMediaLibraryPermissionsAsync,
} from 'expo-image-picker';

/**
 * granted: 앨범을 열어도 된다(일부 사진만 허용한 경우 포함)
 * denied: 방금 시스템 창에서 거절했다. 짧게 안내만 한다
 * blocked: 예전에 거절해서 시스템 창을 띄울 수 없다. 기기 설정에서 직접 켜야 한다
 */
export type PhotoPermissionResult = 'granted' | 'denied' | 'blocked';

/** 사진 보관함 접근 권한을 확인하고, 아직 묻지 않았으면 시스템 창으로 묻는다. */
export async function ensurePhotoLibraryPermission(): Promise<PhotoPermissionResult> {
  const current = await getMediaLibraryPermissionsAsync();
  if (current.granted) return 'granted';
  if (!current.canAskAgain) return 'blocked';

  // iOS는 한 번 거절하면 바로 다시 물을 수 없게 되지만, 방금 "허용 안 함"을 고른 사람에게
  // 곧바로 설정 창을 띄우지 않는다. 다음에 다시 누르면 그때 blocked로 설정을 안내한다.
  const asked = await requestMediaLibraryPermissionsAsync();
  return asked.granted ? 'granted' : 'denied';
}
