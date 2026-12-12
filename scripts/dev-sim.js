#!/usr/bin/env node
/**
 * worktree(세션)마다 전용 iOS 시뮬레이터와 개발 서버 포트를 쓴다.
 * 여러 세션이 동시에 앱을 띄워도 서로의 시뮬레이터 앱 설정과 개발 서버를 건드리지 않게 하려는 도구다.
 *
 *   npm run dev:sim            시뮬레이터, 개발 서버를 띄우고 앱을 이 서버에 붙인다(up)
 *   npm run dev:sim status     지금 상태와 앱이 이 서버에 붙어 있는지 확인한다
 *   npm run dev:sim:stop       개발 서버를 끄고 시뮬레이터를 종료한다(기기는 남긴다)
 *   npm run dev:sim:down       stop에 더해 시뮬레이터를 지운다
 *
 * 옵션(환경 변수로도 줄 수 있다)
 *   --app <경로>            설치할 개발 빌드 .app (TOOPLAY_APP)
 *   --device-type <이름>    새로 만들 시뮬레이터 기종 (DEV_SIM_DEVICE_TYPE, 기본 iPhone 17 Pro)
 *   --port-start <포트>     빈 포트를 찾기 시작할 번호 (DEV_SIM_PORT_START, 기본 8082)
 *   --no-open               Simulator 앱 창을 열지 않는다
 *
 * 앱(AppDelegate)은 DEBUG에서 RCTBundleURLProvider로 번들 주소를 정한다.
 * 앱 설정(NSUserDefaults)의 RCT_jsLocation을 읽고, 그 주소의 /status가
 * `packager-status:running`일 때만 쓴다. 응답이 없으면 빌드에 박힌 포트(기본 8081)로 조용히 넘어가서
 * 다른 세션의 코드를 보여 준다. 그래서 서버가 뜬 것을 확인한 뒤 앱을 켜고,
 * 서버의 디버거 목록(/json/list)에 이 시뮬레이터가 올라오는지로 실제로 붙었는지 확인한다.
 *
 * 또 Expo(ExpoReactNativeFactory)는 앱을 켤 때마다 Info.plist의 RCTMetroPort로 RCT_jsLocation을 덮어쓴다.
 * 그래서 앱을 이 worktree의 .expo/dev-sim/에 복사해 RCTMetroPort를 이 포트로 바꾼 뒤 설치한다(ensureApp).
 */
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { findInspectorPage, pickAppPath, pickPort, simulatorName } = require('./dev-sim-lib');

const DEFAULT_DEVICE_TYPE = 'iPhone 17 Pro';
/**
 * 8081은 메인 체크아웃(사용자가 실기기로 확인하는 서버)용으로 비워 둔다.
 * 실기기 개발 빌드는 맥 IP의 8081(빌드 기본값)로 서버를 찾으므로, 세션이 8081을 가져가면
 * 실기기에 그 세션의 코드가 보인다.
 */
const DEFAULT_PORT_START = 8082;
/** 개발 서버를 살펴볼 포트 범위. 메인 체크아웃의 8081부터 본다. */
const SCAN_START = 8081;
const SCAN_PORTS = 20;
const SERVER_START_TIMEOUT_MS = 120_000;
const APP_CONNECT_TIMEOUT_MS = 180_000;

function log(message) {
  console.log(`[dev:sim] ${message}`);
}

function fail(message) {
  console.error(`[dev:sim] ${message}`);
  process.exit(1);
}

function run(command, args, { allowFail = false } = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8' });
  if (result.status !== 0 && !allowFail) {
    fail(`${command} ${args.join(' ')} 실패\n${result.stderr || result.stdout}`);
  }
  return { ok: result.status === 0, stdout: (result.stdout ?? '').trim() };
}

