import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const BUNDLE_IDENTIFIER = 'com.boriguri.tadaktadak';

/** 플로우 전제 조건이 `.maestro/*.yaml` 첫 주석의 타이머 시간(분)이므로 같은 값으로 저장 */
const E2E_MINUTES = { 'timer.minutes.focus': '1', 'timer.minutes.rest': '1' };

/** 배경음 안내 툴팁의 `DismissLayer`가 첫 탭을 소비하지 않도록 닫힘 상태로 저장. 키는 `AMBIENT_SOUND_TOOLTIP_DISMISSED_KEY` */
const E2E_DISMISSED_NOTICES = { ambientSoundTooltipDismissed: 'true' };

/** 테마 기준 시각 보정값(밀리초) 키. 앱 `src/entities/theme/api/storage.ts`의 `TEST_DATE_OFFSET_KEY`와 같은 값 */
const TEST_DATE_OFFSET_KEY = 'test.dateOffset';

/**
 * 기기 시계를 바꾸지 않고 앱이 `date`를 테마 기준 날짜로 사용하도록 「`date` − 현재 시각」 저장. 앱은 개발 빌드에서만 적용
 *
 * @param {string} date - Mac 로컬 시각. 예: `2026-11-30T23:59`. Mac과 기기의 시간대가 같다는 전제
 * @returns {Record<string, string>} 보정값 저장값
 */
const dateOffset = (date) => {
  const target = new Date(date).getTime();

  if (Number.isNaN(target)) throw new Error(`날짜 형식 오류: ${date}`);

  return { [TEST_DATE_OFFSET_KEY]: String(target - Date.now()) };
};

/** `--scenario` 인자 값별 저장값과 삭제할 키. `running-without-dismiss`는 같은 이름의 `.maestro/` 하위 폴더 플로우, 나머지는 iOS 실기기 단축어 테스트의 전제 조건 */
const SCENARIOS = {
  // 집중 타이머 진행 세션만 저장하고 툴팁 닫기 기록은 없음. 진행 중 툴팁 미표시 검사용
  'running-without-dismiss': () => {
    const startedAt = Date.now();

    // Android 콜드 스타트(약 25초)를 포함한 판정 시간 동안 집중 타이머가 만료되지 않도록 10분으로 설정
    const session = JSON.stringify({ phase: 'running', mode: 'focus', startedAt, endsAt: startedAt + 10 * 60 * 1000 });

    // 시나리오 전제 조건이 툴팁 닫기 기록 없음이므로 이전 실행이 남긴 기록 삭제
    return { values: { ...E2E_MINUTES, 'timer.session': session }, removedKeys: ['ambientSoundTooltipDismissed'] };
  },
  // TC-TIMER-028 휴식 타이머 0분
  'rest-zero': () => ({ values: { ...E2E_MINUTES, ...E2E_DISMISSED_NOTICES, 'timer.minutes.rest': '0' }, removedKeys: [] }),
  // TC-TIMER-024 타이머 시간 설정 이력 없음
  'no-minutes': () => ({ values: E2E_DISMISSED_NOTICES, removedKeys: [...Object.keys(E2E_MINUTES), 'timer.session'] }),
  // 겨울 테마 테스트의 새로 설치 상태. 테마/언어 선택 이력 없음. 날짜를 주지 않으면 테마 기준 시각 보정값도 삭제
  'no-theme': (date) => ({
    values: { ...E2E_MINUTES, ...E2E_DISMISSED_NOTICES, ...(date === undefined ? {} : dateOffset(date)) },
    removedKeys: ['theme', 'language', 'timer.session', ...(date === undefined ? [TEST_DATE_OFFSET_KEY] : [])],
  }),
  // 겨울 테마 테스트의 날짜 변경. 테마 선택 이력 유지
  date: (date) => ({ values: { ...E2E_MINUTES, ...E2E_DISMISSED_NOTICES, ...dateOffset(date) }, removedKeys: [] }),
};

const argValue = (name) => {
  const index = process.argv.indexOf(name);

  return index === -1 ? undefined : process.argv[index + 1];
};

/** `--scenario` 값. `이름:값` 형식이면 값을 시나리오 인자로 전달. 예: `no-theme:2026-11-30T23:59` */
const scenarioArg = () => {
  const scenario = argValue('--scenario');

  if (scenario === undefined) return undefined;

  const [name, value] = scenario.split(/:(.*)/);

  if (!(name in SCENARIOS)) throw new Error(`알 수 없는 시나리오: ${scenario}`);

  return { scenario, name, value };
};

