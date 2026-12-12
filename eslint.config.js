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
    // 화면 쪽(라우트, 기능, 공용 UI)은 에러 message도 막는다. 같은 규칙이라 위 목록을 함께 넣는다.
    files: ['src/app/**/*.{ts,tsx}', 'src/features/**/*.{ts,tsx}', 'src/shared/ui/**/*.{ts,tsx}'],
    ignores: i18nIgnores,
    rules: {
      'no-restricted-syntax': ['error', ...i18nSyntaxRules, errorMessageRule],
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
