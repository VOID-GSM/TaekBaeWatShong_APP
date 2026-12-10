import { ApiError, parcelQueries, useClaimParcelMutation } from '@taekbae/api';
import type { Parcel } from '@taekbae/types';
import { INVOICE_NUMBER_LENGTH, normalizeInvoiceNumber } from '@taekbae/utils';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

export type ClaimResult =
  | { id: number; type: 'success'; message: string; alias: string }
  | { id: number; type: 'error'; message: string };

type ClaimResultInput =
  { type: 'success'; message: string; alias: string } | { type: 'error'; message: string };

/** 결과 안내를 보여 주는 시간 */
export const CLAIM_RESULT_DURATION_MS = 3000;

/**
 * 같은 바코드가 이 시간 안에 다시 잡히면 같은 스캔으로 본다.
 * 카메라는 바코드가 보이는 동안 계속 값을 보내므로, 화면에서 이만큼 벗어나 있어야 다시 처리한다.
 */
export const SAME_BARCODE_COOLDOWN_MS = 2000;

const UNREADABLE_INVOICE_MESSAGE = '운송장 번호를 읽지 못했어요. 운송장 바코드를 비춰 주세요.';
const NOT_MINE_MESSAGE = '내 택배 목록에 없는 운송장이에요.';
const NOT_ARRIVED_MESSAGE = '아직 도착하지 않은 택배예요.';
const ALREADY_CLAIMED_MESSAGE = '이미 회수한 택배예요.';
const FALLBACK_SUCCESS_MESSAGE = '회수가 완료되었습니다!';

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && error.message ? error.message : fallback;

/**
 * 회수 흐름: 카메라로 운송장 바코드 스캔 → 운송장 번호로 변환 → 내 택배에서 찾아 확인 카드 표시(C8) → '회수 완료 처리'로 `PATCH /parcel/claim`.
 * 회수할 수 없는 택배(내 것이 아님·도착 전·이미 회수)는 카드 대신 안내만 띄운다.
 */
