import { type ApiError, useCreateChatRoomMutation } from '@taekbae/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { findOrCreateStaffRoom } from './staff-room';

export interface StartStaffChat {
  /** 학생생활안전부와의 방을 열거나 만들고 roomId 를 돌려준다. 실패하면 `ApiError` 를 던진다. */
  startStaffChat: () => Promise<number>;
  isStarting: boolean;
  error: ApiError | null;
}

export interface UseStartStaffChatOptions {
  /** 채팅 목록에서 이미 찾은 담당자 방. 있으면 요청 없이 바로 돌려준다. */
  staffRoomId?: number;
}

export function useStartStaffChat({ staffRoomId }: UseStartStaffChatOptions = {}): StartStaffChat {
  const queryClient = useQueryClient();
  const { mutateAsync: createRoom } = useCreateChatRoomMutation();
  const start = useMutation<number, ApiError>({
    mutationFn: () => findOrCreateStaffRoom({ queryClient, createRoom, staffRoomId }),
  });

  return { startStaffChat: start.mutateAsync, isStarting: start.isPending, error: start.error };
}
