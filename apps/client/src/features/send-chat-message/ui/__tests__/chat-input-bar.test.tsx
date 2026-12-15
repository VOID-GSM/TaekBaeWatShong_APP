import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { ChatInputBar } from '../chat-input-bar';

describe('ChatInputBar', () => {
  it('전송에 실패해 보낸 글과 새로 쓴 글을 합칠 때 최대 길이를 넘지 않는다', async () => {
    let fail: (reason: Error) => void = () => {};
    const onSend = () => new Promise<void>((_resolve, reject) => (fail = reject));
    await render(<ChatInputBar onSend={onSend} maxLength={10} />);

    const input = screen.getByLabelText('메시지 입력');
    await fireEvent.changeText(input, '12345678');
    await fireEvent.press(screen.getByRole('button', { name: '메시지 보내기' }));
    await fireEvent.changeText(input, 'abcd');
    await act(async () => fail(new Error('실패')));

    expect(input).toHaveDisplayValue('12345678\na');
  });
});
