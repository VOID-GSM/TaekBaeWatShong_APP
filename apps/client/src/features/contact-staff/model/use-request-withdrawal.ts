import { ApiError, useCreateChatRoomMutation, useSendChatMessageMutation } from '@taekbae/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { findOrCreateStaffRoom } from './staff-room';

/** 서버에 계정 삭제 API 가 없어, 약관 제4조 4항대로 관리자 채팅으로 보내는 탈퇴 요청 문구. */
export const WITHDRAWAL_REQUEST_MESSAGE =
  '회원 탈퇴를 요청합니다. 계정과 이용 기록을 삭제해 주세요.';

export const WITHDRAWAL_ERROR_MESSAGE = '탈퇴 요청을 보내지 못했어요. 잠시 후 다시 시도해 주세요.';

export interface RequestWithdrawal {
  /** 담당자 방을 열거나 만들고 탈퇴 요청 메시지를 보낸 뒤 roomId 를 돌려준다. 실패하면 던지고 error 에 문구. */
  requestWithdrawal: () => Promise<number>;
  isRequesting: boolean;
  error: string | null;
}

export function useRequestWithdrawal(): RequestWithdrawal {
  const queryClient = useQueryClient();
  const { mutateAsync: createRoom } = useCreateChatRoomMutation();
  const { mutateAsync: sendMessage } = useSendChatMessageMutation();
  const request = useMutation<number, Error>({
    mutationFn: async () => {
      const roomId = await findOrCreateStaffRoom({ queryClient, createRoom });
      await sendMessage({ roomId, content: WITHDRAWAL_REQUEST_MESSAGE });
      return roomId;
    },
  });

  return {
    requestWithdrawal: request.mutateAsync,
    isRequesting: request.isPending,
    error:
      request.error === null
        ? null
        : request.error instanceof ApiError
          ? request.error.message
          : WITHDRAWAL_ERROR_MESSAGE,
  };
}
