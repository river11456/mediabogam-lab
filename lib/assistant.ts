import {
  addDays, AI_BTNS, checksDone, dday, mmdd, period, renewState, roundLeft, SM, stageLabel, targetLabel, todayKST, WORK_STAGES,
  type AiKind, type Content, type Project, type WorkStage,
} from './domain';
import { getClient, getContent, getProject, listClients, listContents, listEvents, listProjects } from './repo';

/* AI 비서의 두뇌.
   - "도구"(아래 함수들)는 실제 DB를 읽기 때문에 답이 정확해요.
   - 무엇을 물었는지 알아듣는 부분(route)은 지금 낱말 맞추기예요.
     실제 모델을 연결하면 route 만 모델의 도구 선택으로 바꾸고, 도구는 그대로 써요.
   - 비서는 읽기와 초안 만들기까지만 해요. 승인 · 단계 넘기기 · 삭제는 하지 않아요. */

export type AssistAction =
  | { type: 'content-ai'; id: string; kinds: AiKind[] }
  | { type: 'client-ai'; id: string; kind: 'interview' | 'design' };
export interface AssistItem { label: string; sub?: string; href?: string; tone?: 'hot' | 'ok' }
export interface AssistReply {
  text: string;
  items?: AssistItem[];
  /** 실행 전에 사람에게 한 번 확인받는 일 */
  confirm?: { label: string; action: AssistAction };
  suggestions?: string[];
}
export interface AssistCtx { user: string; path: string }

const where = (path: string) => {
  const m = path.match(/^\/(content|project|client)\/?\?(?:.*&)?id=([^&]+)/);
  return m ? { kind: (m[1] + 's') as 'contents' | 'projects' | 'clients', id: decodeURIComponent(m[2]) } : null;
};
const live = () => { const ps = listProjects(); return listContents().filter((c) => !c.archived && ps.some((p) => p.id === c.projectId)); };
const ready = (c: Content) => { const [a, b] = checksDone(c); return a === b; };
const cItem = (c: Content, today: string, withWho = false): AssistItem => ({
  label: c.title, href: `/content?id=${c.id}`, tone: c.rework || c.due < today ? 'hot' : undefined,
  sub: [SM[c.stage].name, getProject(c.projectId)?.name, withWho ? c.assignee : '', c.rework ? '수정 요청' : '', c.due === today ? '오늘 마감' : dday(c.due, today)].filter(Boolean).join(' · '),
});

/* ---------- 도구: 조회 ---------- */
export function briefing(user: string, today = todayKST()) {
  const active = live().filter((c) => c.stage !== 'done');
  const mine = active.filter((c) => c.assignee === user);
  const late = mine.filter((c) => c.due <= today), rework = mine.filter((c) => c.rework), wait = mine.filter(ready);
  const evs = listEvents().filter((e) => e.date <= today && (e.endDate || e.date) >= today && (!e.who.length || e.who.includes(user)));
  const renew = listClients().filter((cl) => renewState(cl.onboard.interviewAt, today).state === 'due' || renewState(cl.onboard.designAt, today).state === 'due');
  const first = rework[0] ?? late[0] ?? wait[0] ?? [...mine].sort((a, b) => a.due.localeCompare(b.due))[0];
  const parts = [
    `오늘 일정 ${evs.length}건`, `내 담당 ${mine.length}편`,
    late.length ? `오늘까지 마감 ${late.length}편` : '', rework.length ? `수정 요청 ${rework.length}편` : '', wait.length ? `승인만 남은 것 ${wait.length}편` : '',
    renew.length ? `인터뷰·설계 갱신 ${renew.length}곳` : '',
  ].filter(Boolean);
  return { mine, late, rework, wait, evs, renew, first, line: parts.join(' · ') };
}

function today_(ctx: AssistCtx): AssistReply {
  const t = todayKST(), b = briefing(ctx.user, t);
  const items: AssistItem[] = [
    ...b.evs.map((e) => ({ label: e.title, sub: `오늘 일정${e.start ? ' · ' + e.start : ''}`, href: `/calendar?d=${e.date}` })),
    ...[...new Set([...b.rework, ...b.late, ...b.wait, ...b.mine])].slice(0, 6).map((c) => cItem(c, t)),
    ...b.renew.map((cl) => ({ label: cl.name, sub: '인터뷰 · 설계 갱신 필요', href: `/client?id=${cl.id}`, tone: 'hot' as const })),
  ];
  const lead = b.first ? `먼저 “${b.first.title}”부터 보시면 돼요 (${b.rework.includes(b.first) ? '수정 요청 받음' : b.late.includes(b.first) ? '마감 임박' : b.wait.includes(b.first) ? '승인만 남음' : '마감이 가장 가까움'}).` : '급한 콘텐츠는 없어요.';
  return { text: `${ctx.user}님, ${b.line}. ${lead}`, items };
}

