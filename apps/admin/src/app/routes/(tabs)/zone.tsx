import { withStaffOnly } from '@/features/auth';
import { ZonePage } from '@/pages/zone';

export default withStaffOnly(ZonePage);
