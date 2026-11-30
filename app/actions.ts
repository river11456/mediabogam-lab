/* 화면에서 부르는 모든 "동작". 예전에는 서버에서 돌았고, 지금은 브라우저 안에서 바로 돌아요. */
import { currentUser as me, saveUser } from '@/lib/session';
import { bump } from '@/lib/store';
import { getAI } from '@/lib/ai';
import { getDb, initDb, persistSoon, tx } from '@/lib/db';
import { clearDatabase, seedDatabase } from '@/lib/seed';
import {
  DEFAULT_PLAN, todayKST, type Onboard,
  FORMATS, JOSA, SM, TEAM, CHECKLIST_TOTAL, addDays, emptyData, roundEnd, nextStage, prevStage, stageLabel,
  EVENT_KINDS, type AiKind, type Content, type DateKey, type Metrics,
} from '@/lib/domain';
import { addHistory, getClient, getContent, getProject, insertContent, listContents, listQuestions, saveContent } from '@/lib/repo';

export type Result<T = unknown> = { ok: true; msg?: string; data?: T } | { ok: false; error: string };

const fail = (error: string) => ({ ok: false as const, error });
const refresh = () => { persistSoon(); bump(); };

const rid = (p: string) => p + Math.random().toString(36).slice(2, 10);

function mustContent(id: string): Content {
  const c = getContent(id);
  if (!c) throw new Error('콘텐츠를 찾을 수 없어요');
  return c;
}
type Fail = { ok: false; error: string };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function guard<R extends Result<any>>(fn: () => R | Fail | Promise<R | Fail>): Promise<R | Fail> {
  try {
    await initDb();
    const r = await fn();
    persistSoon();
    return r;
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : '알 수 없는 오류가 났어요' };
  }
}

/* ---------- 사용자 ---------- */
export async function setUser(name: string) {
  if (!TEAM.includes(name)) return;
  saveUser(name);
  refresh();
}

/* ---------- 프로젝트 ---------- */
export async function createProject(input: {
  clientId: string;
  newClient?: { name: string; short: string; plan: string; monthlyFee: number };
  startDate: string;
  endDate?: string;
  /** 숏폼·롱폼 목표 편수. 플랜에서 자동으로 채워지고 고칠 수 있어요 */
  targetShort: number;
  targetLong: number;
}): Promise<Result<{ projectId: string }>> {
  return guard(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)) return fail('시작일을 골라 주세요');
    const endDate = input.endDate && /^\d{4}-\d{2}-\d{2}$/.test(input.endDate) ? input.endDate : roundEnd(input.startDate);
    if (endDate < input.startDate) return fail('종료일이 시작일보다 빨라요');
    const n = (v: number) => Math.min(30, Math.max(0, Math.round(Number(v)) || 0));
    const targetLong = n(input.targetLong), target = n(input.targetShort) + targetLong;
    const db = getDb();
    return tx(db, () => {
      let clientId = input.clientId;
      if (clientId === '__new') {
        const nc = input.newClient;
        if (!nc || !nc.name.trim()) return fail('새 고객 이름을 적어 주세요');
        const short = (nc.short || nc.name).trim();
        clientId = rid('cl_');
        db.prepare('INSERT INTO clients (id,name,short,plan,monthly_fee,created_at) VALUES (?,?,?,?,?,?)')
          .run(clientId, nc.name.trim(), short, nc.plan || DEFAULT_PLAN, Math.max(0, Math.round(nc.monthlyFee) || 0), new Date().toISOString());
      }
      const cl = getClient(clientId);
      if (!cl) return fail('고객을 찾을 수 없어요');
      // 회차는 그 고객의 마지막 회차 다음 번호
      const { r } = db.prepare('SELECT COALESCE(MAX(round), 0) AS r FROM projects WHERE client_id = ?').get(clientId) as { r: number };
      const round = r + 1, name = `${cl.short} ${round}차`, id = `${clientId}-r${round}`;
      db.prepare('INSERT INTO projects (id,client_id,round,start_date,end_date,name,target,target_long,budget,proof_note,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
        .run(id, clientId, round, input.startDate, endDate, name, target, targetLong, cl.monthlyFee, '', new Date().toISOString());
      refresh();
      return { ok: true as const, msg: `${name} 프로젝트를 만들었어요`, data: { projectId: id } };
    });
  });
}

