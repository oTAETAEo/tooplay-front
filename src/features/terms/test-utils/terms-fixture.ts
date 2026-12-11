import type { Term } from '../types';

/** 테스트 서버(GET /api/v1/terms) 응답을 줄인 것 */
export const TERMS_FIXTURE: Term[] = [
  {
    id: 4,
    type: 'TERMS_OF_SERVICE',
    title: '이용약관',
    version: '2',
    content:
      '이용약관\r\n시행일: 2026년 11월 14일\r\n\r\n제1조 목적\r\n이 약관은 서비스 이용 조건을 정합니다.\r\n',
    required: true,
  },
  {
    id: 5,
    type: 'PRIVACY_POLICY',
    title: '개인정보 처리방침',
    version: '2',
    content:
      '개인정보 처리방침\r\n시행일: 2026년 11월 14일\r\n제1조 수집하는 개인정보 항목\r\n1. 회원가입 시 수집 항목\r\n이름을 수집합니다.\r\n',
    required: true,
  },
];
