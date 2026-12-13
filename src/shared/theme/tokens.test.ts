import { colors, type ColorSchemeName, type ThemeColors } from './tokens';

type ColorName = keyof ThemeColors;

/** WCAG 2.x 상대 휘도. 불투명한 #RRGGBB만 받는다 */
function luminance(hex: string) {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex)) {
    throw new Error(`대비는 불투명한 #RRGGBB 색만 잰다: ${hex}`);
  }
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 대비율(1~21) */
function contrast(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

type Pair = [foreground: ColorName, background: ColorName, min: number];

/** 짝마다 테스트를 하나씩 만든다. 실패하면 테스트 이름에 어느 색 짝인지 나온다 */
function testContrast(scheme: ColorSchemeName, pairs: Pair[]) {
  test.each(pairs)('%s / %s는 %d 이상', (fg, bg, min) => {
    expect(contrast(colors[scheme][fg], colors[scheme][bg])).toBeGreaterThanOrEqual(min);
  });
}

describe('colors', () => {
  test('라이트와 다크는 같은 색 이름을 가진다', () => {
    expect(Object.keys(colors.dark).sort()).toEqual(Object.keys(colors.light).sort());
  });

  test('미디어 위 색(media*)은 다크 모드에서도 라이트와 같다', () => {
    const mediaKeys = Object.keys(colors.light).filter((key) => key.startsWith('media'));

    expect(mediaKeys).toContain('mediaText');
    for (const key of mediaKeys) {
      expect(colors.dark[key as ColorName]).toBe(colors.light[key as ColorName]);
    }
  });
});

/**
 * 색 대비. 다크 값을 바꾸다 글자나 그래프가 바탕에 묻히는 것을 막는다.
 * 라이트는 Figma 시안 값이라 보조 글자(3.5)나 케이던스 그래프(2.3)가 WCAG에 못 미친다. 그래서 두 테마에는
 * 글자 기준만 두고, 다크(인스타그램에서 잰 값과 우리가 고른 값)에는 그래프, 점, 면 구분까지 기준을 둔다.
 * 기준을 못 넘기면 기준을 낮추지 말고 tokens.ts의 다크 값을 고친다.
 */
describe.each(['light', 'dark'] as const)('색 대비 (%s)', (scheme) => {
  describe('본문 글자는 바탕 위에서 4.5 이상이다(WCAG AA)', () => {
    testContrast(scheme, [
      ['text', 'background', 4.5],
      ['text', 'surface', 4.5],
      ['text', 'surfaceElevated', 4.5],
      ['text', 'secondaryButton', 4.5],
      ['text', 'floatingControl', 4.5],
      ['textInverse', 'surfaceInverse', 4.5],
      ['onPrimary', 'primary', 4.5],
      ['link', 'surface', 4.5],
    ]);
  });

  describe('보조 글자는 바탕 위에서 3 이상이다', () => {
    testContrast(scheme, [
      ['textSecondary', 'background', 3],
      ['textSecondary', 'surfaceElevated', 3],
    ]);
  });
});

describe('사진 편집기 색 대비', () => {
  describe('편집기의 흰 글자는 버튼과 시트 위에서 읽힌다', () => {
    // 다음 알약은 인스타그램에서 잰 파랑이라 흰 글자가 3.8이다. 굵은 글자 한 단어라 보조 기준(3)으로 잰다
    testContrast('dark', [
      ['mediaText', 'mediaTool', 4.5],
      ['mediaText', 'mediaTextSheet', 4.5],
      ['mediaText', 'mediaTextChip', 4.5],
      ['mediaText', 'mediaTextTabSelected', 4.5],
      ['mediaText', 'mediaAccent', 3],
    ]);
  });
});

describe('색 대비 (dark만)', () => {
  describe('그래프와 강조색은 바탕 위에서 4 이상이다', () => {
    // 다크 모드를 처음 켰을 때 파워(#1E63EE, 3.7)와 고도(#9234EE, 3.4)가 어둡게 보였다
    testContrast('dark', [
      ['chartPower', 'background', 4],
      ['chartHeartRate', 'background', 4],
      ['chartSpeed', 'background', 4],
      ['chartPace', 'background', 4],
      ['chartCadence', 'background', 4],
      ['chartElevation', 'background', 4],
      ['primary', 'background', 4],
      ['accent', 'background', 4],
      ['success', 'background', 4],
    ]);
  });

  describe('비활성 글자와 고르지 않은 점이 바탕에 묻히지 않는다', () => {
    // 장 위치 점이 borderStrong(#33373B, 1.6)일 때는 거의 보이지 않았다
    testContrast('dark', [
      ['textDisabled', 'background', 3],
      ['indicatorInactive', 'background', 2],
    ]);
  });

  describe('안 읽은 알림 줄 바탕이 화면 바탕과 구분된다', () => {
    // primaryTint(라이트 1.03, 다크 1.06)로는 강조가 눈에 보이지 않았다
    testContrast('light', [['notificationUnread', 'surface', 1.08]]);
    testContrast('dark', [['notificationUnread', 'surface', 1.08]]);
  });

  describe('떠 있는 면과 구분선이 바탕과 구분된다', () => {
    // surface가 바탕과 같아(1.0) 뒤로 가기 버튼과 댓글 시트 윗변이 보이지 않았다
    testContrast('dark', [
      ['surfaceElevated', 'background', 1.1],
      ['floatingControl', 'background', 1.3],
      ['secondaryButton', 'background', 1.3],
      ['border', 'background', 1.2],
      ['borderStrong', 'background', 1.4],
    ]);
  });
});
