import { chatKeys, notificationKeys, useMarkNotificationReadMutation } from '@taekbae/api';
import { useQueryClient } from '@tanstack/react-query';
import {
  addNotificationReceivedListener,
  clearLastNotificationResponse,
  DEFAULT_ACTION_IDENTIFIER,
  dismissNotificationAsync,
  getPresentedNotificationsAsync,
  setNotificationHandler,
  useLastNotificationResponse,
} from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

import { getActiveChatRoomId, useActiveChatRoomStore } from '@/entities/chat';

import { parseChatPushData, parsePushNotificationData } from './push-data';

let isForegroundDisplayConfigured = false;

/**
 * 앱을 쓰는 중에 온 알림도 알림창·배너로 띄운다. 설정하지 않으면 Expo 는 포그라운드 알림을 표시하지 않는다.
 * 앱 아이콘 배지 숫자는 서버가 보내지 않아 건드리지 않는다.
 *
 * 채팅 푸시는 시스템 배너를 띄우지 않는다 — 앱 안에서는 탭 레이아웃의 새 채팅 배너가 같은 메시지를 알린다.
 * 지금 보고 있는 채팅방의 메시지는 알림창에도 남기지 않고 소리도 내지 않는다.
 */
export function configureForegroundNotifications(): void {
  // 웹은 푸시를 받지 않는다(토큰도 등록하지 않음).
  if (isForegroundDisplayConfigured || Platform.OS === 'web') return;
  setNotificationHandler({
    handleNotification: async (notification) => {
      const chat = parseChatPushData(notification.request.content.data);
      if (chat) {
        const isViewing = chat.roomId === getActiveChatRoomId();
        return {
          shouldShowBanner: false,
          shouldShowList: !isViewing,
          shouldPlaySound: !isViewing,
          shouldSetBadge: false,
        };
      }
      return {
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      };
    },
  });
  isForegroundDisplayConfigured = true;
}

/** 알림창에 남아 있는 그 채팅방의 채팅 푸시를 지운다. 방에 들어가 메시지를 읽었으니 더 알릴 것이 없다. */
async function dismissChatRoomNotifications(roomId: number): Promise<void> {
  try {
    const presented = await getPresentedNotificationsAsync();
    await Promise.all(
      presented
        .filter((item) => parseChatPushData(item.request.content.data)?.roomId === roomId)
        .map((item) => dismissNotificationAsync(item.request.identifier)),
    );
  } catch {
    // 알림창 정리는 부가 동작이라 실패해도 알리지 않는다.
  }
}

/**
 * 처리한 알림 탭. 화면이 다시 마운트돼도(로그아웃 뒤 재로그인 등) 같은 탭을 두 번 처리하지 않게 모듈에 둔다.
 * `clearLastNotificationResponse` 로도 지우지만, 훅이 지우기 전 값으로 한 번 더 렌더할 수 있어 같이 막는다.
 */
const handledResponses = new Set<string>();

function useNativePushNotificationHandling(
  onOpen: () => void,
  onOpenChatRoom?: (roomId: number) => void,
): void {
  const queryClient = useQueryClient();
  const { mutate: markRead } = useMarkNotificationReadMutation();
  const lastResponse = useLastNotificationResponse();
  const activeChatRoomId = useActiveChatRoomStore((state) => state.roomId);

  // onOpen 이 렌더마다 바뀌어도 이미 처리한 탭을 다시 보지 않게 최신 값만 ref 로 읽는다.
  const onOpenRef = useRef(onOpen);
  const onOpenChatRoomRef = useRef(onOpenChatRoom);
  useEffect(() => {
    onOpenRef.current = onOpen;
    onOpenChatRoomRef.current = onOpenChatRoom;
  }, [onOpen, onOpenChatRoom]);

  // 채팅방에 들어가면, 또는 채팅방을 보던 채 앱으로 돌아오면 그 방의 채팅 알림을 알림창에서 지운다.
  useEffect(() => {
    if (activeChatRoomId === null) return;
    void dismissChatRoomNotifications(activeChatRoomId);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void dismissChatRoomNotifications(activeChatRoomId);
    });
    return () => subscription.remove();
  }, [activeChatRoomId]);

  useEffect(() => {
    const subscription = addNotificationReceivedListener((notification) => {
      const { data } = notification.request.content;
      // 채팅 푸시를 받으면 폴링을 기다리지 않고 채팅 목록(탭 배지·새 채팅 배너)을 바로 다시 받는다.
      if (parseChatPushData(data) !== null) {
        void queryClient.invalidateQueries({ queryKey: chatKeys.rooms(), exact: true });
        return;
      }
      if (parsePushNotificationData(data) === null) return;
      void queryClient.invalidateQueries({ queryKey: notificationKeys.list() });
    });
    return () => subscription.remove();
  }, [queryClient]);

  useEffect(() => {
    if (!lastResponse || lastResponse.actionIdentifier !== DEFAULT_ACTION_IDENTIFIER) return;
    const id = lastResponse.notification.request.identifier;
    if (handledResponses.has(id)) return;
    handledResponses.add(id);
    clearLastNotificationResponse();

    const content = lastResponse.notification.request.content.data;
    const chat = parseChatPushData(content);
    if (chat) {
      // 채팅 알림은 알림 목록에 없어 읽음 처리할 것이 없다. 채팅방에 들어가면 화면이 메시지를 읽음 처리한다.
      onOpenChatRoomRef.current?.(chat.roomId);
      return;
    }

    const data = parsePushNotificationData(content);
    if (data === null) return;

    onOpenRef.current();
    // 앱이 백그라운드였으면 받은 알림 이벤트가 오지 않아 목록이 옛날 것이다. 읽음 처리가 끝난 뒤 다시 받는다 —
    // 먼저 다시 받으면 읽음 요청이 그 조회를 취소한다(useMarkNotificationReadMutation 의 onMutate).
    // 다른 계정이 받은 알림이면 읽음 요청이 실패하는데, 알리지 않는다(알림 화면에서 누를 때와 같음).
    markRead(data.notificationId, {
      onSettled: () => void queryClient.invalidateQueries({ queryKey: notificationKeys.list() }),
    });
  }, [lastResponse, markRead, queryClient]);
}

/**
 * 로그인한 화면에서 푸시 알림을 처리한다.
 * - 알림을 받으면 알림 목록(탭 빨간 점 포함)을 다시 받는다. 채팅 푸시면 채팅 목록을 다시 받는다.
 * - 채팅방을 보고 있으면 알림창에 남은 그 방의 채팅 알림을 지운다.
 * - 알림을 누르면(앱이 꺼져 있다가 알림으로 켜진 경우 포함) `onOpen` 을 부르고 그 알림을 읽음 처리한다.
 *   채팅 푸시면 `onOpenChatRoom(roomId)` 로 그 채팅방을 연다.
 *
 * 로그인하지 않은 상태에서 누른 알림은 로그인한 뒤 이 훅이 마운트될 때 처리된다.
 * 웹은 푸시를 받지 않고, expo-notifications 의 마지막 응답 API(`getLastNotificationResponse` 등)가 웹에서
 * `UnavailabilityError` 를 던져 아무것도 하지 않는다. `Platform.OS` 는 실행 중에 바뀌지 않아 훅 규칙을 지킨다.
 */
export const usePushNotificationHandling: (
  onOpen: () => void,
  onOpenChatRoom?: (roomId: number) => void,
) => void = Platform.OS === 'web' ? () => {} : useNativePushNotificationHandling;
