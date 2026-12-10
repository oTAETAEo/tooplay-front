import { create } from 'zustand';

import type { SessionStatus } from './types';

type SessionState = {
  /** restoring: 앱 시작 때 키체인으로 세션을 복구하는 중(스플래시를 유지한다) */
  status: SessionStatus;
  /** 액세스 토큰은 메모리에만 둔다(ADR-0002). 디스크에 쓰지 않는다 */
  accessToken: string | null;
};

/**
 * 로그인 세션. 앱의 전역 상태는 이것 하나다(ADR-0004).
 * 값을 바꾸는 것은 token-store.ts만 한다. 화면은 읽기만 한다.
 */
export const useSessionStore = create<SessionState>(() => ({
  status: 'restoring',
  accessToken: null,
}));