/** 회차 기간 · 목표 편수 고치기 */
export async function updateProject(projectId: string, input: { startDate: string; endDate: string; targetShort: number; targetLong: number }): Promise<Result> {
  return guard(() => {
    if (!getProject(projectId)) return fail('프로젝트를 찾을 수 없어요');
    const ok = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
    if (!ok(input.startDate) || !ok(input.endDate)) return fail('날짜를 다시 골라 주세요');
    if (input.endDate < input.startDate) return fail('종료일이 시작일보다 빨라요');
    const n = (v: number) => Math.min(30, Math.max(0, Math.round(Number(v)) || 0));
    const targetLong = n(input.targetLong);
    getDb().prepare('UPDATE projects SET start_date = ?, end_date = ?, target = ?, target_long = ? WHERE id = ?')
      .run(input.startDate, input.endDate, n(input.targetShort) + targetLong, targetLong, projectId);
    refresh();
    return { ok: true, msg: '기간을 고쳤어요' };
  });
}

export async function deleteProject(projectId: string): Promise<Result> {
  return guard(() => {
    const p = getProject(projectId);
    if (!p) return fail('프로젝트를 찾을 수 없어요');
    getDb().prepare('DELETE FROM projects WHERE id = ?').run(projectId);
    refresh();
    return { ok: true, msg: `${p.name} 프로젝트를 삭제했어요` };
  });
}

/* ---------- 콘텐츠 기본 정보 · 글 저장 ---------- */
export async function updateContentMeta(id: string, field: 'assignee' | 'due' | 'format' | 'title', value: string): Promise<Result> {
  return guard(() => {
    const c = mustContent(id);
    if (field === 'title') {
      value = value.trim();
      if (!value) return fail('제목을 적어 주세요');
    }
    if (field === 'assignee' && !TEAM.includes(value)) return fail('담당자를 다시 골라 주세요');
    if (field === 'format' && !FORMATS.includes(value)) return fail('형식을 다시 골라 주세요');
    if (field === 'due' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) return fail('마감일을 다시 골라 주세요');
    c[field] = value;
    saveContent(c);
    refresh();
    return { ok: true };
  });
}

/** 타이핑 자동 저장 (화면을 새로 그리지 않아요) */
export async function saveContentText(id: string, field: 'hook' | 'body' | 'outro' | 'direction' | 'shootNote' | 'caption', value: string): Promise<Result> {
  return guard(() => {
    const c = mustContent(id);
    if (field === 'direction' || field === 'shootNote' || field === 'caption') c[field] = value;
    else {
      if (c.stage !== 'plan') return fail('대본은 ③ 기획 단계에서만 고칠 수 있어요');
      c.script = { ...(c.script ?? { hook: '', body: '', outro: '' }), [field]: value };
    }
    saveContent(c);
    return { ok: true };
  });
}

export async function startBlankScript(id: string): Promise<Result> {
  return guard(() => {
    const c = mustContent(id);
    if (!c.script) {
      c.script = { hook: '', body: '', outro: '' };
      c.scriptRev++;
      saveContent(c);
    }
    refresh();
    return { ok: true };
  });
}

