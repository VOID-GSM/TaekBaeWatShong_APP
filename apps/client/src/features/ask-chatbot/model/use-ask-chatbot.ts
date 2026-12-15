import {
  API_TIMEOUT_CODE,
  ApiError,
  chatbotKeys,
  useSendChatbotMessageMutation,
} from '@taekbae/api';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

/** 409(이전 질문에 답변하는 중) 뒤 대화를 다시 받을 때까지 기다리는 시간(ms). 그사이 서버가 답을 저장한다. */
export const IN_PROGRESS_REFETCH_DELAY = 3_000;

const TIMEOUT_MESSAGE = '답변이 늦어지고 있어요. 잠시 뒤 대화를 다시 확인해 주세요.';

export interface UseAskChatbotOptions {
  /** 질문할 상담 id. 진행 중인 상담이 없으면 새로 만들어 돌려준다. */
  ensureSession: () => Promise<number>;
}

export interface AskChatbot {
  /** 질문을 보내고 답변이 대화에 붙을 때까지 기다린다. 실패하면 던진다 — 입력창이 글을 되돌린다. */
  ask: (content: string) => Promise<void>;
  /** 답변을 기다리는 질문. 대화 끝에 내 말풍선 + "답변 준비 중"으로 보여 준다. */
  pendingQuestion: string | null;
  /** 마지막 전송 실패 문구 */
  error: string | null;
  /** 새 상담을 시작할 때 지난 실패 문구를 지운다. */
  clearError: () => void;
}

function toErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return error instanceof Error ? error.message : '';
  // 서버 문구가 없는 타임아웃은 질문이 처리 중일 수 있어 다시 확인하라고 안내한다.
  if (error.status === undefined && error.code === API_TIMEOUT_CODE) return TIMEOUT_MESSAGE;
  return error.message;
}

/**
 * 챗봇에게 질문한다. 답변은 최대 약 25초 걸리는 동기 응답이라, 그동안 질문을 대화 끝에 미리 보여 준다.
 * 학생 한 명당 처리 중인 질문은 하나뿐이라(서버 409) 답변을 받기 전에는 다음 질문을 보내지 않는다.
 */
export function useAskChatbot({ ensureSession }: UseAskChatbotOptions): AskChatbot {
  const queryClient = useQueryClient();
  const { mutateAsync: send } = useSendChatbotMessageMutation();
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const ask = useCallback(
    async (content: string) => {
      if (inFlightRef.current) throw new ApiError('이전 질문에 답변하는 중이에요.');
      inFlightRef.current = true;
      setError(null);
      setPendingQuestion(content);
      let sessionId: number | undefined;
      try {
        sessionId = await ensureSession();
        await send({ sessionId, content });
      } catch (cause) {
        setError(toErrorMessage(cause));
        // 다른 기기·이전 요청의 답변이 곧 저장되므로 잠시 뒤 대화를 다시 받는다.
        if (cause instanceof ApiError && cause.status === 409 && sessionId !== undefined) {
          const key = chatbotKeys.messages(sessionId);
          if (timerRef.current) clearTimeout(timerRef.current);
          timerRef.current = setTimeout(() => {
            void queryClient.invalidateQueries({ queryKey: key, exact: true });
          }, IN_PROGRESS_REFETCH_DELAY);
        }
        throw cause;
      } finally {
        inFlightRef.current = false;
        setPendingQuestion(null);
      }
    },
    [ensureSession, send, queryClient],
  );

  const clearError = useCallback(() => setError(null), []);

  return { ask, pendingQuestion, error, clearError };
}