function findProject(text: string, ctx: AssistCtx): Project | undefined {
  const w = where(ctx.path), ps = listProjects(), n = text.replace(/\s/g, '');
  const byName = ps.filter((p) => n.includes(p.name.replace(/\s/g, ''))).sort((a, b) => b.name.length - a.name.length)[0];
  if (byName) return byName;
  if (w?.kind === 'projects') return getProject(w.id) ?? undefined;
  if (w?.kind === 'contents') { const c = getContent(w.id); return c ? getProject(c.projectId) ?? undefined : undefined; }
  // 고객 이름만 말하면 그 고객의 가장 최근 회차
  const cl = listClients().find((c) => n.includes(c.short.replace(/\s/g, '')) || n.includes(c.name.replace(/\s/g, '')));
  return cl ? ps.filter((p) => p.clientId === cl.id).sort((a, b) => b.round - a.round)[0] : undefined;
}

function projectStatus(p: Project): AssistReply {
  const t = todayKST(), cs = live().filter((c) => c.projectId === p.id), act = cs.filter((c) => c.stage !== 'done');
  const done = cs.length - act.length, total = Math.max(p.target, cs.length);
  const mix = WORK_STAGES.map((st) => `${SM[st].name} ${cs.filter((c) => c.stage === st).length}`).join(' · ');
  const late = act.filter((c) => c.due < t), rework = act.filter((c) => c.rework), wait = act.filter(ready);
  const stuck = [...new Set([...rework, ...late, ...wait])];
  const notStarted = Math.max(0, p.target - cs.length);
  return {
    text: `${p.name} (${period(p)}, ${roundLeft(p, t).text}) · 목표 ${targetLabel(p)} 중 ${done}/${total}편 완료. 지금 ${mix}.`
      + (notStarted ? ` 아직 주제를 안 잡은 것이 ${notStarted}편이에요.` : '')
      + (stuck.length ? ` 챙길 것: 마감 지남 ${late.length} · 수정 요청 ${rework.length} · 승인 대기 ${wait.length}.` : cs.length ? ' 막힌 곳은 없어요.' : ''),
    items: [{ label: `${p.name} 보드 열기`, href: `/project?id=${p.id}` }, ...stuck.slice(0, 5).map((c) => cItem(c, t, true))],
  };
}

function listReply(title: string, cs: Content[], empty: string): AssistReply {
  const t = todayKST();
  return cs.length ? { text: `${title} ${cs.length}편이에요.`, items: cs.slice(0, 8).map((c) => cItem(c, t, true)) } : { text: empty };
}

function schedule(ctx: AssistCtx): AssistReply {
  const t = todayKST(), end = addDays(t, 7);
  const evs = listEvents().filter((e) => (e.endDate || e.date) >= t && e.date <= end);
  const mine = live().filter((c) => c.stage !== 'done' && c.assignee === ctx.user && c.due >= t && c.due <= end);
  const items: AssistItem[] = [
    ...evs.map((e) => ({ d: e.date < t ? t : e.date, label: e.title, sub: `${mmdd(e.date)}${e.endDate ? '~' + mmdd(e.endDate) : ''}${e.start ? ' ' + e.start : ''} · ${e.kind}`, href: `/calendar?d=${e.date}` })),
    ...mine.map((c) => ({ d: c.due, label: c.title, sub: `${mmdd(c.due)} 게시 예정`, href: `/content?id=${c.id}` })),
  ].sort((a, b) => a.d.localeCompare(b.d)).map(({ d: _d, ...x }) => x);
  return items.length ? { text: `앞으로 7일 동안 일정 ${items.length}건이에요.`, items: items.slice(0, 10) } : { text: '앞으로 7일 동안 잡힌 일정이 없어요.' };
}

function renewals(): AssistReply {
  const t = todayKST(), cls = listClients();
  if (!cls.length) return { text: '등록된 고객이 없어요.' };
  const lab = (at: string) => { const r = renewState(at, t); return r.state === 'none' ? '전' : r.state === 'due' ? '갱신 필요' : `완료 (다음 ${mmdd(r.next)})`; };
  return {
    text: '고객별 인터뷰 · 설계 상태예요. 완료한 날에서 90일이 지나면 갱신 필요로 바뀌어요.',
    items: cls.map((cl) => ({ label: cl.name, sub: `인터뷰 ${lab(cl.onboard.interviewAt)} · 설계 ${lab(cl.onboard.designAt)}`, href: `/client?id=${cl.id}`, tone: [cl.onboard.interviewAt, cl.onboard.designAt].some((a) => renewState(a, t).state === 'due') ? 'hot' as const : undefined })),
  };
}

