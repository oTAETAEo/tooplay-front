import type { resources } from './resources';

// 없는 키를 t()에 넘기면 타입 에러가 나게 한다. 기준 언어는 한국어다.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: (typeof resources)['ko'];
  }
}
