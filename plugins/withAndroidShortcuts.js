const { AndroidConfig, CodeGenerator, withAndroidManifest, withMainActivity } = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

// `modules/live-activity`의 `EXTRA_START_REQUESTED`와 같은 값
const EXTRA_START_REQUESTED = 'expo.modules.liveactivity.START_REQUESTED';

const APP_ICON = '@mipmap/ic_launcher';

const shortcutsXml = (packageName, icon) => `<?xml version="1.0" encoding="utf-8"?>
<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">
  <shortcut
    android:shortcutId="start-focus-timer"
    android:enabled="true"
    android:icon="${icon}"
    android:shortcutShortLabel="@string/shortcut_start_focus"
    android:shortcutLongLabel="@string/shortcut_start_focus">
    <!-- Android 13+는 intent filter와 일치하지 않는 Intent를 차단하므로 런처와 같은 MAIN/LAUNCHER 사용 -->
    <intent
      android:action="android.intent.action.MAIN"
      android:targetPackage="${packageName}"
      android:targetClass="${packageName}.MainActivity">
      <categories android:name="android.intent.category.LAUNCHER" />
      <extra android:name="${EXTRA_START_REQUESTED}" android:value="true" />
    </intent>
  </shortcut>
</shortcuts>
`;

const hasName = (items, name) => (items ?? []).some((item) => item.$['android:name'] === name);

const isLauncher = (component) =>
  (component['intent-filter'] ?? []).some((filter) => hasName(filter.action, 'android.intent.action.MAIN') && hasName(filter.category, 'android.intent.category.LAUNCHER'));

// 앱 아이콘 메뉴의 「타닥타닥 시작」 단축어. 정적 단축어라 앱 실행 전에도 표시됨
module.exports = function withAndroidShortcuts(config) {
  config = withAndroidManifest(config, (config) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(config.modResults);
    // 정적 단축어는 MAIN/LAUNCHER 진입점에 선언된 경우에만 등록
    // mod는 `app.json` 선언의 역순으로 실행. `expo-alternate-app-icons`의 진입점 activity-alias 이동 이후 실행되도록 앞에 선언
    const launchers = [...(application.activity ?? []), ...(application['activity-alias'] ?? [])].filter((component) => isLauncher(component));

    // 진입점이 없으면 정적 단축어 미등록 상태로 빌드가 성공하므로 prebuild 중단
    if (launchers.length === 0) throw new Error('withAndroidShortcuts: MAIN/LAUNCHER 진입점 없음. app.json 플러그인 순서 확인 필요');

    const xmlDirectory = path.join(config.modRequest.platformProjectRoot, 'app/src/main/res/xml');
    fs.mkdirSync(xmlDirectory, { recursive: true });

    for (const launcher of launchers) {
      const icon = launcher.$['android:icon'] ?? APP_ICON;
      // `@mipmap/ic_launcher_winter` → `shortcuts_winter`
      const resource = `shortcuts${icon.slice(APP_ICON.length)}`;

      fs.writeFileSync(path.join(xmlDirectory, `${resource}.xml`), shortcutsXml(config.android.package, icon));
      // Activity의 `meta-data` 배열도 application과 같은 형태라 application용 helper 사용
      AndroidConfig.Manifest.addMetaDataItemToMainApplication(launcher, 'android.app.shortcuts', `@xml/${resource}`, 'resource');
    }

    return config;
  });

  return withMainActivity(config, (config) => {
    config.modResults.contents = CodeGenerator.mergeContents({
      src: config.modResults.contents,
      comment: '    //',
      tag: 'shortcut-start-restore',
      offset: 0,
      anchor: /super\.onCreate\((null|savedInstanceState)\)/,
      // 프로세스 종료 후 복원된 Activity에는 처음 실행한 단축어 Intent가 다시 전달되어 시작 요청 제거
      newSrc: `    if (savedInstanceState != null) intent.removeExtra("${EXTRA_START_REQUESTED}")`,
    }).contents;

    return config;
  });
};
