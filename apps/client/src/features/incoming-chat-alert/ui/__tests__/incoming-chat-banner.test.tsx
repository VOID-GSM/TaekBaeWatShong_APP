import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { IncomingChatBanner } from '../incoming-chat-banner';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

describe('IncomingChatBanner', () => {
  it('알림이 없으면 그리지 않는다', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <IncomingChatBanner alert={null} onOpen={jest.fn()} onDismiss={jest.fn()} />
      </SafeAreaProvider>,
    );
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('누르면 배너를 닫고 그 채팅방을 연다', async () => {
    const onOpen = jest.fn();
    const onDismiss = jest.fn();
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <IncomingChatBanner
          alert={{ roomId: 7, title: '학생생활안전부', message: '택배 도착했어요', key: 1 }}
          onOpen={onOpen}
          onDismiss={onDismiss}
        />
      </SafeAreaProvider>,
    );

    await fireEvent.press(
      screen.getByRole('button', { name: '새 채팅, 학생생활안전부: 택배 도착했어요' }),
    );
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledWith(7);
  });
});
