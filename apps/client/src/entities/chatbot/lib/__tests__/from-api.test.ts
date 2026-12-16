import type { ChatbotMessage } from '@taekbae/types';

import { findHandoffDefaults, findLatestHandoffSuggestion, toChatbotMessages } from '../from-api';

const question: ChatbotMessage = {
  id: 1,
  role: 'USER',
  content: '제 택배 도착했나요?',
  createdAt: '2026-12-15T10:00:00',
};
const suggestion: ChatbotMessage = {
  id: 2,
  role: 'ASSISTANT',
  content: '학생부 선생님께 연결해 드릴까요?',
  handoffSuggestion: { target: 'STUDENT_AFFAIRS', summary: '도착 완료인데 보관 구역에 없음' },
  createdAt: '2026-12-15T10:00:05',
};
const fallback: ChatbotMessage = {
  id: 3,
  role: 'ASSISTANT',
  content: '지금은 답하기 어려워요.',
  fallbackReason: 'TIMEOUT',
  handoffSuggestion: { target: null, summary: null },
  createdAt: '2026-12-15T10:01:00',
};

describe('toChatbotMessages', () => {
  it('학생 질문은 내 말풍선, 챗봇 답변은 상대 말풍선으로 바꾸고 시각은 로컬로 읽는다', () => {
    const [mine, reply] = toChatbotMessages([question, suggestion]);
    expect(mine).toMatchObject({ id: 1, isMine: true, isFallback: false });
    expect(mine?.handoffSuggestion).toBeUndefined();
    expect(mine?.createdAt).toEqual(new Date(2026, 11, 15, 10, 0, 0));
    expect(reply).toMatchObject({
      isMine: false,
      handoffSuggestion: { target: 'STUDENT_AFFAIRS', summary: '도착 완료인데 보관 구역에 없음' },
    });
  });

  it('대체 답변은 표시하고, 모르는 연결 대상은 버린다', () => {
    const [view] = toChatbotMessages([
      { ...fallback, handoffSuggestion: { target: 'UNKNOWN', summary: null } },
    ]);
    expect(view).toMatchObject({ isFallback: true, handoffSuggestion: { summary: '' } });
    expect(view?.handoffSuggestion?.target).toBeUndefined();
  });
});

describe('findLatestHandoffSuggestion', () => {
  it('마지막 메시지가 연결 권유일 때만 돌려준다', () => {
    expect(findLatestHandoffSuggestion(toChatbotMessages([question, suggestion]))).toBeDefined();
    expect(
      findLatestHandoffSuggestion(toChatbotMessages([suggestion, { ...question, id: 4 }])),
    ).toBeUndefined();
  });
});

describe('findHandoffDefaults', () => {
  it('요약이 있는 가장 최근 권유를 기본값으로 쓴다', () => {
    expect(findHandoffDefaults(toChatbotMessages([question, suggestion, fallback]))).toEqual({
      target: 'STUDENT_AFFAIRS',
      summary: '도착 완료인데 보관 구역에 없음',
    });
    expect(findHandoffDefaults(toChatbotMessages([question]))).toEqual({
      target: undefined,
      summary: '',
    });
  });
});
