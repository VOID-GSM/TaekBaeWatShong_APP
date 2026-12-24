import { EMAIL_VERIFICATION_CODE_LENGTH, type EmailSignUpRole } from '@taekbae/types';
import { Controller, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { USER_ROLE_LABEL } from '@/entities/user';
import { useNow } from '@/shared/hooks';
import { Button, Chip, makeStyles, TextField, Typography } from '@/shared/ui';

import { PASSWORD_MIN_LENGTH, STUDENT_NUMBER_LENGTH } from '../model/email-auth-schema';
import type { EmailSignUpForm as EmailSignUpFormModel } from '../model/use-email-signup-form';

const ROLES: readonly EmailSignUpRole[] = ['STUDENT', 'TEACHER'];

export interface EmailSignUpFormProps {
  form: EmailSignUpFormModel;
}

function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

/** 이메일 인증 → 역할 → 이름 → 학번(학생만) → 비밀번호 순서의 회원가입 입력칸. 가입 버튼은 화면 하단에 둔다. */
export function EmailSignUpForm({ form }: EmailSignUpFormProps) {
  const styles = useStyles();
  const {
    control,
    verification,
    code,
    setCode,
    sendCode,
    confirmCode,
    onEmailChange,
    restartVerification,
    isSendingCode,
    isConfirmingCode,
    verificationError,
  } = form;
  const role = useWatch({ control, name: 'role' });
  const now = useNow(1000, verification.step === 'sent').getTime();

  const isVerified = verification.step === 'verified';
  const isSent = verification.step === 'sent';
  const isCodeExpired = isSent && verification.expiresAt <= now;
  const resendWaitMs = isSent ? verification.resendAvailableAt - now : 0;

  const sendLabel = (() => {
    if (!isSent) return '인증번호 받기';
    if (resendWaitMs > 0) return `다시 받기 (${Math.ceil(resendWaitMs / 1000)}초)`;
    return '인증번호 다시 받기';
  })();

  return (
    <View style={styles.container}>
      <View style={styles.group}>
        <Controller
          control={control}
          name="email"
          render={({ field, fieldState }) => (
            <TextField
              label="이메일"
              required
              value={field.value}
              onChangeText={(text) => {
                onEmailChange(text);
                field.onChange(text);
              }}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              helperText={isVerified ? '이메일 인증을 완료했어요.' : undefined}
              editable={!isVerified}
              size="l"
              placeholder="example@gsm.hs.kr"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
            />
          )}
        />
        {isVerified ? (
          <Button
            label="이메일 다시 인증하기"
            variant="outline"
            size="m"
            onPress={restartVerification}
          />
        ) : (
          <Button
            label={sendLabel}
            variant="outline"
            size="m"
            loading={isSendingCode}
            disabled={resendWaitMs > 0}
            onPress={() => void sendCode()}
          />
        )}

        {isSent && (
          <>
            <TextField
              label="인증번호"
              value={code}
              onChangeText={setCode}
              helperText={
                isCodeExpired
                  ? '인증번호가 만료되었어요. 다시 받아 주세요.'
                  : `메일로 받은 ${EMAIL_VERIFICATION_CODE_LENGTH}자리 숫자를 ${formatRemaining(verification.expiresAt - now)} 안에 입력해 주세요.`
              }
              size="l"
              placeholder={'0'.repeat(EMAIL_VERIFICATION_CODE_LENGTH)}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={EMAIL_VERIFICATION_CODE_LENGTH}
              returnKeyType="done"
              onSubmitEditing={() => void confirmCode()}
            />
            <Button
              label="인증번호 확인"
              variant="dark"
              size="m"
              loading={isConfirmingCode}
              disabled={isCodeExpired || code.length !== EMAIL_VERIFICATION_CODE_LENGTH}
              onPress={() => void confirmCode()}
            />
          </>
        )}

        {verificationError !== null && (
          <Typography variant="bodyMStrong" color="textDanger" accessibilityRole="alert">
            {verificationError}
          </Typography>
        )}
      </View>

      <Controller
        control={control}
        name="role"
        render={({ field, fieldState }) => (
          <View style={styles.group}>
            <Typography
              variant="bodyMStrong"
              color="textSecondary"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
            >
              구분 *
            </Typography>
            <View
              style={styles.roles}
              accessibilityRole="radiogroup"
              accessibilityLabel="구분, 필수"
            >
              {ROLES.map((value) => (
                <Chip
                  key={value}
                  label={USER_ROLE_LABEL[value]}
                  selected={field.value === value}
                  style={styles.role}
                  onPress={() => field.onChange(value)}
                />
              ))}
            </View>
            {fieldState.error !== undefined && (
              <Typography variant="bodyMStrong" color="textDanger" accessibilityRole="alert">
                학생인지 선생님인지 선택해 주세요.
              </Typography>
            )}
          </View>
        )}
      />

      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <TextField
            label="이름"
            required
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            size="l"
            placeholder="홍길동"
            autoComplete="name"
            textContentType="name"
          />
        )}
      />

      {role === 'STUDENT' && (
        <Controller
          control={control}
          name="studentNumber"
          render={({ field, fieldState }) => (
            <TextField
              label="학번"
              required
              value={field.value}
              onChangeText={(text) =>
                field.onChange(text.replace(/\D/g, '').slice(0, STUDENT_NUMBER_LENGTH))
              }
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              size="l"
              placeholder="예) 2101"
              keyboardType="number-pad"
              maxLength={STUDENT_NUMBER_LENGTH}
            />
          )}
        />
      )}

      <Controller
        control={control}
        name="password"
        render={({ field, fieldState }) => (
          <TextField
            label="비밀번호"
            required
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            helperText={`${PASSWORD_MIN_LENGTH}자 이상 입력해 주세요.`}
            size="l"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            textContentType="newPassword"
          />
        )}
      />
      <Controller
        control={control}
        name="passwordConfirm"
        render={({ field, fieldState }) => (
          <TextField
            label="비밀번호 확인"
            required
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            size="l"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            textContentType="newPassword"
          />
        )}
      />
    </View>
  );
}

const useStyles = makeStyles(({ radius, size, spacing }) => ({
  container: { gap: spacing['2xl'], paddingTop: spacing.sm },
  group: { gap: spacing.sm },
  roles: { flexDirection: 'row', gap: spacing.sm },
  role: { flex: 1, minHeight: size.touchTarget, borderRadius: radius.md },
}));
