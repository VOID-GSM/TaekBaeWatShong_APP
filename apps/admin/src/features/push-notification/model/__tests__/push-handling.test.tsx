import { chatKeys, notificationKeys } from '@taekbae/api';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import type { PropsWithChildren } from 'react';
import { Platform } from 'react-native';

import { useActiveChatRoomStore } from '@/entities/chat';

import { configureForegroundNotifications, usePushNotificationHandling } from '../push-handling';

// 읽음 mutation 은 @taekbae/api 안에서 요청 함수를 직접 부르므로 훅을 통째로 바꾼다.
// 요청 성공·실패와 관계없이 onSettled 를 부르는 react-query 동작을 흉내 낸다.
const mockMarkRead = jest.fn<void, [number, { onSettled?: () => void }?]>();
jest.mock('@taekbae/api', () => ({
  ...jest.requireActual('@taekbae/api'),
  useMarkNotificationReadMutation: () => ({ mutate: mockMarkRead }),
}));

let mockLastResponse: Notifications.NotificationResponse | null | undefined;
let mockReceivedListener: ((notification: Notifications.Notification) => void) | null = null;
const mockRemove = jest.fn();
let mockPresented: Notifications.Notification[] = [];

jest.mock('expo-notifications', () => ({
  DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
  setNotificationHandler: jest.fn(),
  getPresentedNotificationsAsync: jest.fn(() => Promise.resolve(mockPresented)),
  dismissNotificationAsync: jest.fn(() => Promise.resolve()),
  clearLastNotificationResponse: jest.fn(),
  useLastNotificationResponse: () => mockLastResponse,
  addNotificationReceivedListener: jest.fn((listener) => {
    mockReceivedListener = listener;
    return { remove: mockRemove };
  }),
}));

const DEFAULT_ACTION = 'expo.modules.notifications.actions.DEFAULT';

function notification(identifier: string, data: unknown): Notifications.Notification {
  return {
    date: 0,
    request: { identifier, content: { data }, trigger: null },
  } as unknown as Notifications.Notification;
}

function response(
  identifier: string,
  data: unknown,
  actionIdentifier = DEFAULT_ACTION,
): Notifications.NotificationResponse {
  return { actionIdentifier, notification: notification(identifier, data) };
}

const serverData = { notificationId: 7, type: 'ARRIVED', parcelId: 3 };
const chatData = { type: 'CHAT', roomId: 12 };

async function setup() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidate = jest.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const onOpen = jest.fn();
  const onOpenChatRoom = jest.fn();
  const view = await renderHook(() => usePushNotificationHandling(onOpen, onOpenChatRoom), {
    wrapper,
  });
  return { invalidate, onOpen, onOpenChatRoom, view };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockLastResponse = null;
  mockReceivedListener = null;
  mockPresented = [];
  mockMarkRead.mockImplementation((_, options) => options?.onSettled?.());
});

describe('usePushNotificationHandling — 받은 알림', () => {
  it('택배 알림을 받으면 알림 목록을 다시 받는다', async () => {
    const { invalidate } = await setup();

    mockReceivedListener?.(notification('a', serverData));

    expect(invalidate).toHaveBeenCalledWith({ queryKey: notificationKeys.list() });
  });

  it('택배 알림 형식이 아니면 목록을 다시 받지 않는다', async () => {
    const { invalidate } = await setup();

    mockReceivedListener?.(notification('a', { hello: 'world' }));

    expect(invalidate).not.toHaveBeenCalled();
  });

  it('채팅 푸시를 받으면 채팅 목록을 바로 다시 받고 알림 목록은 건드리지 않는다', async () => {
    const { invalidate } = await setup();

    mockReceivedListener?.(notification('chat', chatData));

    expect(invalidate).toHaveBeenCalledWith({ queryKey: chatKeys.rooms(), exact: true });
    expect(invalidate).not.toHaveBeenCalledWith({ queryKey: notificationKeys.list() });
  });

  it('언마운트하면 리스너를 해제한다', async () => {
    const { view } = await setup();

    await act(async () => view.unmount());

    expect(mockRemove).toHaveBeenCalled();
  });
});

