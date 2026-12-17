import { formatKoreanDate } from './date';
import { getTermsDocument, TERMS_VERSION, type TermsDocumentId, type TermsSection } from './terms';

/** 개인정보 문의·권리 행사 창구. 두 앱의 SUPPORT_EMAIL 도 이 값을 쓴다. */
export const PRIVACY_CONTACT_EMAIL = 'teamvoid0107@gmail.com';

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

/** 관리자 앱이 처리하는 항목. 관리자 앱에는 동의 화면이 없어 동의 문서가 아니라 처리방침에만 둔다. */
const ADMIN_SECTIONS: readonly TermsSection[] = [
  {
    heading: '관리자 계정(관리자 앱)',
    lines: [
      '수집 항목: 이름, 이메일, 로그인 수단(DataGSM/Google), 관리자 유형(학생생활안전부/택배기사), 가입에 사용한 초대 코드',
      '이용 목적: 관리자 본인 확인, 관리자 유형별 기능 권한 부여',
      '보유 기간: 회원 탈퇴 시까지',
    ],
  },
  {
    heading: '택배기사 식별 정보(관리자 앱)',
    lines: [
      '수집 항목: 택배기사 이름, 택배사, QR 코드 발급·스캔 일시',
      '이용 목적: 택배기사 식별용 QR 코드 발급과 확인',
      '보유 기간: 서비스를 운영하는 동안. 택배기사가 삭제를 요청하면 지체 없이 파기합니다.',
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
          '2. 관리자는 운영자가 발급한 초대 코드로 가입하며, DataGSM 또는 Google 계정으로 로그인할 때 이름과 이메일을 받아옵니다.',
          '3. 택배, 분실 신고, 채팅, 챗봇 상담 정보는 이용자가 앱에서 직접 입력합니다.',
          '4. 푸시 토큰과 기기 OS는 이용자가 알림을 허용하면 앱이 자동으로 수집합니다.',
          '5. 택배기사 이름과 택배사는 관리자가 QR 코드를 발급할 때 입력합니다.',
          '6. 카메라는 송장·QR 코드 스캔에만 쓰며, 촬영한 영상이나 사진은 저장하거나 서버로 보내지 않습니다.',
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
          '1. 회원 탈퇴 등으로 보유 기간이 끝나면 지체 없이 파기합니다. 채팅 기록은 위 "채팅" 항목의 보유 기간을 따릅니다.',
          '2. 전자적 파일 형태의 정보는 복구할 수 없는 방법으로 삭제합니다.',
        ],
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
