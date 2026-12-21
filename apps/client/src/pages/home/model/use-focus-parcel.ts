import { parcelQueries } from '@taekbae/api';
import { useQueryClient } from '@tanstack/react-query';
import { type ComponentRef, type RefObject, useEffect, useRef, useState } from 'react';
import type { ScrollView } from 'react-native';

import type { Parcel } from '@/entities/parcel';

/** 강조 테두리를 보여 주는 시간. 그 뒤(또는 필터를 바꾸면) 강조를 끈다. */
const HIGHLIGHT_DURATION_MS = 3000;
/** 처음 스크롤한 뒤 카드 위치 변화를 따라가는 시간 — 필터를 바꿔 다시 그려지는 동안만 따라간다. */
const FOLLOW_LAYOUT_MS = 500;

interface FocusTarget {
  parcelId: number;
  /** 같은 택배 알림을 다시 눌러도 다시 스크롤하게 요청마다 늘린다. */
  request: number;
  /** 받아 둔 목록에 없어 한 번 다시 받아 봤다. */
  checked: boolean;
  dismissed: boolean;
  /** 강조를 껐다(시간이 지났거나 필터를 바꿈). */
  highlightCleared: boolean;
}

export interface UseFocusParcelOptions {
  /** 알림으로 들어온 택배 id. 값이 바뀔 때마다(같은 값이 다시 와도 사이에 undefined 가 끼면) 새로 찾는다. */
  focusParcelId: number | undefined;
  /** `GET /parcel/me` 카드 목록. 아직 없으면 undefined. */
  parcels: Parcel[] | undefined;
  scrollRef: RefObject<ComponentRef<typeof ScrollView> | null>;
  /** 스크롤 내용 위를 덮는 헤더 높이(+ 여백). 강조한 카드가 헤더에 가리지 않게 이만큼 아래에 둔다. */
  topInset: number;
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
  /** 강조를 바로 끈다 — 사용자가 필터를 바꿀 때 부른다. */
  clearHighlight: () => void;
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
  topInset,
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
        highlightCleared: false,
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

  const foundId = found ? target.parcelId : null;
  const highlightedId = found && !target.highlightCleared ? target.parcelId : null;
  const request = target?.request;

  // 몇 초 뒤 강조를 끈다. 다른 탭에 다녀와도 테두리가 남지 않게.
  useEffect(() => {
    if (highlightedId === null) return;
    const timer = setTimeout(
      () =>
        setTarget((prev) =>
          prev !== null && prev.request === request ? { ...prev, highlightCleared: true } : prev,
        ),
      HIGHLIGHT_DURATION_MS,
    );
    return () => clearTimeout(timer);
  }, [highlightedId, request]);

  // 카드 위치를 기억해 두고, 찾은 카드의 위치를 알면 바로, 모르면(필터를 바꿔 새로 그려지는 중) 그려질 때 스크롤한다.
  // 처음 스크롤한 뒤 잠깐만 위치 변화를 따라가고 끊는다 — 한참 뒤 목록이 다시 와 위치가 바뀌어도 화면을 끌고 가지 않게.
  const cardY = useRef(new Map<number, number>());
  const pendingScroll = useRef<number | null>(null);
  const followTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const topInsetRef = useRef(topInset);
  useEffect(() => {
    topInsetRef.current = topInset;
  }, [topInset]);
  const stopFollowing = () => {
    pendingScroll.current = null;
    if (followTimer.current !== null) clearTimeout(followTimer.current);
    followTimer.current = null;
  };
  const scrollToCard = (y: number) => {
    scrollRef.current?.scrollTo({
      y: Math.max(0, y - topInsetRef.current),
      animated: true,
    });
    if (followTimer.current === null)
      followTimer.current = setTimeout(stopFollowing, FOLLOW_LAYOUT_MS);
  };
  const scrollToCardRef = useRef(scrollToCard);
  useEffect(() => {
    scrollToCardRef.current = scrollToCard;
  });
  useEffect(() => {
    stopFollowing();
    pendingScroll.current = foundId;
    if (foundId === null) return;
    const y = cardY.current.get(foundId);
    if (y !== undefined) scrollToCardRef.current(y);
    return stopFollowing;
  }, [foundId, request]);

  const isMissing = target !== null && isLoaded && !found && target.checked && !target.dismissed;
  // 안내는 목록 맨 위에 뜨므로 위로 올려 보여 준다.
  useEffect(() => {
    if (isMissing) scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [isMissing, scrollRef]);

  return {
    highlightedId,
    isMissing,
    dismissMissing: () => setTarget((prev) => prev && { ...prev, dismissed: true }),
    clearHighlight: () => setTarget((prev) => prev && { ...prev, highlightCleared: true }),
    onCardLayout: (parcelId, y) => {
      cardY.current.set(parcelId, y);
      if (parcelId === pendingScroll.current) scrollToCard(y);
    },
    stopAutoScroll: stopFollowing,
  };
}
