/* 화면과 서버가 함께 쓰는 업무 규칙 · 상수 · 타입.
   서버 전용 코드(DB 등)는 여기에 넣지 않아요. */

export type Stage = 'plan' | 'shoot' | 'edit' | 'review' | 'done';
export const STAGES: Stage[] = ['plan', 'shoot', 'edit', 'review', 'done'];
export const WORK_STAGES = ['plan', 'shoot', 'edit', 'review'] as const;
export type WorkStage = (typeof WORK_STAGES)[number];

export const TEAM = ['민서연', '강도현', '윤지호'];
export const DEFAULT_USER = '윤지호';
export const FORMATS = ['숏폼', '롱폼'];

/** "…으로 넘기기" 조사 */
export const JOSA: Record<string, string> = { plan: '으로', shoot: '으로', edit: '으로', review: '로' };

export type CheckDef = [key: string, label: string, who: string];
export interface StageMeta {
  no: string;
  name: string;
  ai?: string;
  human?: string;
  checks: CheckDef[];
}
/* 콘텐츠 한 편이 거치는 단계: ③ 기획 → ④ 촬영 → ⑤ 편집 → ⑥ 게시.
   (① 인터뷰 · ② 설계는 고객 단위, ⑦ 리포트는 회차 단위라 여기에 없어요)
   게시 단계의 내부 이름은 예전 그대로 'review' 예요. */
export const SM: Record<Stage, StageMeta> = {
  plan: {
    no: '③', name: '기획',
    ai: 'AI가 구성안과 대본 초안을 씁니다.',
    human: 'PD가 주제와 연출을 정하고, 원장님이 의학적 사실을 확인합니다.',
    checks: [['pd', '주제 · 연출 확정', 'PD'], ['doc', '원장님 의학적 사실 확인', '원장님']],
  },
  shoot: {
    no: '④', name: '촬영',
    ai: 'AI가 대본을 컷 단위 큐시트로 정리합니다.',
    human: 'PD가 현장에서 디렉팅합니다.',
    checks: [['set', 'PD 디렉팅 (조명 · 구도)', 'PD'], ['raw', '촬영 완료 · 원본 업로드', 'PD']],
  },
  edit: {
    no: '⑤', name: '편집',
    ai: 'AI가 자막, 러프 컷, 표지 시안을 만듭니다.',
    human: '사람이 최종 편집으로 마감합니다.',
    checks: [['rhythm', '컷 리듬 조정', '편집'], ['color', '색보정', '편집'], ['sound', '음향 마감', '편집']],
  },
  review: {
    no: '⑥', name: '게시',
    ai: 'AI가 캡션 초안을 쓰고, 의료광고 금지 표현을 표시합니다.',
    human: 'PD가 표현을 판정하고, 원장님 승인 후 게시합니다.',
    checks: [['judge', '의료광고 표현 판정', 'PD'], ['final', '원장님 승인', '원장님'], ['post', '게시 완료', 'PD']],
  },
  done: { no: '', name: '완료', checks: [] },
};

export type AiKind = 'script' | 'hooks' | 'cue' | 'editall' | 'subs' | 'rough' | 'thumbs' | 'screen' | 'caption';
export const AI_BTNS: Record<WorkStage, [AiKind, string][]> = {
  plan: [['script', '대본 초안 생성'], ['hooks', '후킹 문구 3개 제안']],
  shoot: [['cue', '큐시트 정리']],
  edit: [['editall', '자막·러프 컷·표지 한 번에'], ['subs', '자막 생성'], ['rough', '러프 컷 만들기'], ['thumbs', '표지 시안 3개']],
  review: [['caption', '캡션 초안'], ['screen', '의료광고 표현 스크리닝']],
};

/** 의료광고 체크리스트 중 스크리닝 규칙.
    항목 번호·조문은 시안용 예시예요. 실제 운영 전 미디어보감 체크리스트(40개)와 맞춰야 해요. */
