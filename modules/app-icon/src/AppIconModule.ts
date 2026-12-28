import { NativeModule, requireOptionalNativeModule } from 'expo';

declare class AppIconModule extends NativeModule {
  /**
   * `name` 앱 아이콘을 표시하고 다른 앱 아이콘을 숨김. 지금 앱을 실행한 아이콘은 앱이 닫히지 않도록 다음 실행 때 숨김
   *
   * @param name - 테마 설정의 `appIcon` 값(예: `Winter`). `null`이면 기본 앱 아이콘
   * @returns 변경 완료 시 이행하는 Promise
   */
  apply(name: string | null): Promise<void>;
}

export const appIcon = requireOptionalNativeModule<AppIconModule>('AppIcon');
