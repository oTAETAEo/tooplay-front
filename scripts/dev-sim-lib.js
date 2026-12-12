// scripts/dev-sim.js에서 쓰는 순수 함수. 시뮬레이터나 프로세스를 건드리지 않아 테스트할 수 있다.
const path = require('node:path');

/**
 * `npx expo run:ios`를 `-derivedDataPath ios/build`로 빌드했을 때 앱이 생기는 폴더.
 * 앱 이름(`<이름>.app`)은 prebuild가 `expo.name`으로 정하는 PRODUCT_NAME(`TOOPLAY`)을 따르고,
 * DerivedData 폴더 이름은 `ios/`를 처음 만들 때의 Xcode 프로젝트 이름(예전 `ios/`는 `tooplayfront`)을 따른다.
 * 예전 빌드와 새 빌드가 섞여 있으니 앱을 이름이 아니라 Bundle ID로 찾는다.
 */
const PRODUCTS_RELATIVE_PATH = 'ios/build/Build/Products/Debug-iphonesimulator';

/** worktree마다 하나씩 쓰는 시뮬레이터 이름. 메인 체크아웃은 tooplay-main이다. */
function simulatorName(topLevel, mainTopLevel) {
  const base =
    path.resolve(topLevel) === path.resolve(mainTopLevel) ? 'main' : path.basename(topLevel);
  return `tooplay-${base.replace(/[^A-Za-z0-9._-]+/g, '-')}`;
}

/** start부터 차례로 보며 isBusy가 아닌 첫 포트를 돌려준다. */
function pickPort(start, isBusy, count = 50) {
  for (let port = start; port < start + count; port += 1) {
    if (!isBusy(port)) return port;
  }
  throw new Error(`${start}-${start + count - 1} 포트가 모두 쓰이고 있다.`);
}

/**
 * 설치할 개발 빌드 .app을 고른다.
 * 1) 직접 준 경로 2) 이 worktree에서 빌드한 앱(ios/build, DerivedData)
 * 3) 그 밖의 빌드(메인 체크아웃의 ios/build, DerivedData) 중 가장 최근 것
 * 메인 체크아웃 빌드를 앞세우지 않는 까닭: 오래된 빌드에는 그 뒤에 넣은 네이티브 라이브러리가 없어서
 * 앱이 첫 화면에서 죽는다. 가장 최근 빌드가 네이티브 라이브러리를 가장 많이 갖고 있다.
 * derivedData 항목: { workspacePath, appPath, mtimeMs }(이 앱을 찾은 빌드만).
 * appIn은 빌드 폴더에서 이 앱의 .app 경로를(없으면 null), mtimeOf는 그 앱의 수정 시각을 준다.
 */
function pickAppPath({ explicit, topLevel, mainTopLevel, derivedData, appIn, mtimeOf }) {
  if (explicit) return explicit;
  const local = appIn(path.join(topLevel, PRODUCTS_RELATIVE_PATH));
  if (local) return local;
  const builds = [...derivedData];
  const own = builds.find((entry) => path.dirname(path.dirname(entry.workspacePath)) === topLevel);
  if (own) return own.appPath;
  const main = appIn(path.join(mainTopLevel, PRODUCTS_RELATIVE_PATH));
  if (main) builds.push({ appPath: main, mtimeMs: mtimeOf(main) });
  const newest = [...builds].sort((a, b) => b.mtimeMs - a.mtimeMs)[0];
  return newest?.appPath ?? null;
}

/**
 * 다시 빌드하면 바뀌는 파일(실행 파일, 디버그 dylib, Info.plist). 폴더 시각은 빌드해도 그대로일 수 있다.
 * executable은 Info.plist의 CFBundleExecutable이다.
 */
function appBinaryFiles(appPath, executable) {
  const names = executable ? [executable, `${executable}.debug.dylib`] : [];
  return [...names, 'Info.plist'].map((name) => path.join(appPath, name));
}

/**
 * 개발 서버의 /json/list(디버거 페이지 목록)에서 이 시뮬레이터의 앱을 찾는다.
 * 앱이 이 서버에서 번들을 받아 실행 중이면 deviceName이 시뮬레이터 이름으로 올라온다.
 */
function findInspectorPage(pages, deviceName, appId) {
  if (!Array.isArray(pages)) return undefined;
  return pages.find((page) => page.deviceName === deviceName && page.appId === appId);
}

/**
 * 앱 Info.plist의 CFBundleURLTypes에서 expo-dev-client가 더한 스킴(exp+<slug>)을 찾는다.
 * dev-client 없이 만든 예전 빌드면 null이다.
 */
function devClientScheme(urlTypes) {
  if (!Array.isArray(urlTypes)) return null;
  const schemes = urlTypes.flatMap((type) => type?.CFBundleURLSchemes ?? []);
  return schemes.find((scheme) => scheme.startsWith('exp+')) ?? null;
}

/**
 * 개발 빌드를 이 포트의 개발 서버로 바로 여는 앱 실행 인자.
 * expo-dev-launcher가 `--initialUrl <주소>`를 읽는다(EXDevLauncherController.initialUrlFromProcessInfo).
 * 딥링크(`simctl openurl`)는 시뮬레이터마다 처음 한 번 'TOOPLAY에서 열겠습니까?'를 띄워 멈추므로 쓰지 않는다.
 */
function devClientLaunchArgs(port) {
  return ['--initialUrl', `http://localhost:${port}`];
}

module.exports = {
  PRODUCTS_RELATIVE_PATH,
  appBinaryFiles,
  devClientLaunchArgs,
  devClientScheme,
  findInspectorPage,
  pickAppPath,
  pickPort,
  simulatorName,
};
