// https://docs.expo.dev/guides/using-eslint/
const fs = require('node:fs');
const path = require('node:path');
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

/**
 * 의존 방향 규칙: app → features → shared (docs/adr/0001-frontend-architecture.md)
 * import 문자열로 판단한다. 그래서 `@/` 별칭과 상대 경로를 둘 다 막는다.
 */
const FEATURES_DIR = path.join(__dirname, 'src/features');
const features = fs
  .readdirSync(FEATURES_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const noImportFromApp = {
  regex: '^@/app(/|$)',
  message: 'app/(라우트)은 가장 바깥 계층이다. features와 shared는 app을 import할 수 없다.',
};

const dependencyRules = [
  {
    files: ['src/shared/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            noImportFromApp,
            {
              regex: '^@/features(/|$)',
              message:
                'shared는 features를 import할 수 없다. 필요한 것을 shared로 옮기거나 props로 받는다.',
            },
            {
              regex: '^(\\.\\./)+(features|app)(/|$)',
              message: 'shared는 features, app을 import할 수 없다.',
            },
          ],
        },
      ],
    },
  },
  // 기능마다 블록을 만든다. 자기 폴더 밖의 다른 기능은 import할 수 없다.
  ...features.map((feature) => {
    const others = features.filter((name) => name !== feature);
    const patterns = [
      noImportFromApp,
      {
        regex: `^@/features/(?!${feature}(/|$))`,
        message: `기능끼리는 서로 import할 수 없다(${feature} 안). 함께 쓰는 것은 shared로 옮긴다.`,
      },
    ];
    if (others.length > 0) {
      patterns.push({
        regex: `^(\\.\\./)+(${others.join('|')}|app)(/|$)`,
        message: '상대 경로로 다른 기능이나 app을 import할 수 없다.',
      });
    }
    return {
      files: [`src/features/${feature}/**`],
      rules: { 'no-restricted-imports': ['error', { patterns }] },
    };
  }),
  {
    // 네트워크 요청은 공통 클라이언트(shared/api/client)를 거친다.
    files: ['src/**'],
    ignores: ['src/shared/api/**'],
    rules: {
      'no-restricted-globals': [
        'error',
        {
          name: 'fetch',
          message: 'fetch를 직접 쓰지 않는다. 기능 API 파일에서 @/shared/api의 api를 쓴다.',
        },
      ],
    },
  },
];

/**
 * 다국어 규칙(docs/adr/0005-dark-mode-and-i18n.md): 화면 문구는 i18next 키로, 에러는 getErrorMessage로,
 * 숫자와 날짜는 shared/lib의 함수로 보여 준다. 걸리면 규칙을 끄지 말고 문구를 locales로 옮긴다.
 */
// 한글, 가나, 한자. 이 글자가 든 문자열은 문구 파일에 있어야 한다.
const CJK = '[\\u1100-\\u11FF\\u3130-\\u318F\\uAC00-\\uD7A3\\u3040-\\u30FF\\u4E00-\\u9FFF]';
const literalMessage =
  '화면 문구를 코드에 직접 쓰지 않는다. shared/i18n/locales/{ko,ja}/<기능>.json에 키를 만들고 t()로 쓴다.';

// new Error('…')처럼 개발자에게 보이는 에러 메시지는 화면 문구가 아니라서 뺀다.
const i18nSyntaxRules = [
  { selector: `Literal[value=/${CJK}/]:not(NewExpression > Literal)`, message: literalMessage },
  {
    selector: `TemplateElement[value.raw=/${CJK}/]:not(NewExpression > TemplateLiteral > TemplateElement)`,
    message: literalMessage,
  },
  { selector: `JSXText[value=/[A-Za-z]|${CJK}/]`, message: literalMessage },
  {
    selector:
      'JSXAttribute[name.name=/^(accessibilityLabel|accessibilityHint|placeholder|title)$/] > Literal',
    message: literalMessage,
  },
  {
    // count를 넘기면 i18next가 복수형 키(_one, _other)를 찾는다. 한국어·일본어에는 필요 없다.
    selector: "CallExpression[callee.name='t'] > ObjectExpression > Property[key.name='count']",
    message: '문구의 숫자 변수는 count 대신 n으로 쓴다({{n}}).',
  },
];

// 서버 message는 한국어뿐이다. 화면은 code로 문구를 찾는 getErrorMessage를 거친다.
const errorMessageRule = {
  selector: "MemberExpression[object.name=/^(error|err|e|cause)$/][property.name='message']",
  message:
    '에러의 message를 화면에 바로 쓰지 않는다. @/shared/i18n의 getErrorMessage(error)를 쓴다.',
};

/**
 * 다크 모드 규칙(docs/adr/0005-dark-mode-and-i18n.md): 화면은 useTheme()의 이름 있는 색만 쓴다.
 * 색 값을 직접 쓰면 라이트에서는 멀쩡해 보여 다크에서야 깨진 게 드러난다. 걸리면 tokens.ts에 이름을 만든다.
 */
