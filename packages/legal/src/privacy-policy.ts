import { formatKoreanDate } from './date';
import { getTermsDocument, TERMS_VERSION, type TermsDocumentId, type TermsSection } from './terms';

/** 개인정보 문의·권리 행사 창구. 두 앱의 SUPPORT_EMAIL 도 이 값을 쓴다. */
export const PRIVACY_CONTACT_EMAIL = 'teamvoid0107@gmail.com';

/**
 * 개인정보 처리방침 웹 페이지. `scripts/build-legal-site.mjs` 가 만들고 GitHub Pages 로 배포한다.
 * 두 앱의 설정과 스토어 제출 정보가 같은 주소를 쓴다.
 */
export const PRIVACY_POLICY_URL = 'https://void-gsm.github.io/TaekBaeWatShong_APP/privacy/';

export interface PrivacyPolicy {
  title: string;
  /** 시행일(YYYY-MM-DD). 약관과 같이 바뀌므로 TERMS_VERSION 을 따른다. */
  effectiveDate: string;
  intro: string;
  /** 수집 항목·목적·보유 기간. 앱의 개인정보 수집·이용 동의 문서와 같은 내용이다. */
  collection: {
    heading: string;
    sections: readonly TermsSection[];
  };
  sections: readonly TermsSection[];
}

const CONSENT_ONLY_HEADINGS = new Set(['동의 거부 권리', '처리 위탁·국외 이전', '공개 범위 안내']);

function consentSection(heading: string, documentId: TermsDocumentId = 'privacy'): TermsSection {
  const section = getTermsDocument(documentId)?.sections.find((item) => item.heading === heading);
  if (!section) {
    throw new Error(`동의 문서(${documentId})에 '${heading}' 항목이 없습니다.`);
  }
  return section;
}

/**
 * 탈퇴 후에도 남는 운영 기록. 처리방침과 계정 삭제 안내가 같은 문구를 쓴다.
 * 서버 탈퇴 처리(UserWithdrawalService)와 같아야 하므로, 서버에 파기 주기가 생기면 보관 기간도 함께 고친다.
 */
export const RETAINED_RECORD_LINES: readonly string[] = [
  '아래 운영 기록은 이름, 이메일, 학번 등 계정 정보를 지우고 "탈퇴한 사용자"의 기록으로 남깁니다. 서비스를 운영하는 동안 보관하고, 서비스를 종료하면 지체 없이 파기합니다.',
  '채팅 신고 기록(신고 사유·내용, 처리 상태): 신고 처리와 분쟁 대응, 부정 이용 방지를 위해 보관합니다. 신고된 채팅방의 두 사람이 모두 탈퇴하면 그때 삭제합니다.',
  '다른 사람의 택배를 대신 수령한 기록: 택배 분실·오수령 확인과 분쟁 대응을 위해 보관합니다. 택배 주인이 탈퇴하면 그때 삭제합니다.',
  '택배기사 QR 코드를 스캔한 기록(스캔 일시): 택배기사 확인과 분실 사고 대응을 위해 보관합니다. 택배기사가 삭제를 요청하면 택배기사 정보와 함께 파기합니다.',
  '관리자 초대 코드 발급·사용 기록(발급·사용 일시, 관리자 유형): 관리자 권한 부여 이력 확인과 부정 가입 방지를 위해 보관합니다.',
];