function nextStep(c: Content): AssistReply {
  if (c.stage === 'done') return { text: `“${c.title}” · 완료된 콘텐츠예요. 성과는 회차 리포트에서 볼 수 있어요.`, items: [{ label: '리포트 열기', href: `/project?id=${c.projectId}&modal=proof` }] };
  const st = c.stage as WorkStage, v = c.checks[st] || {};
  const has: Partial<Record<AiKind, unknown>> = { script: c.script, cue: c.cue, subs: c.subs, rough: c.rough, thumbs: c.thumbs, screen: c.flags, caption: c.caption };
  const todoAI = AI_BTNS[st].filter(([k]) => k !== 'hooks' && k !== 'editall' && !has[k]);
  const todoHuman = SM[st].checks.filter(([k]) => !v[k]);
  const pend = st === 'review' && c.flags ? c.flags.filter((f) => !f.decision).length : 0;
  const lines = [
    `“${c.title}” · 지금 ${stageLabel(st)} 단계예요.`,
    todoAI.length ? `AI 초안이 아직 없는 것: ${todoAI.map((x) => x[1]).join(', ')}.` : 'AI 초안은 다 준비됐어요.',
    pend ? `판정이 남은 표현 ${pend}개가 있어요.` : '',
    todoHuman.length ? `사람이 확인할 것: ${todoHuman.map((x) => `${x[1]}(${x[2]})`).join(', ')}.` : '체크가 끝났어요. 승인하고 다음 단계로 넘기면 돼요.',
    c.rework ? `수정 요청 사유: ${c.rework.reason}` : '',
  ].filter(Boolean);
  return {
    text: lines.join(' '),
    confirm: todoAI.length ? { label: `${todoAI.map((x) => x[1]).join(' + ')} 만들기`, action: { type: 'content-ai', id: c.id, kinds: todoAI.map((x) => x[0]) } } : undefined,
  };
}

/* ---------- 도구: 초안 만들기 (실행은 확인 뒤에) ---------- */
const AI_WORDS: [AiKind, RegExp][] = [
  ['script', /대본|구성안/], ['cue', /큐시트/], ['subs', /자막/], ['rough', /러프/], ['thumbs', /표지|썸네일/], ['caption', /캡션/], ['screen', /스크리닝|의료광고|금지 ?표현|광고 ?체크/],
];
function contentAI(c: Content, text: string): AssistReply | null {
  const asked = AI_WORDS.filter(([, re]) => re.test(text)).map(([k]) => k);
  if (!asked.length) return null;
  if (c.stage === 'done') return { text: '완료된 콘텐츠라 초안을 다시 만들지 않아요.' };
  const allowed = AI_BTNS[c.stage as WorkStage].map((x) => x[0]);
  const ok = asked.filter((k) => allowed.includes(k)), no = asked.filter((k) => !allowed.includes(k));
  const name = (k: AiKind) => WORK_STAGES.flatMap((s) => AI_BTNS[s]).find((x) => x[0] === k)?.[1] ?? k;
  if (!ok.length) return { text: `“${c.title}” · 지금 ${stageLabel(c.stage)} 단계예요. 요청하신 ${no.map(name).join(', ')} 작업은 이 단계 일이 아니에요. 이 단계에서 할 수 있는 것: ${AI_BTNS[c.stage as WorkStage].map((x) => x[1]).join(', ')}.` };
  return {
    text: `“${c.title}”에 다음을 실행할까요? ${ok.map(name).join(', ')}.` + (no.length ? ` (${no.map(name).join(', ')}은 이 단계 일이 아니라 뺐어요.)` : '') + ' 판정과 승인은 사람이 해요.',
    confirm: { label: '실행', action: { type: 'content-ai', id: c.id, kinds: ok } },
  };
}

/* ---------- 무엇을 물었는지 알아듣기 ---------- */
export function suggestionsFor(path: string): string[] {
  const w = where(path);
  if (w?.kind === 'contents') {
    const c = getContent(w.id);
    const mine = c && c.stage !== 'done' ? AI_BTNS[c.stage as WorkStage].filter(([k]) => k !== 'hooks' && k !== 'editall').map((x) => x[1]) : [];
    return ['이 콘텐츠 다음에 뭐 해야 해?', ...(mine.length ? [`${mine.join('하고 ')} 해 줘`] : []), '이 회차 어디까지 왔어?'];
  }
  if (w?.kind === 'projects') return ['이 회차 어디까지 왔어?', '마감 지난 것 보여 줘', '승인 대기 중인 것은?'];
  if (w?.kind === 'clients') return ['녹취 요약해 줘', '설계 시안 만들어 줘', '인터뷰·설계 갱신할 곳은?'];
  return ['오늘 뭐부터 하면 돼?', '이번 주 일정 알려 줘', '마감 지난 것 보여 줘', '승인 대기 중인 것은?'];
}