export interface Rule {
  no: number;
  law: string;
  lawT: string;
  name: string;
  why: string;
  phrases: string[];
}
export const CHECKLIST_TOTAL = 40;
export const RULES: Rule[] = [
  { no: 7, law: '의료법 제56조 제2항 제2호', lawT: '치료 효과를 오인하게 할 우려가 있는 광고', name: '치료 효과 보장', why: '치료 효과를 보장하거나 단정하는 표현이에요.', phrases: ['디스크가 완치되는', '확실하게 좋아집니다', '100% 개선', '완치'] },
  { no: 12, law: '의료법 제56조 제2항 제7호', lawT: '부작용 등 중요한 정보를 누락하는 광고', name: '통증·부작용 누락', why: '통증이나 부작용이 없다고 단정하는 표현이에요.', phrases: ['통증 없이 바로 교정됩니다', '부작용 없는', '전혀 아프지 않아요'] },
  { no: 19, law: '의료법 제56조 제2항 제4호', lawT: '다른 의료인등과 비교하는 광고', name: '최상급·비교 표현', why: '다른 의료기관과 비교하거나 최고임을 내세우는 표현이에요.', phrases: ['제일 잘하는 곳', '최고의', '1위'] },
  { no: 23, law: '의료법 제56조 제2항 제8호', lawT: '객관적 사실을 과장하는 광고', name: '즉시·단기 효과 암시', why: '짧은 기간이나 1회 치료로 효과가 난다고 암시하는 표현이에요.', phrases: ['한 번만 받아도', '바로 효과', '일주일이면 충분해요', '하루 만에'] },
  { no: 28, law: '의료법 제56조 제2항 제9호', lawT: '법적 근거가 없는 자격이나 명칭을 표방하는 광고', name: '근거 없는 전문 표방', why: '지정받지 않은 분야에 "전문"이라는 명칭을 쓰는 표현이에요.', phrases: ['전문 한의원', '전문 병원'] },
  { no: 34, law: '의료법 제56조 제2항 제13호', lawT: '비급여 진료비 할인·면제를 소비자를 속이는 방법으로 광고', name: '할인·이벤트 유인', why: '기간·대상 조건 없이 할인을 내세워 환자를 유인하는 표현이에요.', phrases: ['첫 방문 50% 할인', '반값 이벤트'] },
];
export const FIX: Record<string, string> = {
  '통증 없이 바로 교정됩니다': '부드럽게 교정하며, 느끼는 정도는 사람마다 달라요',
  '한 번만 받아도': '꾸준히 치료받으면',
  '디스크가 완치되는': '증상이 나아지는',
  '제일 잘하는 곳': '추나 진료를 하는 곳',
  '확실하게 좋아집니다': '도움이 될 수 있어요',
  '부작용 없는': '체질에 맞춰 처방하는',
  '최고의': '정성을 다하는',
  '완치': '증상 개선',
  '100% 개선': '개선에 도움',
  '전혀 아프지 않아요': '통증은 사람마다 다르게 느껴요',
  '1위': '많은 분이 찾는',
  '바로 효과': '꾸준히 관리하면 변화',
  '일주일이면 충분해요': '기간은 상태에 따라 달라요',
  '하루 만에': '치료를 이어가면',
  '전문 한의원': '진료하는 한의원',
  '전문 병원': '진료하는 병원',
  '첫 방문 50% 할인': '상담 후 비용 안내',
  '반값 이벤트': '비용은 상담 시 안내',
};

/** 7단계 워크플로: 단계마다 AI가 하는 일과 사람이 판단하는 일.
    scope: 인터뷰·설계는 고객 단위(보감 진단으로 처음 1회 + 분기 갱신), 나머지는 회차마다 반복 */
export interface FlowStep { no: string; key: string; name: string; en: string; ai: string; human: string; scope: 'client' | 'round' }
export const WORKFLOW: FlowStep[] = [
  { no: '01', key: 'interview', name: '인터뷰', en: 'Interview', ai: '녹취 요약, 환자 질문 분류', human: '원장님 인터뷰', scope: 'client' },
  { no: '02', key: 'design', name: '설계', en: 'Design', ai: '레퍼런스 수집, 표지 · 자막 시안', human: '톤 · 비주얼 가이드 확정', scope: 'client' },
  { no: '03', key: 'plan', name: '기획', en: 'Planning', ai: '구성안 · 대본 초안', human: '주제 · 연출, 의학적 사실 확인', scope: 'round' },
  { no: '04', key: 'shoot', name: '촬영', en: 'Shoot', ai: '큐시트 정리', human: 'PD 디렉팅', scope: 'round' },
  { no: '05', key: 'edit', name: '편집', en: 'Edit', ai: '자막 · 러프 컷 · 표지', human: '최종 편집', scope: 'round' },
  { no: '06', key: 'release', name: '게시', en: 'Release', ai: '캡션 · 게시 캘린더', human: '원장님 승인 후 원내 게시', scope: 'round' },
  { no: '07', key: 'report', name: '리포트', en: 'Report', ai: '데이터 정리', human: '원인 해석, 다음 기획 반영', scope: 'round' },
];

/* ---------- types ---------- */
export interface Script { hook: string; body: string; outro: string }
export interface CueRow { cut: number; from: number; to: number; shot: string; line: string; prop: string }
export interface Sub { at: number; text: string }
export interface RoughSeg { label: string; len: number }
export interface Thumb { top: string; main: string; em: string }
export interface Flag {
  id: string;
  text: string;
  rule: number;
  ruleName: string;
  why: string;
  fix: string;
  decision: 'fix' | 'keep' | null;
  by?: string | null;
  reason?: string | null;
}
export interface Metrics { views: number; react: number; action: number; newp: number }
export interface Rework { from: Stage; reason: string; by: string; at: string }

