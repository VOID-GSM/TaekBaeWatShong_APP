import { type ApiError, DELEGATE_KEYWORD_MIN_LENGTH, parcelQueries } from '@taekbae/api';
import type { ParcelDelegateCandidate } from '@taekbae/types';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

/** 입력을 멈추고 검색할 때까지 기다리는 시간. 한글은 자모마다 값이 바뀌어 글자마다 요청하지 않게 한다. */
const SEARCH_DELAY_MS = 300;

export interface UseDelegateCandidatesResult {
  /** 지금 검색어의 결과. 아직 없으면 undefined. */
  candidates: ParcelDelegateCandidate[] | undefined;
  /** 검색어가 두 글자 미만이라 검색하지 않는다. */
  isTooShort: boolean;
  error: ApiError | null;
  refetch: () => void;
}

/** 대리 수령인 검색 — 입력을 잠깐 멈추면 `GET /parcel/delegate/candidates` 를 부른다. */
export function useDelegateCandidates(input: string): UseDelegateCandidatesResult {
  const keyword = input.trim();
  const [searched, setSearched] = useState(keyword);
  useEffect(() => {
    const timer = setTimeout(() => setSearched(keyword), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [keyword]);

  const query = useQuery(parcelQueries.delegateCandidates(searched));
  // 입력이 바뀌고 다시 검색하기 전까지는 이전 검색어의 결과를 보여 주지 않는다 — 다른 사람을 잘못 누르지 않게.
  const isCurrent = searched === keyword;

  return {
    candidates: isCurrent ? query.data : undefined,
    isTooShort: keyword.length < DELEGATE_KEYWORD_MIN_LENGTH,
    // @taekbae/api 의 요청 함수는 실패를 모두 ApiError 로 정규화한다.
    error: isCurrent ? (query.error as ApiError | null) : null,
    refetch: () => void query.refetch(),
  };
}
