import { ApiError } from '@taekbae/api';
import { act, renderHook } from '@testing-library/react-native';

import {
  REPORT_SUCCESS_MESSAGE,
  REPORT_SUCCESS_NOTICE_DURATION,
  useReportChatMessage,
} from '../use-report-chat-message';

const mockMutate = jest.fn();
jest.mock('@taekbae/api', () => ({
  ...jest.requireActual<object>('@taekbae/api'),
  useReportChatMessageMutation: () => ({ mutate: mockMutate, isPending: false }),
}));

type MutateOptions = { onSuccess: () => void; onError: (error: Error) => void };

beforeEach(() => mockMutate.mockReset());
afterEach(() => jest.useRealTimers());

describe('useReportChatMessage', () => {
  it('시트를 먼저 닫아도(iOS onDismiss 순서) 넘긴 메시지를 신고하고, 대상은 남겨 둔다', async () => {
    const { result } = await renderHook(() => useReportChatMessage());

    await act(async () => result.current.open(11));
    expect(result.current.isOpen).toBe(true);
    await act(async () => result.current.close());
    expect(result.current.isOpen).toBe(false);
    expect(result.current.targetId).toBe(11);

    await act(async () => result.current.report(11, 'SPAM'));
    expect(mockMutate).toHaveBeenCalledWith({ messageId: 11, reason: 'SPAM' }, expect.anything());
  });

  it('성공 문구는 잠시 뒤 지우고, 실패 문구는 남긴다', async () => {
    jest.useFakeTimers();
    const { result } = await renderHook(() => useReportChatMessage());

    mockMutate.mockImplementationOnce((_vars, options: MutateOptions) => options.onSuccess());
    await act(async () => result.current.report(11, 'ABUSE'));
    expect(result.current.notice).toEqual({ tone: 'success', message: REPORT_SUCCESS_MESSAGE });
    await act(async () => jest.advanceTimersByTime(REPORT_SUCCESS_NOTICE_DURATION));
    expect(result.current.notice).toBeNull();

    mockMutate.mockImplementationOnce((_vars, options: MutateOptions) =>
      options.onError(new ApiError('네트워크 오류')),
    );
    await act(async () => result.current.report(11, 'ABUSE'));
    await act(async () => jest.advanceTimersByTime(REPORT_SUCCESS_NOTICE_DURATION));
    expect(result.current.notice).toEqual({
      tone: 'error',
      message: '신고하지 못했어요. 네트워크 오류',
    });
  });
});