const simctl = (args, options) => run('xcrun', ['simctl', ...args], options);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function parseArgs(argv) {
  const options = {
    command: 'up',
    app: process.env.TOOPLAY_APP,
    deviceType: process.env.DEV_SIM_DEVICE_TYPE ?? DEFAULT_DEVICE_TYPE,
    portStart: Number(process.env.DEV_SIM_PORT_START ?? DEFAULT_PORT_START),
    open: true,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--app') options.app = argv[++i];
    else if (arg === '--device-type') options.deviceType = argv[++i];
    else if (arg === '--port-start') options.portStart = Number(argv[++i]);
    else if (arg === '--no-open') options.open = false;
    else if (['up', 'status', 'stop', 'down'].includes(arg)) options.command = arg;
    else
      fail(
        `알 수 없는 인자: ${arg} (up | status | stop | down, --app, --device-type, --port-start, --no-open)`,
      );
  }
  return options;
}

function gitPaths() {
  const topLevel = run('git', ['rev-parse', '--show-toplevel']).stdout;
  const commonDir = run('git', ['rev-parse', '--path-format=absolute', '--git-common-dir']).stdout;
  return { topLevel, mainTopLevel: path.dirname(commonDir) };
}

// ── 상태 파일: <worktree>/.expo/dev-sim.json (커밋하지 않는 폴더) ──

function statePath(topLevel) {
  return path.join(topLevel, '.expo', 'dev-sim.json');
}

function readState(topLevel) {
  try {
    return JSON.parse(fs.readFileSync(statePath(topLevel), 'utf8'));
  } catch {
    return {};
  }
}

function writeState(topLevel, state) {
  fs.mkdirSync(path.dirname(statePath(topLevel)), { recursive: true });
  fs.writeFileSync(statePath(topLevel), `${JSON.stringify(state, null, 2)}\n`);
}

// ── 개발 서버 ──

function isPortBusy(port) {
  return (
    run('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t'], { allowFail: true }).stdout !== ''
  );
}

/** 그 포트의 개발 서버가 돌고 있으면 서버의 프로젝트 폴더를, 아니면 null을 돌려준다. */
async function serverProjectRoot(port) {
  try {
    const response = await fetch(`http://localhost:${port}/status`, {
      signal: AbortSignal.timeout(2000),
    });
    const body = await response.text();
    if (body !== 'packager-status:running') return null;
    return response.headers.get('x-react-native-project-root') ?? '';
  } catch {
    return null;
  }
}

async function inspectorPages(port) {
  try {
    const response = await fetch(`http://localhost:${port}/json/list`, {
      signal: AbortSignal.timeout(2000),
    });
    return await response.json();
  } catch {
    return null;
  }
}

/** 이 worktree의 서버가 이미 떠 있으면 그 포트를 찾는다(기록된 포트를 먼저 본다). */
async function findOwnServer(topLevel, state) {
  const ports = [state.port, ...Array.from({ length: SCAN_PORTS }, (_, i) => SCAN_START + i)];
  for (const port of ports) {
    if (port && (await serverProjectRoot(port)) === topLevel) return port;
  }
  return null;
}

async function ensureServer(topLevel, state, portStart) {
  const existing = await findOwnServer(topLevel, state);
  if (existing) {
    log(`이 worktree의 개발 서버가 이미 ${existing} 포트에서 돌고 있어 그대로 쓴다.`);
    return { port: existing, serverPid: existing === state.port ? state.serverPid : undefined };
  }

  const port = pickPort(portStart, isPortBusy);
  const logFile = path.join(topLevel, '.expo', 'dev-sim-metro.log');
  fs.mkdirSync(path.dirname(logFile), { recursive: true });
  const out = fs.openSync(logFile, 'w');
  // CI가 켜져 있으면 Expo CLI가 파일 감시를 끈다(코드를 고쳐도 다시 번들하지 않는다).
  const env = { ...process.env };
  delete env.CI;
  const child = spawn('npx', ['expo', 'start', '--port', String(port)], {
    cwd: topLevel,
    detached: true,
    stdio: ['ignore', out, out],
    env,
  });
  child.unref();
  log(
    `개발 서버를 ${port} 포트로 띄운다(pid ${child.pid}, 로그 ${path.relative(topLevel, logFile)}).`,
  );

  let exited = false;
  child.on('exit', () => {
    exited = true;
  });
  const deadline = Date.now() + SERVER_START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if ((await serverProjectRoot(port)) === topLevel) return { port, serverPid: child.pid };
    if (exited) break;
    await sleep(1000);
  }
  const tail = fs.readFileSync(logFile, 'utf8').split('\n').slice(-20).join('\n');
  fail(`개발 서버가 ${port} 포트에서 뜨지 않았다.\n${tail}`);
}

