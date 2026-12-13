import jaAuth from './locales/ja/auth.json';
import jaComments from './locales/ja/comments.json';
import jaCommon from './locales/ja/common.json';
import jaErrors from './locales/ja/errors.json';
import jaFollows from './locales/ja/follows.json';
import jaHome from './locales/ja/home.json';
import jaNotifications from './locales/ja/notifications.json';
import jaPostDetail from './locales/ja/postDetail.json';
import jaPostEdit from './locales/ja/postEdit.json';
import jaPostMenu from './locales/ja/postMenu.json';
import jaProfile from './locales/ja/profile.json';
import jaProfileSetup from './locales/ja/profileSetup.json';
import jaSearch from './locales/ja/search.json';
import jaShok from './locales/ja/shok.json';
import jaTerms from './locales/ja/terms.json';
import koAuth from './locales/ko/auth.json';
import koComments from './locales/ko/comments.json';
import koCommon from './locales/ko/common.json';
import koErrors from './locales/ko/errors.json';
import koFollows from './locales/ko/follows.json';
import koHome from './locales/ko/home.json';
import koNotifications from './locales/ko/notifications.json';
import koPostDetail from './locales/ko/postDetail.json';
import koPostEdit from './locales/ko/postEdit.json';
import koPostMenu from './locales/ko/postMenu.json';
import koProfile from './locales/ko/profile.json';
import koProfileSetup from './locales/ko/profileSetup.json';
import koSearch from './locales/ko/search.json';
import koShok from './locales/ko/shok.json';
import koTerms from './locales/ko/terms.json';

/**
 * 문구 파일 모음. 기능마다 파일을 나누고, 키는 `t('auth.continueWithGoogle')`처럼 파일 이름으로 시작한다.
 * 새 기능 문구 파일을 만들면 여기에 ko, ja 둘 다 추가한다(빠지면 resources.test.ts가 실패한다).
 */
export const resources = {
  ko: {
    translation: {
      common: koCommon,
      auth: koAuth,
      home: koHome,
      comments: koComments,
      terms: koTerms,
      profileSetup: koProfileSetup,
      postDetail: koPostDetail,
      postEdit: koPostEdit,
      postMenu: koPostMenu,
      shok: koShok,
      search: koSearch,
      profile: koProfile,
      follows: koFollows,
      notifications: koNotifications,
      errors: koErrors,
    },
  },
  ja: {
    translation: {
      common: jaCommon,
      auth: jaAuth,
      home: jaHome,
      comments: jaComments,
      terms: jaTerms,
      profileSetup: jaProfileSetup,
      postDetail: jaPostDetail,
      postEdit: jaPostEdit,
      postMenu: jaPostMenu,
      shok: jaShok,
      search: jaSearch,
      profile: jaProfile,
      follows: jaFollows,
      notifications: jaNotifications,
      errors: jaErrors,
    },
  },
} as const;
