export const chatbotKeys = {
  all: ['chatbot'] as const,
  activeSession: () => [...chatbotKeys.sessions(), 'active'] as const,
  sessions: () => [...chatbotKeys.all, 'sessions'] as const,
  assignees: (target: string) => [...chatbotKeys.all, 'assignees', target] as const,
  messages: (sessionId: number) => [...chatbotKeys.sessions(), sessionId, 'messages'] as const,
};
