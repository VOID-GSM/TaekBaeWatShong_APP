import { Controller } from 'react-hook-form';
import { View } from 'react-native';

import { makeStyles, TextField } from '@/shared/ui';

import type { useEmailLoginForm } from '../model/use-email-login-form';

export interface EmailLoginFormProps {
  form: ReturnType<typeof useEmailLoginForm>;
}

/** 이메일·비밀번호 입력칸. 제출 버튼과 오류 문구는 화면 하단에 둔다. */
export function EmailLoginForm({ form }: EmailLoginFormProps) {
  const styles = useStyles();
  const { control, submit, clearSubmitError } = form;

  return (
    <View style={styles.container}>
      <Controller
        control={control}
        name="email"
        render={({ field, fieldState }) => (
          <TextField
            label="이메일"
            value={field.value}
            onChangeText={(text) => {
              clearSubmitError();
              field.onChange(text);
            }}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            size="l"
            placeholder="example@gsm.hs.kr"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field, fieldState }) => (
          <TextField
            label="비밀번호"
            value={field.value}
            onChangeText={(text) => {
              clearSubmitError();
              field.onChange(text);
            }}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            size="l"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={submit}
          />
        )}
      />
    </View>
  );
}

const useStyles = makeStyles(({ spacing }) => ({
  container: { gap: spacing['2xl'], paddingTop: spacing.sm },
}));
