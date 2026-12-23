import { Redirect } from 'expo-router';
import type { ComponentType } from 'react';

import { useCanIssueAdminInviteCode, useIsVoidTeamAdmin } from '../model/auth-store';

/**
 * 학생생활안전부 전용 화면(보관 현황·분실 신고·택배 스캔·QR). VOID 팀 계정은 탭이 숨겨져 있지만
 * 알림·딥링크로 들어올 수 있어 홈으로 돌려보낸다. 라우트 파일에서 `export default withStaffOnly(Page)` 로 쓴다.
 */
export function withStaffOnly<P extends object>(Screen: ComponentType<P>): ComponentType<P> {
  function StaffOnlyScreen(props: P) {
    const isVoidTeam = useIsVoidTeamAdmin();
    if (isVoidTeam) return <Redirect href="/" />;
    return <Screen {...props} />;
  }
  return StaffOnlyScreen;
}

/** 관리자 초대 코드 발급 화면. 발급할 수 없는 계정이 딥링크로 들어오면 홈으로 돌려보낸다. */
export function withInviteIssuerOnly<P extends object>(Screen: ComponentType<P>): ComponentType<P> {
  function InviteIssuerOnlyScreen(props: P) {
    const canIssue = useCanIssueAdminInviteCode();
    if (!canIssue) return <Redirect href="/" />;
    return <Screen {...props} />;
  }
  return InviteIssuerOnlyScreen;
}