/* ---------- AI ---------- */
export async function runAI(id: string, kind: AiKind): Promise<Result<{ hooks?: string[] }>> {
  return guard(async () => {
    const ai = getAI();
    const c = mustContent(id);
    const p = getProject(c.projectId);
    const cl = p ? getClient(p.clientId) : null;
    const ctx = { title: c.title, question: c.question, clientName: cl?.name ?? '' };
    const script = async () => c.script ?? (await ai.draftScript(ctx));
    let msg: string | undefined;
    let data: { hooks?: string[] } | undefined;
    switch (kind) {
      case 'script':
        c.script = await ai.draftScript(ctx); c.scriptRev++;
        addHistory(c.id, c.stage, 'AI', '대본 초안 생성');
        msg = '대본 초안을 채웠어요. 의학 내용은 원장님 확인이 필요해요';
        break;
      case 'hooks':
        data = { hooks: await ai.suggestHooks(ctx, c.script) };
        addHistory(c.id, c.stage, 'AI', '후킹 문구 3개 제안');
        break;
      case 'cue':
        c.cue = await ai.cueSheet(await script());
        addHistory(c.id, c.stage, 'AI', `큐시트 정리 (${c.cue.length}컷)`);
        msg = '큐시트를 정리했어요';
        break;
      case 'editall': {
        const sc = await script();
        [c.subs, c.rough, c.thumbs] = await Promise.all([ai.subtitles(sc), ai.roughCut(sc), ai.thumbnails(ctx)]);
        c.thumbSel = null;
        addHistory(c.id, c.stage, 'AI', `자막 ${c.subs.length}줄 · 러프 컷 · 표지 시안 3개 생성`);
        msg = '자막, 러프 컷, 표지 시안을 만들었어요. 마감은 사람이 해요';
        break;
      }
      case 'subs':
        c.subs = await ai.subtitles(await script());
        addHistory(c.id, c.stage, 'AI', `자막 생성 (${c.subs.length}줄)`);
        break;
      case 'rough':
        c.rough = await ai.roughCut(await script());
        addHistory(c.id, c.stage, 'AI', '러프 컷 생성');
        break;
      case 'thumbs':
        c.thumbs = await ai.thumbnails(ctx); c.thumbSel = null;
        addHistory(c.id, c.stage, 'AI', '표지 시안 3개');
        break;
      case 'caption':
        c.caption = await ai.caption(ctx, c.script);
        addHistory(c.id, c.stage, 'AI', '캡션 초안 생성');
        msg = '캡션 초안을 썼어요';
        break;
      case 'screen': {
        if (!c.script) { c.script = await script(); c.scriptRev++; }
        c.flags = await ai.screen(c.script);
        c.checks.review = { ...(c.checks.review || {}), judge: false };
        const r = new Set(c.flags.map((f) => f.rule)).size;
        addHistory(c.id, c.stage, 'AI', `1차 스크리닝: ${CHECKLIST_TOTAL}개 중 ${CHECKLIST_TOTAL - r}개 통과, ${c.flags.length}개 표현 주의`);
        msg = c.flags.length ? `주의 표현 ${c.flags.length}개를 찾았어요` : '걸리는 표현이 없어요';
        break;
      }
      default:
        return fail('알 수 없는 AI 작업이에요');
    }
    saveContent(c);
    refresh();
    return { ok: true, msg, data };
  });
}

export async function pickHook(id: string, hook: string): Promise<Result> {
  const by = await me();
  return guard(() => {
    const c = mustContent(id);
    c.script = { ...(c.script ?? { hook: '', body: '', outro: '' }), hook };
    c.scriptRev++;
    saveContent(c);
    addHistory(c.id, c.stage, by, '후킹 문구 교체');
    refresh();
    return { ok: true };
  });
}

export async function selectThumb(id: string, i: number): Promise<Result> {
  return guard(() => {
    const c = mustContent(id);
    if (!c.thumbs || !c.thumbs[i]) return fail('표지 시안을 찾을 수 없어요');
    c.thumbSel = i;
    saveContent(c);
    refresh();
    return { ok: true };
  });
}

