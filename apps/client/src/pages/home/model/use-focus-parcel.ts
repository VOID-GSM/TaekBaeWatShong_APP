import { parcelQueries } from '@taekbae/api';
import { useQueryClient } from '@tanstack/react-query';
import { type ComponentRef, type RefObject, useEffect, useRef, useState } from 'react';
import type { ScrollView } from 'react-native';

import type { Parcel } from '@/entities/parcel';

/** 강조한 카드 위에 남길 여백 — 카드가 반투명 헤더에 바로 붙지 않게. */
const SCROLL_TOP_MARGIN = 120;

interface FocusTarget {
  parcelId: number;
  /** 같은 택배 알림을 다시 눌러도 다시 스크롤하게 요청마다 늘린다. */
  request: number;
  /** 받아 둔 목록에 없어 한 번 다시 받아 봤다. */
  checked: boolean;
  dismissed: boolean;
}

export interface UseFocusParcelOptions {
  /** 알림으로 들어온 택배 id. 값이 바뀔 때마다(같은 값이 다시 와도 사이에 undefined 가 끼면) 새로 찾는다. */
  focusParcelId: number | undefined;
  /** `GET /parcel/me` 카드 목록. 아직 없으면 undefined. */
  parcels: Parcel[] | undefined;
  scrollRef: RefObject<ComponentRef<typeof ScrollView> | null>;
  /** 새로 찾기 시작할 때 부른다 — 다른 필터에 가려지지 않게 전체 목록으로 돌린다. */
  onFocusStart: () => void;
  /** 받은 `focusParcelId` 를 기억했을 때 부른다. 라우트가 파라미터를 지워 같은 알림을 다시 처리하지 않게 한다. */
  onFocusParcelHandled?: () => void;
}

export interface UseFocusParcelResult {
  highlightedId: number | null;
  /** 알림의 택배가 다시 받아 본 목록에도 없다 (삭제됐거나 더 이상 내 택배가 아니다). */
  isMissing: boolean;
  dismissMissing: () => void;
  /** 카드마다 onLayout 에서 부른다. */
  onCardLayout: (parcelId: number, y: number) => void;
  /** 사용자가 직접 스크롤하기 시작하면 부른다 — 그 뒤 카드 위치가 바뀌어도 다시 끌고 가지 않는다. */
  stopAutoScroll: () => void;
}

/**
 * 사용자용 택배 상세 화면이 없어, 알림으로 들어온 택배를 홈 목록에서 찾아 강조하고 그 카드까지 스크롤한다.
 * 받아 둔 목록에 없으면(알림 직후라 목록이 옛날 것일 수 있다) 한 번 다시 받아 보고, 그래도 없으면 안내를 띄운다.
 */
export function useFocusParcel({
  focusParcelId,
  parcels,
  scrollRef,
  onFocusStart,
  onFocusParcelHandled,
}: UseFocusParcelOptions): UseFocusParcelResult {
  const queryClient = useQueryClient();
  const [target, setTarget] = useState<FocusTarget | null>(null);

  // 이전 렌더의 값과 비교해 새 요청을 받는다(effect 에서 setState 하지 않으려고 렌더 중에 갱신한다).
  // 처음 값을 undefined 로 둬, 첫 렌더부터 값이 있어도(앱이 꺼져 있다가 알림으로 켜진 경우) 새 요청으로 받는다.
  const [prevFocusParcelId, setPrevFocusParcelId] = useState<number | undefined>(undefined);
  if (focusParcelId !== prevFocusParcelId) {
    setPrevFocusParcelId(focusParcelId);
    if (focusParcelId !== undefined) {
      setTarget((prev) => ({
        parcelId: focusParcelId,
        request: (prev?.request ?? 0) + 1,
        checked: false,
        dismissed: false,
      }));
      onFocusStart();
    }
  }

  useEffect(() => {
    if (focusParcelId !== undefined) onFocusParcelHandled?.();
  }, [focusParcelId, onFocusParcelHandled]);

  const isLoaded = parcels !== undefined;
  const found =
    target !== null && parcels?.some((parcel) => parcel.id === target.parcelId) === true;

  // 목록에 없으면 한 번만 다시 받아 본다.
  const refetchedFor = useRef<number | null>(null);
  useEffect(() => {
    if (target === null || !isLoaded || found || target.checked) return;
    if (refetchedFor.current === target.request) return;
    refetchedFor.current = target.request;
    const { request } = target;
    void queryClient
      .refetchQueries({ queryKey: parcelQueries.mine().queryKey })
      .finally(() =>
        setTarget((prev) => (prev?.request === request ? { ...prev, checked: true } : prev)),
      );
  }, [target, isLoaded, found, queryClient]);

  const highlightedId = found ? target.parcelId : null;

  // 카드 위치를 기억해 두고, 강조할 카드의 위치를 알면 바로, 모르면(필터를 바꿔 새로 그려지는 중) 그려질 때 스크롤한다.
  // 필터가 바뀌어 위치가 달라지면 그 카드의 onLayout 이 다시 불려 맞는 위치로 다시 스크롤한다.
  const cardY = useRef(new Map<number, number>());
  const pendingScroll = useRef<number | null>(null);
  const request = target?.request;
  useEffect(() => {
    pendingScroll.current = highlightedId;
    if (highlightedId === null) return;
    const y = cardY.current.get(highlightedId);
    if (y !== undefined) {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - SCROLL_TOP_MARGIN), animated: true });
    }
  }, [highlightedId, request, scrollRef]);

  const isMissing = target !== null && isLoaded && !found && target.checked && !target.dismissed;
  // 안내는 목록 맨 위에 뜨므로 위로 올려 보여 준다.
  useEffect(() => {
    if (isMissing) scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [isMissing, scrollRef]);

  return {
    highlightedId,
    isMissing,
    dismissMissing: () => setTarget((prev) => prev && { ...prev, dismissed: true }),
    onCardLayout: (parcelId, y) => {
      cardY.current.set(parcelId, y);
      if (parcelId === pendingScroll.current) {
        scrollRef.current?.scrollTo({ y: Math.max(0, y - SCROLL_TOP_MARGIN), animated: true });
      }
    },
    stopAutoScroll: () => {
      pendingScroll.current = null;
    },
  };
}
