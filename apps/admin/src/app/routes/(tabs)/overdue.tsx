import { withStaffOnly } from '@/features/auth';
import { OverduePage } from '@/pages/overdue';

export default withStaffOnly(OverduePage);