/* ---------- 체크리스트 · 승인 · 수정 요청 ---------- */
export async function setCheck(id: string, key: string, value: boolean): Promise<Result> {
  return guard(() => {
    const c = mustContent(id);
    if (!SM[c.stage].checks.some((k) => k[0] === key)) return fail('이 단계의 체크 항목이 아니에요');
    if (c.stage === 'review' && key === 'judge' && value) {
      if (!c.flags) return fail('먼저 1차 스크리닝을 실행해 주세요');
      const pend = c.flags.filter((f) => !f.decision).length;
      if (pend) return fail(`판정하지 않은 표현이 ${pend}개 남았어요`);
    }
    c.checks[c.stage] = { ...(c.checks[c.stage] || {}), [key]: value };
    saveContent(c);
    refresh();
    return { ok: true };
  });
}

export async function approve(id: string): Promise<Result<{ projectId: string }>> {
  const by = await me();
  return guard(() => {
    const db = getDb();
    return tx(db, () => {
      const c = mustContent(id);
      const next = nextStage(c.stage);
      if (!next) return fail('이미 완료된 콘텐츠예요');
      const v = c.checks[c.stage] || {};
      const left = SM[c.stage].checks.filter((k) => !v[k[0]]);
      if (left.length) return fail(`체크 ${left.length}개가 남았어요`);
      if (c.stage === 'review' && c.flags?.some((f) => !f.decision)) return fail('판정하지 않은 표현이 남았어요');
      addHistory(c.id, c.stage, by, '승인 → ' + stageLabel(next));
      c.stage = next;
      c.rework = null;
      saveContent(c);
      refresh();
      return {
        ok: true as const,
        msg: `“${c.title}” 카드를 ${stageLabel(next)}${next === 'done' ? ' 처리했어요' : JOSA[next] + ' 넘겼어요'}`,
        data: { projectId: c.projectId },
      };
    });
  });
}

export async function reject(id: string, reason: string): Promise<Result<{ projectId: string }>> {
  const by = await me();
  return guard(() => {
    const why = reason.trim();
    if (!why) return fail('수정 요청 사유를 적어 주세요');
    const db = getDb();
    return tx(db, () => {
      const c = mustContent(id);
      const from = c.stage, prev = prevStage(from);
      if (!prev || from === 'done') return fail('돌려보낼 이전 단계가 없어요');
      addHistory(c.id, from, by, `수정 요청 → ${stageLabel(prev)}: ${why}`, 'reject');
      c.rework = { from, reason: why, by, at: new Date().toISOString() };
      c.checks[from] = {};
      c.checks[prev] = {};
      c.stage = prev;
      saveContent(c);
      refresh();
      return { ok: true as const, msg: `“${c.title}” 카드를 ${stageLabel(prev)}${JOSA[prev]} 돌려보냈어요`, data: { projectId: c.projectId } };
    });
  });
}

/* ---------- ⑥ 게시: 표현별 사람 판정 ---------- */
function replaceAll(c: Content, from: string, to: string) {
  if (!c.script) return;
  (['hook', 'body', 'outro'] as const).forEach((k) => { c.script![k] = c.script![k].split(from).join(to); });
  c.scriptRev++;
}
export async function judgeFlag(id: string, flagId: string, action: 'fix' | 'keep' | 'undo', reason?: string): Promise<Result> {
  const by = await me();
  return guard(() => {
    const c = mustContent(id);
    if (c.stage !== 'review') return fail('⑥ 게시 단계에서만 판정할 수 있어요');
    const f = c.flags?.find((x) => x.id === flagId);
    if (!f) return fail('표시된 표현을 찾을 수 없어요');
    if (action === 'fix') {
      if (f.decision) return fail('이미 판정한 표현이에요');
      replaceAll(c, f.text, f.fix);
      f.decision = 'fix'; f.by = by; f.reason = null;
      addHistory(c.id, c.stage, by, `#${f.rule} “${f.text}” 수정안 적용`);
    } else if (action === 'keep') {
      const why = (reason ?? '').trim();
      if (!why) return fail('유지하는 사유를 적어 주세요');
      if (f.decision) return fail('이미 판정한 표현이에요');
      f.decision = 'keep'; f.by = by; f.reason = why;
      addHistory(c.id, c.stage, by, `#${f.rule} “${f.text}” 원문 유지 (사유: ${why})`);
    } else {
      if (f.decision === 'fix') replaceAll(c, f.fix, f.text);
      addHistory(c.id, c.stage, by, `#${f.rule} “${f.text}” 판정 되돌림`);
      f.decision = null; f.by = null; f.reason = null;
      c.checks.review = { ...(c.checks.review || {}), judge: false };
    }
    saveContent(c);
    refresh();
    return { ok: true };
  });
}

