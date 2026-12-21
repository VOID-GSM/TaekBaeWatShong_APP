import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * 현재 시각을 `intervalMs` 마다 갱신한다. `enabled` 가 false 면 멈춘다(보여 줄 목록이 없을 때 등).
 *
 * - 시계 경계(분 단위면 매 정각 분)에 맞춰 갱신해, 표시가 실제 시각보다 최대 한 간격 늦게 바뀌지 않게 한다.
 * - `setInterval` 대신 매번 다음 경계까지 `setTimeout` 을 다시 건다. 늦게 불려도 밀림이 쌓이지 않는다.
 * - 백그라운드에서는 JS 타이머가 멈추고, 돌아와도 바로 다시 불리지 않는 경우가 있어
 *   앱이 활성화되면 시각을 즉시 갱신하고 타이머를 새로 건다.
 */
export function useNow(intervalMs = 1000, enabled = true): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const schedule = () => {
      clearTimeout(timer);
      const delay = intervalMs - (Date.now() % intervalMs);
      timer = setTimeout(() => {
        setNow(new Date());
        schedule();
      }, delay);
    };
    const restart = () => {
      setNow(new Date());
      schedule();
    };

    // 멈춰 있던 동안(enabled=false) 지난 시간을 바로 반영한다.
    restart();
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') restart();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [intervalMs, enabled]);

  return now;
}
