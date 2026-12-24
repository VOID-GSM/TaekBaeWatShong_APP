import { Client, type IMessage } from '@stomp/stompjs';
import {
  type ChatMessage,
  type ChatMessageList,
  type ChatRealtimeEvent,
  chatRealtimeEventSchema,
} from '@taekbae/types';
import type { QueryClient } from '@tanstack/react-query';

import { chatKeys } from './chat.keys';

/**
 * 채팅 실시간 수신(STOMP over WebSocket). 서버 `docs/CHAT-REALTIME.md` 를 따른다.
 * 보내기·조회·읽음 처리는 REST 그대로 쓰고, 새 메시지·읽음 알림만 개인 큐로 받는다(서버가 SEND 를 막는다).
 */
export const CHAT_REALTIME_DESTINATION = '/user/queue/chat';
/** 서버가 연결에 쓴 토큰의 만료 시각에 웹소켓을 닫을 때 쓰는 close code. 새 토큰으로 다시 연결한다. */
export const CHAT_TOKEN_EXPIRED_CLOSE_CODE = 4001;
const RECONNECT_DELAY_MS = 3_000;
/** 서버 하트비트(10초/10초)와 같게 둔다. */
const HEARTBEAT_MS = 10_000;
/** 토큰을 받지 못해(로그아웃 직전·오프라인 재발급 실패) 연결을 멈췄을 때 다시 시도하기까지의 시간 */
const TOKEN_RETRY_MS = 30_000;

// 연결 상태. 연결돼 있으면 채팅 폴링을 멈추고, 끊기면 폴링으로 돌아간다.
// 이 패키지에서 react 를 직접 import 하면 앱과 다른 React 사본이 잡힐 수 있어, 훅은 앱이 `useSyncExternalStore` 로 만든다.
let connected = false;
const statusListeners = new Set<() => void>();

function setConnected(next: boolean): void {
  if (connected === next) return;
  connected = next;
  for (const listener of statusListeners) listener();
}

/** 실시간 연결이 살아 있는지. */
export function isChatRealtimeConnected(): boolean {
  return connected;
}

/** 연결 상태가 바뀔 때마다 부른다. 돌려준 함수로 구독을 끝낸다. */
export function subscribeChatRealtimeStatus(listener: () => void): () => void {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}

/** 같은 메시지를 REST 응답과 이벤트로 두 번 받을 수 있어 id 로 중복을 없애고 최신(id 큰 것)이 앞에 오게 둔다. */
function mergeMessage(messages: readonly ChatMessage[], message: ChatMessage): ChatMessage[] {
  return [message, ...messages.filter(({ id }) => id !== message.id)].sort((a, b) => b.id - a.id);
}

/** 이벤트 하나가 메시지 목록을 어떻게 바꾸는지. 바꿀 것이 없으면 그대로 돌려준다. */
function reduceMessages(prev: ChatMessageList, event: ChatRealtimeEvent): ChatMessageList {
  if (event.type === 'MESSAGE') {
    return event.message ? { ...prev, messages: mergeMessage(prev.messages, event.message) } : prev;
  }
  // READ: 상대가 읽었으면 그 방에서 내가 보낸 메시지를 모두 읽음으로 표시한다. 내가 읽은 이벤트면 바꿀 것이 없다.
  const readerId = event.readerId;
  if (readerId === null || readerId === undefined) return prev;
  const readByMe = prev.messages.some((m) => m.isMine && m.senderId === readerId);
  if (readByMe || !prev.messages.some((m) => m.isMine && !m.isRead)) return prev;
  return {
    ...prev,
    messages: prev.messages.map((m) => (m.isMine && !m.isRead ? { ...m, isRead: true } : m)),
  };
}

/**
 * 이벤트를 채팅 쿼리 캐시에 반영한다.
 * - 열어 둔 방의 메시지 목록은 바로 고치고, 서버 값으로도 다시 받는다. 방을 보고 있으면 화면이 새 메시지를 보고 읽음 처리한다.
 *   진행 중인 조회는 먼저 취소한다 — 이벤트 전에 읽힌 응답이 늦게 도착해 이벤트로 넣은 메시지를 덮어쓰지 않게.
 * - 방 목록·탭 배지의 안 읽은 수와 미리보기는 이벤트 값이 근사값이라 다시 받아 맞춘다(보고 있는 쿼리만 요청이 나간다).
 * 모르는 이벤트는 무시한다.
 */
