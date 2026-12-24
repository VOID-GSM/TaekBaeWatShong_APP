import { ActivityIndicator, KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ParcelInfoCard, useMyParcel } from '@/entities/parcel';
import { DelegateCandidateSearch, useDelegateParcel } from '@/features/delegate-parcel';
import { useGoBack } from '@/shared/hooks';
import {
  Button,
  Card,
  EmptyState,
  makeStyles,
  ScreenHeader,
  Typography,
  useTheme,
} from '@/shared/ui';

export interface DelegateParcelPageProps {
  invoiceNumber: string;
}

/** 대리 수령인 지정·변경·해제 — 홈 택배 카드에서 들어온다. 시안 없음 — 디자인 미대조. */
export function DelegateParcelPage({ invoiceNumber }: DelegateParcelPageProps) {
  const styles = useStyles();
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const goBack = useGoBack();
  const { parcel, isPending, error, refetch } = useMyParcel(invoiceNumber);
  const delegate = useDelegateParcel({ onAssigned: goBack });
  const isBusy = delegate.isAssigning || delegate.isRevoking;

  const renderBody = () => {
    if (parcel === undefined && error === null && isPending) {
      return (
        <View style={styles.center}>
          <ActivityIndicator
            color={colors.textBrand}
            accessibilityLabel="택배 정보를 불러오는 중"
          />
        </View>
      );
    }

    if (parcel === undefined) {
      return (
        <EmptyState
          style={styles.center}
          pose="sit"
          alert
          title={error !== null ? '택배 정보를 불러오지 못했어요.' : '택배를 찾을 수 없어요.'}
          description={error?.message}
          action={
            <Button
              label={error !== null ? '다시 시도' : '돌아가기'}
              variant="outline"
              size="m"
              onPress={error !== null ? refetch : goBack}
            />
          }
        />
      );
    }

    // 화면을 보는 동안 수령됐을 수 있다. 서버도 수령한 택배는 409 로 막는다.
    if (parcel.status === 'CLAIMED') {
      return (
        <EmptyState
          style={styles.center}
          title="이미 수령한 택배예요."
          action={<Button label="돌아가기" variant="outline" size="m" onPress={goBack} />}
        />
      );
    }

    const { id, delegateName } = parcel;
    return (
      // Android 도 edge-to-edge 가 강제라 adjustResize 로 창이 줄지 않는다 — 두 플랫폼 모두 padding.
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, spacing.lg) },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <ParcelInfoCard
            label="부탁할 택배"
            alias={parcel.alias}
            deliveryCompany={parcel.deliveryCompany}
            invoiceNumber={parcel.invoiceNumber}
          />
          <Typography color="textSecondary">
            대리 수령인은 택배 하나에 한 명이고, 자기 수령 QR을 택배함 키오스크에 보여 주면 이
            택배를 가져갈 수 있어요. 지정해도 내가 직접 가져갈 수 있어요.
          </Typography>

          {delegateName != null && (
            <Card style={styles.current}>
              <View style={styles.flex}>
                <Typography variant="caption" color="textSecondary">
                  지금 대리 수령인
                </Typography>
                <Typography variant="sectionTitle" numberOfLines={1}>
                  {delegateName}
                </Typography>
              </View>
              <Button
                label="해제"
                accessibilityLabel={`대리 수령인 ${delegateName} 해제`}
                variant="dangerSoft"
                size="m"
                loading={delegate.isRevoking}
                disabled={isBusy}
                onPress={() => void delegate.revoke(id, delegateName)}
                style={styles.revoke}
              />
            </Card>
          )}

          {delegate.error !== null && (
            <Typography variant="caption" color="textDanger" accessibilityRole="alert">
              {delegate.error}
            </Typography>
          )}

          <DelegateCandidateSearch
            disabled={isBusy}
            onSelect={(candidate) => void delegate.assign(id, candidate)}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    );
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScreenHeader title="대리 수령인" onBack={goBack} />
      {renderBody()}
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors, spacing }) => ({
  screen: { flex: 1, backgroundColor: colors.bgApp },
  flex: { flex: 1 },
  content: { gap: spacing.lg, paddingTop: spacing.md, paddingHorizontal: spacing.xl },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  current: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  revoke: { alignSelf: 'center' },
}));
