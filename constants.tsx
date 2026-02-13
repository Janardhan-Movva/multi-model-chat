
import { Model, Provider } from './types';

export const AVAILABLE_MODELS: Model[] = [
  {
    id: 'openai/gpt-oss-120b:free',
    name: 'ChatGPT-oss-120b',
    provider: Provider.OPEN_ROUTER,
    description: 'Fast, reliable and highly capable model from OpenAI.',
    icon: 'fa-robot'
  },
  {
    id: 'meta-llama/llama-3.3-70b-instruct:free',
    name: 'Llama 3.3 70B',
    provider: Provider.OPEN_ROUTER,
    description: 'Highly stable and versatile open weights model from Meta.',
    icon: 'fa-hippo'
  },
  {
    id: 'google/gemma-3-27b-it:free',
    name: 'Gemma 3 27B',
    provider: Provider.OPEN_ROUTER,
    description: 'Google\'s lightweight and efficient open model.',
    icon: 'fa-gem'
  },
  {
    id: 'nvidia/nemotron-3-nano-30b-a3b:free',
    name: 'Nvidia Nemotron 30B',
    provider: Provider.OPEN_ROUTER,
    description: 'NVIDIA\'s optimized version of Llama for high performance.',
    icon: 'fa-microchip'
  },
  {
    id: 'deepseek/deepseek-r1-0528:free',
    name: 'DeepSeek r1 0528',
    provider: Provider.OPEN_ROUTER,
    description: 'High performance, cost-effective reasoning model.',
    icon: 'fa-brain'
  }
];

export const INITIAL_SETTINGS = {
  openRouterKey: '',
  systemPrompt: 'You are a helpful, creative, and clever AI assistant. Provide concise and accurate answers.',
  temperature: 0.7
};
