import { getDb } from './db';
import { emptyData, emptyOnboard, type Onboard, type TeamEvent, type Client, type Content, type ContentData, type HistoryItem, type Project, type Question, type Stage } from './domain';

/* DB 읽기/쓰기 모음 */

type Row = Record<string, unknown>;

const toClient = (r: Row): Client => ({ id: r.id as string, name: r.name as string, short: r.short as string, plan: r.plan as string, monthlyFee: r.monthly_fee as number, director: (r.director as string) || '',
  onboard: { ...emptyOnboard(), ...(JSON.parse((r.onboard as string) || '{}') as Partial<Onboard>) } });
const toProject = (r: Row): Project => ({
  id: r.id as string, clientId: r.client_id as string, round: r.round as number, startDate: r.start_date as string, endDate: r.end_date as string, name: r.name as string,
  target: r.target as number, targetLong: Math.min((r.target_long as number) || 0, r.target as number), budget: r.budget as number, proofNote: r.proof_note as string,
});
const toContent = (r: Row): Content => ({
  ...emptyData(),
  ...(JSON.parse((r.data as string) || '{}') as Partial<ContentData>),
  id: r.id as string, projectId: r.project_id as string, title: r.title as string, format: r.format as string,
  stage: r.stage as Stage, assignee: r.assignee as string, due: r.due as string, question: r.question as string,
  createdAt: r.created_at as string, updatedAt: r.updated_at as string,
});
const toHistory = (r: Row): HistoryItem => ({
  id: r.id as number, contentId: r.content_id as string, at: r.at as string, stage: r.stage as Stage,
  by: r.by as string, text: r.text as string, kind: (r.kind as string) ?? null,
});
const toQuestion = (r: Row): Question => ({
  id: r.id as number, projectId: r.project_id as string, q: r.q as string, cat: r.cat as string,
  n: r.n as number, src: r.src as string, usedContentId: (r.used_content_id as string) ?? null,
});

export const listClients = () => (getDb().prepare('SELECT * FROM clients ORDER BY created_at, name').all() as Row[]).map(toClient);
export const getClient = (id: string) => {
  const r = getDb().prepare('SELECT * FROM clients WHERE id = ?').get(id) as Row | undefined;
  return r ? toClient(r) : null;
};
export const listProjects = () => (getDb().prepare('SELECT * FROM projects ORDER BY start_date DESC, name').all() as Row[]).map(toProject);
export const getProject = (id: string) => {
  const r = getDb().prepare('SELECT * FROM projects WHERE id = ?').get(id) as Row | undefined;
  return r ? toProject(r) : null;
};
export const listContents = (projectId?: string) =>
  (projectId
    ? (getDb().prepare('SELECT * FROM contents WHERE project_id = ? ORDER BY due, created_at').all(projectId) as Row[])
    : (getDb().prepare('SELECT * FROM contents ORDER BY due, created_at').all() as Row[])
  ).map(toContent);
export const getContent = (id: string) => {
  const r = getDb().prepare('SELECT * FROM contents WHERE id = ?').get(id) as Row | undefined;
  return r ? toContent(r) : null;
};
export const listHistory = (contentId: string) =>
  (getDb().prepare('SELECT * FROM history WHERE content_id = ? ORDER BY at, id').all(contentId) as Row[]).map(toHistory);
export const listQuestions = (projectId: string) =>
  (getDb().prepare('SELECT * FROM questions WHERE project_id = ? ORDER BY n DESC, id').all(projectId) as Row[]).map(toQuestion);

/** 콘텐츠 저장 (기본 칸 + 나머지는 JSON) */
export function saveContent(c: Content) {
  const { id, projectId, title, format, stage, assignee, due, question, createdAt: _c, updatedAt: _u, ...data } = c;
  getDb()
    .prepare('UPDATE contents SET project_id=?, title=?, format=?, stage=?, assignee=?, due=?, question=?, data=?, updated_at=? WHERE id=?')
    .run(projectId, title, format, stage, assignee, due, question, JSON.stringify(data), new Date().toISOString(), id);
}

export function insertContent(c: Omit<Content, 'createdAt' | 'updatedAt'>) {
  const { id, projectId, title, format, stage, assignee, due, question, ...data } = c;
  const now = new Date().toISOString();
  getDb()
    .prepare('INSERT INTO contents (id,project_id,title,format,stage,assignee,due,question,data,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)')
    .run(id, projectId, title, format, stage, assignee, due, question, JSON.stringify(data), now, now);
}

export function addHistory(contentId: string, stage: Stage, by: string, text: string, kind: string | null = null) {
  getDb().prepare('INSERT INTO history (content_id,at,stage,by,text,kind) VALUES (?,?,?,?,?,?)').run(contentId, new Date().toISOString(), stage, by, text, kind);
}

export const listEvents = () =>
  (getDb().prepare('SELECT * FROM events ORDER BY date, start_t, title').all() as Row[]).map((r): TeamEvent => ({
    id: r.id as string, title: r.title as string, kind: r.kind as string, date: r.date as string, endDate: (r.end_date as string) || '',
    start: r.start_t as string, end: r.end_t as string, clientId: (r.client_id as string) ?? null,
    who: JSON.parse((r.who as string) || '[]'), place: r.place as string, note: r.note as string,
  }));