export function useClaimParcelByScan() {
  const queryClient = useQueryClient();
  const { mutateAsync, isPending: isClaiming } = useClaimParcelMutation();
  const [scanned, setScannedState] = useState<Parcel | null>(null);
  // 카메라 콜백은 렌더를 기다리지 않고 연달아 오므로 지금 카드를 ref 로도 들고 있는다.
  const scannedRef = useRef<Parcel | null>(null);
  const setScanned = useCallback((next: Parcel | null) => {
    scannedRef.current = next;
    setScannedState(next);
  }, []);
  const [isLookingUp, setLookingUp] = useState(false);
  const [result, setResult] = useState<ClaimResult | null>(null);
  const lookupIdRef = useRef(0);
  /** 확인 카드를 마지막으로 띄운 조회 */
  const cardLookupIdRef = useRef(0);
  const resultIdRef = useRef(0);
  const claimingRef = useRef(false);
  // 요청 중에 다른 탭으로 가도 요청은 끝까지 간다 — 사라진 화면의 상태를 바꾸지 않게 한다.
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // 새 결과가 오면 타이머를 다시 잡는다 — 마지막 결과가 끝까지 보이게.
  useEffect(() => {
    if (!result) return;
    // Android 는 ClaimResultToast 의 accessibilityLiveRegion 이 읽어 주므로 iOS 에서만 직접 알린다.
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(result.message);
    const timer = setTimeout(() => setResult(null), CLAIM_RESULT_DURATION_MS);
    return () => clearTimeout(timer);
  }, [result]);

  const show = useCallback((next: ClaimResultInput) => {
    if (!isMountedRef.current) return;
    resultIdRef.current += 1;
    setResult({ ...next, id: resultIdRef.current });
  }, []);

  /** 같은 운송장을 마지막으로 본 시각. 카메라가 같은 바코드를 계속 보내는 동안 한 번만 처리한다. */
  const lastSeenRef = useRef(new Map<string, number>());

  /**
   * 카메라가 읽은 바코드 값 한 건. 운송장 번호(숫자만)로 바꿔 내 택배에서 찾고,
   * 회수할 수 있으면 확인 카드에 올린다.
   */
  const scan = useCallback(
    async (value: string) => {
      const invoiceNumber = normalizeInvoiceNumber(value);
      // 운송장에는 분류 코드 같은 짧은 바코드도 함께 찍혀 카메라에 같이 잡힌다. 안내 없이 넘긴다.
      if (invoiceNumber.length < INVOICE_NUMBER_LENGTH.min) return;

      // 카메라는 같은 바코드를 초당 여러 번 보낸다. 바코드가 화면에서 잠깐이라도 벗어났다가
      // 다시 잡혀야 새 스캔으로 본다.
      const now = Date.now();
      const seen = lastSeenRef.current;
      const lastSeenAt = seen.get(invoiceNumber);
      for (const [key, at] of seen) if (now - at >= SAME_BARCODE_COOLDOWN_MS) seen.delete(key);
      seen.set(invoiceNumber, now);
      if (lastSeenAt !== undefined && now - lastSeenAt < SAME_BARCODE_COOLDOWN_MS) return;
      // 카드가 떠 있거나 회수 처리 중이면 새 스캔을 받지 않는다. 카메라는 화면에 잡힌 라벨을 모두 읽어서,
      // 폰이 기울어 옆 상자 라벨이 잡히면 누르기 직전 카드가 다른 택배로 바뀔 수 있다.
      // 위에서 본 시각은 기록해 두었으므로, 카드를 닫았을 때 아직 비추고 있는 라벨을 다시 조회하지 않는다.
      if (scannedRef.current || claimingRef.current) return;

      // 운송장 바코드에 앞뒤 문자가 붙어 너무 길어지면 반응이 없어 보이지 않게 알린다.
      // 진행 중인 조회는 끊지 않는다.
      if (invoiceNumber.length > INVOICE_NUMBER_LENGTH.max) {
        show({ type: 'error', message: UNREADABLE_INVOICE_MESSAGE });
        return;
      }

      // 연달아 스캔하면 마지막 스캔의 안내만 보여 준다.
      const lookupId = ++lookupIdRef.current;
      setLookingUp(true);
      try {
        // 관리자가 방금 도착 처리했을 수 있어 캐시가 아니라 서버에서 새로 받는다.
        const parcels = await queryClient.fetchQuery({ ...parcelQueries.mine(), staleTime: 0 });
        if (!isMountedRef.current) return;

        const parcel = parcels.find((item) => item.invoiceNumber === invoiceNumber);
        // 회수할 수 있는 내 택배를 찾았으면 뒤이어 다른 바코드가 잡혔어도 카드에 올린다.
        // 다만 늦게 도착한 앞선 조회가 더 나중 조회의 카드를 덮지는 않게 한다.
        if (parcel?.status === 'ARRIVED') {
          // 조회하는 사이 다른 조회로 카드가 떴으면 그 카드를 바꾸지 않는다.
          if (lookupId > cardLookupIdRef.current && !scannedRef.current) {
            cardLookupIdRef.current = lookupId;
            setScanned(parcel);
          }
          return;
        }
        if (lookupId !== lookupIdRef.current) return;
        if (!parcel) show({ type: 'error', message: NOT_MINE_MESSAGE });
        else if (parcel.status === 'CLAIMED')
          show({ type: 'error', message: ALREADY_CLAIMED_MESSAGE });
        else show({ type: 'error', message: NOT_ARRIVED_MESSAGE });
      } catch (error) {
        // 조회에 실패한 바코드는 계속 비추고 있으면 다음 프레임에서 바로 다시 시도한다.
        seen.delete(invoiceNumber);
        if (lookupId !== lookupIdRef.current) return;
        show({ type: 'error', message: errorMessage(error, '택배 정보를 불러오지 못했어요.') });
      } finally {
        if (isMountedRef.current && lookupId === lookupIdRef.current) setLookingUp(false);
      }
    },
    [queryClient, setScanned, show],
  );

  /** 확인 카드를 닫고 다시 스캔한다. 회수 처리 중에는 닫지 않는다. */
  const dismiss = useCallback(() => {
    if (claimingRef.current) return;
    setScanned(null);
  }, [setScanned]);

  /** 확인 카드의 택배를 회수 처리한다. */
  const confirm = useCallback(async () => {
    if (!scanned || claimingRef.current) return;
    claimingRef.current = true;
    try {
      const response = await mutateAsync({ invoiceNumber: scanned.invoiceNumber });
      if (!isMountedRef.current) return;
      // 회수하는 동안에는 스캔을 받지 않으므로 카드는 그대로 이 택배다.
      setScanned(null);
      show({
        type: 'success',
        message: response.message || FALLBACK_SUCCESS_MESSAGE,
        alias: response.alias,
      });
    } catch (error) {
      // 404·409 는 다시 눌러도 같은 결과라(다른 기기에서 먼저 회수 등) 카드를 닫는다.
      // 네트워크 오류 등은 다시 시도할 수 있게 남긴다.
      if (
        isMountedRef.current &&
        error instanceof ApiError &&
        (error.status === 404 || error.status === 409)
      ) {
        setScanned(null);
      }
      // 403·404·409 는 서버의 한국어 message 가 ApiError 에 담겨 온다.
      show({ type: 'error', message: errorMessage(error, '회수 처리에 실패했어요.') });
    } finally {
      claimingRef.current = false;
    }
  }, [mutateAsync, scanned, setScanned, show]);

  return {
    scan,
    /** 확인 카드에 올라간 택배 (C8). 없으면 최근 회수 목록을 보여 준다. 카드가 떠 있는 동안은 스캔을 받지 않는다. */
    scanned,
    isLookingUp,
    confirm,
    dismiss,
    isClaiming,
    /** 마지막 안내. 잠시 뒤 null 로 돌아간다. */
    result,
  };
}