export function route(raw: string, ctx: AssistCtx): AssistReply {
  const text = raw.trim(), w = where(ctx.path), t = todayKST();
  const cur = w?.kind === 'contents' ? getContent(w.id) : null;
  const done = (r: AssistReply): AssistReply => ({ ...r, suggestions: r.suggestions ?? suggestionsFor(ctx.path) });

  if (/삭제|지워|승인해|승인 ?처리|넘겨|게시 ?완료|판정해/.test(text))
    return done({ text: '승인, 판정, 단계 넘기기, 삭제는 비서가 대신하지 않아요. 해당 화면에서 담당자가 직접 눌러 주세요.', items: cur ? [{ label: cur.title, href: `/content?id=${cur.id}` }] : undefined });

  if (w?.kind === 'clients') {
    const cl = getClient(w.id);
    if (cl && /녹취|인터뷰 ?요약|질문 ?분류/.test(text)) return done(cl.onboard.transcript.trim()
      ? { text: `${cl.name}의 인터뷰 녹취를 요약하고 환자 질문을 분류할까요?`, confirm: { label: '실행', action: { type: 'client-ai', id: cl.id, kind: 'interview' } } }
      : { text: '인터뷰 녹취가 비어 있어요. 왼쪽 칸에 녹취를 붙여 넣은 뒤 다시 말씀해 주세요.' });
    if (cl && /레퍼런스|시안|설계/.test(text) && !/갱신/.test(text)) return done({ text: `${cl.name}의 레퍼런스, 표지, 자막 시안을 만들까요? 톤 · 비주얼 가이드 확정은 사람이 해요.`, confirm: { label: '실행', action: { type: 'client-ai', id: cl.id, kind: 'design' } } });
  }
  if (cur) {
    const r = contentAI(cur, text);
    if (r) return done(r);
    if (/다음|뭐 ?해야|남은|할 ?일|체크/.test(text) && /이 ?콘텐츠|이거|여기|다음/.test(text)) return done(nextStep(cur));
  } else if (AI_WORDS.some(([, re]) => re.test(text)) && /써|만들|해 ?줘|돌려|정리/.test(text)) {
    return done({ text: '어느 콘텐츠인지 알아야 해요. 콘텐츠 화면을 연 상태에서 다시 말씀해 주세요.', items: briefing(ctx.user, t).mine.slice(0, 5).map((c) => cItem(c, t)) });
  }

  const act = () => live().filter((c) => c.stage !== 'done');
  const scope = (cs: Content[]) => { const p = /회차|프로젝트|여기/.test(text) || w?.kind === 'projects' ? findProject(text, ctx) : undefined; return p ? cs.filter((c) => c.projectId === p.id) : cs; };
  if (/갱신|인터뷰|설계/.test(text)) return done(renewals());
  if (/어디까지|진행|현황|상태|몇 ?편/.test(text)) {
    const p = findProject(text, ctx);
    if (p) return done(projectStatus(p));
    const ps = listProjects();
    return done(ps.length ? { text: '어느 회차인지 골라 주세요.', suggestions: ps.slice(0, 4).map((x) => `${x.name} 어디까지 왔어?`) } : { text: '아직 프로젝트가 없어요. 프로젝트를 먼저 만들어 주세요.', items: [{ label: '새 프로젝트', href: '/projects?new=1' }] });
  }
  if (/마감|지난|밀린|늦/.test(text)) return done(listReply('마감이 지났거나 오늘인 콘텐츠', scope(act()).filter((c) => c.due <= t).sort((a, b) => a.due.localeCompare(b.due)), '마감이 지난 콘텐츠가 없어요.'));
  if (/수정 ?요청|반려|돌려보/.test(text)) return done(listReply('수정 요청을 받은 콘텐츠', scope(act()).filter((c) => c.rework), '수정 요청을 받은 콘텐츠가 없어요.'));
  if (/승인/.test(text)) return done(listReply('체크가 끝나 승인만 남은 콘텐츠', scope(act()).filter(ready), '승인 대기 중인 콘텐츠가 없어요.'));
  if (/일정|촬영|이번 ?주|언제/.test(text)) return done(schedule(ctx));
  if (/오늘|뭐부터|할 ?일|브리핑|요약/.test(text)) return done(today_(ctx));
  if (cur && /다음|뭐/.test(text)) return done(nextStep(cur));

  return done({ text: '아직 실제 AI 모델이 연결되지 않아서 정해진 질문만 알아들어요. 아래 질문을 눌러 보세요.' });
}
