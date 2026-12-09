import { fireEvent, render, screen } from '@testing-library/react-native';

import { Switch } from '../../switch';
import { ListRow } from '../list-row';

describe('ListRow', () => {
  it('누르면 onPress 를 부르고 제목으로 읽힌다', async () => {
    const onPress = jest.fn();
    await render(<ListRow title="문의하기" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: '문의하기' }));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('busy 면 누를 수 없다', async () => {
    const onPress = jest.fn();
    await render(<ListRow title="로그아웃" busy onPress={onPress} />);

    expect(screen.getByRole('button', { name: '로그아웃' })).toBeDisabled();
  });

  it('onPress 가 없으면 제목과 값을 한 문장으로 읽는 정보 행이다', async () => {
    await render(<ListRow title="앱 버전" value="1.0.0" />);

    expect(screen.getByLabelText('앱 버전, 1.0.0')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('오른쪽 스위치는 따로 조작할 수 있다', async () => {
    const onValueChange = jest.fn();
    await render(
      <ListRow
        title="푸시 알림"
        accessory={<Switch accessibilityLabel="푸시 알림" value onValueChange={onValueChange} />}
      />,
    );

    await fireEvent(screen.getByRole('switch', { name: '푸시 알림' }), 'valueChange', false);

    expect(onValueChange).toHaveBeenCalledWith(false);
  });
});
