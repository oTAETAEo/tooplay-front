import type { TextStyle } from 'react-native';

import { fontFamily } from './fonts';

/**
 * 디자인 토큰: 색, 간격, 모서리, 글자 스타일, 레이아웃을 한 곳에 모은다.
 * 기준은 Figma 디자인 가이드(Type guide, Color guide, Layout guide)다.
 * 화면과 컴포넌트는 `useTheme()`로 꺼내 쓰고, 색 값을 직접 쓰지 않는다(ADR-0005).
 */

/**
 * 1층: 팔레트. Figma Color guide의 이름과 값 그대로다.
 * 화면에서 직접 쓰지 않는다. 아래 `colors`(용도별 이름)가 이 값을 가리킨다.
 */
export const palette = {
  main: '#E02828',
  main2: '#EF9393',
  main3: '#F5BEBE',
  main4: '#F9D4D4',

  subO: '#FF5917',
  subO2: '#F4B899',
  subO3: '#F9D5C2',
  subO4: '#FBE3D6',

  subG: '#009054',
  subG2: '#80C8AA',
  subG3: '#B3DECC',
  subG4: '#CCE9DD',

  black: '#121212',
  gray: '#808080',
  gray1: '#B3B3B3',
  gray2: '#CCCCCC',
  gray3: '#E0E0E0',

  /** Figma 이름은 white지만 값은 연회색이다(Figma 기본 도형색과 같음). 디자이너 확인 필요 */
  white: '#D9D9D9',
  background: '#F2F2F2',
  etc1: '#F6F8F9',

  /** 가이드에는 없지만 시안에 쓰인 값 */
  pureWhite: '#FFFFFF',
  /** 사진 위 검정 글자(녹화의 색 줄 검정) */
  pureBlack: '#000000',
  /** 스플래시, 로그인 배경 */
  brandCream: '#FFF8F4',
  /** 약관 동의 화면 아이콘 원 배경(main4보다 옅다) */
  mainFaint: '#FEECE9',
  /** 공개 범위 시트에서 고른 카드 배경(mainFaint보다 더 옅다) */
  mainTint: '#FFFAFA',
  /** 안 읽은 알림 줄 바탕. mainTint(바탕과 대비 1.03)로는 강조가 보이지 않아 한 단계 진하게 골랐다(1.10) */
  mainUnread: '#FFF1EE',

  /** 시안(post-detail-mockup.png) 그래프 색, 저해상도라 어림값 */
  chartBlue: '#1E63EE',
  chartRed: '#F63E61',
  chartOrange: '#FB7512',
  chartTeal: '#12B7A4',
  chartPurple: '#9234EE',

  /** 쇽(shok-mockup.png) 미디어 위 겹침. 글자 아래 그라데이션 끝과 그 시작(같은 색, 투명) */
  blackScrim: 'rgba(18, 18, 18, 0.6)',
  blackClear: 'rgba(18, 18, 18, 0)',
  /** 쇽 오른쪽 버튼 원, 소리 버튼 원 배경(시안의 반투명 회색, 어림값) */
  grayGlass: 'rgba(128, 128, 128, 0.45)',
  /** 쇽 오른쪽 아이콘과 수 아래 옅은 그림자(흰 미디어 위에서도 보이게) */
  blackShadow: 'rgba(18, 18, 18, 0.4)',
  /** 흰 바탕 사진 위에서도 읽혀야 하는 작은 흰 글자(프로필 격자 조회수) 아래의 진한 그림자 */
  blackShadowStrong: 'rgba(18, 18, 18, 0.9)',
  /** 쇽 아래 어두운 탭 바의 위쪽 가는 선 */
  whiteHairline: 'rgba(255, 255, 255, 0.15)',
  /** 쇽 스켈레톤 뼈대. 검은 미디어 바탕 위에서 글자 자리로 보일 만큼만 밝힌다(숨 쉬기로 0.4배까지 흐려진다) */
  whiteSkeleton: 'rgba(255, 255, 255, 0.18)',
  /**
   * 쇽처럼 화면 가득 미디어를 보여 주는 화면의 바탕. 다크 화면 배경(darkBackground)과 같게 두어
   * 다크 모드에서 쇽 탭과 다른 탭을 오갈 때 탭 바 색이 바뀌지 않게 한다
   */
  mediaBlack: '#0C1013',
  /**
   * 사진 편집기(인스타그램 새 게시물 편집 화면 녹화에서 잰 값).
   * 도구 칸과 + 칸, 닫기 원 / 다음 알약 / 텍스트 도구 시트 면, 고른 탭, 글꼴 칸, 시트 손잡이
   */
  editorTool: '#2C2C2C',
  editorAccent: '#5579FE',
  editorSheet: '#22262D',
  editorTabSelected: '#52555A',
  editorChip: '#2D3137',
  editorHandle: '#98A0A9',
  /** 텍스트 도구 색 줄(흰색, 검정 다음 순서) */
  editorTextBlue: '#00A2F8',
  editorTextGreen: '#52C243',
  editorTextYellow: '#FFC948',
  editorTextOrange: '#FF8E00',
  editorTextRed: '#FF4858',
  editorTextPink: '#E92770',
  editorTextPurple: '#BB2EC5',
  /** 텍스트 도구를 쓰는 동안 사진 위에 덮는 막(녹화에서 흰 화면이 #6E6E6E로 보인다) */
  editorScrim: 'rgba(0, 0, 0, 0.57)',

  /** 알림 시안(TOOPLAY_알림.svg) 프로필 사진 위 종류 표시: 좋아요, 팔로우, 팔로우한 사람의 운동, 댓글 */
  notificationRose: '#F43F5E',
  notificationBlue: '#3B82F6',
  notificationAmber: '#F59E0B',
  notificationIndigo: '#6366F1',
  /** 밀어서 지우기 버튼. 인스타그램 다크 알림 화면의 휴지통 버튼에서 잰 값 */
  deleteRose: '#FF657D',

  /**
   * 다크 모드 색. 다크 디자인이 아직 없어 인스타그램 다크 화면(프로필 탭) 스크린샷에서 잰 값이다.
   * 원본이 손실 압축이라 ±2~3 차이가 날 수 있다. 1px 선은 배경과 섞여 찍혀 섞인 양을 되돌려 어림했다.
   * 회색이 모두 살짝 푸른 쪽이다(라이트의 무채색 회색과 다르다).
   */
  /** 화면 배경. 헤더, 탭 바도 같은 색이고 그림자 없이 선으로만 나눈다 */
  darkBackground: '#0C1013',
  /** 시트처럼 배경 위에 떠 있는 면. 배경과 겨우 구분될 만큼만 밝다(쇽 위 댓글 시트의 윗변이 보이게) */
  darkSurfaceElevated: '#181C20',
  /** 배경보다 한 단계 밝은 면(빈 프로필 사진 원) */
  darkSurfaceRaised: '#242A2F',
  /** 보조 버튼 배경(프로필 편집, 프로필 공유), 말풍선 */
  darkSurfaceButton: '#2A2F37',
  /** 본문 글자, 아이콘. 순백보다 조금 누그러진 흰색 */
  darkText: '#F8FAFB',
  /** 보조 글자(설명 문구, 고르지 않은 탭 아이콘) */
  darkTextSecondary: '#A6ADB8',
  /** 비활성 글자. 스크린샷에 없어 보조 글자보다 한 단계 어둡게 정한 제안값 */
  darkTextDisabled: '#6B7178',
  /** 구분선(탭 바 위 hairline) */
  darkBorder: '#262A2E',
  /** 테두리(배너 추가 칩 테두리). 구분선보다 한 단계 밝다 */
  darkBorderStrong: '#33373B',
  /** 대표색(빨강), 주황, 초록의 옅은 배경을 다크 배경 위에 어둡게 섞은 제안값 */
  darkMainSubtle: '#3A1A1C',
  darkMainFaint: '#2A1517',
  darkMainTint: '#1C1416',
  /** 다크 안 읽은 알림 줄 바탕(바탕과 대비 1.12) */
  darkMainUnread: '#26181A',
  /** 홈 피드 장 위치에서 고르지 않은 점. borderStrong(#33373B)은 배경과 대비가 1.45:1이라 거의 안 보였다 */
  darkIndicatorInactive: '#4A4F55',
  /** 글 상세 그래프의 파워(파랑), 고도(보라). 라이트 값은 어두운 배경에서 어두워 보여 한 단계 밝게 했다 */
  darkChartBlue: '#4C86F7',
  darkChartPurple: '#A963F5',
  /** 주황의 옅은 면(프로필 사진 테두리). 더 어두우면 진흙색으로 보인다 */
  darkSubOSubtle: '#5A2A14',
  darkSubGSubtle: '#12291F',
} as const;

