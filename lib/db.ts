import { REAL_EVENTS } from './real-events';
import { BASE } from './store';

/* 데이터 저장소.
   서버 없이 브라우저 안에서 SQLite(sql.js)를 돌리고, 바뀔 때마다 localStorage 에 통째로 저장해요.
   그래서 각자 브라우저에만 저장되고 다른 사람과 공유되지 않아요.
   처음 열면 public/demo.db (시연 데이터)를 불러와요.
   나중에 서버 방식으로 되돌릴 때는 이 파일만 바꾸면 돼요 (getDb().prepare(...).run/get/all 모양 유지). */

/** 시연 데이터를 새로 배포하면 이 값을 바꿔요. 바꾸면 모든 사람의 화면이 새 시연 데이터로 다시 시작해요. */
const SEED_VERSION = '2026-11-30-2';
const KEY = 'mb_lab_db_' + SEED_VERSION;

type Val = string | number | null | undefined | boolean;
interface RawStmt { bind(p: unknown[]): void; step(): boolean; getAsObject(): Record<string, unknown>; free(): void }
interface RawDb { run(sql: string, p?: unknown[]): void; exec(sql: string): unknown; prepare(sql: string): RawStmt; export(): Uint8Array; getRowsModified(): number }
interface SqlJs { Database: new (data?: Uint8Array) => RawDb }
declare global { interface Window { initSqlJs?: (cfg: { locateFile: (f: string) => string }) => Promise<SqlJs> } }

const norm = (p: Val[]) => p.map((v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v));