/* ---------- 주제 선정 ---------- */
export async function collectQuestions(projectId: string): Promise<Result> {
  return guard(async () => {
    const p = getProject(projectId);
    if (!p) return fail('프로젝트를 찾을 수 없어요');
    const cl = getClient(p.clientId);
    const got = await getAI().collectQuestions(cl?.name ?? '');
    // ① 인터뷰에서 나온 환자 질문을 맨 앞에 둬요
    (cl?.onboard.questions ?? []).forEach((x) => { if (!got.some((g) => g.q === x.q)) got.unshift({ q: x.q, cat: x.cat, n: 1, src: '원장님 인터뷰' }); });
    const db = getDb();
    tx(db, () => {
      // 이미 콘텐츠로 만든 질문과 직접 입력한 질문은 남기고, AI가 모은 나머지는 새로 바꿔요
      const keep = listQuestions(projectId).filter((q) => q.usedContentId || q.src === '직접 입력');
      db.prepare("DELETE FROM questions WHERE project_id = ? AND used_content_id IS NULL AND src <> '직접 입력'").run(projectId);
      const ins = db.prepare('INSERT INTO questions (project_id,q,cat,n,src) VALUES (?,?,?,?,?)');
      const upd = db.prepare('UPDATE questions SET n = ?, cat = ?, src = ? WHERE id = ?');
      got.forEach((g) => {
        const k = keep.find((x) => x.q === g.q);
        if (k) { if (k.src !== '직접 입력') upd.run(g.n, g.cat, g.src, k.id); }
        else ins.run(projectId, g.q, g.cat, g.n, g.src);
      });
    });
    refresh();
    return { ok: true, msg: `환자 질문 ${got.length}개를 분류했어요` };
  });
}

export async function addQuestion(projectId: string, q: string, cat: string): Promise<Result> {
  return guard(() => {
    if (!q.trim()) return fail('질문을 적어 주세요');
    if (!getProject(projectId)) return fail('프로젝트를 찾을 수 없어요');
    getDb().prepare('INSERT INTO questions (project_id,q,cat,n,src) VALUES (?,?,?,?,?)').run(projectId, q.trim(), cat.trim() || '기타', 1, '직접 입력');
    refresh();
    return { ok: true, msg: '질문을 추가했어요' };
  });
}

/** 질문을 그대로 카드 제목으로 써요 (콘텐츠 화면에서 고칠 수 있어요) */
function titleFromQuestion(q: string) {
  const t = q.trim().replace(/\s+/g, ' ');
  return /[?？]$/.test(t) ? t : t + '?';
}

export async function addTopics(projectId: string, questionIds: number[]): Promise<Result<{ firstId?: string }>> {
  const by = await me();
  return guard(() => {
    const p = getProject(projectId);
    if (!p) return fail('프로젝트를 찾을 수 없어요');
    const qs = listQuestions(projectId).filter((q) => questionIds.includes(q.id) && !q.usedContentId);
    if (!qs.length) return fail('고른 질문이 없어요');
    const existing = listContents(projectId).length;
    const db = getDb();
    let lastId: string | undefined;
    tx(db, () => {
      qs.forEach((q, i) => {
        const id = rid('c_');
        // 업로드 예정일 기본값: 회차 시작 2주 뒤부터 이틀 간격, 종료일을 넘지 않게
        const dueDay = addDays(p.startDate, 14 + (existing + i) * 2);
        insertContent({
          ...emptyData(), id, projectId, title: titleFromQuestion(q.q), format: '숏폼', stage: 'plan', assignee: by,
          due: dueDay > p.endDate ? p.endDate : dueDay, question: q.q,
        });
        addHistory(id, 'plan', by, '환자 질문에서 주제로 확정');
        db.prepare('UPDATE questions SET used_content_id = ? WHERE id = ?').run(id, q.id);
        lastId = id;
      });
    });
    refresh();
    return { ok: true, msg: `③ 기획 열에 콘텐츠 ${qs.length}편을 추가했어요`, data: { firstId: lastId } };
  });
}

