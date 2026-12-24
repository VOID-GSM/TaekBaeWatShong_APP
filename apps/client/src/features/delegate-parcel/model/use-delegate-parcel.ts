import { useAssignParcelDelegateMutation, useRevokeParcelDelegateMutation } from '@taekbae/api';
import type { ParcelDelegateCandidate } from '@taekbae/types';
import { useState } from 'react';

import { confirmAsync } from '@/shared/lib';

import { formatCandidateInfo } from './format-candidate';

export interface UseDelegateParcelOptions {
  /** 지정했을 때 부른다. */
  onAssigned: () => void;
}

export interface UseDelegateParcelResult {
  /** 확인창을 띄운 뒤 대리 수령인으로 지정한다. */
  assign: (parcelId: number, candidate: ParcelDelegateCandidate) => Promise<void>;
  /** 확인창을 띄운 뒤 지정을 해제한다. */
  revoke: (parcelId: number, delegateName: string) => Promise<void>;
  isAssigning: boolean;
  isRevoking: boolean;
  /** 마지막 실패 문구. 다시 시도하면 지운다. */
  error: string | null;
}

/** 내 택배의 대리 수령인 지정·해제. */
export function useDelegateParcel({
  onAssigned,
}: UseDelegateParcelOptions): UseDelegateParcelResult {
  const assignMutation = useAssignParcelDelegateMutation();
  const revokeMutation = useRevokeParcelDelegateMutation();
  const [error, setError] = useState<string | null>(null);
  const isPending = assignMutation.isPending || revokeMutation.isPending;

  const assign = async (parcelId: number, candidate: ParcelDelegateCandidate) => {
    if (isPending) return;
    const confirmed = await confirmAsync({
      title: `${candidate.name}님에게 부탁할까요?`,
      message: `${candidate.name}(${formatCandidateInfo(candidate)})님이 자기 수령 QR로 이 택배를 가져갈 수 있어요. 지정하면 알림이 가요.`,
      confirmLabel: '지정',
    });
    if (!confirmed) return;

    setError(null);
    try {
      await assignMutation.mutateAsync({ parcelId, userId: candidate.id });
    } catch (cause) {
      setError(failureMessage('대리 수령인을 지정하지 못했어요.', cause));
      return;
    }
    onAssigned();
  };

  const revoke = async (parcelId: number, delegateName: string) => {
    if (isPending) return;
    const confirmed = await confirmAsync({
      title: '대리 수령인을 해제할까요?',
      message: `${delegateName}님은 이 택배를 가져갈 수 없게 돼요.`,
      confirmLabel: '해제',
      destructive: true,
    });
    if (!confirmed) return;

    setError(null);
    try {
      await revokeMutation.mutateAsync(parcelId);
    } catch (cause) {
      setError(failureMessage('대리 수령인을 해제하지 못했어요.', cause));
    }
  };

  return {
    assign,
    revoke,
    isAssigning: assignMutation.isPending,
    isRevoking: revokeMutation.isPending,
    error,
  };
}

function failureMessage(summary: string, cause: unknown): string {
  return `${summary} ${cause instanceof Error ? cause.message : ''}`.trim();
}
