import { type ChatbotHandoffTarget, chatbotHandoffTargetSchema } from '@taekbae/types';

/** 챗봇의 화면 이름 */
export const CHATBOT_NAME = '택배왔숑 챗봇';

/** 상담 첫 인사. 서버는 인사말을 저장하지 않고 앱이 고정 문구로 보여 준다(SERVER#75). */
export const CHATBOT_GREETING =
  '안녕하세요! 택배·분실 문의를 도와드릴게요.\n궁금한 점을 적어 주세요. 해결이 어려우면 담당자와 바로 연결해 드려요.';

/** 학생 입력은 그대로 외부 AI 서비스로 전송된다(SERVER#75 개인정보 항목). */
export const CHATBOT_PRIVACY_NOTICE =
  '입력한 내용은 외부 AI 서비스로 전송돼요. 이름·학번·연락처 같은 개인정보는 적지 마세요.';

export interface HandoffTargetOption {
  value: ChatbotHandoffTarget;
  label: string;
  description: string;
}

/** 담당자 연결 대상. 순서대로 화면에 보인다. */
export const HANDOFF_TARGET_OPTIONS: readonly HandoffTargetOption[] = [
  {
    value: 'STUDENT_AFFAIRS',
    label: '학생생활안전부',
    description: '택배 분실·방치, 보관 문의',
  },
  { value: 'STUDENT_COUNCIL', label: '학생회', description: '이야기할 학생회 학생을 골라요' },
  { value: 'VOID_TEAM', label: 'VOID', description: '앱 오류·서비스 문의' },
];

/** 연결 대상의 화면 이름. 학생생활안전부는 연결될 선생님이 정해져 있으면 이름까지 보인다. */
export function getHandoffTargetLabel(
  { value, label }: HandoffTargetOption,
  staffName?: string,
): string {
  return value === 'STUDENT_AFFAIRS' && staffName ? `${label} ${staffName} 선생님` : label;
}

/** 서버가 준 문자열 중 알려진 연결 대상만 돌려준다. 모르는 값(서버에 새로 추가)은 undefined. */
export function toHandoffTarget(
  value: string | null | undefined,
): ChatbotHandoffTarget | undefined {
  const parsed = chatbotHandoffTargetSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

/** 챗봇 대화의 말풍선 하나. 시각은 기기 로컬. */
export interface ChatbotMessageView {
  id: number;
  content: string;
  /** 학생이 보낸 질문 */
  isMine: boolean;
  createdAt: Date;
  /** 챗봇이 답하지 못해 고정 문구로 답한 메시지 */
  isFallback: boolean;
  /** 챗봇이 담당자 연결을 권한 메시지에만 있다. */
  handoffSuggestion?: HandoffSuggestionView;
}

export interface HandoffSuggestionView {
  /** 챗봇이 고른 대상. 없으면 학생이 고른다. */
  target?: ChatbotHandoffTarget;
  /** 챗봇이 쓴 상담 요약. 학생이 고친 뒤 연결 요청에 보낸다. */
  summary: string;
}
