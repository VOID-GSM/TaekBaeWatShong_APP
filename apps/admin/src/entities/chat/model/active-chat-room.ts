import { useEffect } from 'react';
import { create } from 'zustand';

interface ActiveChatRoomState {
  /** 지금 화면에 띄워 보고 있는 채팅방. 없으면 null. */
  roomId: number | null;
  setRoomId: (roomId: number | null) => void;
}

/**
 * 지금 보고 있는 채팅방. 새 채팅 배너·포그라운드 알림이 이 방의 메시지는 띄우지 않도록 쓴다.
 * 알림 핸들러처럼 React 밖에서는 `getActiveChatRoomId()` 로 읽는다.
 */
export const useActiveChatRoomStore = create<ActiveChatRoomState>((set) => ({
  roomId: null,
  setRoomId: (roomId) => set({ roomId }),
}));

export const getActiveChatRoomId = (): number | null => useActiveChatRoomStore.getState().roomId;

/** 채팅방 화면이 보이는 동안(`isActive`) 이 방을 "보고 있는 방"으로 등록한다. */
export function useActiveChatRoom(roomId: number, isActive: boolean): void {
  useEffect(() => {
    if (!isActive) return;
    const { setRoomId } = useActiveChatRoomStore.getState();
    setRoomId(roomId);
    return () => {
      // 다른 방이 이미 자리를 차지했으면 건드리지 않는다(방 → 방 이동 시 정리 순서가 뒤바뀔 수 있다).
      if (getActiveChatRoomId() === roomId) setRoomId(null);
    };
  }, [roomId, isActive]);
}