function killServer(pid) {
  try {
    // detached로 띄워 npx가 프로세스 그룹 대표다. 그룹 전체(expo, Metro 워커)를 끈다.
    process.kill(-pid, 'SIGTERM');
  } catch {
    try {
      process.kill(pid, 'SIGTERM');
    } catch {
      // 이미 꺼져 있다.
    }
  }
}

// ── 시뮬레이터 ──

function listDevices() {
  const { devices } = JSON.parse(simctl(['list', 'devices', '--json']).stdout);
  return Object.values(devices).flat();
}

function findDevice(name) {
  return listDevices().find((device) => device.name === name && device.isAvailable !== false);
}

function ensureSimulator(name, deviceType, open) {
  let device = findDevice(name);
  if (!device) {
    log(`시뮬레이터 ${name}(${deviceType})를 만든다.`);
    simctl(['create', name, deviceType]);
    device = findDevice(name);
  }
  if (device.state !== 'Booted') log(`시뮬레이터 ${name}를 켠다.`);
  // 꺼져 있으면 켜고, 다 켜질 때까지 기다린다.
  simctl(['bootstatus', device.udid, '-b']);
  if (open) {
    const opened = run('open', ['-a', 'Simulator', '--args', '-CurrentDeviceUDID', device.udid], {
      allowFail: true,
    }).ok;
    if (!opened) log('Simulator 앱이 없어 창은 열지 않았다(시뮬레이터는 켜져 있다).');
  }
  return device.udid;
}

// ── 앱 ──

function derivedDataBuilds() {
  const root = path.join(os.homedir(), 'Library/Developer/Xcode/DerivedData');
  let entries = [];
  try {
    entries = fs.readdirSync(root).filter((name) => name.startsWith('tooplayfront-'));
  } catch {
    return [];
  }
  return entries.flatMap((name) => {
    const dir = path.join(root, name);
    const appPath = path.join(dir, 'Build/Products/Debug-iphonesimulator/tooplayfront.app');
    if (!isApp(appPath)) return [];
    const workspacePath = run(
      'plutil',
      ['-extract', 'WorkspacePath', 'raw', path.join(dir, 'info.plist')],
      {
        allowFail: true,
      },
    ).stdout;
    return [{ workspacePath, appPath, mtimeMs: appMtime(appPath) }];
  });
}

/** 빌드가 중간에 끊긴 .app은 Info.plist가 없다. */
function isApp(appPath) {
  return fs.existsSync(path.join(appPath, 'Info.plist'));
}

function appBundleId(appPath) {
  return run('plutil', ['-extract', 'CFBundleIdentifier', 'raw', path.join(appPath, 'Info.plist')])
    .stdout;
}

/** 다시 빌드하면 바뀌는 파일(실행 파일, 디버그 dylib)의 수정 시각. 폴더 시각은 빌드해도 그대로일 수 있다. */
function appMtime(appPath) {
  const files = ['tooplayfront', 'tooplayfront.debug.dylib', 'Info.plist'].map((name) =>
    path.join(appPath, name),
  );
  return Math.max(
    ...files.filter((file) => fs.existsSync(file)).map((file) => fs.statSync(file).mtimeMs),
  );
}

function dataContainer(udid, bundleId) {
  return simctl(['get_app_container', udid, bundleId, 'data'], { allowFail: true }).stdout || null;
}

/**
 * 개발 빌드를 이 worktree의 .expo/dev-sim/ 아래로 복사해 Info.plist의 RCTMetroPort를 이 포트로 바꾸고 설치한다.
 *
 * Expo(ExpoReactNativeFactory.adoptInfoPlistMetroPort)는 앱을 켤 때마다 Info.plist의 RCTMetroPort로
 * RCT_jsLocation을 덮어쓴다. `npx expo run:ios --port 8083`처럼 포트를 주고 빌드한 앱에는 이 값이 박혀 있어서
 * defaults로 RCT_jsLocation만 바꿔서는 앱이 계속 그 포트(다른 세션의 서버)에 붙는다.
 * Info.plist를 고치면 서명이 깨지니 ad-hoc으로 다시 서명한다(시뮬레이터 빌드는 원래 ad-hoc 서명이다).
 */