/* ---------- 일정 (캘린더) ---------- */
export type DateKey = 'shoot' | 'edit' | 'review';
export type ContentDates = Partial<Record<DateKey, string>>;
export type CalType = DateKey | 'upload' | 'team';
export const CAL_TYPES: { key: CalType; label: string; short: string }[] = [
  { key: 'shoot', label: '촬영', short: '촬영' },
  { key: 'edit', label: '편집 마감', short: '편집' },
  { key: 'review', label: '승인 마감', short: '승인' },
  { key: 'upload', label: '게시', short: '게시' },
  { key: 'team', label: '팀 일정', short: '팀' },
];
export const DATE_LABEL: Record<DateKey, string> = { shoot: '촬영일', edit: '편집 마감', review: '승인 마감' };
/** 팀 일정 종류 (팀이 쓰는 말머리 그대로: 촬영) 납품) 대본) 기획안) …) */
export const EVENT_KINDS = ['촬영', '납품', '기획·대본', '미팅', '지원사업', '기타', '공휴일'] as const;
/** 콘텐츠에 묶이지 않은 팀 공통 일정 */
export interface TeamEvent {
  /** endDate 가 있으면 date ~ endDate 여러 날 일정 */
  id: string; title: string; kind: string; date: string; endDate: string; start: string; end: string;
  clientId: string | null; who: string[]; place: string; note: string;
}

export interface ContentData {
  script: Script | null;
  direction: string;
  cue: CueRow[] | null;
  shootNote: string;
  subs: Sub[] | null;
  rough: RoughSeg[] | null;
  thumbs: Thumb[] | null;
  thumbSel: number | null;
  flags: Flag[] | null;
  checks: Partial<Record<Stage, Record<string, boolean>>>;
  metrics: Metrics | null;
  rework: Rework | null;
  /** ⑥ 게시: 게시 글에 붙는 캡션 */
  caption: string;
  /** 보관함으로 옮긴 콘텐츠 (보드와 목록에서 숨김) */
  archived: boolean;
  /** 단계별 일정 (캘린더에 표시). 업로드 예정일은 기본 칸 due 를 써요 */
  dates: ContentDates;
  /** 타이핑이 아닌 동작(AI 생성, 수정안 적용 등)으로 대본이 바뀔 때마다 올라가요 */
  scriptRev: number;
}
export const emptyData = (): ContentData => ({
  script: null, direction: '', cue: null, shootNote: '', subs: null, rough: null, thumbs: null,
  thumbSel: null, flags: null, caption: '', checks: {}, metrics: null, rework: null, archived: false, dates: {}, scriptRev: 0,
});

export interface Content extends ContentData {
  id: string;
  projectId: string;
  title: string;
  format: string;
  stage: Stage;
  assignee: string;
  due: string;
  question: string;
  createdAt: string;
  updatedAt: string;
}
/** 정찰제 플랜. 고객 정보에서 고르면 제작비와 회차 목표 편수가 자동으로 채워져요 (고칠 수 있어요) */
export interface Plan { name: string; fee: number; per: '월' | '1회'; short: number; long: number; note: string }
export const PLANS: Plan[] = [
  { name: '보감 진단', fee: 590000, per: '1회', short: 0, long: 0, note: '영상 제작 없이 진단만' },
  { name: '라이트', fee: 1190000, per: '월', short: 8, long: 0, note: '숏폼 8편' },
  { name: '스탠다드', fee: 1790000, per: '월', short: 12, long: 1, note: '숏폼 12편 + 롱폼 1편' },
  { name: '프리미엄', fee: 2690000, per: '월', short: 12, long: 2, note: '숏폼 12편 + 롱폼 2편' },
];
export const DEFAULT_PLAN = '스탠다드';
export const planOf = (name: string) => PLANS.find((p) => p.name === name);
/** 목표 편수를 '숏폼 12 · 롱폼 1' 처럼 */
export const targetLabel = (p: { target: number; targetLong: number }) =>
  p.target === 0 ? '영상 제작 없음' : p.targetLong ? `숏폼 ${p.target - p.targetLong} · 롱폼 ${p.targetLong}` : `숏폼 ${p.target}`;
