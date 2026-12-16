import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ControlButtons } from './ControlButtons';

import { type TimerPhase } from '@/entities/timer';

let mockVibrations = 0;

jest.mock('@modules/haptic-pattern', () => ({
  hapticPattern: {
    play: () => {
      mockVibrations += 1;
    },
  },
}));

const pressed: string[] = [];

const buttons = async (phase: TimerPhase) => {
  pressed.length = 0;
  mockVibrations = 0;
  await render(<ControlButtons dotSize={2} phase={phase} onPlay={() => pressed.push('play')} onStop={() => pressed.push('stop')} />);

  return { play: screen.getByTestId('controls-play'), stop: screen.getByTestId('controls-stop') };
};

describe('누르면 누른 버튼의 조작을 넘긴다', () => {
  it('대기 상태에서 재생 버튼', async () => {
    const { play } = await buttons('ready');
    await fireEvent.press(play);

    expect(pressed).toEqual(['play']);
  });

  it.each<{ label: string; phase: TimerPhase }>([
    { label: '진행 상태', phase: 'running' },
    { label: '일시정지 상태', phase: 'paused' },
    { label: '완료 상태', phase: 'completed' },
  ])('$label에서 정지 버튼', async ({ phase }) => {
    const { stop } = await buttons(phase);
    await fireEvent.press(stop);

    expect(pressed).toEqual(['stop']);
  });
});

const touch = () => ({
  persist: () => {},
  currentTarget: 1,
  nativeEvent: { locationX: 0, locationY: 0, pageX: 0, pageY: 0, timestamp: 0, touches: [], changedTouches: [], identifier: 0, target: 1 },
});

describe('진동', () => {
  // fireEvent의 pressIn은 상위 컴포넌트의 onPressIn까지 탐색하므로 Pressable host 요소의 responderGrant로 손이 닿은 순간만 재현
  it('재생 버튼을 누르는 순간 진동한다', async () => {
    const { play } = await buttons('ready');
    await fireEvent(play, 'responderGrant', touch());

    expect(mockVibrations).toBe(1);
    expect(pressed).toEqual([]);
  });

  it('진행 상태에서 정지 버튼을 누르는 순간 진동한다', async () => {
    const { stop } = await buttons('running');
    await fireEvent(stop, 'responderGrant', touch());

    expect(mockVibrations).toBe(1);
    expect(pressed).toEqual([]);
  });
});

describe('대기 상태의 정지 버튼은 disabled 상태', () => {
  it('대기 상태에서 정지 버튼을 눌러도 조작을 넘기지 않는다', async () => {
    const { stop } = await buttons('ready');
    await fireEvent.press(stop);

    expect(pressed).toEqual([]);
  });

  it('대기 상태에서 정지 버튼을 누르는 순간 진동하지 않는다', async () => {
    const { stop } = await buttons('ready');
    await fireEvent(stop, 'responderGrant', touch());

    expect(mockVibrations).toBe(0);
  });
});
