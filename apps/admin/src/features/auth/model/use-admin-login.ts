import type { OAuthProvider } from '@taekbae/api';
import { useState } from 'react';

import { type AdminLoginOptions, loginAdmin } from './auth';
import { useAdminAuthStore } from './auth-store';

export interface AdminLogin {
  /** 로그인 진행 중 (브라우저가 열려 있는 동안 포함) */
  isLoading: boolean;
  /** 지금 누른 로그인 방식. 그 버튼에만 로딩을 보여 준다. */
  pendingProvider: OAuthProvider | null;
  /** 로그인 실패 문구 (스토어 error) */
  error: string | null;
  login: (provider: OAuthProvider, options?: AdminLoginOptions) => void;
}

/** 로그인 버튼을 가진 화면이 쓰는 로그인 상태. 실패 문구는 스토어 error 로, 취소는 조용히 넘어간다. */
export function useAdminLogin(): AdminLogin {
  const status = useAdminAuthStore((state) => state.status);
  const error = useAdminAuthStore((state) => state.error);
  const [pendingProvider, setPendingProvider] = useState<OAuthProvider | null>(null);

  const login = (provider: OAuthProvider, options?: AdminLoginOptions) => {
    setPendingProvider(provider);
    loginAdmin(provider, options)
      .catch(() => {})
      .finally(() => setPendingProvider(null));
  };

  return { isLoading: status === 'loading', pendingProvider, error, login };
}
