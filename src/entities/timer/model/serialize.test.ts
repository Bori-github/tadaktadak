import { describe, expect, it } from '@jest/globals';

import { parseSession } from './parse';
import { serializeSession } from './serialize';
import { type TimerSession } from './session';
import { MINUTE_IN_MS } from '../config/minutes';
import { NOW } from '../lib/fixtures';

describe('저장한 문자열을 다시 읽기', () => {
  it.each<{ label: string; session: TimerSession }>([
    { label: '진행 상태', session: { phase: 'running', mode: 'focus', startedAt: NOW, endsAt: NOW + 25 * MINUTE_IN_MS } },
    { label: '일시정지 상태', session: { phase: 'paused', mode: 'rest', startedAt: NOW - 3.5 * MINUTE_IN_MS, pausedRemainingMs: 90_000 } },
    { label: '완료 상태', session: { phase: 'completed', mode: 'focus', completedAt: NOW } },
  ])('$label는 저장한 값 그대로 돌아온다', ({ session }) => {
    expect(parseSession(serializeSession(session))).toEqual(session);
  });
});
