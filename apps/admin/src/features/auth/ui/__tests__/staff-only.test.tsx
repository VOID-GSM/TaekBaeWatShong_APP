import { render, screen } from '@testing-library/react-native';
import { Redirect } from 'expo-router';
import { Text } from 'react-native';

import { useAdminAuthStore } from '../../model/auth-store';
import { StaffOnly } from '../staff-only';

jest.mock('expo-router', () => ({ Redirect: jest.fn(() => null) }));

const user = { id: 1, email: 'admin@example.test', name: '관리자', role: 'ADMIN' as const };

describe('StaffOnly', () => {
  beforeEach(() => {
    jest.mocked(Redirect).mockClear();
  });

  it.each([['STAFF'], [undefined]])(
    '관리자 유형이 %s 이면 화면을 그대로 보여 준다',
    async (adminType) => {
      useAdminAuthStore.setState({ user: { ...user, adminType } });
      await render(
        <StaffOnly>
          <Text>신고 목록</Text>
        </StaffOnly>,
      );

      expect(screen.getByText('신고 목록')).toBeOnTheScreen();
      expect(Redirect).not.toHaveBeenCalled();
    },
  );

  it.each([['DRIVER'], [null]])('관리자 유형이 %s 이면 홈으로 돌려보낸다', async (adminType) => {
    useAdminAuthStore.setState({ user: { ...user, adminType } });
    await render(
      <StaffOnly>
        <Text>신고 목록</Text>
      </StaffOnly>,
    );

    expect(jest.mocked(Redirect).mock.calls[0]?.[0]).toEqual({ href: '/' });
    expect(screen.queryByText('신고 목록')).toBeNull();
  });
});
