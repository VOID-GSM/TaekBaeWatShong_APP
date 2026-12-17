import { useRouter } from 'expo-router';

import { ChatbotPage } from '@/pages/chatbot';

export default function ChatbotRoute() {
  const router = useRouter();

  return (
    <ChatbotPage
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/chat'))}
      // 연결된 채팅방으로 바꿔 열어, 뒤로 가면 상담이 아니라 채팅 목록으로 돌아가게 한다.
      onOpenRoom={(roomId) =>
        router.replace({ pathname: '/chat/[roomId]', params: { roomId: String(roomId) } })
      }
    />
  );
}