/**
 * 사진, 영상, 쇽처럼 미디어 위나 미디어 화면에 쓰는 색. 미디어는 테마와 상관없이 그대로 보이므로
 * 라이트, 다크 모두 이 값을 같이 쓴다. 다크 색을 채울 때 이 묶음은 건드리지 않는다.
 */
const mediaColors = {
  /** 쇽처럼 화면 가득 미디어를 보여 주는 화면의 바탕 */
  mediaBackground: palette.mediaBlack,
  /** 미디어(사진, 영상, 미디어 바탕) 위 흰 글자와 아이콘 */
  mediaText: palette.pureWhite,
  /** 미디어 위 글자 아래에 까는 그라데이션 끝(반투명 검정)과 시작(투명) */
  mediaScrim: palette.blackScrim,
  mediaScrimClear: palette.blackClear,
  /** 미디어 위에 띄운 시트(쇽 댓글)의 뒷배경. 영상이 그대로 보이게 투명하다 */
  mediaSheetBackdrop: palette.blackClear,
  /** 미디어 위 동그란 버튼 배경 */
  mediaControl: palette.grayGlass,
  /** 미디어 위 흰 동그라미 안 글자(고르기 화면 격자의 고른 순서) */
  mediaBadgeText: palette.black,
  /** 미디어 위 흰 아이콘, 글자 아래 그림자 */
  mediaShadow: palette.blackShadow,
  /** 미디어 위 작은 흰 글자 아래 진한 그림자. 흰 바탕 사진(화면 캡처 등)에서도 글자가 묻히지 않게 한다 */
  mediaShadowStrong: palette.blackShadowStrong,
  /** 미디어 화면(어두운 바탕)의 구분선 */
  mediaBorder: palette.whiteHairline,
  /** 미디어 화면을 불러오는 동안 글자·버튼 자리에 그리는 뼈대(쇽 스켈레톤) */
  mediaSkeleton: palette.whiteSkeleton,
  /** 미디어 화면에 띄운 시트 면(사진 편집기의 수정·필터 시트) */
  mediaSurface: palette.darkSurfaceElevated,
  /** 미디어 화면의 보조 글자(시트의 도구 이름) */
  mediaTextSecondary: palette.darkTextSecondary,
  /** 사진 편집기 바탕(인스타그램 편집 화면처럼 완전한 검정) */
  mediaEditorBackground: palette.pureBlack,
  /** 사진 편집기 도구 칸, + 칸, 닫기 원 */
  mediaTool: palette.editorTool,
  /** 사진 편집기 다음 알약(위 글자는 mediaText) */
  mediaAccent: palette.editorAccent,
  /** 텍스트 도구: 키보드 뒤로 올라오는 시트 면, 고른 탭, 글꼴 칸, 손잡이, 사진 위 막 */
  mediaTextSheet: palette.editorSheet,
  mediaTextTabSelected: palette.editorTabSelected,
  mediaTextChip: palette.editorChip,
  mediaTextHandle: palette.editorHandle,
  mediaTextScrim: palette.editorScrim,
  /** 텍스트 도구 색 줄(흰색은 mediaText). 사진 위에 그리는 글자 색이다 */
  mediaTextBlack: palette.pureBlack,
  mediaTextBlue: palette.editorTextBlue,
  mediaTextGreen: palette.editorTextGreen,
  mediaTextYellow: palette.editorTextYellow,
  mediaTextOrange: palette.editorTextOrange,
  mediaTextRed: palette.editorTextRed,
  mediaTextPink: palette.editorTextPink,
  mediaTextPurple: palette.editorTextPurple,
} as const;

