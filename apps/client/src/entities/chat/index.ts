export { formatChatTime, formatRelativeTime } from './lib/format';
export {
  COUNCIL_ROOM_LABEL,
  isStaffPartner,
  STAFF_NAME,
  toChatMessages,
  toChatRoomSummary,
  toPartnerDisplay,
  VOID_TEAM_NAME,
} from './lib/from-api';
export { type ChatMessageSection, groupMessagesByDate } from './lib/group-by-date';
export { toChatBubbleItems } from './lib/group-messages';
export {
  getActiveChatRoomId,
  useActiveChatRoom,
  useActiveChatRoomStore,
} from './model/active-chat-room';
export type { ChatBubbleItem, ChatBubbleMessage } from './model/chat-message';
export type { ChatRoomSummary, PartnerDisplay } from './model/chat-room';
export { useChatRealtimeConnected } from './model/use-chat-realtime-connected';
export { ChatAvatar, type ChatAvatarProps } from './ui/chat-avatar';
export { ChatBubble, type ChatBubbleProps, type ChatBubbleSender } from './ui/chat-bubble';
export { ChatDateDivider, type ChatDateDividerProps } from './ui/chat-date-divider';
export { ChatListItem, type ChatListItemProps } from './ui/chat-list-item';
