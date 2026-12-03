import { render, screen } from '@testing-library/react-native';

import { MainTabButton } from '../main-tab-bar';

const icon = '<svg viewBox="0 0 24 24"></svg>';

describe('MainTabButton', () => {
  it('숫자 배지는 99 를 넘으면 99+ 로 보여 주고 스크린 리더에 개수를 알린다', async () => {
    await render(<MainTabButton icon={icon} label="채팅" badgeCount={120} />);

    expect(screen.getByText('99+')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: '채팅, 안 읽은 항목 120개' })).toBeOnTheScreen();
  });

  it('개수가 0 이면 배지를 숨긴다', async () => {
    await render(<MainTabButton icon={icon} label="채팅" badgeCount={0} />);

    expect(screen.getByRole('tab', { name: '채팅' })).toBeOnTheScreen();
    expect(screen.queryByText('0')).toBeNull();
  });
});