/**
 * 2층: 용도별 색. 화면은 이 이름만 쓴다.
 * 어떤 팔레트 색을 어떤 용도에 쓸지는 시안을 보며 정한 제안값이다. 화면을 만들며 맞지 않으면 여기서 고친다.
 * 다크 모드 디자인이 나오면 `darkColors`의 값만 바꾼다.
 */
const lightColors = {
  /** 본문 글자 */
  text: palette.black,
  /** 보조 글자(날짜, 설명) */
  textSecondary: palette.gray,
  /** 비활성 글자, 입력칸 안내 문구 */
  textDisabled: palette.gray1,
  /** 기본 화면 배경 */
  background: palette.background,
  /** 카드, 시트처럼 배경 위에 올라오는 면 */
  surface: palette.pureWhite,
  /** 시트(댓글 시트)처럼 화면 위에 떠 있는 면. 라이트는 surface와 같고, 다크는 배경보다 조금 밝다 */
  surfaceElevated: palette.pureWhite,
  /** 지도나 본문 위에 떠 있는 동그란 버튼(글 상세 뒤로 가기)의 바탕. 다크에서 본문에 묻히지 않게 밝은 회색이다 */
  floatingControl: palette.pureWhite,
  /** 옅은 구획 배경 */
  surfaceSubtle: palette.etc1,
  /** 스플래시, 로그인처럼 브랜드 화면 배경 */
  brandBackground: palette.brandCream,
  /** 기본 테두리, 구분선 */
  border: palette.gray3,
  /** 강조 테두리 */
  borderStrong: palette.gray2,
  /** 장 위치 점(홈 피드)에서 고르지 않은 점 */
  indicatorInactive: palette.gray2,
  /** 대표 색(주요 버튼, 선택 상태) */
  primary: palette.main,
  /** 파란 글자 단추(사진·영상 고르기의 다음, 인스타그램 새 게시물처럼) */
  link: palette.chartBlue,
  /** 대표 색의 옅은 배경 */
  primarySubtle: palette.main4,
  /** 대표 색의 아주 옅은 배경(아이콘 원) */
  primaryFaint: palette.mainFaint,
  /** 고른 선택지 카드 배경 */
  primaryTint: palette.mainTint,
  /** 대표 색 위 글자 */
  onPrimary: palette.pureWhite,
  /** 보조 버튼(프로필 편집처럼 눈에 덜 띄워야 하는 버튼) 배경 */
  secondaryButton: palette.background,
  /** 보조 강조(주황) */
  accent: palette.subO,
  accentSubtle: palette.subO4,
  /** 성공, 완료(초록) */
  success: palette.subG,
  successSubtle: palette.subG4,
  /** 글 상세 그래프. 페이스는 시안에 없어 subG를 쓴다 */
  chartPower: palette.chartBlue,
  chartHeartRate: palette.chartRed,
  chartSpeed: palette.chartOrange,
  chartPace: palette.subG,
  chartCadence: palette.chartTeal,
  chartElevation: palette.chartPurple,
  /** 에러. 지금은 대표 색과 같다 */
  danger: palette.main,
  /** 화면 바탕과 반대인 면(토스트). 다크 모드에서는 밝은 면이 된다 */
  surfaceInverse: palette.black,
  /** surfaceInverse 위 글자. 다크 모드에서는 어두운 글자가 된다. 사진·영상 위 흰 글자는 mediaText를 쓴다 */
  textInverse: palette.pureWhite,
  /**
   * 알림 줄의 종류 표시(프로필 사진 오른쪽 아래 작은 원, 위 아이콘은 onPrimary).
   * 사진 위에 붙는 표시라 다크에서도 같은 색이다(시안 색 그대로)
   */
  notificationLike: palette.notificationRose,
  notificationFollow: palette.notificationBlue,
  notificationActivity: palette.notificationAmber,
  notificationComment: palette.notificationIndigo,
  /** 알림 화면에서 안 읽은 줄의 옅은 바탕 */
  notificationUnread: palette.mainUnread,
  /** 줄을 밀었을 때 나오는 휴지통 버튼 바탕(위 아이콘은 onPrimary) */
  swipeDelete: palette.deleteRose,
  /** 카드 그림자 색. 투명도는 쓰는 곳에서 정한다 */
  shadow: palette.black,
  ...mediaColors,
} as const;