function ensureApp(udid, sourceApp, port, topLevel, state) {
  const bundleId = appBundleId(sourceApp);
  const sourceMtimeMs = appMtime(sourceApp);
  const installed = dataContainer(udid, bundleId) !== null;
  const unchanged =
    state.sourceApp === sourceApp && state.sourceMtimeMs === sourceMtimeMs && state.port === port;
  if (installed && unchanged) {
    log(`앱이 이미 설치되어 있다(${sourceApp}).`);
  } else {
    const app = path.join(topLevel, '.expo', 'dev-sim', 'tooplayfront.app');
    fs.rmSync(app, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(app), { recursive: true });
    // APFS에서는 -c로 복제해 거의 공간을 쓰지 않는다. 안 되면 그냥 복사한다.
    if (!run('cp', ['-Rc', sourceApp, app], { allowFail: true }).ok)
      run('cp', ['-R', sourceApp, app]);
    run('plutil', [
      '-replace',
      'RCTMetroPort',
      '-string',
      String(port),
      path.join(app, 'Info.plist'),
    ]);
    run('codesign', ['--force', '--sign', '-', '--preserve-metadata=entitlements', app]);
    log(`앱을 설치한다: ${sourceApp} (RCTMetroPort ${port})`);
    simctl(['install', udid, app]);
  }
  return { bundleId, sourceApp, sourceMtimeMs };
}

/**
 * 앱 설정에도 번들 주소를 쓴다(RCTMetroPort와 같은 값). 앱이 켜져 있으면 앱이 들고 있는 설정이 덮어쓰니 먼저 끈다.
 * plist 파일을 직접 고치면 cfprefsd가 되돌리므로 시뮬레이터 안의 defaults로 쓴다.
 */
function pointAppAtServer(udid, bundleId, port) {
  simctl(['terminate', udid, bundleId], { allowFail: true });
  const prefs = path.join(dataContainer(udid, bundleId), 'Library/Preferences', bundleId);
  const location = `localhost:${port}`;
  simctl(['spawn', udid, 'defaults', 'write', prefs, 'RCT_jsLocation', location]);
  const written = simctl(['spawn', udid, 'defaults', 'read', prefs, 'RCT_jsLocation']).stdout;
  if (written !== location) fail(`RCT_jsLocation이 ${location}로 써지지 않았다(${written}).`);
  log(`앱 번들 주소를 ${location}로 맞췄다.`);
  simctl(['launch', udid, bundleId]);
  log('앱을 다시 켰다.');
}

/** 앱이 이 포트에서 번들을 받아 실행 중인지, 다른 서버에 붙지 않았는지 확인한다. */
async function verifyConnection({ port, deviceName, bundleId, timeoutMs }) {
  const deadline = Date.now() + timeoutMs;
  while (true) {
    if (findInspectorPage(await inspectorPages(port), deviceName, bundleId)) break;
    if (Date.now() >= deadline) return { ok: false, elsewhere: await findElsewhere() };
    await sleep(1000);
  }
  return { ok: true, elsewhere: await findElsewhere() };

  async function findElsewhere() {
    const others = [];
    for (let other = SCAN_START; other < SCAN_START + SCAN_PORTS; other += 1) {
      if (other === port || (await serverProjectRoot(other)) === null) continue;
      if (findInspectorPage(await inspectorPages(other), deviceName, bundleId)) others.push(other);
    }
    return others;
  }
}

// ── 명령 ──

