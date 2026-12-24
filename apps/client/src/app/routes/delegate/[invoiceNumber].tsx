import { useLocalSearchParams } from 'expo-router';

import { DelegateParcelPage } from '@/pages/delegate-parcel';

/** `/delegate/<운송장 번호>` — 경로 파라미터만 꺼내 페이지에 넘긴다. */
export default function DelegateParcelRoute() {
  const { invoiceNumber } = useLocalSearchParams<{ invoiceNumber: string }>();

  return <DelegateParcelPage invoiceNumber={invoiceNumber ?? ''} />;
}
