package expo.modules.appicon

import android.content.ComponentName
import android.content.pm.PackageManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// `expo-alternate-app-icons` config plugin이 생성하는 activity-alias 이름의 접두사. 기본 아이콘은 `MainActivityDefault`
private const val ALIAS_PREFIX = "MainActivity"
private const val DEFAULT_ICON_NAME = "Default"

class AppIconModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AppIcon")

    AsyncFunction("apply") { name: String? ->
      val context = requireNotNull(appContext.reactContext)
      val packageManager = context.packageManager
      val target = "$ALIAS_PREFIX${name ?: DEFAULT_ICON_NAME}"

      // 실행 중인 activity-alias를 비활성화하면 앱이 종료되므로, 다른 activity-alias로 실행된 이후 비활성화
      // 현재 실행 중인 activity-alias를 확인할 수 없으면 기존 항목은 비활성화하지 않음
      val running = appContext.currentActivity?.componentName?.className?.substringAfterLast('.')
      val aliases = packageManager
        .getPackageInfo(context.packageName, PackageManager.GET_ACTIVITIES or PackageManager.GET_DISABLED_COMPONENTS)
        .activities
        .orEmpty()
        .map { it.name }
        .filter { it.substringAfterLast('.').let { simpleName -> simpleName != ALIAS_PREFIX && simpleName.startsWith(ALIAS_PREFIX) } }

      // 대상 activity-alias가 없으면 모든 아이콘이 비활성화될 수 있으므로 변경하지 않음
      if (aliases.none { it.substringAfterLast('.') == target }) return@AsyncFunction

      for (alias in aliases) {
        val simpleName = alias.substringAfterLast('.')
        val state = when {
          simpleName == target -> PackageManager.COMPONENT_ENABLED_STATE_ENABLED
          running == null || simpleName == running -> continue
          else -> PackageManager.COMPONENT_ENABLED_STATE_DISABLED
        }
        val component = ComponentName(context.packageName, alias)
        if (packageManager.getComponentEnabledSetting(component) == state) continue

        packageManager.setComponentEnabledSetting(component, state, PackageManager.DONT_KILL_APP)
      }
    }
  }
}
