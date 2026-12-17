import { afterEach, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { PermissionStatus } from 'expo';
import { type Notification, type NotificationRequestInput } from 'expo-notifications';
import { act, renderHook } from '@testing-library/react-native';

import { useNotificationSchedule } from './notification';

import { initLocalization } from '@/entities/language';
import { MINUTE_IN_MS, NOW, type TimerSession } from '@/entities/timer';

const mockCalls: string[] = [];
const mockScheduled: NotificationRequestInput[] = [];
let mockPresented: Notification[] = [];

jest.mock('expo-localization', () => ({
  useLocales: () => [{ languageCode: 'ko' }],
}));

// expo-notifications는 import 시점에 Expo Go 원격 알림 경고를 출력해 enum 정의 파일만 로드
jest.mock('expo-notifications', () => ({
  ...jest.requireActual<object>('expo-notifications/build/Notifications.types'),
  cancelAllScheduledNotificationsAsync: async () => {
    mockCalls.push('cancel');
  },
  getPresentedNotificationsAsync: async () => mockPresented,
  dismissNotificationAsync: async (identifier: string) => {
    mockCalls.push(`dismiss:${identifier}`);
  },
  scheduleNotificationAsync: async (request: NotificationRequestInput) => {
    mockCalls.push('schedule');
    mockScheduled.push(request);
    return request.identifier;
  },
}));

const RUNNING_FOCUS: TimerSession = { phase: 'running', mode: 'focus', startedAt: NOW, endsAt: NOW + 25 * MINUTE_IN_MS };
const RUNNING_REST: TimerSession = { phase: 'running', mode: 'rest', startedAt: NOW, endsAt: NOW + 5 * MINUTE_IN_MS };
const PAUSED: TimerSession = { phase: 'paused', mode: 'focus', startedAt: NOW, pausedRemainingMs: 25 * MINUTE_IN_MS };

type ScheduleProps = { session: TimerSession; status: PermissionStatus | null; isSettled: boolean };

const renderSchedule = (session: TimerSession, { status = PermissionStatus.GRANTED, isSettled = true }: Partial<Omit<ScheduleProps, 'session'>> = {}) =>
  renderHook((props: ScheduleProps) => useNotificationSchedule(props), { initialProps: { session, status, isSettled } });

const settle = async (): Promise<void> => {
  await act(async () => {});
};

const presented = (identifier: string): Notification => ({
  date: NOW,
  request: {
    identifier,
    content: { title: null, subtitle: null, body: null, data: {}, sound: null, categoryIdentifier: null },
    trigger: null,
  },
});

beforeAll(() => {
  initLocalization();
});

beforeEach(() => {
  mockCalls.length = 0;
  mockScheduled.length = 0;
  mockPresented = [];
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('진행 상태이면 타이머가 끝날 시각에 알림을 예약하고, 벗어나면 취소', () => {
  it.each([
    { label: '집중', session: RUNNING_FOCUS, body: '집중 끝!', identifier: 'completion-1700001500000', date: 1_700_001_500_000 },
    { label: '휴식', session: RUNNING_REST, body: '휴식 끝!', identifier: 'completion-1700000300000', date: 1_700_000_300_000 },
  ])('$label 타이머가 진행 상태가 되면 기존 예약을 취소한 뒤 끝날 시각에 완료 알림을 예약한다', async ({ session, body, identifier, date }) => {
    await renderSchedule(session);
    await settle();

    expect(mockCalls).toEqual(['cancel', 'schedule']);
    expect(mockScheduled).toMatchObject([{ identifier, content: { title: '타닥타닥', body }, trigger: { date } }]);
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

  it.each([
    { label: '집중', session: RUNNING_FOCUS, result: '삭제한다', expected: ['cancel', 'dismiss:completion-1', 'schedule'] },
    { label: '휴식', session: RUNNING_REST, result: '남긴다', expected: ['cancel', 'schedule'] },
  ])('$label 타이머를 예약하면 표시 중인 완료 알림을 $result', async ({ session, expected }) => {
    mockPresented = [presented('completion-1'), presented('other')];

    await renderSchedule(session);
    await settle();

    expect(mockCalls).toEqual(expected);
  });
});
