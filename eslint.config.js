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

module.exports = defineConfig([
  expoConfig,
  // 서식(따옴표, 줄바꿈)은 Prettier가 맡고, ESLint는 코드 문제만 본다.
  prettierConfig,
  ...dependencyRules,
  {
    ignores: ['dist/*'],
  },
]);
