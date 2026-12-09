import { StaffOnly } from '@/features/auth';
import { ZonePage } from '@/pages/zone';

export default function ZoneRoute() {
  return (
    <StaffOnly>
      <ZonePage />
    </StaffOnly>
  );
}
