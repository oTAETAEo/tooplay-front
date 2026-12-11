/** 약관 종류. 백엔드 `TermType` enum과 같은 값이다(GET /api/v1/terms의 type). */
export const TERM_TYPES = ['TERMS_OF_SERVICE', 'PRIVACY_POLICY'] as const;

export type TermType = (typeof TERM_TYPES)[number];

/** 링크 파라미터처럼 밖에서 온 문자열이 약관 종류인지 확인한다. */
export function isTermType(value: unknown): value is TermType {
  return TERM_TYPES.includes(value as TermType);
}

/** GET /api/v1/terms 응답의 약관 하나(백엔드 GetTermsResponse.TermItem) */
export type Term = {
  id: number;
  type: TermType;
  title: string;
  version: string;
  /** 서식 없는 글. 화면에서는 term-content.ts로 나눠 그린다 */
  content: string;
  required: boolean;
};

export type GetTermsResponse = { terms: Term[] };

/** POST /api/v1/terms/agreements 요청. 가입 중(로그인 전)이라 가입 토큰으로 본인을 확인한다 */
export type AgreeTermsRequest = {
  userId: number;
  signupTempToken: string;
  agreements: { type: TermType; agreed: boolean }[];
};

/** 소셜 로그인 응답에서 약관 동의에 필요한 값 */
export type TermsSignup = { userId: number; signupTempToken: string };
