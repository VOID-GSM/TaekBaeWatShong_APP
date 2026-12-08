import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { Share } from 'react-native';

import {
  useIssueAdminInviteCode,
  type UseIssueAdminInviteCodeResult,
} from '../../model/use-issue-admin-invite-code';
import { IssueAdminInviteCodePanel } from '../issue-admin-invite-code-panel';

jest.mock('../../model/use-issue-admin-invite-code', () => ({
  useIssueAdminInviteCode: jest.fn(),
}));

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));

// 캐시가 없는 첫 실행에서는 첫 렌더가 RN 모듈을 지연 로드하느라 기본 5초를 넘길 수 있다.
jest.setTimeout(10_000);

const ISSUE_LABEL = '초대 코드 만들기';
const inviteCode = {
  code: 'K7Q2-M9XA',
  expiresAt: '2026-11-27T12:00:00',
  maxUses: 3,
  adminType: 'DRIVER',
};

function mockHook(overrides: Partial<UseIssueAdminInviteCodeResult> = {}) {
  const result: UseIssueAdminInviteCodeResult = {
    adminType: 'STAFF',
    setAdminType: jest.fn(),
    canIssue: true,
    maxUses: 1,
    setMaxUses: jest.fn(),
    issue: jest.fn(),
    inviteCode: null,
    errorMessage: null,
    isPending: false,
    ...overrides,
  };
  jest.mocked(useIssueAdminInviteCode).mockReturnValue(result);
  return result;
}

describe('IssueAdminInviteCodePanel', () => {
  let shareSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.mocked(Clipboard.setStringAsync).mockReset().mockResolvedValue(true);
    shareSpy = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  });

  afterEach(() => {
    shareSpy.mockRestore();
  });

  it('인원을 바꾸고 발급 버튼을 누르면 발급한다', async () => {
    const hook = mockHook({ maxUses: 3 });
    await render(<IssueAdminInviteCodePanel />);

    expect(screen.getByLabelText('최대 사용 인원 3명')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: '인원 늘리기' }));
    expect(hook.setMaxUses).toHaveBeenCalledWith(4);
    await fireEvent.press(screen.getByRole('button', { name: '인원 줄이기' }));
    expect(hook.setMaxUses).toHaveBeenCalledWith(2);

    await fireEvent.press(screen.getByRole('button', { name: ISSUE_LABEL }));
    expect(hook.issue).toHaveBeenCalledTimes(1);
  });

  it('관리자 유형을 고르면 그 유형으로 바꾼다', async () => {
    const hook = mockHook();
    await render(<IssueAdminInviteCodePanel />);

    expect(screen.getByRole('radio', { name: '학생생활안전부' })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: '택배기사' }));
    expect(hook.setAdminType).toHaveBeenCalledWith('DRIVER');
  });

  it('관리자 유형을 고르기 전에는 발급 버튼이 비활성이다', async () => {
    mockHook({ adminType: null, canIssue: false });
    await render(<IssueAdminInviteCodePanel />);

    expect(screen.getByRole('radio', { name: '학생생활안전부' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: '택배기사' })).not.toBeChecked();
    expect(screen.getByRole('button', { name: ISSUE_LABEL })).toBeDisabled();
  });

  it.each([
    [1, '인원 줄이기'],
    [20, '인원 늘리기'],
  ])('인원이 %i명이면 %s 버튼이 비활성이다', async (maxUses, label) => {
    mockHook({ maxUses });
    await render(<IssueAdminInviteCodePanel />);

    expect(screen.getByRole('button', { name: label })).toBeDisabled();
  });

  it('발급 중에는 발급 버튼이 로딩되고 유형·인원을 바꿀 수 없다', async () => {
    mockHook({ maxUses: 5, isPending: true });
    await render(<IssueAdminInviteCodePanel />);

    expect(screen.getByRole('button', { name: ISSUE_LABEL })).toBeBusy();
    expect(screen.getByRole('button', { name: '인원 늘리기' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '인원 줄이기' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: '학생생활안전부' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: '택배기사' })).toBeDisabled();
  });

  it('발급한 코드와 관리자 유형·만료 시각·인원, 다시 볼 수 없다는 경고를 보여준다', async () => {
    mockHook({ inviteCode });
    await render(<IssueAdminInviteCodePanel />);

    expect(screen.getByText('K7Q2-M9XA')).toBeOnTheScreen();
    expect(screen.getByLabelText('초대 코드 K 7 Q 2 M 9 X A')).toBeOnTheScreen();
    expect(screen.getByText('택배기사 · 11월 27일 오후 12:00까지 · 최대 3명')).toBeOnTheScreen();
    expect(screen.getByText('이 화면을 벗어나면 코드를 다시 볼 수 없어요.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '새 초대 코드 만들기' })).toBeOnTheScreen();
  });

  it('복사를 누르면 코드를 클립보드에 넣고 잠시 "복사됨"으로 바꾼다', async () => {
    jest.useFakeTimers();
    try {
      mockHook({ inviteCode });
      await render(<IssueAdminInviteCodePanel />);

      await fireEvent.press(screen.getByRole('button', { name: '초대 코드 복사' }));

      expect(Clipboard.setStringAsync).toHaveBeenCalledWith('K7Q2-M9XA');
      expect(await screen.findByRole('button', { name: '초대 코드 복사됨' })).toBeOnTheScreen();

      await act(async () => {
        jest.advanceTimersByTime(2000);
      });
      expect(screen.getByRole('button', { name: '초대 코드 복사' })).toBeOnTheScreen();
    } finally {
      jest.useRealTimers();
    }
  });

  it('복사가 실패하면 직접 적어 달라고 알린다', async () => {
    jest.mocked(Clipboard.setStringAsync).mockRejectedValue(new Error('unavailable'));
    mockHook({ inviteCode });
    await render(<IssueAdminInviteCodePanel />);

    await fireEvent.press(screen.getByRole('button', { name: '초대 코드 복사' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/복사하지 못했어요/);
  });

  it('공유를 누르면 코드가 든 메시지로 공유 창을 연다', async () => {
    mockHook({ inviteCode });
    await render(<IssueAdminInviteCodePanel />);

    await fireEvent.press(screen.getByRole('button', { name: '초대 코드 공유' }));

    expect(shareSpy).toHaveBeenCalledWith({ message: '택배왔숑 관리자 초대 코드예요: K7Q2-M9XA' });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('공유 창을 열지 못하면 알린다', async () => {
    shareSpy.mockRejectedValue(new Error('failed'));
    mockHook({ inviteCode });
    await render(<IssueAdminInviteCodePanel />);

    await fireEvent.press(screen.getByRole('button', { name: '초대 코드 공유' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/공유 창을 열지 못했어요/);
  });

  it('발급이 실패하면 문구를 보여주고, 이전에 받은 코드는 그대로 둔다', async () => {
    mockHook({ inviteCode, errorMessage: '초대 코드는 첫 관리자 계정만 발급할 수 있습니다.' });
    await render(<IssueAdminInviteCodePanel />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      '초대 코드는 첫 관리자 계정만 발급할 수 있습니다.',
    );
    expect(screen.getByText('K7Q2-M9XA')).toBeOnTheScreen();
  });
});
