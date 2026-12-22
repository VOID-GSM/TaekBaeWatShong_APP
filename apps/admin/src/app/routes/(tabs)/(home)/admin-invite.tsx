import { withInviteIssuerOnly } from '@/features/auth';
import { AdminInvitePage } from '@/pages/admin-invite';

export default withInviteIssuerOnly(AdminInvitePage);
