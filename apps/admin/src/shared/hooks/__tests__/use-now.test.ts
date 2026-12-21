import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { useNow } from '../use-now';

describe('useNow', () => {
  let emitAppState: (status: AppStateStatus) => void = () => {};

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-07-07T09:00:30') });
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      emitAppState = listener as (status: AppStateStatus) => void;
      return { remove: jest.fn() };
    });
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('간격 경계(정각 분)에 맞춰 갱신하고 계속 갱신한다', async () => {
    const { result } = await renderHook(() => useNow(60_000));
    expect(result.current.getMinutes()).toBe(0);

    await act(async () => {
      jest.advanceTimersByTime(30_000);
    });
    expect(result.current.toISOString()).toBe(new Date('2026-07-07T09:01:00').toISOString());

    await act(async () => {
      jest.advanceTimersByTime(4 * 60_000);
    });
    expect(result.current.getMinutes()).toBe(5);
  });

  it('앱이 다시 활성화되면 타이머를 기다리지 않고 바로 갱신한다', async () => {
    const { result } = await renderHook(() => useNow(60_000));

    // 백그라운드에서 타이머 없이 시간만 흐른 상황.
    jest.setSystemTime(new Date('2026-07-07T09:10:40'));
    await act(async () => emitAppState('active'));

    expect(result.current.getMinutes()).toBe(10);
  });

  it('enabled 가 false 면 갱신하지 않는다', async () => {
    const { result } = await renderHook(() => useNow(60_000, false));
    const first = result.current;

    await act(async () => {
      jest.advanceTimersByTime(5 * 60_000);
    });
    expect(result.current).toBe(first);
  });
});
