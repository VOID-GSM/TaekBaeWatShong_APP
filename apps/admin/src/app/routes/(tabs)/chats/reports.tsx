import { withStaffOnly } from '@/features/auth';
import { ChatReportsPage } from '@/pages/chat-reports';

export default withStaffOnly(ChatReportsPage);