// 실행 중이 아닌 앱을 종료하면 `simctl`이 stderr에 오류를 출력하므로, 표준 오류를 예외에만 담음
const simctl = (...args) => {
  try {
    return execFileSync('xcrun', ['simctl', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch (error) {
    throw new Error(`simctl ${args[0]} 실패: ${String(error.stderr).trim()}`);
  }
};

const bootedDeviceId = () => {
  const booted = Object.values(JSON.parse(simctl('list', 'devices', 'booted', '-j')).devices).flat();

  if (booted.length === 0) throw new Error('부팅된 시뮬레이터 없음. 시뮬레이터를 먼저 실행한다');

  return booted[0].udid;
};

const seedIos = (values, removedKeys) => {
  const deviceId = process.env.E2E_DEVICE_ID ?? bootedDeviceId();

  // 앱이 실행 중이면 AsyncStorage가 종료 시점에 메모리 값으로 파일을 덮어씀
  try {
    simctl('terminate', deviceId, BUNDLE_IDENTIFIER);
  } catch {
    // 앱이 실행 중이 아니면 종료가 실패하지만, 이후 동작에 영향 없음
  }

  const container = simctl('get_app_container', deviceId, BUNDLE_IDENTIFIER, 'data');
  const manifestPath = join(container, 'Library/Application Support', BUNDLE_IDENTIFIER, 'RCTAsyncLocalStorage_V1/manifest.json');

  let stored = {};
  try {
    stored = JSON.parse(readFileSync(manifestPath, 'utf8'));
  } catch {
    // 앱을 한 번도 실행하지 않았으면 파일 없음. 새로 생성하면 첫 실행에서 읽음
  }

  const seeded = { ...stored, ...values };
  for (const key of removedKeys) delete seeded[key];

  mkdirSync(dirname(manifestPath), { recursive: true });
  writeFileSync(manifestPath, JSON.stringify(seeded));

  return deviceId;
};

/** 앱 데이터 폴더 기준 AsyncStorage 파일 경로 */
const IOS_MANIFEST_PATH = `Library/Application Support/${BUNDLE_IDENTIFIER}/RCTAsyncLocalStorage_V1/manifest.json`;

const devicectl = (...args) => {
  try {
    return execFileSync('xcrun', ['devicectl', ...args, '--quiet'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (error) {
    throw new Error(`devicectl ${args.slice(0, 3).join(' ')} 실패: ${String(error.stderr).trim()}`);
  }
};

const seedIosDevice = (values, removedKeys) => {
  const deviceId = process.env.E2E_DEVICE_ID;

  if (!deviceId) throw new Error('E2E_DEVICE_ID에 기기 UDID 지정 필요');

  const workDirectory = mkdtempSync(join(tmpdir(), 'tadak-e2e-'));

  try {
    // 앱이 실행 중이면 AsyncStorage가 종료 시점에 메모리 값으로 파일을 덮어씀
    const processesPath = join(workDirectory, 'processes.json');
    devicectl('device', 'info', 'processes', '--device', deviceId, '--json-output', processesPath);
    const running = JSON.parse(readFileSync(processesPath, 'utf8')).result.runningProcesses.filter((process) => String(process.executable).includes('/TadakTadak.app/'));
    for (const { processIdentifier } of running) devicectl('device', 'process', 'terminate', '--device', deviceId, '--pid', String(processIdentifier));

    const manifestPath = join(workDirectory, 'manifest.json');
    const container = ['--device', deviceId, '--domain-type', 'appDataContainer', '--domain-identifier', BUNDLE_IDENTIFIER];

    // `copy from` 실패는 파일 없음과 연결 오류를 구분할 수 없어 목록으로 파일 존재 확인
    // 연결 오류를 파일 없음으로 처리하면 타이머 값 외의 기존 저장값이 삭제됨
    const filesPath = join(workDirectory, 'files.json');
    devicectl('device', 'info', 'files', ...container, '--json-output', filesPath);
    const hasManifest = JSON.parse(readFileSync(filesPath, 'utf8')).result.files.some((file) => file.relativePath === IOS_MANIFEST_PATH);

    // 앱을 한 번도 실행하지 않았으면 파일 없음. `copy to`가 상위 폴더를 생성하고 앱이 첫 실행에서 읽음
    let stored = {};
    if (hasManifest) {
      devicectl('device', 'copy', 'from', ...container, '--source', IOS_MANIFEST_PATH, '--destination', manifestPath);
      stored = JSON.parse(readFileSync(manifestPath, 'utf8'));
    }

    const seeded = { ...stored, ...values };
    for (const key of removedKeys) delete seeded[key];

    writeFileSync(manifestPath, JSON.stringify(seeded));
    devicectl('device', 'copy', 'to', ...container, '--source', manifestPath, '--destination', IOS_MANIFEST_PATH);
  } finally {
    rmSync(workDirectory, { recursive: true, force: true });
  }

  return deviceId;
};

const adb = (args, options = {}) => {
  try {
    return execFileSync('adb', args, { stdio: ['pipe', 'pipe', 'pipe'], ...options });
  } catch (error) {
    throw new Error(`adb ${args.join(' ')} 실패: ${String(error.stderr).trim()}`);
  }
};

// `maestro -p android`가 기기를 지정하지 않으므로 adb 기기가 하나일 때만 진행
const onlyAndroidDevice = () => {
  const serials = adb(['devices'], { encoding: 'utf8' })
    .split('\n')
    .filter((line) => line.endsWith('\tdevice'))
    .map((line) => line.split('\t')[0]);
  // 무선 디버깅 시 mDNS 자동 연결로 한 기기에 시리얼이 2개 생기므로 `ro.serialno` 기준으로 기기 수 계산
  const deviceCount = new Set(serials.map((serial) => adb(['-s', serial, 'shell', 'getprop', 'ro.serialno'], { encoding: 'utf8' }).trim())).size;

  if (deviceCount !== 1) throw new Error(`adb 기기가 ${deviceCount}개. 에뮬레이터 하나만 연결한다`);

  // `maestro -p android`와 같은 기기를 쓰도록 목록의 첫 시리얼 사용
  return serials[0];
};

const sqlString = (value) => `'${value.replaceAll("'", "''")}'`;

// `run-as`가 디버그 빌드에서만 동작해서 `pnpm android`로 설치한 빌드 필요
const seedAndroid = (values, removedKeys) => {
  const serial = onlyAndroidDevice();
  // `exec-in`/`exec-out`은 `run-as` 실패에도 종료 코드 0을 반환하므로 `shell`로 먼저 확인
  adb(['-s', serial, 'shell', `run-as ${BUNDLE_IDENTIFIER} true`]);

  // 앱이 실행 중이면 AsyncStorage가 종료 시점에 메모리 값으로 파일을 덮어씀
  adb(['-s', serial, 'shell', 'am', 'force-stop', BUNDLE_IDENTIFIER]);

  const workDirectory = mkdtempSync(join(tmpdir(), 'tadak-e2e-'));
  const databasePath = join(workDirectory, 'RKStorage');

  try {
    // `exec-out`은 파일이 없어도 오류 메시지를 stdout으로 출력하고 종료 코드 0을 반환하므로 `ls`로 확인한 파일만 복사
    const existing = adb(['-s', serial, 'shell', `run-as ${BUNDLE_IDENTIFIER} ls databases 2>/dev/null || true`], { encoding: 'utf8' }).split(/\s+/);
    // 트랜잭션 중 강제 종료 시 `-journal`에 롤백 기록이 남으므로 함께 복사. `sqlite3`가 DB를 열 때 롤백
    for (const name of ['RKStorage', 'RKStorage-journal'].filter((file) => existing.includes(file))) {
      writeFileSync(join(workDirectory, name), adb(['-s', serial, 'exec-out', `run-as ${BUNDLE_IDENTIFIER} cat databases/${name}`]));
    }

    const statements = [
      // `ReactDatabaseSupplier`와 같은 스키마. `user_version`이 0이면 앱의 `onCreate`가 `CREATE TABLE`을 재실행해 실패
      'CREATE TABLE IF NOT EXISTS catalystLocalStorage (key TEXT PRIMARY KEY, value TEXT NOT NULL);',
      'PRAGMA user_version = 1;',
      ...Object.entries(values).map(([key, value]) => `INSERT OR REPLACE INTO catalystLocalStorage VALUES (${sqlString(key)}, ${sqlString(value)});`),
      ...removedKeys.map((key) => `DELETE FROM catalystLocalStorage WHERE key = ${sqlString(key)};`),
    ];
    execFileSync('sqlite3', [databasePath], { input: statements.join('\n') });

    adb(['-s', serial, 'exec-in', `run-as ${BUNDLE_IDENTIFIER} sh -c 'mkdir -p databases && cat > databases/RKStorage'`], { input: readFileSync(databasePath) });
    // 기기에 남은 `-journal`이 새 DB에 롤백으로 적용되므로 삭제
    adb(['-s', serial, 'shell', `run-as ${BUNDLE_IDENTIFIER} rm -f databases/RKStorage-journal`]);
  } finally {
    rmSync(workDirectory, { recursive: true, force: true });
  }

  return serial;
};

const main = () => {
  const selected = scenarioArg();
  const scenario = selected?.scenario;
  const { values, removedKeys } =
    selected === undefined ? { values: { ...E2E_MINUTES, ...E2E_DISMISSED_NOTICES }, removedKeys: [TEST_DATE_OFFSET_KEY] } : SCENARIOS[selected.name](selected.value);
  const seed = { android: seedAndroid, 'ios-device': seedIosDevice }[argValue('--platform')] ?? seedIos;
  const deviceId = seed(values, removedKeys);

  const minutesText = (key) => (values[key] === undefined ? '저장값 없음' : `${values[key]}분`);

  console.log(`${deviceId}: 집중 ${minutesText('timer.minutes.focus')}, 휴식 ${minutesText('timer.minutes.rest')}${scenario === undefined ? '' : `, 시나리오 ${scenario}`}`);
};

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