/**
 * 다크 디자인이 나오기 전까지 인스타그램 다크 화면에서 잰 값(palette의 dark*)을 쓴다.
 * 대표색(빨강), 주황, 초록은 브랜드 색이라 라이트와 같다. 그래프 색은 파워(파랑), 고도(보라)만 어두운 배경에 맞춰 밝게 했다.
 */
const darkColors = {
  ...lightColors,
  text: palette.darkText,
  textSecondary: palette.darkTextSecondary,
  textDisabled: palette.darkTextDisabled,
  background: palette.darkBackground,
  surface: palette.darkBackground,
  surfaceElevated: palette.darkSurfaceElevated,
  floatingControl: palette.darkSurfaceButton,
  surfaceSubtle: palette.darkSurfaceRaised,
  /** 스플래시, 로그인 그림이 크림색 바탕에 맞춰 그려져 있어 다크에서도 그대로 둔다 */
  brandBackground: palette.brandCream,
  border: palette.darkBorder,
  borderStrong: palette.darkBorderStrong,
  indicatorInactive: palette.darkIndicatorInactive,
  chartPower: palette.darkChartBlue,
  link: palette.darkChartBlue,
  chartElevation: palette.darkChartPurple,
  primarySubtle: palette.darkMainSubtle,
  primaryFaint: palette.darkMainFaint,
  primaryTint: palette.darkMainTint,
  notificationUnread: palette.darkMainUnread,
  secondaryButton: palette.darkSurfaceButton,
  accentSubtle: palette.darkSubOSubtle,
  successSubtle: palette.darkSubGSubtle,
  surfaceInverse: palette.darkText,
  textInverse: palette.darkBackground,
} as const satisfies ThemeColors;

