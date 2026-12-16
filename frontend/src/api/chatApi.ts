import type { ChatResponse, ChatTurn, Point } from '../types';
import { hasKeys, request } from './client';

export const chatApi = {
  send: (messages: ChatTurn[], origin: Point | undefined) =>
    request<ChatResponse>('/chat', hasKeys('mode', 'reply', 'facilities'), {
      body: { messages, origin },
      timeoutMs: 75_000,
    }),
};
