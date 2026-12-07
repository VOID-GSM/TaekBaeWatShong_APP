import { create } from 'zustand';

import { readAgreedTermsVersion, storeAgreedTermsVersion } from '../api/terms-agreement-storage';
import { TERMS_VERSION } from '../config/terms';

/** unknown: 아직 확인 전(로그아웃 상태 포함) · required: 동의 필요 · agreed: 현재 버전에 동의함 */
export type TermsAgreementStatus = 'unknown' | 'required' | 'agreed';

interface TermsAgreementState {
  status: TermsAgreementStatus;
  /** 동의 여부를 확인한 사용자. 확인 중에 사용자가 바뀌면 늦게 온 결과를 버리는 데 쓴다. */
  userId: number | null;
}

export const useTermsAgreementStore = create<TermsAgreementState>(() => ({
  status: 'unknown',
  userId: null,
}));

/** 로그인한 사용자가 현재 약관 버전에 동의했는지 저장소에서 읽는다. */
export async function loadTermsAgreement(userId: number): Promise<void> {
  useTermsAgreementStore.setState({ status: 'unknown', userId });

  let agreed = false;
  try {
    agreed = (await readAgreedTermsVersion(userId)) === TERMS_VERSION;
  } catch {
    // 저장소를 읽지 못하면 다시 묻는다. 한 번 더 동의하는 것 말고는 손해가 없다.
  }

  if (useTermsAgreementStore.getState().userId !== userId) return;
  useTermsAgreementStore.setState({ status: agreed ? 'agreed' : 'required' });
}

/** 현재 사용자가 약관에 동의한 것으로 저장한다. 저장에 실패하면 에러를 그대로 던진다. */
export async function agreeToTerms(): Promise<void> {
  const { userId } = useTermsAgreementStore.getState();
  if (userId === null) throw new Error('로그인한 사용자가 없어 약관 동의를 저장할 수 없습니다.');

  await storeAgreedTermsVersion(userId, TERMS_VERSION);

  if (useTermsAgreementStore.getState().userId !== userId) return;
  useTermsAgreementStore.setState({ status: 'agreed' });
}

/** 로그아웃하면 다음 사용자를 위해 상태를 비운다. 저장된 동의 기록은 남긴다. */
export function resetTermsAgreement(): void {
  useTermsAgreementStore.setState({ status: 'unknown', userId: null });
}