export const colors = {
  light: lightColors,
  dark: darkColors,
} as const;

export type ColorSchemeName = keyof typeof colors;
export type ThemeColors = { [K in keyof typeof lightColors]: string };

/**
 * 테마와 상관없이 정해진 외부 브랜드 색. Google, Apple 로그인 버튼 가이드를 따른다.
 * 다크 모드에서 Apple 버튼을 흰색으로 바꿀지는 다크 디자인 때 정한다.
 */
export const socialBrandColors = {
  google: { background: palette.pureWhite, text: '#000000' },
  apple: { background: '#222222', text: palette.pureWhite },
} as const;

/** 간격. Layout guide의 8px 단위를 따른다. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

/** Layout guide: 360×800 ~ 428×926, 4열 그리드, 좌우 마진 16, 열 간격 8 */
export const layout = {
  screenMargin: 16,
  gutter: 8,
  columns: 4,
  designWidth: 360,
  designHeight: 800,
  maxWidth: 428,
} as const;

export const radius = {
  sm: 6,
  md: 12,
  /** 로그인 버튼 시안 값 */
  button: 15,
  /** 프로필 등록 화면의 설정 카드, 공개 범위 시트의 선택지 카드(시안 값) */
  card: 16,
  lg: 20,
  full: 999,
} as const;

/** Figma 자간 -2%를 React Native 자간(pt)으로 바꾼다. */
const tracking = (fontSize: number) => Math.round(fontSize * -0.02 * 100) / 100;

/**
 * 글자 스타일. Figma 텍스트 스타일(XL, L, M, S, XS)의 굵기, 크기, 자간이다.
 * 줄 높이는 Figma 스타일의 "Auto"(폰트 기본 줄 높이)를 따르므로 지정하지 않는다.
 * Type guide 표에는 줄 높이가 모두 20px로 적혀 있지만, 그 값이면 XL·L이 잘리고 겹친다(시뮬레이터 확인). 디자이너 확인 필요.
 * Pretendard는 굵기마다 파일이 따로라서 fontWeight 대신 굵기별 fontFamily를 쓴다.
 * S, XS는 글자가 작다는 의견에 따라 시안(14, 12)보다 1pt씩 키웠다.
 * XXS(12)는 시안에 없다. 인스타그램 새 게시물 화면의 사진 권한 안내처럼 XS보다 작은 설명 글자에 쓴다.
 * XXXS(10)도 시안에 없다. 인스타그램 사진 편집 화면의 도구 칸 이름처럼 아이콘 아래 아주 작은 이름에 쓴다.
 */
export const typography = {
  xl: { fontFamily: fontFamily.bold, fontSize: 24, letterSpacing: tracking(24) },
  l: { fontFamily: fontFamily.semiBold, fontSize: 20, letterSpacing: tracking(20) },
  m: { fontFamily: fontFamily.medium, fontSize: 16, letterSpacing: tracking(16) },
  s: { fontFamily: fontFamily.medium, fontSize: 15, letterSpacing: tracking(15) },
  xs: { fontFamily: fontFamily.medium, fontSize: 13, letterSpacing: tracking(13) },
  xxs: { fontFamily: fontFamily.medium, fontSize: 12, letterSpacing: tracking(12) },
  xxxs: { fontFamily: fontFamily.medium, fontSize: 10, letterSpacing: tracking(10) },
} as const satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;
