import { Controller } from 'react-hook-form';
import { View } from 'react-native';

import { makeStyles, TextField } from '@/shared/ui';

import type { AdminEmailLoginFormModel } from '../model/use-email-login-form';

export interface AdminEmailLoginFormProps {
  form: AdminEmailLoginFormModel;
}

/** 관리자 이메일·비밀번호 입력칸. 제출 버튼과 실패 문구는 화면이 둔다. */
export function AdminEmailLoginForm({ form }: AdminEmailLoginFormProps) {
  const styles = useStyles();
  const { control, submit, clearSubmitError, isSubmitting } = form;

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
            errorMessage={fieldState.error?.message}
            editable={!isSubmitting}
            placeholder="admin@gsm.hs.kr"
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
            errorMessage={fieldState.error?.message}
            editable={!isSubmitting}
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
  container: { gap: spacing.xl },
}));