/* ---------- ⑦ 리포트 ---------- */
export async function saveProofNote(projectId: string, note: string): Promise<Result> {
  return guard(() => {
    if (!getProject(projectId)) return fail('프로젝트를 찾을 수 없어요');
    getDb().prepare('UPDATE projects SET proof_note = ? WHERE id = ?').run(note, projectId);
    refresh();
    return { ok: true, msg: '해석을 저장했어요. 다음 회차 주제 선정에서 보여요' };
  });
}

export async function saveMetrics(id: string, metrics: Metrics | null): Promise<Result> {
  return guard(() => {
    const c = mustContent(id);
    if (metrics) {
      const clean = (n: number) => Math.max(0, Math.round(Number(n) || 0));
      c.metrics = { views: clean(metrics.views), react: clean(metrics.react), action: clean(metrics.action), newp: clean(metrics.newp) };
    } else c.metrics = null;
    saveContent(c);
    refresh();
    return { ok: true };
  });
}

/** 더미 AI 데이터 정리: 수치가 비어 있는 완료 콘텐츠에만 예시 수치를 채워요 (입력한 수치는 건드리지 않음) */
export async function fillExampleMetrics(projectId: string): Promise<Result> {
  return guard(async () => {
    await new Promise((r) => setTimeout(r, 700));
    const targets = listContents(projectId).filter((c) => c.stage === 'done' && !c.metrics);
    targets.forEach((c) => {
      const views = 2000 + Math.floor(Math.random() * 6000);
      const react = Math.round(views * (0.02 + Math.random() * 0.01));
      const action = Math.max(1, Math.round(react * 0.08));
      c.metrics = { views, react, action, newp: Math.max(0, Math.round(action * 0.3)) };
      saveContent(c);
    });
    refresh();
    return { ok: true, msg: targets.length ? `수치가 빈 ${targets.length}편에 예시 수치를 채웠어요 (실제 채널 연동 전)` : '채울 빈 수치가 없어요. 표에서 직접 고칠 수 있어요' };
  });
}

/* ---------- 콘텐츠 추가 · 보관 · 삭제 ---------- */
export async function createContent(input: { projectId: string; title: string; question: string; assignee: string; due: string; format: string }): Promise<Result<{ id: string }>> {
  const by = await me();
  return guard(() => {
    const title = input.title.trim();
    if (!title) return fail('제목을 적어 주세요');
    if (!getProject(input.projectId)) return fail('프로젝트를 골라 주세요');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.due)) return fail('마감일을 골라 주세요');
    const id = rid('c_');
    insertContent({
      ...emptyData(), id, projectId: input.projectId, title, format: FORMATS.includes(input.format) ? input.format : '숏폼', stage: 'plan',
      assignee: TEAM.includes(input.assignee) ? input.assignee : by, due: input.due, question: input.question.trim(),
    });
    addHistory(id, 'plan', by, '콘텐츠 직접 추가');
    refresh();
    return { ok: true as const, msg: '③ 기획에 콘텐츠를 추가했어요', data: { id } };
  });
}

export async function archiveContent(id: string, archived: boolean): Promise<Result<{ projectId: string }>> {
  const by = await me();
  return guard(() => {
    const c = mustContent(id);
    c.archived = archived;
    saveContent(c);
    addHistory(c.id, c.stage, by, archived ? '보관함으로 옮김' : '보관함에서 꺼냄');
    refresh();
    return { ok: true as const, msg: archived ? '보관함으로 옮겼어요' : '보관함에서 꺼냈어요', data: { projectId: c.projectId } };
  });
}

