import { create } from 'zustand';

import type { SessionStatus, SignupSession } from './types';

type SessionState = {
  /** restoring: 앱 시작 때 키체인으로 세션을 복구하는 중(스플래시를 유지한다) */
  status: SessionStatus;
  /** 액세스 토큰은 메모리에만 둔다(ADR-0002). 디스크에 쓰지 않는다 */
  accessToken: string | null;
  /** 신규 회원이 소셜 로그인을 마치고 가입(약관, 프로필 등록)을 끝내기 전까지의 정보 */
  signup: SignupSession | null;
  /** 로그인한 회원 id. 댓글 삭제 메뉴처럼 "내 것인지"를 가릴 때 쓴다. 예전에 로그인한 기기는 모를 수 있다(null) */
  userId: number | null;
};

/**
 * 로그인 세션. 앱의 전역 상태는 이것 하나다(ADR-0004).
 * 값을 바꾸는 것은 token-store.ts만 한다. 화면은 읽기만 한다.
 */
export const useSessionStore = create<SessionState>(() => ({
  status: 'restoring',
  accessToken: null,
  signup: null,
  userId: null,
}));