describe('usePushNotificationHandling — 누른 알림', () => {
  it('알림 화면을 열고 읽음 처리한 뒤 목록을 다시 받는다', async () => {
    mockLastResponse = response('tap-1', serverData);
    const { invalidate, onOpen } = await setup();

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(Notifications.clearLastNotificationResponse).toHaveBeenCalled();
    await waitFor(() => expect(mockMarkRead).toHaveBeenCalledWith(7, expect.anything()));
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: notificationKeys.list() }),
    );
  });

  it('읽음 처리가 끝나기 전에는 목록을 다시 받지 않는다', async () => {
    // 먼저 다시 받으면 읽음 요청의 onMutate 가 그 조회를 취소한다.
    let settle: (() => void) | undefined;
    mockMarkRead.mockImplementation((_, options) => {
      settle = options?.onSettled;
    });
    mockLastResponse = response('tap-2', serverData);
    const { invalidate, onOpen } = await setup();

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(invalidate).not.toHaveBeenCalled();

    settle?.();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: notificationKeys.list() });
  });

  it('같은 알림 탭은 다시 마운트돼도 한 번만 처리한다', async () => {
    mockLastResponse = response('tap-3', serverData);
    const first = await setup();
    await act(async () => first.view.unmount());
    const second = await setup();

    expect(first.onOpen).toHaveBeenCalledTimes(1);
    expect(second.onOpen).not.toHaveBeenCalled();
  });

  it('알림 탭이 아닌 동작(액션 버튼 등)은 처리하지 않는다', async () => {
    mockLastResponse = response('tap-4', serverData, 'other-action');
    const { onOpen } = await setup();

    expect(onOpen).not.toHaveBeenCalled();
    expect(mockMarkRead).not.toHaveBeenCalled();
  });

  it('택배 알림 형식이 아니면 화면을 열지 않는다', async () => {
    mockLastResponse = response('tap-5', { url: 'https://example.com' });
    const { onOpen } = await setup();

    expect(onOpen).not.toHaveBeenCalled();
    expect(mockMarkRead).not.toHaveBeenCalled();
  });

  it('채팅 푸시를 누르면 그 채팅방을 열고 알림 읽음 처리는 하지 않는다', async () => {
    mockLastResponse = response('tap-chat', chatData);
    const { onOpen, onOpenChatRoom } = await setup();

    expect(onOpenChatRoom).toHaveBeenCalledWith(12);
    expect(onOpen).not.toHaveBeenCalled();
    expect(mockMarkRead).not.toHaveBeenCalled();
  });

  it('누른 알림이 없으면 아무것도 하지 않는다', async () => {
    mockLastResponse = undefined;
    const { onOpen } = await setup();

    expect(onOpen).not.toHaveBeenCalled();
  });
});

describe('usePushNotificationHandling — 알림창 정리', () => {
  afterEach(() => useActiveChatRoomStore.setState({ roomId: null }));

  it('채팅방에 들어가면 알림창에 남은 그 방의 채팅 알림만 지운다', async () => {
    mockPresented = [
      notification('room-12-a', chatData),
      notification('room-12-b', chatData),
      notification('room-13', { type: 'CHAT', roomId: 13 }),
      notification('parcel', serverData),
    ];
    await setup();
    expect(Notifications.getPresentedNotificationsAsync).not.toHaveBeenCalled();

    await act(async () => useActiveChatRoomStore.setState({ roomId: 12 }));

    await waitFor(() => expect(Notifications.dismissNotificationAsync).toHaveBeenCalledTimes(2));
    expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith('room-12-a');
    expect(Notifications.dismissNotificationAsync).toHaveBeenCalledWith('room-12-b');
  });
});

describe('usePushNotificationHandling — 웹', () => {
  it('웹에서는 알림 API 를 부르지 않는다', () => {
    // expo-notifications 의 마지막 응답 API 는 웹에서 UnavailabilityError 를 던진다.
    // 훅은 모듈을 불러올 때 플랫폼으로 골라지므로, 웹으로 바꾼 뒤 새 모듈 레지스트리에서 다시 불러온다.
    // 레지스트리가 달라 React 도 따로 불러와지므로 렌더하지 않고 직접 부른다(웹 훅은 훅을 쓰지 않는다).
    let useWebHandling: typeof usePushNotificationHandling | undefined;
    let isolatedNotifications: typeof Notifications | undefined;
    jest.isolateModules(() => {
      const isolated = jest.requireActual<{ Platform: typeof Platform }>('react-native');
      jest.replaceProperty(isolated.Platform, 'OS', 'web');
      isolatedNotifications = jest.requireMock<typeof Notifications>('expo-notifications');
      useWebHandling = jest.requireActual<{
        usePushNotificationHandling: typeof usePushNotificationHandling;
      }>('../push-handling').usePushNotificationHandling;
    });
    mockLastResponse = response('tap-web', serverData);
    const onOpen = jest.fn();

    useWebHandling?.(onOpen);

    expect(isolatedNotifications?.addNotificationReceivedListener).not.toHaveBeenCalled();
    expect(isolatedNotifications?.clearLastNotificationResponse).not.toHaveBeenCalled();
    expect(onOpen).not.toHaveBeenCalled();
  });
});

describe('configureForegroundNotifications', () => {
  it('앱을 쓰는 중에 온 알림도 배너·알림창으로 띄우고(채팅은 앱 배너로) 배지는 건드리지 않는다', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    configureForegroundNotifications();
    configureForegroundNotifications();

    expect(Notifications.setNotificationHandler).toHaveBeenCalledTimes(1);
    const handler = jest.mocked(Notifications.setNotificationHandler).mock.calls[0]?.[0];
    await expect(handler?.handleNotification(notification('a', serverData))).resolves.toEqual({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    });

    // 채팅 푸시는 시스템 배너 대신 앱 배너로 알리고, 보고 있는 방이면 알림창·소리도 끈다.
    useActiveChatRoomStore.setState({ roomId: 3 });
    await expect(
      handler?.handleNotification(notification('a', { type: 'CHAT', roomId: 12 })),
    ).resolves.toEqual({
      shouldShowBanner: false,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    });

    useActiveChatRoomStore.setState({ roomId: 12 });
    await expect(
      handler?.handleNotification(notification('b', { type: 'CHAT', roomId: 12 })),
    ).resolves.toEqual({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: false,
    });
    useActiveChatRoomStore.setState({ roomId: null });
  });
});