async function up(options) {
  const { topLevel, mainTopLevel } = gitPaths();
  const state = readState(topLevel);
  const deviceName = simulatorName(topLevel, mainTopLevel);

  const appPath = pickAppPath({
    explicit: options.app,
    topLevel,
    mainTopLevel,
    derivedData: derivedDataBuilds(),
    exists: isApp,
    mtimeOf: appMtime,
  });
  if (!appPath || !isApp(appPath)) {
    fail(
      '설치할 개발 빌드(tooplayfront.app)를 찾지 못했다. 메인 체크아웃에서 `LANG=en_US.UTF-8 npx expo run:ios`로 한 번 빌드하거나 --app으로 경로를 준다.',
    );
  }

  const udid = ensureSimulator(deviceName, options.deviceType, options.open);
  const { port, serverPid } = await ensureServer(topLevel, state, options.portStart);
  const app = ensureApp(udid, appPath, port, topLevel, state);
  writeState(topLevel, { deviceName, udid, port, serverPid, ...app });

  pointAppAtServer(udid, app.bundleId, port);
  log(`앱이 ${port} 포트 서버에 붙는지 확인한다(처음 번들은 1분 넘게 걸릴 수 있다).`);
  const result = await verifyConnection({
    port,
    deviceName,
    bundleId: app.bundleId,
    timeoutMs: APP_CONNECT_TIMEOUT_MS,
  });
  if (result.elsewhere.length > 0) {
    fail(
      `앱이 다른 개발 서버(${result.elsewhere.join(', ')})에도 붙어 있다. 번들 주소를 확인한다.`,
    );
  }
  if (!result.ok) {
    fail(
      `앱이 ${port} 포트 서버에 붙지 않았다. .expo/dev-sim-metro.log를 보고, 앱이 빌드에 박힌 포트로 넘어가지 않았는지 확인한다.`,
    );
  }
  log(
    `완료: 시뮬레이터 ${deviceName}(${udid})의 앱이 localhost:${port}(${topLevel})에서 번들을 받는다.`,
  );
}

async function status() {
  const { topLevel } = gitPaths();
  const state = readState(topLevel);
  if (!state.udid) {
    log('이 worktree에서 dev:sim을 돌린 기록이 없다.');
    return;
  }
  const device = listDevices().find((d) => d.udid === state.udid);
  const root = state.port ? await serverProjectRoot(state.port) : null;
  const connected = findInspectorPage(
    await inspectorPages(state.port),
    state.deviceName,
    state.bundleId,
  );
  log(`시뮬레이터: ${state.deviceName} (${state.udid}) ${device ? device.state : '없음'}`);
  log(
    `개발 서버: localhost:${state.port} ${root === topLevel ? '실행 중' : root ? `다른 폴더(${root})` : '꺼짐'}`,
  );
  log(`앱 연결: ${connected ? '이 서버에서 번들을 받아 실행 중' : '연결 안 됨'}`);
}

async function stop({ remove }) {
  const { topLevel, mainTopLevel } = gitPaths();
  const state = readState(topLevel);

  // 이 worktree의 서버만 끈다(포트의 프로젝트 폴더가 이 worktree인지 확인한다).
  const port = await findOwnServer(topLevel, state);
  if (port) {
    const pids =
      port === state.port && state.serverPid
        ? [state.serverPid]
        : run('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t'], { allowFail: true })
            .stdout.split('\n')
            .filter(Boolean)
            .map(Number);
    pids.forEach(killServer);
    log(`개발 서버(${port} 포트)를 껐다.`);
  } else {
    log('이 worktree의 개발 서버가 돌고 있지 않다.');
  }

  // 이 worktree 이름의 시뮬레이터만 끈다.
  const device = findDevice(simulatorName(topLevel, mainTopLevel));
  if (device) {
    simctl(['shutdown', device.udid], { allowFail: true });
    log(`시뮬레이터 ${device.name}를 종료했다.`);
    if (remove) {
      simctl(['delete', device.udid]);
      log(`시뮬레이터 ${device.name}를 지웠다.`);
    }
  }
  if (remove) {
    fs.rmSync(statePath(topLevel), { force: true });
    fs.rmSync(path.join(topLevel, '.expo', 'dev-sim'), { recursive: true, force: true });
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (process.platform !== 'darwin') fail('macOS에서만 쓸 수 있다.');
  if (options.command === 'up') await up(options);
  else if (options.command === 'status') await status();
  else await stop({ remove: options.command === 'down' });
}

main().catch((error) => fail(error.stack ?? String(error)));