class Stmt {
  constructor(private raw: RawDb, private sql: string) {}
  run(...p: Val[]) { this.raw.run(this.sql, norm(p)); return { changes: this.raw.getRowsModified() }; }
  all(...p: Val[]): unknown[] {
    const s = this.raw.prepare(this.sql), rows: unknown[] = [];
    try { s.bind(norm(p)); while (s.step()) rows.push(s.getAsObject()); } finally { s.free(); }
    return rows;
  }
  get(...p: Val[]): unknown { return this.all(...p)[0]; }
}
export class DB {
  constructor(public raw: RawDb) {}
  prepare(sql: string) { return new Stmt(this.raw, sql); }
  exec(sql: string) { this.raw.exec(sql); }
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS clients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  short TEXT NOT NULL,
  plan TEXT NOT NULL DEFAULT '스탠다드',
  monthly_fee INTEGER NOT NULL DEFAULT 0,
  onboard TEXT NOT NULL DEFAULT '{}',
  director TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  round INTEGER NOT NULL DEFAULT 1,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  name TEXT NOT NULL,
  target INTEGER NOT NULL DEFAULT 6,
  target_long INTEGER NOT NULL DEFAULT 0,
  budget INTEGER NOT NULL DEFAULT 0,
  proof_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE (client_id, round)
);
CREATE TABLE IF NOT EXISTS contents (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT '숏폼',
  stage TEXT NOT NULL DEFAULT 'plan',
  assignee TEXT NOT NULL,
  due TEXT NOT NULL,
  question TEXT NOT NULL DEFAULT '',
  data TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS contents_project ON contents(project_id);
CREATE TABLE IF NOT EXISTS history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  content_id TEXT NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  at TEXT NOT NULL,
  stage TEXT NOT NULL,
  by TEXT NOT NULL,
  text TEXT NOT NULL,
  kind TEXT
);
CREATE INDEX IF NOT EXISTS history_content ON history(content_id);
CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  q TEXT NOT NULL,
  cat TEXT NOT NULL DEFAULT '기타',
  n INTEGER NOT NULL DEFAULT 1,
  src TEXT NOT NULL DEFAULT '직접 입력',
  used_content_id TEXT REFERENCES contents(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS questions_project ON questions(project_id);
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT '기타',
  date TEXT NOT NULL,
  end_date TEXT NOT NULL DEFAULT '',
  start_t TEXT NOT NULL DEFAULT '',
  end_t TEXT NOT NULL DEFAULT '',
  client_id TEXT REFERENCES clients(id) ON DELETE SET NULL,
  who TEXT NOT NULL DEFAULT '[]',
  place TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS events_date ON events(date);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`;

let db: DB | null = null;
let loading: Promise<void> | null = null;

function loadScript(src: string) {
  return new Promise<void>((ok, no) => {
    if (window.initSqlJs) return ok();
    const el = document.createElement('script');
    el.src = src; el.onload = () => ok(); el.onerror = () => no(new Error('sql.js 를 불러오지 못했어요'));
    document.head.appendChild(el);
  });
}
const fromB64 = (b: string) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
function toB64(u: Uint8Array) {
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}

/** 화면을 그리기 전에 한 번 불러요 (여러 번 불러도 한 번만 실행) */
export function initDb(): Promise<void> {
  if (db) return Promise.resolve();
  if (!loading) loading = (async () => {
    await loadScript(BASE + '/sql-wasm.js');
    const SQL = await window.initSqlJs!({ locateFile: (f) => `${BASE}/${f}` });
    let bytes: Uint8Array | undefined;
    const saved = window.localStorage.getItem(KEY);
    if (saved) { try { bytes = fromB64(saved); } catch { bytes = undefined; } }
    if (!bytes) {
      try { const r = await fetch(BASE + '/demo.db'); if (r.ok) bytes = new Uint8Array(await r.arrayBuffer()); } catch { /* 없으면 빈 상태로 시작 */ }
    }
    const d = new DB(new SQL.Database(bytes));
    migrate(d);
    db = d;
  })();
  return loading;
}

function migrate(db: DB) {
  db.exec('PRAGMA foreign_keys = ON;');
  // 예전 구조(월 단위 프로젝트)의 파일이면 표를 새로 만들어요. 데이터는 예시로 다시 채워져요.
  const cols = db.prepare("SELECT name FROM pragma_table_info('projects')").all() as { name: string }[];
  if (cols.length && !cols.some((c) => c.name === 'round')) db.exec('DROP TABLE IF EXISTS events; DROP TABLE IF EXISTS questions; DROP TABLE IF EXISTS history; DROP TABLE IF EXISTS contents; DROP TABLE IF EXISTS projects; DROP TABLE IF EXISTS clients;');
  db.exec(SCHEMA);
  if (cols.some((c) => c.name === 'round') && !cols.some((c) => c.name === 'target_long')) db.exec('ALTER TABLE projects ADD COLUMN target_long INTEGER NOT NULL DEFAULT 0');
  const clCols = db.prepare("SELECT name FROM pragma_table_info('clients')").all() as { name: string }[];
  if (!clCols.some((c) => c.name === 'onboard')) db.exec("ALTER TABLE clients ADD COLUMN onboard TEXT NOT NULL DEFAULT '{}'");
  if (!clCols.some((c) => c.name === 'director')) db.exec("ALTER TABLE clients ADD COLUMN director TEXT NOT NULL DEFAULT ''");
  const evCols = db.prepare("SELECT name FROM pragma_table_info('events')").all() as { name: string }[];
  if (!evCols.some((c) => c.name === 'end_date')) db.exec("ALTER TABLE events ADD COLUMN end_date TEXT NOT NULL DEFAULT ''");
  // 새 파일이면 빈 상태로 시작하고, 시연용 팀 일정만 넣어 둬요. (예시 데이터는 설정 화면에서 따로 넣을 수 있어요)
  if (!db.prepare("SELECT value FROM meta WHERE key = 'init'").get()) {
    tx(db, () => {
      const ins = db.prepare('INSERT INTO events (id,title,kind,date,end_date,start_t,end_t,who,created_at) VALUES (?,?,?,?,?,?,?,?,?)');
      const now = new Date().toISOString();
      REAL_EVENTS.forEach((e, i) => ins.run('real' + (i + 1), e.title, e.kind, e.date, e.endDate ?? '', e.start ?? '', e.end ?? '', '[]', now));
      db.prepare("INSERT INTO meta (key, value) VALUES ('init', ?)").run(now);
    });
  }
}

export function getDb(): DB {
  if (!db) throw new Error('데이터를 아직 불러오는 중이에요');
  return db;
}

/* ---------- 저장 ---------- */
let timer: ReturnType<typeof setTimeout> | null = null;
function saveNow() {
  if (timer) { clearTimeout(timer); timer = null; }
  if (!db) return;
  try {
    window.localStorage.setItem(KEY, toB64(db.raw.export()));
    db.exec('PRAGMA foreign_keys = ON;'); // export 뒤에는 이 설정이 풀려서 다시 켜요
  } catch (e) { console.error('저장하지 못했어요', e); }
}
/** 바뀐 내용을 잠시 뒤 이 브라우저에 저장 */
export function persistSoon() {
  if (typeof window === 'undefined') return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(saveNow, 250);
}
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { if (timer) saveNow(); });

/** 이 브라우저에 저장된 내용을 지우고 시연 데이터로 처음부터 다시 */
export function resetLocal() {
  if (timer) { clearTimeout(timer); timer = null; }
  Object.keys(window.localStorage).filter((k) => k.startsWith('mb_lab_db_')).forEach((k) => window.localStorage.removeItem(k));
  window.location.reload();
}

/** 여러 변경을 한 번에(전부 성공 또는 전부 취소) */
export function tx<T>(db: DB, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