export async function deleteContent(id: string): Promise<Result<{ projectId: string }>> {
  return guard(() => {
    const c = mustContent(id);
    getDb().prepare('DELETE FROM contents WHERE id = ?').run(id);
    refresh();
    return { ok: true as const, msg: `“${c.title}” 콘텐츠를 삭제했어요`, data: { projectId: c.projectId } };
  });
}

/* ---------- 고객 ---------- */
export async function saveClient(input: { id?: string; name: string; short: string; plan: string; monthlyFee: number; director?: string }): Promise<Result> {
  return guard(() => {
    const name = input.name.trim();
    if (!name) return fail('한의원 이름을 적어 주세요');
    const short = input.short.trim() || name;
    const fee = Math.max(0, Math.round(Number(input.monthlyFee) || 0));
    const db = getDb();
    if (input.id) {
      if (!getClient(input.id)) return fail('고객을 찾을 수 없어요');
      db.prepare('UPDATE clients SET name = ?, short = ?, plan = ?, monthly_fee = ?, director = ? WHERE id = ?').run(name, short, input.plan.trim() || DEFAULT_PLAN, fee, (input.director ?? '').trim(), input.id);
    } else {
      db.prepare('INSERT INTO clients (id,name,short,plan,monthly_fee,director,created_at) VALUES (?,?,?,?,?,?,?)')
        .run(rid('cl_'), name, short, input.plan.trim() || DEFAULT_PLAN, fee, (input.director ?? '').trim(), new Date().toISOString());
    }
    refresh();
    return { ok: true, msg: input.id ? '고객 정보를 고쳤어요' : `${name} 고객을 추가했어요` };
  });
}

/* ---------- ① 인터뷰 · ② 설계 (고객 단위) ---------- */
function saveOnboard(clientId: string, o: Onboard) {
  getDb().prepare('UPDATE clients SET onboard = ? WHERE id = ?').run(JSON.stringify(o), clientId);
}
/** 타이핑 자동 저장 */
export async function saveOnboardText(clientId: string, field: 'transcript' | 'summary' | 'guide', value: string): Promise<Result> {
  return guard(() => {
    const cl = getClient(clientId);
    if (!cl) return fail('고객을 찾을 수 없어요');
    saveOnboard(clientId, { ...cl.onboard, [field]: value });
    return { ok: true };
  });
}
export async function runClientAI(clientId: string, kind: 'interview' | 'design'): Promise<Result> {
  return guard(async () => {
    const cl = getClient(clientId);
    if (!cl) return fail('고객을 찾을 수 없어요');
    const ai = getAI();
    let msg: string;
    if (kind === 'interview') {
      if (!cl.onboard.transcript.trim()) return fail('인터뷰 녹취를 먼저 붙여 넣어 주세요');
      const r = await ai.summarizeInterview(cl.name, cl.onboard.transcript);
      saveOnboard(clientId, { ...cl.onboard, summary: r.summary, questions: r.questions });
      msg = `녹취를 요약하고 환자 질문 ${r.questions.length}개를 분류했어요`;
    } else {
      const r = await ai.designDraft(cl.name, cl.onboard.summary);
      saveOnboard(clientId, { ...cl.onboard, ...r });
      msg = '레퍼런스, 표지, 자막 시안을 만들었어요';
    }
    refresh();
    return { ok: true, msg };
  });
}
/** 사람이 확정: 인터뷰 완료 / 가이드 확정. 분기 갱신 때 다시 누르면 날짜가 오늘로 바뀌어요 */
export async function confirmOnboard(clientId: string, kind: 'interview' | 'design', done: boolean): Promise<Result> {
  return guard(async () => {
    const cl = getClient(clientId);
    if (!cl) return fail('고객을 찾을 수 없어요');
    const by = await me(), at = done ? todayKST() : '';
    if (kind === 'design' && done && !cl.onboard.guide.trim()) return fail('톤 · 비주얼 가이드를 먼저 적어 주세요');
    saveOnboard(clientId, kind === 'interview' ? { ...cl.onboard, interviewAt: at, interviewBy: done ? by : '' } : { ...cl.onboard, designAt: at, designBy: done ? by : '' });
    refresh();
    return { ok: true, msg: !done ? '완료 표시를 풀었어요' : kind === 'interview' ? '인터뷰 완료로 기록했어요' : '가이드를 확정했어요' };
  });
}

