import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';

import { useIsDriverAdmin } from '../model/auth-store';

export interface StaffOnlyProps {
  children: ReactNode;
}

/**
 * 학생생활안전부 관리자 전용 화면. 택배기사는 탭이 숨겨져 있지만 알림·딥링크로 들어올 수 있어 홈으로 돌려보낸다.
 */
export function StaffOnly({ children }: StaffOnlyProps) {
  const isDriver = useIsDriverAdmin();
  if (isDriver) return <Redirect href="/" />;
  return children;
}
