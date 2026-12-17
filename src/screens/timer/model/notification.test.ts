import { afterEach, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { PermissionStatus } from 'expo';
import { type NotificationRequestInput } from 'expo-notifications';
import { act, renderHook } from '@testing-library/react-native';

import { useNotificationSchedule } from './notification';

import { initLocalization } from '@/entities/language';
import { MINUTE_IN_MS, NOW, type TimerSession } from '@/entities/timer';

const mockCalls: string[] = [];
const mockScheduled: NotificationRequestInput[] = [];

jest.mock('expo-localization', () => ({
  useLocales: () => [{ languageCode: 'ko' }],
}));

// expo-notifications는 import 시점에 Expo Go 원격 알림 경고를 출력해 enum 정의 파일만 로드
jest.mock('expo-notifications', () => ({
  ...jest.requireActual<object>('expo-notifications/build/Notifications.types'),
  cancelAllScheduledNotificationsAsync: async () => {
    mockCalls.push('cancel');
  },
  getPresentedNotificationsAsync: async () => [],
  scheduleNotificationAsync: async (request: NotificationRequestInput) => {
    mockCalls.push('schedule');
    mockScheduled.push(request);
    return request.identifier;
  },
}));

const RUNNING_FOCUS: TimerSession = { phase: 'running', mode: 'focus', startedAt: NOW, endsAt: NOW + 25 * MINUTE_IN_MS };
const PAUSED: TimerSession = { phase: 'paused', mode: 'focus', startedAt: NOW, pausedRemainingMs: 25 * MINUTE_IN_MS };

type ScheduleProps = { session: TimerSession; status: PermissionStatus | null; isSettled: boolean };

const renderSchedule = (session: TimerSession, { status = PermissionStatus.GRANTED, isSettled = true }: Partial<Omit<ScheduleProps, 'session'>> = {}) =>
  renderHook((props: ScheduleProps) => useNotificationSchedule(props), { initialProps: { session, status, isSettled } });

const settle = async (): Promise<void> => {
  await act(async () => {});
};

beforeAll(() => {
  initLocalization();
});

beforeEach(() => {
  mockCalls.length = 0;
  mockScheduled.length = 0;
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('진행 상태이면 타이머가 끝날 시각에 알림을 예약하고, 벗어나면 취소', () => {
  it('진행 상태가 되면 기존 예약을 취소한 뒤 끝날 시각에 완료 알림을 예약한다', async () => {
    await renderSchedule(RUNNING_FOCUS);
    await settle();

    expect(mockCalls).toEqual(['cancel', 'schedule']);
    expect(mockScheduled).toEqual([
      {
        identifier: 'completion-1700001500000',
        content: { title: '타닥타닥', body: '집중 끝!', sound: true },
        trigger: { type: 'date', date: 1_700_001_500_000, channelId: 'vibration' },
      },
    ]);
  });

  it('진행 상태를 벗어나면 기존 예약을 취소하고 다시 예약하지 않는다', async () => {
    const { rerender } = await renderSchedule(RUNNING_FOCUS);
    await settle();
    mockCalls.length = 0;

    await rerender({ session: PAUSED, status: PermissionStatus.GRANTED, isSettled: true });
    await settle();

    expect(mockCalls).toEqual(['cancel']);
  });

  it.each([
    { label: '알림 권한을 확인하기 전', status: null, isSettled: true },
    { label: '저장값을 읽기 전', status: PermissionStatus.GRANTED, isSettled: false },
  ])('$label에는 기존 예약을 취소하지 않는다', async ({ status, isSettled }) => {
    await renderSchedule(RUNNING_FOCUS, { status, isSettled });
    await settle();

    expect(mockCalls).toEqual([]);
  });
});
