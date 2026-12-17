import { TERMS_VERSION } from '@taekbae/legal';
import { useCallback, useEffect, useState } from 'react';

import {
  readChatbotConsentVersion,
  removeChatbotConsentVersion,
  storeChatbotConsentVersion,
} from '../api/terms-agreement-storage';
import { useTermsAgreementStore } from './terms-agreement';

/** loading: 저장소 확인 중 · required: 동의 필요(거부·철회 포함) · agreed: 현재 버전에 동의함 */
export type ChatbotConsentStatus = 'loading' | 'required' | 'agreed';

export interface UseChatbotConsentResult {
  status: ChatbotConsentStatus;
  /** 동의를 저장한다. 저장에 실패하면 에러를 던지고 상태는 그대로다. */
  agree: () => Promise<void>;
  /** 동의를 철회한다. 저장소에서 지우지 못하면 에러를 던지고 상태는 그대로다. */
  withdraw: () => Promise<void>;
}

/** 챗봇 개인정보 수집·국외 이전 선택 동의. `agreed` 가 아니면 챗봇에 질문을 보내면 안 된다. */
export function useChatbotConsent(): UseChatbotConsentResult {
  const userId = useTermsAgreementStore((state) => state.userId);
  const [status, setStatus] = useState<ChatbotConsentStatus>('loading');

  useEffect(() => {
    let isStale = false;
    const load = async () => {
      // 읽지 못하면 동의하지 않은 것으로 보고 다시 묻는다.
      const version =
        userId === null ? null : await readChatbotConsentVersion(userId).catch(() => null);
      if (!isStale) setStatus(version === TERMS_VERSION ? 'agreed' : 'required');
    };
    void load();
    return () => {
      isStale = true;
    };
  }, [userId]);

  const agree = useCallback(async () => {
    if (userId === null) throw new Error('로그인한 사용자가 없어 챗봇 동의를 저장할 수 없습니다.');
    await storeChatbotConsentVersion(userId, TERMS_VERSION);
    setStatus('agreed');
  }, [userId]);

  const withdraw = useCallback(async () => {
    if (userId === null) throw new Error('로그인한 사용자가 없어 챗봇 동의를 철회할 수 없습니다.');
    await removeChatbotConsentVersion(userId);
    setStatus('required');
  }, [userId]);

  return { status, agree, withdraw };
}