/* ---------- 일정 (캘린더) ---------- */
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const isTime = (v: string) => v === '' || /^\d{2}:\d{2}$/.test(v);

export async function setContentDate(id: string, key: DateKey, value: string): Promise<Result> {
  return guard(() => {
    const c = mustContent(id);
    if (!['shoot', 'edit', 'review'].includes(key)) return fail('일정 종류를 다시 골라 주세요');
    if (value && !isDate(value)) return fail('날짜를 다시 골라 주세요');
    c.dates = { ...(c.dates || {}) };
    if (value) c.dates[key] = value; else delete c.dates[key];
    saveContent(c);
    refresh();
    return { ok: true };
  });
}

export async function saveEvent(input: { id?: string; title: string; kind: string; date: string; endDate?: string; start: string; end: string; clientId: string; who: string[]; place: string; note: string }): Promise<Result> {
  return guard(() => {
    const title = input.title.trim();
    if (!title) return fail('일정 이름을 적어 주세요');
    if (!isDate(input.date)) return fail('날짜를 골라 주세요');
    const endDate = input.endDate && input.endDate !== input.date ? input.endDate : '';
    if (endDate && (!isDate(endDate) || endDate < input.date)) return fail('끝나는 날이 시작하는 날보다 빨라요');
    if (!isTime(input.start) || !isTime(input.end)) return fail('시간을 다시 골라 주세요');
    if (input.start && input.end && input.end < input.start) return fail('끝나는 시간이 시작보다 빨라요');
    const kind = (EVENT_KINDS as readonly string[]).includes(input.kind) ? input.kind : '기타';
    const clientId = input.clientId && getClient(input.clientId) ? input.clientId : null;
    const who = JSON.stringify(input.who.filter((w) => TEAM.includes(w)));
    const db = getDb();
    if (input.id) {
      const r = db.prepare('UPDATE events SET title=?, kind=?, date=?, end_date=?, start_t=?, end_t=?, client_id=?, who=?, place=?, note=? WHERE id=?')
        .run(title, kind, input.date, endDate, input.start, input.end, clientId, who, input.place.trim(), input.note.trim(), input.id);
      if (!r.changes) return fail('일정을 찾을 수 없어요');
    } else {
      db.prepare('INSERT INTO events (id,title,kind,date,end_date,start_t,end_t,client_id,who,place,note,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
        .run(rid('ev_'), title, kind, input.date, endDate, input.start, input.end, clientId, who, input.place.trim(), input.note.trim(), new Date().toISOString());
    }
    refresh();
    return { ok: true, msg: input.id ? '일정을 고쳤어요' : '일정을 추가했어요' };
  });
}

export async function deleteEvent(id: string): Promise<Result> {
  return guard(() => {
    getDb().prepare('DELETE FROM events WHERE id = ?').run(id);
    refresh();
    return { ok: true, msg: '일정을 삭제했어요' };
  });
}

/* ---------- 시연 ---------- */
/** 모든 데이터를 지우고 시연용 예시 데이터로 되돌려요 */
export async function resetDemo(): Promise<Result> {
  return guard(() => {
    const db = getDb();
    tx(db, () => { clearDatabase(db); seedDatabase(db); });
    refresh();
    return { ok: true, msg: '모두 지우고 예시 데이터를 넣었어요' };
  });
}
