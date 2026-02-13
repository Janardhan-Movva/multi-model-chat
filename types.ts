export enum Provider {
  OPEN_ROUTER = 'open_router'
}

export interface Model {
  id: string;
  name: string;
  provider: Provider;
  description: string;
  icon: string;
}

export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  modelId?: string;
  reasoning?: string;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: number;
}

export interface AppSettings {
  openRouterKey: string;
  systemPrompt: string;
  temperature: number;
}