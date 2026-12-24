import { formatInvoiceNumberInput } from '@taekbae/utils';
import { Controller } from 'react-hook-form';
import { View } from 'react-native';

import { PARCEL_CARRIER_GROUPS } from '@/entities/parcel';
import { Button, Chip, makeStyles, Mascot, TextField, Typography, useTheme } from '@/shared/ui';

import { ALIAS_MAX_LENGTH } from '../model/register-parcel-schema';
import {
  useRegisterParcelForm,
  type UseRegisterParcelFormOptions,
} from '../model/use-register-parcel-form';

export type RegisterParcelFormProps = UseRegisterParcelFormOptions;

/** 운송장 번호 · 택배사 · 상품명 입력과 등록 버튼. 버튼은 화면 맨 아래에 붙는다. */
export function RegisterParcelForm({ onSuccess }: RegisterParcelFormProps) {
  const styles = useStyles();
  const { size } = useTheme();
  const { form, submit, isSubmitting, submitError, registered, clearFeedback } =
    useRegisterParcelForm({
      onSuccess,
    });

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Controller
          control={form.control}
          name="invoiceNumber"
          render={({ field, fieldState }) => (
            <TextField
              label="운송장 번호"
              required
              value={field.value}
              onChangeText={(text) => {
                clearFeedback();
                field.onChange(formatInvoiceNumberInput(text));
              }}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              size="l"
              placeholder="숫자만 입력해 주세요"
              keyboardType="number-pad"
              autoComplete="off"
              returnKeyType="done"
            />
          )}
        />

        <Controller
          control={form.control}
          name="deliveryCompany"
          render={({ field, fieldState }) => (
            <View style={styles.field}>
              <Typography
                variant="bodyMStrong"
                color="textSecondary"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                택배사 *
              </Typography>
              <View
                style={styles.chips}
                accessibilityRole="radiogroup"
                accessibilityLabel="택배사, 필수"
              >
                {PARCEL_CARRIER_GROUPS.map((group) => (
                  <View key={group.join()} style={styles.chipRow}>
                    {group.map((carrier) => (
                      <Chip
                        key={carrier}
                        label={carrier}
                        selected={field.value === carrier}
                        style={styles.carrier}
                        onPress={() => {
                          clearFeedback();
                          field.onChange(carrier);
                        }}
                      />
                    ))}
                  </View>
                ))}
              </View>
              {fieldState.error?.message !== undefined && (
                <Typography variant="bodyMStrong" color="textDanger" accessibilityRole="alert">
                  {fieldState.error.message}
                </Typography>
              )}
            </View>
          )}
        />

        <Controller
          control={form.control}
          name="alias"
          render={({ field, fieldState }) => (
            <TextField
              label="상품명 (선택)"
              value={field.value}
              onChangeText={(text) => {
                clearFeedback();
                field.onChange(text);
              }}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              size="l"
              placeholder="예) 겨울 패딩"
              maxLength={ALIAS_MAX_LENGTH}
              returnKeyType="done"
              onSubmitEditing={submit}
            />
          )}
        />
      </View>

      <View style={styles.spacer} />

      {submitError !== null && (
        <Typography
          variant="bodyMStrong"
          color="textDanger"
          align="center"
          accessibilityRole="alert"
        >
          {submitError}
        </Typography>
      )}
      {/* 시안에 등록 완료 화면이 없어 버튼 위 문구로 알린다 — 디자이너 확인 필요. */}
      {registered !== null && (
        <View style={styles.done}>
          <Mascot pose="cheer" width={size.mascotDone} />
          <Typography
            variant="bodyMStrong"
            color="textBrandStrong"
            style={styles.doneText}
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
          >
            {registered.alias === undefined
              ? '택배를 등록했어요'
              : `'${registered.alias}' 택배를 등록했어요`}
          </Typography>
        </View>
      )}

      <Button
        variant="brand"
        label="택배 등록하기"
        loading={isSubmitting}
        style={styles.submit}
        onPress={submit}
      />
    </View>
  );
}

const useStyles = makeStyles(({ colors, radius, size, spacing }) => ({
  container: { flexGrow: 1, gap: spacing.lg },
  // 흰 화면 위에 입력칸을 바로 놓는다(카드로 한 번 더 감싸지 않는다).
  card: { gap: spacing['3xl'], paddingTop: spacing.sm },
  field: { gap: spacing.sm },
  chips: { gap: spacing.sm },
  // 택배사와 편의점 택배는 줄을 나눈다. 묶음마다 다음 줄에서 시작한다.
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  // 한 줄에 세 칸씩, 남는 두 칸은 줄을 반씩 채워 하나만 떨어져 보이지 않게 한다.
  carrier: {
    flexGrow: 1,
    flexBasis: '30%',
    minHeight: size.touchTarget,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
  spacer: { flexGrow: 1 },
  submit: { height: size.buttonL },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.bgBrandSoft,
  },
  doneText: { flex: 1 },
}));
