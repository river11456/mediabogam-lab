import { mockProvider } from './mock';
import type { AIProvider } from './types';

/* 실제 AI 연결 자리.
   .env.local 에 AI_PROVIDER=anthropic 과 ANTHROPIC_API_KEY 를 넣으면 여기서 실제 모델로 바뀌어요.
   지금은 실제 모델 구현이 비어 있어서, 설정해도 안내 메시지와 함께 더미로 돌아가요. */

function realProviderOrNull(): AIProvider | null {
  const kind = process.env.AI_PROVIDER;
  if (kind === 'anthropic' && process.env.ANTHROPIC_API_KEY) {
    // TODO(광진 결정 후): lib/ai/anthropic.ts 에 AIProvider 를 구현하고 여기서 반환
    console.warn('[AI] anthropic 연결은 아직 구현 전이에요. 더미 응답을 씁니다.');
  }
  return null;
}

export function getAI(): AIProvider {
  return realProviderOrNull() ?? mockProvider;
}

export const isMockAI = () => getAI().name === 'mock';
