const { describe, expect, it } = require('@jest/globals');

const {
  PRODUCTS_RELATIVE_PATH,
  appBinaryFiles,
  devClientLaunchArgs,
  devClientScheme,
  findInspectorPage,
  pickAppPath,
  pickPort,
  simulatorName,
} = require('./dev-sim-lib');

describe('simulatorName', () => {
  it('worktree 폴더 이름을 붙인다', () => {
    expect(
      simulatorName(
        '/Users/me/tooplay-front/.claude/worktrees/quirky-noyce-5cbc65',
        '/Users/me/tooplay-front',
      ),
    ).toBe('tooplay-quirky-noyce-5cbc65');
  });

  it('메인 체크아웃은 main으로 부른다', () => {
    expect(simulatorName('/Users/me/tooplay-front', '/Users/me/tooplay-front')).toBe(
      'tooplay-main',
    );
  });

  it('기기 이름에 쓰기 곤란한 글자는 -로 바꾼다', () => {
    expect(simulatorName('/x/my work tree', '/y')).toBe('tooplay-my-work-tree');
  });
});

describe('pickPort', () => {
  it('시작 포트부터 비어 있는 첫 포트를 고른다', () => {
    const busy = new Set([8081, 8082, 8083, 8085]);
    expect(pickPort(8081, (port) => busy.has(port))).toBe(8084);
  });

  it('범위 안에 빈 포트가 없으면 에러를 던진다', () => {
    expect(() => pickPort(8081, () => true, 3)).toThrow('8081-8083');
  });
});

describe('pickAppPath', () => {
  const topLevel = '/r/.claude/worktrees/a';
  const mainTopLevel = '/r';
  const localProducts = `${topLevel}/${PRODUCTS_RELATIVE_PATH}`;
  const mainProducts = `${mainTopLevel}/${PRODUCTS_RELATIVE_PATH}`;
  const derivedData = [
    {
      workspacePath: '/r/.claude/worktrees/b/ios/TOOPLAY.xcworkspace',
      appPath: '/dd/b',
      mtimeMs: 300,
    },
    { workspacePath: '/r/ios/tooplayfront.xcworkspace', appPath: '/dd/main', mtimeMs: 100 },
    {
      workspacePath: '/r/.claude/worktrees/a/ios/tooplayfront.xcworkspace',
      appPath: '/dd/a',
      mtimeMs: 50,
    },
  ];
  // 빌드 폴더에서 이 앱(Bundle ID가 같은 .app)을 찾는다. 앱 이름은 expo.name에 따라 다르다.
  const appIn = (dir) => `${dir}/TOOPLAY.app`;
  const mtimeOf = () => 200;
  const pick = (overrides) =>
    pickAppPath({ topLevel, mainTopLevel, derivedData, appIn, mtimeOf, ...overrides });

  it('직접 준 경로를 가장 먼저 쓴다', () => {
    expect(pick({ explicit: '/given.app' })).toBe('/given.app');
  });

  it('이 worktree에서 빌드한 앱을 먼저 고른다(ios/build, DerivedData 순)', () => {
    expect(pick({})).toBe(`${localProducts}/TOOPLAY.app`);
    expect(pick({ appIn: () => null })).toBe('/dd/a');
  });

  it('이 worktree 빌드가 없으면 메인 체크아웃 빌드를 포함해 가장 최근 빌드를 고른다', () => {
    const others = derivedData.slice(0, 2);
    expect(pick({ derivedData: others, appIn: () => null })).toBe('/dd/b');
    expect(
      pick({
        derivedData: others,
        mtimeOf: () => 400,
        appIn: (dir) => (dir === mainProducts ? `${dir}/tooplayfront.app` : null),
      }),
    ).toBe(`${mainProducts}/tooplayfront.app`);
  });

  it('찾지 못하면 null', () => {
    expect(pick({ derivedData: [], appIn: () => null })).toBeNull();
  });
});

describe('appBinaryFiles', () => {
  it('다시 빌드하면 바뀌는 실행 파일, 디버그 dylib, Info.plist를 앱 실행 파일 이름으로 찾는다', () => {
    expect(appBinaryFiles('/x/TOOPLAY.app', 'TOOPLAY')).toEqual([
      '/x/TOOPLAY.app/TOOPLAY',
      '/x/TOOPLAY.app/TOOPLAY.debug.dylib',
      '/x/TOOPLAY.app/Info.plist',
    ]);
  });

  it('실행 파일 이름을 모르면 Info.plist만 본다', () => {
    expect(appBinaryFiles('/x/a.app', '')).toEqual(['/x/a.app/Info.plist']);
  });
});

describe('findInspectorPage', () => {
  const page = { appId: 'com.tooplay.front', deviceName: 'tooplay-a' };

  it('이 시뮬레이터 이름과 번들 ID가 같은 페이지를 찾는다', () => {
    expect(findInspectorPage([page], 'tooplay-a', 'com.tooplay.front')).toBe(page);
  });

  it('다른 기기나 다른 앱이면 찾지 않는다', () => {
    expect(findInspectorPage([page], 'iPhone 17 Pro', 'com.tooplay.front')).toBeUndefined();
    expect(findInspectorPage([page], 'tooplay-a', 'com.other')).toBeUndefined();
    expect(findInspectorPage(null, 'tooplay-a', 'com.tooplay.front')).toBeUndefined();
  });
});

describe('devClientScheme', () => {
  it('Info.plist URL 스킴 중 expo-dev-client가 만든 exp+ 스킴을 고른다', () => {
    expect(
      devClientScheme([
        { CFBundleURLSchemes: ['tooplay', 'com.tooplay.front'] },
        { CFBundleURLSchemes: ['exp+tooplay-front'] },
      ]),
    ).toBe('exp+tooplay-front');
  });

  it('dev-client 없이 만든 빌드면 null을 돌려준다', () => {
    expect(devClientScheme([{ CFBundleURLSchemes: ['tooplay'] }])).toBeNull();
    expect(devClientScheme(undefined)).toBeNull();
  });
});

describe('devClientLaunchArgs', () => {
  it('앱 실행 인자 --initialUrl로 이 포트의 개발 서버를 넘긴다', () => {
    expect(devClientLaunchArgs(8083)).toEqual(['--initialUrl', 'http://localhost:8083']);
  });
});