export async function applyChatRealtimeEvent(
  queryClient: QueryClient,
  event: ChatRealtimeEvent,
): Promise<void> {
  if (event.type !== 'MESSAGE' && event.type !== 'READ') return;
  if (event.type === 'MESSAGE' && !event.message) return;
  const messagesKey = chatKeys.messages(event.roomId);

  await queryClient.cancelQueries({ queryKey: messagesKey, exact: true });
  queryClient.setQueryData<ChatMessageList>(messagesKey, (prev) =>
    prev ? reduceMessages(prev, event) : prev,
  );

  // 처음 받는 중이라 캐시가 비어 있었으면 위에서 반영하지 못했으므로 다시 받아야 이 메시지가 보인다.
  void queryClient.invalidateQueries({ queryKey: messagesKey, exact: true });
  void queryClient.invalidateQueries({ queryKey: chatKeys.rooms(), exact: true });
  void queryClient.invalidateQueries({ queryKey: chatKeys.room(event.roomId), exact: true });
}

function parseEvent(frame: IMessage): ChatRealtimeEvent | null {
  try {
    const parsed = chatRealtimeEventSchema.safeParse(JSON.parse(frame.body));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export interface ChatRealtimeClientOptions {
  /** `EXPO_PUBLIC_WS_URL` — `ws(s)://<서버>/ws-chat` */
  url: string;
  /** 연결할 때마다 부른다. 만료가 가까우면 재발급한 토큰을 준다. 없거나 던지면 잠시 연결을 멈춘다. */
  getAccessToken: () => Promise<string | null>;
  queryClient: QueryClient;
}

export interface ChatRealtimeConnection {
  start: () => void;
  stop: () => Promise<void>;
}

/**
 * 실시간 연결 하나. 끊기면 stompjs 가 다시 연결하고, 연결할 때마다 새 토큰을 CONNECT 헤더에 넣는다
 * (서버가 토큰 만료로 `4001` 로 닫아도 같은 길로 새 토큰을 쓴다).
 * 끊겨 있던 동안의 이벤트는 다시 오지 않으므로 연결될 때마다 방 목록과 열어 둔 방을 다시 받는다.
 */
export function createChatRealtimeConnection({
  url,
  getAccessToken,
  queryClient,
}: ChatRealtimeClientOptions): ChatRealtimeConnection {
  let stopped = false;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const client = new Client({
    brokerURL: url,
    reconnectDelay: RECONNECT_DELAY_MS,
    heartbeatIncoming: HEARTBEAT_MS,
    heartbeatOutgoing: HEARTBEAT_MS,
    // React Native 의 WebSocket 은 텍스트 프레임 끝의 NULL 을 떼어 내므로 stompjs 가 안내하는 설정을 켠다.
    forceBinaryWSFrames: true,
    appendMissingNULLonIncoming: true,
  });

  client.beforeConnect = async () => {
    let token: string | null = null;
    try {
      token = await getAccessToken();
    } catch {
      token = null;
    }
    if (stopped) return;
    if (!token) {
      // 로그인이 끝났거나 재발급하지 못했다. 같은 실패로 3초마다 재연결하지 않게 멈추고 잠시 뒤 다시 시도한다.
      await client.deactivate();
      retryTimer = setTimeout(() => {
        retryTimer = null;
        if (!stopped) client.activate();
      }, TOKEN_RETRY_MS);
      return;
    }
    client.connectHeaders = { Authorization: `Bearer ${token}` };
  };

  client.onConnect = () => {
    client.subscribe(CHAT_REALTIME_DESTINATION, (frame) => {
      const event = parseEvent(frame);
      if (event) void applyChatRealtimeEvent(queryClient, event);
    });
    setConnected(true);
    void queryClient.invalidateQueries({ queryKey: chatKeys.rooms() });
  };

  // 이미 멈춘 이전 연결의 소켓이 늦게 닫혀도 새 연결의 상태를 내리지 않는다. 멈출 때는 `stop()` 이 상태를 내린다.
  client.onWebSocketClose = () => {
    if (!stopped) setConnected(false);
  };

  return {
    start: () => {
      stopped = false;
      client.activate();
    },
    stop: async () => {
      stopped = true;
      if (retryTimer !== null) clearTimeout(retryTimer);
      retryTimer = null;
      setConnected(false);
      await client.deactivate();
    },
  };
}
