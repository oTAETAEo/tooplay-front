import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * 앱 설정은 app.json에 둔다. 이 파일은 빌드할 Firebase 프로젝트의 설정 파일만 골라 붙인다(ADR-0015).
 *
 * FCM 토큰은 Firebase 프로젝트에 묶여서, 서버가 같은 프로젝트의 서비스 계정 키로 보내야 받는다.
 * 지금은 테스트 서버와 운영 서버가 모두 TOOPLAY(too-play-b5b03)로 보내고, 출시된 앱도 TOOPLAY를 쓴다.
 * 그래서 기본값은 tooplay이고, 운영 백엔드가 Tooplay-prod(tooplay-prod-server)로 옮긴 뒤에만
 * `FIREBASE_PROJECT=tooplay-prod`로 출시 빌드를 만든다. 파일은 앱 안에 그대로 들어가는 공개 식별자라 커밋한다.
 */
const FIREBASE_PROJECTS = ['tooplay', 'tooplay-prod'] as const;
type FirebaseProject = (typeof FIREBASE_PROJECTS)[number];

function firebaseProject(): FirebaseProject {
  const value = process.env.FIREBASE_PROJECT ?? 'tooplay';
  if (!FIREBASE_PROJECTS.includes(value as FirebaseProject)) {
    throw new Error(`FIREBASE_PROJECT must be one of ${FIREBASE_PROJECTS.join(', ')}: ${value}`);
  }
  return value as FirebaseProject;
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const folder = `./firebase/${firebaseProject()}`;
  return {
    ...config,
    name: config.name ?? 'TOOPLAY',
    slug: config.slug ?? 'tooplay-front',
    ios: { ...config.ios, googleServicesFile: `${folder}/GoogleService-Info.plist` },
    android: { ...config.android, googleServicesFile: `${folder}/google-services.json` },
  };
};
