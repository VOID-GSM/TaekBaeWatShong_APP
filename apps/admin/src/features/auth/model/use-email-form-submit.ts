import { useEffect, useRef, useState } from 'react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

export interface EmailFormSubmit {
  submit: () => void;
  isSubmitting: boolean;
  /** 제출 실패 문구. 다시 제출하면 지운다. */
  error: string | null;
}

/**
 * 폼 검증 → 요청 → 실패 문구를 묶는다. 이메일 로그인·가입 화면이 함께 쓴다.
 * 성공하면 가드가 화면을 바꿔 이 훅이 사라지므로, 사라진 뒤에는 상태를 바꾸지 않는다.
 */
export function useEmailFormSubmit<T extends FieldValues>(
  form: UseFormReturn<T>,
  request: (values: T) => Promise<void>,
  toMessage: (error: unknown) => string,
): EmailFormSubmit {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 같은 프레임에 두 번 눌려도 한 번만 보낸다(상태 값은 다음 렌더에야 바뀐다).
  const inFlightRef = useRef(false);
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const submit = () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    void form
      .handleSubmit(async (values) => {
        setIsSubmitting(true);
        setError(null);
        try {
          await request(values);
        } catch (cause) {
          if (isMountedRef.current) setError(toMessage(cause));
        } finally {
          if (isMountedRef.current) setIsSubmitting(false);
        }
      })()
      .finally(() => {
        inFlightRef.current = false;
      });
  };

  return { submit, isSubmitting, error };
}
