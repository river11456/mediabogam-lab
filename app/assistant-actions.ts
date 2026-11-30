import { AI_BTNS, WORK_STAGES, type AiKind } from '@/lib/domain';
import { route, suggestionsFor, type AssistAction, type AssistReply } from '@/lib/assistant';
import { initDb, persistSoon } from '@/lib/db';
import { addHistory, getContent } from '@/lib/repo';
import { currentUser } from '@/lib/session';
import { bump } from '@/lib/store';
import { runAI, runClientAI } from './actions';

export async function assistantHello(path: string): Promise<{ user: string; suggestions: string[] }> {
  await initDb();
  return { user: await currentUser(), suggestions: suggestionsFor(path) };
}

export async function askAssistant(text: string, path: string): Promise<AssistReply> {
  try {
    await initDb();
    return route(text.slice(0, 300), { user: await currentUser(), path });
  } catch (e) {
    return { text: e instanceof Error ? e.message : '답을 만들다 오류가 났어요.' };
  }
}

/** 사람이 "실행"을 누른 뒤에만 불려요. 초안 만들기만 하고, 승인·판정은 하지 않아요. */
export async function runAssistantAction(action: AssistAction, path: string): Promise<AssistReply> {
  const user = await currentUser();
  const sug = () => suggestionsFor(path);
  if (action.type === 'client-ai') {
    const r = await runClientAI(action.id, action.kind);
    return { text: r.ok ? `${r.msg ?? '만들었어요'}. ${action.kind === 'interview' ? '요약을 읽어 보고 인터뷰 완료를 눌러 주세요.' : '시안을 보고 톤 · 비주얼 가이드를 확정해 주세요.'}` : r.error, suggestions: sug() };
  }
  const c = getContent(action.id);
  if (!c) return { text: '콘텐츠를 찾을 수 없어요.' };
  const names = WORK_STAGES.flatMap((s) => AI_BTNS[s]);
  const out: string[] = [], okNames: string[] = [];
  for (const k of action.kinds as AiKind[]) {
    const r = await runAI(action.id, k);
    const name = names.find((x) => x[0] === k)?.[1] ?? k;
    if (r.ok) { okNames.push(name); out.push(`${name}: ${r.msg ?? '완료'}`); } else out.push(`${name}: 실패 (${r.error})`);
  }
  if (okNames.length) { addHistory(c.id, c.stage, user, `AI 비서에게 요청: ${okNames.join(', ')}`); persistSoon(); bump(); }
  return {
    text: `${out.join(' / ')}. 내용 확인과 판정, 승인은 담당자가 해 주세요.`,
    items: [{ label: `${c.title} 열기`, href: `/content?id=${c.id}` }],
    suggestions: sug(),
  };
}
