import { AuthError } from '@taekbae/api';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { registerAdminWithEmail } from '@/features/auth';

import { EmailSignUpPage } from '../email-signup-page';

jest.mock('@/features/auth/model/auth', () => ({
  ...jest.requireActual('@/features/auth/model/auth'),
  registerAdminWithEmail: jest.fn(),
}));

jest.mock('expo-router', () => {
  const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn() };
  const navigation = { setOptions: jest.fn() };
  const params: { inviteCode?: string } = {};
  return {
    useRouter: () => router,
    useNavigation: () => navigation,
    useLocalSearchParams: () => params,
    router,
    params,
  };
});

const { params } = jest.requireMock<{ params: { inviteCode?: string } }>('expo-router');

jest.setTimeout(10_000);

async function fillAccount(passwordConfirm = 'password1234') {
  await fireEvent.changeText(screen.getByLabelText('이름'), '김선생');
  await fireEvent.changeText(screen.getByLabelText('이메일'), 'staff@gsm.hs.kr');
  await fireEvent.changeText(screen.getByLabelText('비밀번호'), 'password1234');
  await fireEvent.changeText(screen.getByLabelText('비밀번호 확인'), passwordConfirm);
}

function submit() {
  return fireEvent.press(screen.getByRole('button', { name: '등록하고 로그인' }));
}

describe('EmailSignUpPage', () => {
  beforeEach(() => {
    jest.mocked(registerAdminWithEmail).mockReset();
    delete params.inviteCode;
  });

  it('초대 코드 화면에서 넘어온 코드를 채워 두고, 입력한 정보로 등록한다', async () => {
    params.inviteCode = 'K7Q2M9XA';
    jest.mocked(registerAdminWithEmail).mockResolvedValue();
    await render(<EmailSignUpPage />);

    expect(screen.getByLabelText('초대 코드')).toHaveDisplayValue('K7Q2-M9XA');
    await fillAccount();
    await submit();

    expect(registerAdminWithEmail).toHaveBeenCalledWith({
      inviteCode: 'K7Q2M9XA',
      name: '김선생',
      email: 'staff@gsm.hs.kr',
      password: 'password1234',
    });
  });

  it('초대 코드가 없거나 비밀번호 확인이 다르면 요청하지 않고 함께 안내한다', async () => {
    await render(<EmailSignUpPage />);

    await fillAccount('password9999');
    await submit();

    expect(registerAdminWithEmail).not.toHaveBeenCalled();
    expect(await screen.findByText('비밀번호가 일치하지 않아요.')).toBeOnTheScreen();
    expect(screen.getByText('8자리 초대 코드를 입력해 주세요.')).toBeOnTheScreen();
  });

  it('등록에 실패하면 문구를 보여 준다', async () => {
    params.inviteCode = 'K7Q2M9XA';
    jest
      .mocked(registerAdminWithEmail)
      .mockRejectedValue(
        new AuthError('이미 이메일로 가입한 계정입니다. 그 계정의 비밀번호를 입력해 주세요.', 401),
      );
    await render(<EmailSignUpPage />);

    await fillAccount();
    await submit();

    expect(
      await screen.findByText(
        '이미 이메일로 가입한 계정입니다. 그 계정의 비밀번호를 입력해 주세요.',
      ),
    ).toBeOnTheScreen();
  });
});
