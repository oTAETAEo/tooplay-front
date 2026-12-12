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
 * 개발 빌드에는 expo-dev-client가 들어 있다(ADR-0011). 앱은 마지막으로 연 개발 서버(launchMode most-recent)를
 * 다시 열고, 실행 인자 `--initialUrl http://localhost:<포트>`를 주면 그 서버에서 번들을 받는다.
 * 그래서 서버가 뜬 것을 확인한 뒤 이 인자로 앱을 켜고,
 * 서버의 디버거 목록(/json/list)에 이 시뮬레이터가 올라오는지로 실제로 붙었는지 확인한다.
 * 시뮬레이터는 worktree마다 따로라서, 그 뒤에 앱을 그냥 켜도 이 worktree의 서버를 다시 연다.
 */
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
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

const DEFAULT_DEVICE_TYPE = 'iPhone 17 Pro';
/**
 * 8081은 메인 체크아웃(사용자가 실기기로 확인하는 서버)용으로 비워 둔다.
 * 실기기는 그 서버의 QR(맥 IP:8081)로 붙고 다음에 켤 때도 그 주소를 다시 여니,
 * 세션이 8081을 가져가면 실기기에 그 세션의 코드가 보인다.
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

/**
 * 이 앱의 Bundle ID. 앱 이름(.app, DerivedData 폴더 이름)은 `ios/`를 만들 때의 expo.name을 따라
 * worktree마다 다를 수 있지만(tooplayfront, TOOPLAY) Bundle ID는 바뀌지 않는다.
 */
const BUNDLE_ID = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'app.json'), 'utf8')).expo
  .ios.bundleIdentifier;

function plistValue(appPath, key) {
  return run('plutil', ['-extract', key, 'raw', path.join(appPath, 'Info.plist')], {
    allowFail: true,
  }).stdout;
}

/** 빌드 폴더(…/Debug-iphonesimulator)에서 이 앱(Bundle ID가 같은 .app)을 찾는다. 여럿이면 가장 최근 것. */
function appIn(productsDir) {
  let names = [];
  try {
    names = fs.readdirSync(productsDir).filter((name) => name.endsWith('.app'));
  } catch {
    return null;
  }
  const apps = names
    .map((name) => path.join(productsDir, name))
    .filter((appPath) => isApp(appPath) && plistValue(appPath, 'CFBundleIdentifier') === BUNDLE_ID);
  return apps.sort((a, b) => appMtime(b) - appMtime(a))[0] ?? null;
}

/** Xcode DerivedData에 있는 이 앱의 빌드. 폴더 이름(<프로젝트 이름>-<해시>)에 기대지 않고 Bundle ID로 고른다. */
function derivedDataBuilds() {
  const root = path.join(os.homedir(), 'Library/Developer/Xcode/DerivedData');
  let entries = [];
  try {
    entries = fs.readdirSync(root);
  } catch {
    return [];
  }
  return entries.flatMap((name) => {
    const dir = path.join(root, name);
    const appPath = appIn(path.join(dir, 'Build/Products/Debug-iphonesimulator'));
    if (!appPath) return [];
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
  const files = appBinaryFiles(appPath, plistValue(appPath, 'CFBundleExecutable'));
  return Math.max(
    ...files.filter((file) => fs.existsSync(file)).map((file) => fs.statSync(file).mtimeMs),
  );
}

function dataContainer(udid, bundleId) {
  return simctl(['get_app_container', udid, bundleId, 'data'], { allowFail: true }).stdout || null;
}

/** 앱 Info.plist의 URL 스킴 목록(CFBundleURLTypes). */
function appUrlTypes(appPath) {
  const json = run(
    'plutil',
    ['-extract', 'CFBundleURLTypes', 'json', '-o', '-', path.join(appPath, 'Info.plist')],
    { allowFail: true },
  ).stdout;
  try {
    return JSON.parse(json);
  } catch {
    return undefined;
  }
}

/** 개발 빌드를 시뮬레이터에 설치한다. 같은 빌드가 이미 깔려 있으면 건너뛴다. */
function ensureApp(udid, sourceApp, state) {
  const bundleId = appBundleId(sourceApp);
  const scheme = devClientScheme(appUrlTypes(sourceApp));
  if (!scheme) {
    fail(
      `${sourceApp}에 expo-dev-client가 없다(예전 빌드). 이 worktree에서 \`LANG=en_US.UTF-8 npx expo run:ios\`로 다시 빌드하거나 --app으로 새 빌드를 준다.`,
    );
  }
  const sourceMtimeMs = appMtime(sourceApp);
  const installed = dataContainer(udid, bundleId) !== null;
  const unchanged = state.sourceApp === sourceApp && state.sourceMtimeMs === sourceMtimeMs;
  if (installed && unchanged) {
    log(`앱이 이미 설치되어 있다(${sourceApp}).`);
  } else {
    log(`앱을 설치한다: ${sourceApp}`);
    simctl(['install', udid, sourceApp]);
  }
  return { bundleId, sourceApp, sourceMtimeMs };
}

/** 켜져 있는 앱을 끄고, 이 포트의 개발 서버를 여는 실행 인자로 다시 켠다. */
function pointAppAtServer(udid, bundleId, port) {
  const args = devClientLaunchArgs(port);
  simctl(['launch', '--terminate-running-process', udid, bundleId, ...args]);
  log(`앱을 ${args.join(' ')}로 켰다.`);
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
    appIn,
    mtimeOf: appMtime,
  });
  if (!appPath || !isApp(appPath)) {
    fail(
      `설치할 개발 빌드(${BUNDLE_ID})를 ${PRODUCTS_RELATIVE_PATH}와 Xcode DerivedData에서 찾지 못했다. 메인 체크아웃에서 \`LANG=en_US.UTF-8 npx expo run:ios\`로 한 번 빌드하거나 --app으로 경로를 준다.`,
    );
  }

  const udid = ensureSimulator(deviceName, options.deviceType, options.open);
  const { port, serverPid } = await ensureServer(topLevel, state, options.portStart);
  const app = ensureApp(udid, appPath, state);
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
      `앱이 ${port} 포트 서버에 붙지 않았다. .expo/dev-sim-metro.log를 보고, 시뮬레이터에 dev-client 화면(서버 고르기)이나 에러가 떠 있는지 확인한다.`,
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
    // dev-client 전의 dev:sim이 포트를 바꿔 복사해 둔 앱이 남아 있을 수 있다.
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
