import { createContext, type ReactNode } from 'react';

import type { ColorSchemeName } from './tokens';

/** 기기 설정 대신 쓸 라이트/다크 모드. 없으면(null) 기기 설정을 따른다. */
export const ColorSchemeOverrideContext = createContext<ColorSchemeName | null>(null);

/**
 * 이 아래 화면은 기기 설정과 상관없이 `scheme` 모드의 색을 쓴다(`useTheme`이 읽는다).
 * 가입 흐름(로그인, 약관, 프로필 등록)은 그림이 밝은 바탕용이라 다크용 그림이 나올 때까지 라이트로 고정한다(ADR-0005).
 */
export function ColorSchemeOverride({
  scheme,
  children,
}: {
  scheme: ColorSchemeName;
  children: ReactNode;
}) {
  return (
    <ColorSchemeOverrideContext.Provider value={scheme}>
      {children}
    </ColorSchemeOverrideContext.Provider>
  );
}
