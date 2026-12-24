import { PRIVACY_CONTACT_EMAIL, RETAINED_RECORD_LINES } from './privacy-policy';
import type { TermsSection } from './terms';

export interface AccountDeletionGuide {
  title: string;
  intro: string;
  sections: readonly TermsSection[];
}

/**
 * 계정 삭제 안내(웹 공개). Play Console 데이터 보안 양식의 '계정 삭제 URL' 에 넣는다.
 * 삭제·보관 항목은 서버 탈퇴 처리(UserWithdrawalService)와 같아야 하므로, 서버가 바뀌면 함께 고친다.
 */
export function getAccountDeletionGuide(): AccountDeletionGuide {
  return {
    title: '택배왔숑 계정 삭제 안내',
    intro:
      'VOID 팀이 운영하는 택배왔숑 앱과 택배왔숑 관리자 앱의 계정과 개인정보를 삭제하는 방법입니다.',
    sections: [
      {
        heading: '앱에서 삭제하기',
        lines: [
          '1. 앱에 로그인합니다.',
          '2. 설정 화면에서 회원 탈퇴를 누릅니다.',
          '3. 안내를 확인하고 탈퇴를 진행하면 바로 처리됩니다. 삭제한 계정과 기록은 되살릴 수 없습니다.',
        ],
      },
      {
        heading: '앱 없이 삭제 요청하기',
        lines: [
          `앱을 지웠거나 로그인할 수 없으면 ${PRIVACY_CONTACT_EMAIL} 으로 "계정 삭제 요청"이라고 보내 주세요.`,
          '가입한 계정의 이메일 주소로 보내고 이름을 적어 주세요. 본인인지 확인한 뒤 지체 없이 삭제합니다.',
        ],
      },
      {
        heading: '바로 탈퇴할 수 없는 경우',
        lines: [
          '도착했지만 아직 찾아가지 않은 택배가 있으면 수령한 뒤 탈퇴할 수 있습니다.',
          '관리자 앱에서는 마지막 남은 관리자이거나 초대 코드를 발급하는 관리자이면 탈퇴할 수 없습니다. 위 이메일로 문의해 주세요.',
        ],
      },
      {
        heading: '삭제되는 정보',
        lines: [
          '이름, 이메일, 학번 등 계정 정보',
          '택배 등록·수령 기록, 알림과 알림 설정, 분실 신고',
          '챗봇 상담 기록, 채팅 차단 목록',
          '푸시 토큰, 로그인 인증 정보',
        ],
      },
      {
        heading: '삭제 후에도 남는 정보',
        lines: [
          '채팅 메시지: 상대방의 대화 기록이라 상대방이 탈퇴할 때까지 남습니다. 보낸 사람은 "탈퇴한 사용자"로 표시됩니다.',
          '키오스크 미스캔 의심 사진: 계정과 연결하지 않아 탈퇴와 관계없이 촬영 후 7일이 지나면 자동으로 삭제됩니다.',
          ...RETAINED_RECORD_LINES,
        ],
      },
    ],
  };
}
