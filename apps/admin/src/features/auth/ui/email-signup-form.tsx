import type { ComponentProps } from 'react';
import { Controller } from 'react-hook-form';
import { View } from 'react-native';

import { makeStyles, TextField } from '@/shared/ui';

import { PASSWORD_MIN_LENGTH } from '../model/email-auth-schema';
import type { AdminEmailSignUpFormModel } from '../model/use-email-signup-form';

export interface AdminEmailSignUpFormProps {
  form: AdminEmailSignUpFormModel;
}

type TextFieldName = 'name' | 'email' | 'password' | 'passwordConfirm';

/** 초대 코드 → 이름 → 이메일 → 비밀번호 → 비밀번호 확인 입력칸. 제출 버튼과 실패 문구는 화면이 둔다. */
export function AdminEmailSignUpForm({ form }: AdminEmailSignUpFormProps) {
  const styles = useStyles();
  const { control, inviteCode, inviteCodeError, submit, clearSubmitError, isSubmitting } = form;

  const renderField = (
    name: TextFieldName,
    props: Omit<ComponentProps<typeof TextField>, 'value' | 'onChangeText' | 'onBlur'>,
  ) => (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <TextField
          {...props}
          value={field.value}
          onChangeText={(text) => {
            clearSubmitError();
            field.onChange(text);
          }}
          onBlur={field.onBlur}
          errorMessage={fieldState.error?.message}
          editable={!isSubmitting}
        />
      )}
    />
  );

  return (
    <View style={styles.container}>
      <TextField
        label="초대 코드"
        placeholder="XXXX-XXXX"
        value={inviteCode.code}
        onChangeText={inviteCode.onChangeText}
        onSelectionChange={inviteCode.onSelectionChange}
        errorMessage={inviteCodeError ?? undefined}
        editable={!isSubmitting}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        returnKeyType="next"
      />
      {renderField('name', {
        label: '이름',
        placeholder: '홍길동',
        autoCapitalize: 'words',
        autoComplete: 'name',
        textContentType: 'name',
        returnKeyType: 'next',
      })}
      {renderField('email', {
        label: '이메일',
        placeholder: 'admin@gsm.hs.kr',
        keyboardType: 'email-address',
        autoCapitalize: 'none',
        autoCorrect: false,
        autoComplete: 'email',
        textContentType: 'emailAddress',
        returnKeyType: 'next',
      })}
      {renderField('password', {
        label: '비밀번호',
        placeholder: `${PASSWORD_MIN_LENGTH}자 이상`,
        secureTextEntry: true,
        autoCapitalize: 'none',
        autoCorrect: false,
        autoComplete: 'new-password',
        textContentType: 'newPassword',
        returnKeyType: 'next',
      })}
      {renderField('passwordConfirm', {
        label: '비밀번호 확인',
        secureTextEntry: true,
        autoCapitalize: 'none',
        autoCorrect: false,
        autoComplete: 'new-password',
        textContentType: 'newPassword',
        returnKeyType: 'done',
        onSubmitEditing: submit,
      })}
    </View>
  );
}

const useStyles = makeStyles(({ spacing }) => ({
  container: { gap: spacing.xl },
}));
