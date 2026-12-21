import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { useAdminAuthStore } from '../../model/auth-store';
import { withInviteIssuerOnly, withStaffOnly } from '../access-guard';

jest.mock('expo-router', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  return { Redirect: ({ href }: { href: string }) => <MockText>{`redirect:${href}`}</MockText> };
});

const Screen = () => <Text>화면</Text>;
const StaffScreen = withStaffOnly(Screen);
const InviteScreen = withInviteIssuerOnly(Screen);

function signIn(extra: { voidTeam?: boolean; canIssueAdminInviteCode?: boolean }) {
  useAdminAuthStore.setState({
    status: 'authenticated',
    user: {
      id: 1,
      email: 'a@example.com',
      name: '관리자',
      role: 'ADMIN',
      adminType: 'STAFF',
      ...extra,
    },
  });
}

describe('withStaffOnly', () => {
  it('학생생활안전부 계정에는 화면을 보여 준다', async () => {
    signIn({ voidTeam: false });
    await render(<StaffScreen />);
    expect(screen.getByText('화면')).toBeOnTheScreen();
  });

  it('VOID 팀 계정이 딥링크로 들어오면 홈으로 돌려보낸다', async () => {
    signIn({ voidTeam: true });
    await render(<StaffScreen />);
    expect(screen.getByText('redirect:/')).toBeOnTheScreen();
    expect(screen.queryByText('화면')).toBeNull();
  });
});

describe('withInviteIssuerOnly', () => {
  it('발급할 수 없는 계정이 들어오면 홈으로 돌려보낸다', async () => {
    signIn({ canIssueAdminInviteCode: false });
    await render(<InviteScreen />);
    expect(screen.getByText('redirect:/')).toBeOnTheScreen();
  });

  it('발급 가능 여부를 모르면(구버전 서버) 화면을 보여 준다', async () => {
    signIn({});
    await render(<InviteScreen />);
    expect(screen.getByText('화면')).toBeOnTheScreen();
  });
});
