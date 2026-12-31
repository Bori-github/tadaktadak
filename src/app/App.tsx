import { type JSX, useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as Sentry from '@sentry/react-native';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { RootErrorScreen } from './ui/root-error-screen/RootErrorScreen';
import { Splash } from './ui/splash/Splash';

import { SettingsScreen } from '@/screens/settings';
import { completionNotificationBehavior, TimerScreen } from '@/screens/timer';
import { useAdvertisementInitialization } from '@/entities/advertisement';
import { restoreAmbientSoundEnabled, useAmbientSoundPlayback } from '@/entities/ambient-sound';
import { initLocalization, restoreLanguage } from '@/entities/language';
import { applyThemeAppIcon, restoreTheme, THEMES, useDisplayedTheme } from '@/entities/theme';
import { restoreMinutes } from '@/entities/timer';
import { canVibrate, prepareVibration, restoreVibrationEnabled, TAP_PATTERN } from '@/entities/vibration';
import { PaletteContext, type RootStackParamList, SplashVisibleContext } from '@/shared/lib';

prepareVibration(TAP_PATTERN);
initLocalization();
restoreLanguage();
restoreVibrationEnabled();
restoreAmbientSoundEnabled();
restoreMinutes();
const themeRestoring = restoreTheme();

Notifications.setNotificationHandler({
  handleNotification: async () => completionNotificationBehavior({ canVibrate: canVibrate(), platform: Platform.OS }),
});

const Stack = createNativeStackNavigator<RootStackParamList>();

export const App = (): JSX.Element => {
  const [isSplashVisible, setIsSplashVisible] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [isThemeRestored, setIsThemeRestored] = useState(false);
  const displayedTheme = useDisplayedTheme();
  const { palette } = THEMES[displayedTheme];

  useEffect(() => {
    // reject 시 초기값으로 마운트
    themeRestoring.finally(() => setIsThemeRestored(true));
  }, []);

  // 아이콘 변경 시스템 알림이 스플래시 위에 표시되지 않도록 스플래시 종료 후 변경
  useEffect(() => {
    if (!isSplashVisible) applyThemeAppIcon(displayedTheme);
  }, [displayedTheme, isSplashVisible]);

  useAmbientSoundPlayback({ canPlay: !isSplashVisible && !hasError });

  // 동의 화면이 스플래시 위에 뜨지 않도록 스플래시가 끝난 뒤 광고 초기화 시작
  useAdvertisementInitialization({ canStart: !isSplashVisible });

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        {/* 참조가 바뀌면 시계판 텍스처를 다시 생성하므로 상수 객체 전달 */}
        <PaletteContext.Provider value={palette}>
          <Sentry.ErrorBoundary fallback={<RootErrorScreen />} onError={() => setHasError(true)}>
            <SplashVisibleContext.Provider value={isSplashVisible}>
              {/* 복원 전 팔레트 사용 방지로 테마 복원 후 마운트 */}
              {!isThemeRestored ? null : (
                <NavigationContainer>
                  <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.canvas } }}>
                    <Stack.Screen name="timer" component={TimerScreen} />
                    <Stack.Screen name="settings" component={SettingsScreen} options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
                  </Stack.Navigator>
                </NavigationContainer>
              )}
            </SplashVisibleContext.Provider>
          </Sentry.ErrorBoundary>
        </PaletteContext.Provider>
        {/* 테마별 Lottie를 고르도록 테마 복원 후 마운트. 마운트 전까지 네이티브 스플래시 유지 */}
        {isSplashVisible && isThemeRestored ? <Splash onHidden={() => setIsSplashVisible(false)} /> : null}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
