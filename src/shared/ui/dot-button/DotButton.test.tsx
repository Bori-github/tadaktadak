import { describe, expect, it } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { PLAY_ICON } from '@/shared/ui/dot-icon';

import { DotButton } from './DotButton';

let presses = 0;

const onPress = () => {
  presses += 1;
};

describe('누르는 중에 disabled 상태가 됨', () => {
  const touch = () => ({
    persist: () => {},
    currentTarget: 1,
    nativeEvent: { locationX: 0, locationY: 0, pageX: 0, pageY: 0, timestamp: 0, touches: [], changedTouches: [], identifier: 0, target: 1 },
  });

  // RNTL fireEvent는 disabled 요소를 건너뛰므로 onResponderRelease를 직접 호출함
  it('누르는 중에 disabled 상태가 된 조작 버튼은 손을 떼도 onPress가 불리지 않는다', async () => {
    presses = 0;
    const { rerender } = await render(<DotButton dotSize={2} icon={PLAY_ICON} onPress={onPress} />);
    await fireEvent(screen.getByRole('button'), 'responderGrant', touch());
    await rerender(<DotButton dotSize={2} icon={PLAY_ICON} disabled onPress={onPress} />);

    const release = screen.getByRole('button').props.onResponderRelease as (event: ReturnType<typeof touch>) => void;
    await act(() => release(touch()));

    expect(presses).toBe(0);
  });
});
