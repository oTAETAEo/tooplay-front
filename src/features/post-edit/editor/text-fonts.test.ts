import { fontFamily } from '@/shared/theme';

import { TEXT_FONTS } from './edit-state';
import { PRETENDARD, textFontSpec } from './text-fonts';

test('기본 글꼴은 앱 글꼴 굵게, 라이트는 앱 글꼴 보통이다', () => {
  expect(textFontSpec('classic', 'ios')).toEqual({
    families: [PRETENDARD],
    weight: 700,
    native: fontFamily.bold,
  });
  expect(textFontSpec('light', 'android')).toEqual({
    families: [PRETENDARD],
    weight: 400,
    native: fontFamily.regular,
  });
});

test.each(['ios', 'android'] as const)(
  '%s: 모든 글꼴은 한글·가나를 Pretendard로 그리도록 Pretendard를 마지막에 둔다',
  (os) => {
    for (const font of TEXT_FONTS) {
      const spec = textFontSpec(font, os);
      expect(spec.families.at(-1)).toBe(PRETENDARD);
      expect(spec.native).toBeTruthy();
    }
  },
);

test('기기 글꼴은 iOS 이름과 Android 별칭을 쓴다', () => {
  expect(textFontSpec('serif', 'ios').families).toEqual(['Georgia', PRETENDARD]);
  expect(textFontSpec('typewriter', 'android').families).toEqual(['monospace', PRETENDARD]);
});
