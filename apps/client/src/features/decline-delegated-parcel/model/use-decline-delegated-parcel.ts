import { useDeclineParcelDelegateMutation } from '@taekbae/api';
import { useState } from 'react';

import { confirmAsync } from '@/shared/lib';

export interface UseDeclineDelegatedParcelResult {
  /** 확인창을 띄운 뒤 부탁을 거절한다. */
  decline: (parcelId: number) => Promise<void>;
  /** 거절하는 중인 택배 id */
  decliningId: number | null;
  /** 마지막 실패 문구. 다시 시도하면 지운다. */
  error: string | null;
}

/** 부탁받은 대리 수령 거절. 결과는 부탁받은 택배 목록을 다시 받아 반영한다. */
export function useDeclineDelegatedParcel(): UseDeclineDelegatedParcelResult {
  const { mutateAsync, isPending, variables } = useDeclineParcelDelegateMutation();
  const [error, setError] = useState<string | null>(null);

  const decline = async (parcelId: number) => {
    if (isPending) return;
    // 서버는 거절해도 주인에게 알림을 보내지 않는다. 주인이 모를 수 있어 직접 알리도록 안내한다.
    const confirmed = await confirmAsync({
      title: '부탁을 거절할까요?',
      message: '주인에게 알림이 가지 않으니 직접 알려 주세요.',
      confirmLabel: '거절',
      destructive: true,
    });
    if (!confirmed) return;

    setError(null);
    try {
      await mutateAsync(parcelId);
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : '';
      setError(`부탁을 거절하지 못했어요. ${reason}`.trim());
    }
  };

  return { decline, decliningId: isPending ? variables : null, error };
}
