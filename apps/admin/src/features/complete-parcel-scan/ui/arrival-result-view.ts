import type { ColorToken } from '@/shared/ui';

import type { ArrivalScanResult } from '../model/arrival-scan';

export type ResultTone = 'success' | 'warning' | 'danger';

/** 스캔 결과를 화면 문구로 바꾼 것. 결과 카드와 스캔 기록이 같은 문구를 쓴다. */
export interface ResultView {
  tone: ResultTone;
  badge: string;
  headline: string;
  invoiceNumber: string;
  /** 성공일 때만: 구역 문구 */
  zone?: string;
}

export const HEADLINE_COLOR: Record<ResultTone, ColorToken> = {
  success: 'textPrimary',
  warning: 'textWarning',
  danger: 'textDanger',
};

export function toResultView(result: ArrivalScanResult): ResultView {
  switch (result.type) {
    case 'success':
      return {
        tone: 'success',
        badge: '도착 처리 완료',
        headline: result.parcel.alias,
        invoiceNumber: result.parcel.invoiceNumber,
        zone: result.parcel.zone ? `${result.parcel.zone} 구역` : '구역 미지정',
      };
    case 'notFound':
      return {
        tone: 'danger',
        badge: '처리 실패',
        headline: '등록되지 않은 택배',
        invoiceNumber: result.invoiceNumber,
      };
    case 'alreadyDone':
      return {
        tone: 'warning',
        badge: '확인 필요',
        headline: '이미 처리된 택배',
        invoiceNumber: result.invoiceNumber,
      };
    case 'error':
      return {
        tone: 'danger',
        badge: '처리 실패',
        headline: result.message,
        invoiceNumber: result.invoiceNumber,
      };
    case 'invalid':
      return {
        tone: 'danger',
        badge: '처리 실패',
        headline: '운송장 번호가 아니에요',
        invoiceNumber: result.invoiceNumber,
      };
  }
}
