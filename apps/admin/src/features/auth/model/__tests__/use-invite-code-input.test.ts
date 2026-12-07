import { act, renderHook } from '@testing-library/react-native';

import { useInviteCodeInput } from '../use-invite-code-input';

function selection(start: number, end: number) {
  return { nativeEvent: { selection: { start, end } } } as Parameters<
    ReturnType<typeof useInviteCodeInput>['onSelectionChange']
  >[0];
}

async function setup() {
  const { result } = await renderHook(() => useInviteCodeInput());
  const type = (text: string) => act(() => result.current.onChangeText(text));
  const select = (start: number, end: number) =>
    act(() => result.current.onSelectionChange(selection(start, end)));
  return { result, type, select };
}

describe('useInviteCodeInput', () => {
  it('대문자로 바꾸고 4자 뒤에 하이픈을 넣는다', async () => {
    const { result, type } = await setup();

    await type('k7q2m9xa');

    expect(result.current).toMatchObject({
      code: 'K7Q2-M9XA',
      normalizedCode: 'K7Q2M9XA',
      isComplete: true,
      formatError: null,
    });
  });

  it('커서를 하이픈 뒤에 두고 지우면 하이픈 앞 글자를 함께 지운다', async () => {
    const { result, type, select } = await setup();
    await type('K7Q2M9');

    await select(5, 5);
    await type('K7Q2M9');

    expect(result.current.code).toBe('K7QM-9');
  });

  it('전체 선택 후 하이픈 없는 같은 코드를 붙여넣으면 코드를 바꾸지 않는다', async () => {
    const { result, type, select } = await setup();
    await type('K7Q2M9XA');

    await select(0, 9);
    await type('K7Q2M9XA');

    expect(result.current.code).toBe('K7Q2-M9XA');
  });

  it('0·O·1·I 가 있으면 형식 안내를 보여 주고 로그인할 수 없다', async () => {
    const { result, type } = await setup();

    await type('K7Q2M9XO');

    expect(result.current.isComplete).toBe(false);
    expect(result.current.formatError).toContain('0·O·1·I');
  });
});