/** ① 인터뷰 · ② 설계: 고객마다 처음 1회 하고 분기마다 갱신해요 */
export interface Onboard {
  transcript: string; summary: string; questions: { q: string; cat: string }[]; interviewAt: string; interviewBy: string;
  refs: string[]; covers: string[]; subStyles: string[]; guide: string; designAt: string; designBy: string;
}
export const emptyOnboard = (): Onboard => ({
  transcript: '', summary: '', questions: [], interviewAt: '', interviewBy: '',
  refs: [], covers: [], subStyles: [], guide: '', designAt: '', designBy: '',
});
export const RENEW_DAYS = 90;
/** 완료일 기준 상태: 안 함 / 완료 / 갱신할 때 지남 */
export function renewState(doneAt: string, today = todayKST()): { state: 'none' | 'ok' | 'due'; next: string } {
  if (!doneAt) return { state: 'none', next: '' };
  const next = addDays(doneAt, RENEW_DAYS);
  return { state: next <= today ? 'due' : 'ok', next };
}
export interface Client { id: string; name: string; short: string; plan: string; monthlyFee: number; /** 대표 원장님 이름 */ director: string; onboard: Onboard }
export interface Project {
  /** 고객별 회차 (1차, 2차 …). 회차마다 시작일·종료일이 따로 있어요 */
  id: string; clientId: string; round: number; startDate: string; endDate: string; name: string;
  /** target = 전체 목표 편수, targetLong = 그중 롱폼 */
  target: number; targetLong: number; budget: number; proofNote: string;
}
export interface HistoryItem { id: number; contentId: string; at: string; stage: Stage; by: string; text: string; kind: string | null }
export interface Question { id: number; projectId: string; q: string; cat: string; n: number; src: string; usedContentId: string | null }

/* ---------- helpers ---------- */
export const stageLabel = (st: Stage) => (SM[st].no + ' ' + SM[st].name).trim();
export const nextStage = (st: Stage): Stage | undefined => STAGES[STAGES.indexOf(st) + 1];
export const prevStage = (st: Stage): Stage | undefined => STAGES[STAGES.indexOf(st) - 1];

export function checksDone(c: Pick<Content, 'checks' | 'stage'>, st: Stage = c.stage): [number, number] {
  const ks = SM[st].checks;
  const v = c.checks[st] || {};
  return [ks.filter((k) => v[k[0]]).length, ks.length];
}
export const monthLabel = (m: string) => +m.split('-')[1] + '월';
export const monthLong = (m: string) => `${m.split('-')[0]}년 ${+m.split('-')[1]}월`;

/** 한국 시간 기준 오늘 (YYYY-MM-DD) */
export function todayKST(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}
export function dday(d: string, today = todayKST()): string {
  const x = Math.round((Date.parse(d) - Date.parse(today)) / 864e5);
  return x === 0 ? 'D-day' : x > 0 ? 'D-' + x : 'D+' + -x;
}
export function mmdd(d: string) {
  const [, m, dd] = d.split('-');
  return +m + '/' + +dd;
}
/** ISO 시각 → "11-24 17:30" (한국 시간) */
export function stamp(iso: string): string {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return `${g('month')}-${g('day')} ${g('hour')}:${g('minute')}`;
}
export function koDateLabel(d: string) {
  const w = '일월화수목금토'[new Date(d + 'T12:00:00Z').getUTCDay()];
  return `${+d.split('-')[1]}월 ${+d.split('-')[2]}일 (${w})`;
}
export const fmtN = (n: number | null | undefined) => (n == null ? '—' : Number(n).toLocaleString('ko-KR'));
export const won = (n: number | null | undefined) => (n == null || !isFinite(n) ? '—' : Math.round(n).toLocaleString('ko-KR') + '원');
export const estSec = (s: Script) => Math.round((s.hook + s.body + s.outro).replace(/\s/g, '').length / 6.5);
export function ts(sec: number) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return String(m).padStart(2, '0') + ':' + s.toFixed(1).padStart(4, '0');
}
/** 이번 달 기준으로 n개월 뒤 "YYYY-MM" */
/** YYYY-MM-DD 에 n일 더하기 */
export function addDays(date: string, n: number) {
  const d = new Date(date + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** 회차 기본 종료일: 시작일에서 한 달 뒤의 전날 (12/2 시작 → 1/1 종료) */
export function roundEnd(start: string) {
  const [y, m, d] = start.split('-').map(Number);
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const next = new Date(Date.UTC(y, m, Math.min(d, last)));
  next.setUTCDate(next.getUTCDate() - 1);
  return next.toISOString().slice(0, 10);
}
/** "12/2 – 1/1" */
export const period = (p: { startDate: string; endDate: string }) => `${mmdd(p.startDate)} – ${mmdd(p.endDate)}`;
/** 회차의 남은 기간: "시작 D-3" · "D-12 남음" · "3일 지남" */
export function roundLeft(p: { startDate: string; endDate: string }, today = todayKST()): { text: string; state: 'soon' | 'on' | 'over' } {
  const d = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
  if (p.startDate > today) return { text: `시작 D-${d(p.startDate, today)}`, state: 'soon' };
  const left = d(p.endDate, today);
  return left >= 0 ? { text: left === 0 ? '오늘 종료' : `D-${left} 남음`, state: 'on' } : { text: `종료 ${-left}일 지남`, state: 'over' };
}
export function addMonths(month: string, n: number) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