const colorMessage =
  '화면에 색 값을 직접 쓰지 않는다. useTheme()의 colors를 쓰고, 없으면 shared/theme/tokens.ts에 이름을 만든다(다크 값도 함께).';

const colorSyntaxRules = [
  // '#fff', '#FF5917', '#00000080'처럼 문자열 전체가 색 값인 것
  {
    selector: 'Literal[value=/^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/]',
    message: colorMessage,
  },
  { selector: 'Literal[value=/^(rgb|hsl)a?\\(/]', message: colorMessage },
  // color: 'white', tintColor: 'black'처럼 색 이름. 투명(transparent)은 테마와 상관없어 허용한다
  {
    selector:
      'Property[key.name=/^(color|fill|stroke)$|Color$/] > Literal[value=/^(?!transparent$)[a-zA-Z]+$/]',
    message: colorMessage,
  },
  {
    selector:
      'JSXAttribute[name.name=/^(color|fill|stroke)$|Color$/] > Literal[value=/^(?!transparent$|currentColor$)[a-zA-Z]+$/]',
    message: colorMessage,
  },
  // palette는 Figma 색 이름 그대로라 라이트 값뿐이다. 화면은 용도별 이름(colors)만 쓴다
  {
    selector: "ImportSpecifier[imported.name='palette']",
    message: 'palette는 화면에서 쓰지 않는다. useTheme()의 colors를 쓴다.',
  },
];

// 테마를 라이트로 묶는 코드. 가입 흐름(라이트 고정, ADR-0005) 파일에서만 쓴다
const themeLockRules = [
  {
    selector:
      "JSXOpeningElement[name.name='StatusBar'] > JSXAttribute[name.name='style'] > Literal[value=/^(dark|light)$/]",
    message:
      '상태 표시줄 색을 고정하지 않는다. 루트 레이아웃의 style="auto"가 기기 설정을 따른다. 라이트 고정은 가입 흐름에서만 쓴다.',
  },
  {
    selector: "MemberExpression[object.name='colors'][property.name=/^(light|dark)$/]",
    message:
      'colors.light, colors.dark를 직접 읽지 않는다. useTheme()의 colors를 쓴다. 라이트 고정은 가입 흐름에서만 쓴다.',
  },
];

/** 가입 흐름 중 테마를 라이트로 묶는 코드를 쓰는 파일. 다크용 그림이 나와 라이트 고정을 풀면 지운다 */
const signupThemeLockFiles = [
  'src/app/_layout.tsx',
  'src/features/splash/app-splash.tsx',
  'src/features/auth/login-screen.tsx',
  'src/features/terms/terms-screen.tsx',
  'src/features/profile-setup/profile-setup-screen.tsx',
];

const localeFormatMessage =
  '기기 지역 설정이 아니라 앱 언어로 보여 준다. @/shared/lib의 formatCount, formatDate 등을 쓴다.';

const i18nIgnores = [
  'src/**/*.test.{ts,tsx}',
  'src/**/test-utils/**',
  // 서버가 주는 한국어 약관 본문을 읽는 패턴. 화면 문구가 아니라 데이터 형식이다.
  'src/features/terms/term-syntax.ts',
];

const i18nRules = [
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: i18nIgnores,
    rules: {
      'no-restricted-syntax': ['error', ...i18nSyntaxRules],
      'no-restricted-properties': [
        'error',
        { property: 'toLocaleString', message: localeFormatMessage },
        { property: 'toLocaleDateString', message: localeFormatMessage },
        { property: 'toLocaleTimeString', message: localeFormatMessage },
      ],
    },
  },
  {
    // 화면 쪽(라우트, 기능, 공용 UI)은 에러 message와 색 값도 막는다. 같은 규칙이라 위 목록을 함께 넣는다.
    files: ['src/app/**/*.{ts,tsx}', 'src/features/**/*.{ts,tsx}', 'src/shared/ui/**/*.{ts,tsx}'],
    ignores: i18nIgnores,
    rules: {
      'no-restricted-syntax': [
        'error',
        ...i18nSyntaxRules,
        errorMessageRule,
        ...colorSyntaxRules,
        ...themeLockRules,
      ],
    },
  },
  {
    // 가입 흐름은 라이트 고정이라 테마를 묶는 코드만 허용한다. 나머지 규칙은 위와 같다
    files: signupThemeLockFiles,
    rules: {
      'no-restricted-syntax': ['error', ...i18nSyntaxRules, errorMessageRule, ...colorSyntaxRules],
    },
  },
];

module.exports = defineConfig([
  expoConfig,
  // 서식(따옴표, 줄바꿈)은 Prettier가 맡고, ESLint는 코드 문제만 본다.
  prettierConfig,
  ...dependencyRules,
  ...i18nRules,
  {
    ignores: ['dist/*'],
  },
]);
