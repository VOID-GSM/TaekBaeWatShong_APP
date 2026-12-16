import { chatbotQueries, useHandoffChatbotMutation } from '@taekbae/api';
import type { ChatbotAssigneeList, ChatbotHandoffTarget } from '@taekbae/types';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import type { HandoffSuggestionView } from '@/entities/chatbot';

export interface UseHandoffChatbotOptions {
  /** 연결할 상담 id. 진행 중인 상담이 없으면 새로 만들어 돌려준다(질문 전에도 연결할 수 있다). */
  ensureSession: () => Promise<number>;
  /** 연결된 1:1 채팅방을 연다. */
  onConnected: (roomId: number) => void;
}

export interface CouncilPicker {
  assignees: ChatbotAssigneeList['assignees'];
  isLoading: boolean;
  error: string | null;
  retry: () => void;
  selectedId: number | undefined;
  select: (assigneeId: number) => void;
}

export interface HandoffChatbot {
  isOpen: boolean;
  /** 시트를 연다. 챗봇 권유가 있으면 대상·요약을 미리 채운다. */
  open: (defaults?: HandoffSuggestionView) => void;
  close: () => void;
  target: ChatbotHandoffTarget | undefined;
  setTarget: (target: ChatbotHandoffTarget) => void;
  /** 학생생활안전부에 연결하면 만날 선생님 이름. 여러 명이거나 목록을 받지 못했으면 없다(서버가 고른다). */
  staffName: string | undefined;
  /** 학생회를 골랐을 때만 있다. 여러 명일 수 있어 학생이 직접 고른다(한 명뿐이면 그 사람). */
  council: CouncilPicker | undefined;
  /** 대상(학생회면 사람까지)을 골라 연결할 수 있는지 */
  canSubmit: boolean;
  /** 담당자에게 첫 메시지로 보낼 상담 요약. 학생이 고칠 수 있다. */
  summary: string;
  setSummary: (summary: string) => void;
  /** 대상을 고르지 않았거나 연결 중이면 무시한다. */
  submit: () => Promise<void>;
  isSubmitting: boolean;
  error: string | null;
}

/** 챗봇 상담을 학생부·학생회·VOID 담당자와의 1:1 채팅으로 연결한다. */
export function useHandoffChatbot({
  ensureSession,
  onConnected,
}: UseHandoffChatbotOptions): HandoffChatbot {
  const { mutateAsync: handoff, isPending } = useHandoffChatbotMutation();
  const [isOpen, setOpen] = useState(false);
  const [target, setTarget] = useState<ChatbotHandoffTarget | undefined>(undefined);
  const [summary, setSummary] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isEnsuring, setEnsuring] = useState(false);
  const [pickedId, setPickedId] = useState<number | undefined>(undefined);
  const isSubmitting = isPending || isEnsuring;

  const isCouncil = target === 'STUDENT_COUNCIL';
  const councilQuery = useQuery({
    ...chatbotQueries.assignees('STUDENT_COUNCIL'),
    enabled: isOpen && isCouncil,
  });
  const assignees = councilQuery.data?.assignees ?? [];
  // 다시 받은 목록에서 빠진 사람은 고르지 않은 것으로 본다.
  const selectedId =
    assignees.length === 1 ? assignees[0]?.id : assignees.find(({ id }) => id === pickedId)?.id;

  // 고르기 전에도 이름이 보이도록 시트를 열면 바로 받는다. 한 명일 때만 이름을 보이고 그 사람을 지정해,
  // 화면의 이름과 실제 상대가 달라지지 않게 한다.
  const staffQuery = useQuery({
    ...chatbotQueries.assignees('STUDENT_AFFAIRS'),
    enabled: isOpen,
  });
  const staffAssignees = staffQuery.data?.assignees ?? [];
  const onlyStaff = staffAssignees.length === 1 ? staffAssignees[0] : undefined;

  const assigneeId = isCouncil
    ? selectedId
    : target === 'STUDENT_AFFAIRS'
      ? onlyStaff?.id
      : undefined;
  const canSubmit = target !== undefined && (!isCouncil || assigneeId !== undefined);
  const { refetch: refetchCouncil } = councilQuery;
  const { refetch: refetchStaff } = staffQuery;

  const open = useCallback((defaults?: HandoffSuggestionView) => {
    setTarget(defaults?.target);
    setSummary(defaults?.summary ?? '');
    setPickedId(undefined);
    setError(null);
    setOpen(true);
  }, []);

  const close = useCallback(() => {
    // 연결 요청 중에는 닫지 않는다 — 결과(채팅방 이동)를 놓치지 않게.
    if (!isSubmitting) setOpen(false);
  }, [isSubmitting]);

  const submit = useCallback(async () => {
    if (target === undefined || !canSubmit || isSubmitting) return;
    setError(null);
    try {
      setEnsuring(true);
      const sessionId = await ensureSession();
      setEnsuring(false);
      const { room } = await handoff({ sessionId, target, assigneeId, summary });
      setOpen(false);
      onConnected(room.id);
    } catch (cause) {
      // 담당자 없음(409)·학생회 연결 불가(403) 등은 서버 문구를 그대로 보이고 다른 대상을 고르게 한다.
      // 지정한 담당자가 그사이 빠졌을 수 있어 목록도 다시 받는다.
      if (assigneeId !== undefined) void (isCouncil ? refetchCouncil() : refetchStaff());
      setError(cause instanceof Error ? cause.message : '연결하지 못했어요.');
    } finally {
      setEnsuring(false);
    }
  }, [
    target,
    canSubmit,
    isSubmitting,
    ensureSession,
    handoff,
    assigneeId,
    isCouncil,
    summary,
    onConnected,
    refetchCouncil,
    refetchStaff,
  ]);

  return {
    isOpen,
    open,
    close,
    target,
    setTarget,
    staffName: onlyStaff?.name,
    council: isCouncil
      ? {
          assignees,
          isLoading: councilQuery.isFetching && councilQuery.data === undefined,
          error: councilQuery.data === undefined ? (councilQuery.error?.message ?? null) : null,
          retry: () => void refetchCouncil(),
          selectedId,
          select: setPickedId,
        }
      : undefined,
    canSubmit,
    summary,
    setSummary,
    submit,
    isSubmitting,
    error,
  };
}
