import { StaffOnly } from '@/features/auth';
import { ParcelScanPage } from '@/pages/parcel-scan';

export default function ScanRoute() {
  return (
    <StaffOnly>
      <ParcelScanPage />
    </StaffOnly>
  );
}