/** 관리자 앱이 처리하는 항목. 관리자 앱에는 동의 화면이 없어 동의 문서가 아니라 처리방침에만 둔다. */
const ADMIN_SECTIONS: readonly TermsSection[] = [
  {
    heading: '관리자 계정(관리자 앱)',
    lines: [
      '수집 항목: 이름, 이메일, 로그인 수단(DataGSM/Google/Apple), 관리자 유형, 가입에 사용한 초대 코드',
      '이용 목적: 관리자 본인 확인, 관리자 유형별 기능 권한 부여',
      '보유 기간: 회원 탈퇴 시까지. 초대 코드 발급·사용 기록은 아래 "탈퇴 후에도 남는 운영 기록"을 따릅니다.',
    ],
  },
  {
    heading: '택배기사 식별 정보',
    lines: [
      '수집 항목: 택배기사 이름, 택배사, QR 코드 발급·스캔 일시, 그 택배기사가 가져온 택배',
      '이용 목적: 택배기사 확인과 택배 분실 사고 대응',
      '지금은 앱과 키오스크에서 택배기사 QR 코드를 새로 발급하거나 스캔하지 않으며, 이전에 발급·스캔한 기록만 보관합니다.',
      '보유 기간: 서비스를 운영하는 동안. 택배기사가 삭제를 요청하면 QR 스캔 기록까지 지체 없이 파기합니다. QR 코드를 스캔한 관리자가 탈퇴해도 스캔 기록은 남습니다.',
    ],
  },
];

/**
 * 스토어 제출용 개인정보 처리방침(웹 공개).
 * 수집 항목은 앱 안 동의 문서(privacy)를 그대로 가져와, 동의서와 처리방침 내용이 어긋나지 않게 한다.
 */
export function getPrivacyPolicy(): PrivacyPolicy {
  const consent = getTermsDocument('privacy');
  if (!consent) {
    throw new Error('개인정보 수집·이용 동의 문서가 없습니다.');
  }
  // 제목이 바뀌면 필터가 조용히 빠져 동의서 전용 문구가 수집 항목에 섞이므로, 빌드(CI)에서 바로 실패시킨다.
  for (const heading of CONSENT_ONLY_HEADINGS) {
    consentSection(heading);
  }

  return {
    title: '택배왔숑 개인정보 처리방침',
    effectiveDate: TERMS_VERSION,
    intro:
      'VOID 팀(이하 "운영자")은 택배왔숑 앱(학생·교직원용 앱과 관리자 앱, 이하 "서비스")을 운영하면서 「개인정보 보호법」에 따라 이용자의 개인정보를 보호하고, 관련 고충을 원활하게 처리하기 위해 다음과 같이 개인정보 처리방침을 둡니다.',
    collection: {
      heading: '처리하는 개인정보 항목, 목적, 보유 기간',
      sections: [
        ...consent.sections.filter(
          (section) => !section.heading || !CONSENT_ONLY_HEADINGS.has(section.heading),
        ),
        { ...consentSection('챗봇 상담', 'chatbot'), heading: '챗봇 상담(선택 동의)' },
        ...ADMIN_SECTIONS,
      ],
    },
    sections: [
      {
        heading: '수집 방법',
        lines: [
          '1. 학생·교직원은 DataGSM 계정으로 로그인할 때 DataGSM에서 이름, 이메일, 학번, 구분을 받아옵니다.',
          '2. 관리자는 운영자가 발급한 초대 코드로 가입하며, DataGSM, Google 또는 Apple 계정으로 로그인할 때 이름과 이메일을 받아옵니다. Apple 로그인에서 이메일 가리기를 고르면 Apple이 만든 중계 이메일을 받습니다.',
          '3. 택배, 분실 신고, 채팅, 챗봇 상담 정보는 이용자가 앱에서 직접 입력합니다.',
          '4. 푸시 토큰과 기기 OS는 이용자가 알림을 허용하면 앱이 자동으로 수집합니다.',
          '5. 택배기사 이름과 택배사는 이전에 택배기사 QR 코드를 발급할 때 입력한 값입니다.',
          '6. 앱의 카메라는 송장·QR 코드 스캔에만 쓰며, 앱에서 촬영한 영상이나 사진은 저장하거나 서버로 보내지 않습니다.',
          '7. 택배함 키오스크는 택배를 스캔하지 않고 가져간 것으로 의심되면 카메라로 그 순간의 사진을 찍어 촬영 시각과 함께 서버로 보냅니다. 앱을 쓰지 않는 사람도 찍힐 수 있습니다. 사진은 위 "키오스크 미스캔 의심 촬영" 항목에 따라 7일 뒤 삭제합니다.',
        ],
      },
      consentSection('공개 범위 안내'),
      {
        heading: '개인정보의 제3자 제공',
        lines: [
          '운영자는 아래 "AI 챗봇 이용 시 국외 이전"에 적은 경우를 빼고 이용자의 개인정보를 제3자에게 제공하지 않습니다. 다만 법령에 따라 요구되는 경우는 예외로 합니다.',
        ],
      },
      consentSection('처리 위탁·국외 이전'),
      consentSection('AI 챗봇 이용 시 국외 이전', 'chatbot'),
      {
        heading: '개인정보의 파기',
        lines: [
          '1. 회원 탈퇴 등으로 보유 기간이 끝나면 지체 없이 파기합니다. 다만 채팅 기록은 위 "채팅" 항목의 보유 기간을, 운영 기록은 아래 "탈퇴 후에도 남는 운영 기록"을 따릅니다.',
          '2. 전자적 파일 형태의 정보는 복구할 수 없는 방법으로 삭제합니다.',
        ],
      },
      {
        heading: '탈퇴 후에도 남는 운영 기록',
        lines: RETAINED_RECORD_LINES,
      },
      {
        heading: '이용자의 권리와 행사 방법',
        lines: [
          '1. 이용자는 언제든지 자신의 개인정보 열람, 정정, 삭제, 처리 정지를 요구할 수 있습니다.',
          '2. 앱의 설정 > 회원 탈퇴에서 직접 탈퇴하고 개인정보를 삭제할 수 있습니다.',
          `3. 그 밖의 요구는 앱의 채팅 또는 이메일(${PRIVACY_CONTACT_EMAIL})로 하면 지체 없이 처리합니다.`,
          '4. 동의를 거부할 수 있습니다. 필수 동의를 거부하면 서비스를 이용할 수 없지만, 선택 동의(AI 챗봇)는 거부하거나 철회해도 챗봇 질문을 뺀 나머지 서비스를 이용할 수 있습니다.',
        ],
      },
      {
        heading: '개인정보의 안전성 확보 조치',
        lines: [
          '1. 앱과 서버 사이의 통신은 HTTPS로 암호화합니다.',
          '2. 로그인 인증 정보는 기기의 보안 저장소(iOS 키체인, Android Keystore)에 보관합니다.',
          '3. 개인정보에 접근할 수 있는 관리자는 운영자가 초대한 계정으로 제한하고, 관리자 유형별로 이용할 수 있는 기능을 나눕니다.',
          '4. 키오스크 미스캔 의심 사진은 학생생활안전부 관리자만 볼 수 있고, 키오스크 기기 계정은 사진을 올리기만 할 수 있습니다.',
        ],
      },
      {
        heading: '개인정보 보호책임자',
        lines: [
          '개인정보 처리에 관한 문의, 불만 처리, 피해 구제는 아래로 연락해 주세요.',
          `담당 부서: VOID 팀(서비스 개발·운영) · 직책: 팀장 · 이메일: ${PRIVACY_CONTACT_EMAIL}`,
          '개인정보 침해에 대한 신고나 상담은 개인정보침해신고센터(privacy.kisa.or.kr, 국번 없이 118), 개인정보분쟁조정위원회(www.kopico.go.kr, 1833-6972)에 할 수 있습니다.',
        ],
      },
      {
        heading: '처리방침의 변경',
        lines: [
          '이 처리방침을 바꾸면 시행 7일 전에 이 페이지에 게시하고 앱 안에서도 알립니다. 수집 항목이 늘거나 이용자 권리에 중요한 변경이 있으면 30일 전에 알립니다.',
          `이 처리방침은 ${formatKoreanDate(TERMS_VERSION)}부터 시행합니다.`,
        ],
      },
    ],
  };
}
