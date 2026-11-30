'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  approve, archiveContent, setContentDate, deleteContent, judgeFlag, pickHook, reject, runAI, saveContentText, selectThumb, setCheck, startBlankScript, updateContentMeta,
} from '@/app/actions';
import {
  AI_BTNS, CHECKLIST_TOTAL, DATE_LABEL, type DateKey, checksDone, dday, estSec, FORMATS, fmtN, JOSA, nextStage, prevStage, RULES, SM, stageLabel,
  stamp, STAGES, TEAM, ts, type AiKind, type Content, type Flag, type HistoryItem, type Project, type Script, type WorkStage,
} from '@/lib/domain';
import { Icon, STAGE_ICON } from './Icon';
import { Roles, type RoleItem } from './Roles';
import { useRun } from './useRun';

type Run = ReturnType<typeof useRun>['run'];

export function ContentView({ c, project: p, history, today, mockAI }: { c: Content; project: Project; history: HistoryItem[]; today: string; mockAI: boolean }) {
  const { run, busy, toast } = useRun();
  const router = useRouter();
  const idx = STAGES.indexOf(c.stage);
  const [hooks, setHooks] = useState<string[] | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);

  const meta = (field: 'assignee' | 'due' | 'format', value: string) => run('meta', () => updateContentMeta(c.id, field, value), { silent: true });

  const goBoard = (msg?: string) => {
    if (msg) toast(msg, ['카드 열기', `/content?id=${c.id}`]);
    router.push(`/project?id=${c.projectId}&flash=${c.id}`);
  };

  return (
    <>
      <section className="page-head tight">
        <div style={{ width: '100%' }}>
          <div className="steps">
            {STAGES.map((st, i) => (
              <span key={st} className={`step ${i < idx ? 'done' : i === idx ? 'cur' : ''}`}><Icon name={i < idx ? 'check' : STAGE_ICON[st]} />{SM[st].name}</span>
            ))}
          </div>
          <p className="tag">{p.name}</p>
          <TitleEdit title={c.title} onSave={(v) => run('meta', () => updateContentMeta(c.id, 'title', v), { silent: true })} />
          {c.archived && <p style={{ marginTop: 10 }}><span className="chip">보관됨</span></p>}
          <div className="c-meta">
            <label>담당 <select value={c.assignee} onChange={(e) => meta('assignee', e.target.value)}>{TEAM.map((t) => <option key={t}>{t}</option>)}</select></label>
            <label>게시일 <input type="date" value={c.due} onChange={(e) => e.target.value && meta('due', e.target.value)} /> {c.stage !== 'done' && <span className="badge">{dday(c.due, today)}</span>}</label>
            <label>형식 <select value={c.format} onChange={(e) => meta('format', e.target.value)}>{FORMATS.map((t) => <option key={t}>{t}</option>)}</select></label>
            {c.question && <span className="q">환자 질문 · “{c.question}”</span>}
            <span className="c-acts">
              <button className="btn ghost sm" disabled={!!busy} onClick={async () => { const r = await run('arch', () => archiveContent(c.id, !c.archived)); if (r?.ok && !c.archived) router.push(`/project?id=${c.projectId}`); }}>{c.archived ? '보관 해제' : '보관'}</button>
              {confirmDel ? (
                <>
                  <button className="btn danger sm" disabled={!!busy} onClick={async () => { const r = await run('delc', () => deleteContent(c.id)); if (r?.ok) router.push(`/project?id=${c.projectId}`); }}>삭제 확인</button>
                  <button className="btn sm" onClick={() => setConfirmDel(false)}>취소</button>
                </>
              ) : <button className="btn ghost sm" onClick={() => setConfirmDel(true)}><Icon name="trash" />삭제</button>}
            </span>
          </div>
          <div className="c-dates">
            <Link className="btn ghost sm" href="/calendar" style={{ paddingLeft: 0 }}><Icon name="calendar" />일정</Link>
            {(['shoot', 'edit', 'review'] as DateKey[]).map((k, n) => (
              <label key={k} className={idx > n + 1 ? 'passed' : ''}>{DATE_LABEL[k]}
                <input type="date" value={c.dates?.[k] ?? ''} onChange={(e) => run('date', () => setContentDate(c.id, k, e.target.value), { silent: true })} />
              </label>
            ))}
          </div>
        </div>
      </section>
      {c.rework && (
        <div className="rework" role="status">
          <div><b>수정 요청을 받은 콘텐츠예요</b><span className="muted sm"> · {stageLabel(c.rework.from)} 단계에서 {c.rework.by} · {stamp(c.rework.at)}</span></div>
          <p>{c.rework.reason}</p>
        </div>
      )}
      {c.stage !== 'done' && <StageRoles c={c} />}
      {c.stage !== 'plan' && c.direction && (
        <details className="plan-note" open={c.stage === 'done'}>
          <summary>③ 기획에서 정한 구성안</summary>
          <p>{c.direction}</p>
        </details>
      )}
      <div className="c-grid">
        <section className="panel work">
          {c.stage === 'plan' && <WorkPlan c={c} run={run} hooks={hooks} onPickHook={async (h) => { const r = await run('hook', () => pickHook(c.id, h)); if (r?.ok) setHooks(null); }} />}
          {c.stage === 'shoot' && <WorkShoot c={c} />}
          {c.stage === 'edit' && <WorkEdit c={c} run={run} />}
          {c.stage === 'review' && <WorkReview c={c} run={run} busy={busy} />}
          {c.stage === 'done' && <WorkDone c={c} />}
        </section>
        <aside className="aside">
          {c.stage === 'done' ? (
            <section className="panel">
              <h2>완료</h2>
              {c.metrics && (
                <div className="figures compact">
                  <ul style={{ gridTemplateColumns: '1fr 1fr' }}>
                    <li><b>{fmtN(c.metrics.views)}</b><span>조회</span></li>
                    <li className="key"><b>{c.metrics.newp}<small>명</small></b><span>영상 경로 신환</span></li>
                  </ul>
                </div>
              )}
              <Link className="btn primary block" href={`/project?id=${c.projectId}&modal=proof`}>⑦ 리포트에서 보기 <Icon name="out" className="ic go" /></Link>
            </section>
          ) : (
            <>
              <section className="panel">
                <h2 className="ai-title"><Icon name="spark" />AI 초안</h2>
                {AI_BTNS[c.stage as WorkStage].map(([k, label]) => (
                  <AiButton key={k} kind={k} label={label} c={c} busy={busy}
                    onClick={async () => {
                      const r = await run('ai-' + k, () => runAI(c.id, k));
                      if (r?.ok && r.data?.hooks) setHooks(r.data.hooks);
                    }} />
                ))}
              </section>
              <ApprovePanel c={c} run={run} busy={busy} onMoved={goBoard} />
            </>
          )}
        </aside>
      </div>
      <section className="hist">
        <div className="section-head"><h2>이력</h2></div>
        <ol className="rows">
          {history.length ? [...history].reverse().map((h) => (
            <li key={h.id}>
              <i>{stamp(h.at)}</i>
              <span className="st"><span className={`chip ${h.kind === 'reject' ? 'danger' : ''}`}>{stageLabel(h.stage)}</span></span>
              <span className={h.kind === 'reject' ? 'rej-line' : ''}><b className={h.by === 'AI' ? 'who-ai' : ''}>{h.by}</b> · {h.text}</span>
            </li>
          )) : <li className="rows-empty" style={{ display: 'block' }}>아직 기록이 없어요.</li>}
        </ol>
      </section>
    </>
  );
}

/** 단계 화면 맨 위 요약: AI가 한 일 / 사람이 할 일 */
function StageRoles({ c }: { c: Content }) {
  const sm = SM[c.stage], v = c.checks[c.stage] || {};
  const aiItems: Record<WorkStage, RoleItem[]> = {
    plan: [{ label: '대본 초안', on: !!c.script }],
    shoot: [{ label: c.cue ? `큐시트 ${c.cue.length}컷` : '큐시트', on: !!c.cue }],
    edit: [{ label: c.subs ? `자막 ${c.subs.length}줄` : '자막', on: !!c.subs }, { label: '러프 컷', on: !!c.rough }, { label: '표지 시안 3개', on: !!c.thumbs }],
    review: [{ label: '캡션 초안', on: !!c.caption }, { label: c.flags ? `체크리스트 ${CHECKLIST_TOTAL}개 스크리닝 · 표시 ${c.flags.length}개` : `체크리스트 ${CHECKLIST_TOTAL}개 스크리닝`, on: !!c.flags }],
  };
  return <Roles aiItems={aiItems[c.stage as WorkStage]} humanItems={sm.checks.map(([k, label]) => ({ label, on: !!v[k] }))} />;
}

function TitleEdit({ title, onSave }: { title: string; onSave: (v: string) => Promise<unknown> }) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(title);
  if (!editing) {
    return (
      <div className="c-title">
        <h1>{title}</h1>
        <button className="btn ghost sm" onClick={() => { setV(title); setEditing(true); }}><Icon name="edit" />제목 고치기</button>
      </div>
    );
  }
  const save = async () => { if (v.trim() && v.trim() !== title) await onSave(v); setEditing(false); };
  return (
    <form className="c-title" onSubmit={(e) => { e.preventDefault(); save(); }}>
      <input autoFocus value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setEditing(false)} />
      <button className="btn primary" type="submit">저장</button>
      <button className="btn" type="button" onClick={() => setEditing(false)}>취소</button>
    </form>
  );
}

function AiButton({ kind, label, c, busy, onClick }: { kind: AiKind; label: string; c: Content; busy: string | null; onClick: () => void }) {
  const has = ({ script: c.script, cue: c.cue, subs: c.subs, rough: c.rough, thumbs: c.thumbs, screen: c.flags, caption: c.caption, hooks: null, editall: c.subs && c.rough && c.thumbs } as Record<AiKind, unknown>)[kind];
  return (
    <button className="btn ai block" disabled={!!busy} onClick={onClick}>
      {busy === 'ai-' + kind ? <><span className="spin" /> 만드는 중…</> : <><Icon name="spark" />{(has ? '다시: ' : '') + label}</>}
    </button>
  );
}

function ApprovePanel({ c, run, busy, onMoved }: { c: Content; run: Run; busy: string | null; onMoved: (msg?: string) => void }) {
  const sm = SM[c.stage], v = c.checks[c.stage] || {}, [a, b] = checksDone(c);
  const next = nextStage(c.stage)!, prev = prevStage(c.stage);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (rejecting) reasonRef.current?.focus(); }, [rejecting]);

  return (
    <section className="panel">
      <h2>확인 · 승인</h2>
      {sm.checks.map(([k, label, who]) => (
        <label key={k} className={`chk ${v[k] ? 'on' : ''}`}>
          <input type="checkbox" checked={!!v[k]} disabled={busy === 'chk'}
            onChange={(e) => run('chk', () => setCheck(c.id, k, e.target.checked), { silent: true })} />
          <span>{label}<span className="who">{who}</span></span>
        </label>
      ))}
      <button className="btn primary block lg" disabled={a < b || !!busy}
        onClick={async () => { const r = await run('approve', () => approve(c.id), { silent: true }); if (r?.ok) onMoved(r.msg); }}>
        {busy === 'approve' ? '처리 중…' : <>{`승인하고 ${stageLabel(next)}${next === 'done' ? ' 처리' : JOSA[next]}`} <Icon name="arrow" className="ic go" /></>}
      </button>
      {a < b && <p className="muted sm" style={{ textAlign: 'center' }}>체크 {b - a}개 남음</p>}
      {prev && (rejecting ? (
        <div className="rej-form">
          <label className="field-h" htmlFor="rej-reason">수정 요청 사유 (필수)</label>
          <textarea id="rej-reason" ref={reasonRef} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="무엇을 고쳐야 하는지 적어 주세요. 이력에 남아요." />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button className="btn danger" disabled={!!busy}
              onClick={async () => {
                if (!reason.trim()) { reasonRef.current?.focus(); }
                const r = await run('reject', () => reject(c.id, reason), { silent: true });
                if (r?.ok) onMoved(r.msg);
              }}>
              {stageLabel(prev)}{JOSA[prev]} 돌려보내기
            </button>
            <button className="btn" onClick={() => { setRejecting(false); setReason(''); }}>취소</button>
          </div>
        </div>
      ) : (
        <button className="btn block rej-btn" onClick={() => setRejecting(true)}><Icon name="undo" />수정 요청 ({stageLabel(prev)}{JOSA[prev]} 돌려보내기)</button>
      ))}
    </section>
  );
}

/* ---------- ③ 기획 ---------- */
function useAutosave(id: string, field: Parameters<typeof saveContentText>[1]) {
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<string | null>(null);
  const flush = () => {
    if (t.current) clearTimeout(t.current);
    if (latest.current !== null) { const v = latest.current; latest.current = null; void saveContentText(id, field, v); }
  };
  useEffect(() => () => flush(), []); // 화면을 떠날 때 마지막 내용 저장
  return {
    onChange: (v: string) => { latest.current = v; if (t.current) clearTimeout(t.current); t.current = setTimeout(flush, 500); },
    onBlur: flush,
  };
}

function ScriptField({ c, k, label, hint, rows, onLocal }: { c: Content; k: keyof Script; label: string; hint: string; rows: number; onLocal: (k: keyof Script, v: string) => void }) {
  const save = useAutosave(c.id, k);
  return (
    <div className="field">
      <div className="field-h">{label}</div>
      <textarea rows={rows} defaultValue={c.script?.[k] ?? ''} onChange={(e) => { onLocal(k, e.target.value); save.onChange(e.target.value); }} onBlur={save.onBlur} />
    </div>
  );
}
function NoteField({ c, field, label, hint, rows, placeholder }: { c: Content; field: 'direction' | 'shootNote' | 'caption'; label: string; hint: string; rows: number; placeholder: string }) {
  const save = useAutosave(c.id, field);
  return (
    <div className="field">
      <div className="field-h">{label}</div>
      <textarea rows={rows} defaultValue={c[field]} placeholder={placeholder} onChange={(e) => save.onChange(e.target.value)} onBlur={save.onBlur} />
    </div>
  );
}

function WorkPlan({ c, run, hooks, onPickHook }: { c: Content; run: Run; hooks: string[] | null; onPickHook: (h: string) => void }) {
  const [local, setLocal] = useState<Script | null>(c.script);
  useEffect(() => setLocal(c.script), [c.scriptRev]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!c.script) {
    return (
      <>
        <div className="work-h"><h2>③ 기획 · 구성안과 대본</h2></div>
        <NoteField c={c} field="direction" label="구성안 · 연출 메모" hint="" rows={c.direction ? Math.min(14, c.direction.split('\n').length + 1) : 3} placeholder="콘셉트, 구성, 출연, 길이" />
        <div className="empty"><span>대본이 없어요.</span>
          <button className="btn" onClick={() => run('blank', () => startBlankScript(c.id), { silent: true })}>직접 쓰기</button>
        </div>
      </>
    );
  }
  const onLocal = (k: keyof Script, v: string) => setLocal((s) => ({ ...(s ?? { hook: '', body: '', outro: '' }), [k]: v }));
  return (
    <>
      <div className="work-h"><h2>③ 기획 · 구성안과 대본</h2><span className="chip num">예상 길이 약 {estSec(local ?? c.script)}초</span></div>
      {hooks && (
        <div className="field">
          <div className="field-h"><span className="chip ai"><Icon name="spark" />AI 제안</span>후킹 문구 후보 · 누르면 바뀌어요</div>
          <div className="hooks">{hooks.map((h, i) => <button key={i} className="hook-opt" onClick={() => onPickHook(h)}>{h}</button>)}</div>
        </div>
      )}
      <div key={c.scriptRev} style={{ display: 'grid', gap: 18 }}>
        <ScriptField c={c} k="hook" label="후킹" hint="0~3초, 스크롤을 멈추게 하는 첫 문장" rows={2} onLocal={onLocal} />
        <ScriptField c={c} k="body" label="본문" hint="원장님 설명 · 의학 내용은 원장님 확인 필요" rows={5} onLocal={onLocal} />
        <ScriptField c={c} k="outro" label="마무리" hint="행동 유도 (댓글·상담 예약)" rows={2} onLocal={onLocal} />
      </div>
      <NoteField c={c} field="direction" label="구성안 · 연출 메모" hint="톤, 화면 전환, 인서트 아이디어" rows={c.direction ? Math.min(14, c.direction.split('\n').length + 1) : 2} placeholder="예: 첫 문장은 원장님이 카메라를 보고, 본문은 진료실 인서트와 교차" />
    </>
  );
}

function ScriptRead({ s }: { s: Script | null }) {
  if (!s) return <div className="readonly muted">대본이 없어요.</div>;
  return <div className="readonly"><p><b>후킹</b>{s.hook}</p><p><b>본문</b>{s.body}</p><p><b>마무리</b>{s.outro}</p></div>;
}

/* ---------- ④ 촬영 ---------- */
function WorkShoot({ c }: { c: Content }) {
  return (
    <>
      <div className="work-h"><h2>④ 촬영 · 큐시트</h2>{c.cue && c.cue.length > 0 && <span className="chip num">{c.cue.length}컷 · 약 {c.cue[c.cue.length - 1].to}초</span>}</div>
      {c.cue ? (
        <div className="tbl-wrap"><table>
          <thead><tr><th>컷</th><th>시간</th><th>구도</th><th>대사</th><th>소품</th></tr></thead>
          <tbody>{c.cue.map((r) => (
            <tr key={r.cut}><td className="num">#{r.cut}</td><td className="num muted" style={{ whiteSpace: 'nowrap' }}>{r.from}–{r.to}초</td><td style={{ minWidth: 130 }}>{r.shot}</td><td style={{ minWidth: 220 }}>{r.line}</td><td className="muted">{r.prop}</td></tr>
          ))}</tbody>
        </table></div>
      ) : <div className="empty"><span>큐시트가 없어요.</span></div>}
      <NoteField c={c} field="shootNote" label="촬영 메모" hint="조명 · 구도 · 디렉팅은 사람이 정해요" rows={3} placeholder="촬영일, 장소, 조명 세팅, 원장님 디렉팅 포인트" />
      <div className="field"><div className="field-h">승인된 대본</div><ScriptRead s={c.script} /></div>
    </>
  );
}

/* ---------- ⑤ 편집 ---------- */
function ThumbView({ t, i, sel, onClick }: { t: NonNullable<Content['thumbs']>[number]; i: number; sel?: boolean; onClick?: () => void }) {
  const inner = (<>
    {onClick && <span className="pick">{sel ? '선택됨' : '시안 ' + (i + 1)}</span>}
    <span style={{ fontSize: '.75em', opacity: 0.8 }}>{t.top}</span><span>{t.main}</span>{t.em && <span className="em">{t.em}</span>}
  </>);
  return onClick
    ? <button className={`thumb t${i} ${sel ? 'sel' : ''}`} onClick={onClick}>{inner}</button>
    : <div className={`thumb t${i}`} style={{ cursor: 'default' }}>{inner}</div>;
}
function WorkEdit({ c, run }: { c: Content; run: Run }) {
  return (
    <>
      <div className="work-h"><h2>⑤ 편집 · 자막, 러프 컷, 표지</h2></div>
      <div className="edit-grid">
        <div className="gf"><div className="phone"><span className="corners"><i /><i /><i /><i /></span><svg className="play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5-11-6.5Z" /></svg><p className="sub">{c.subs?.[0]?.text ?? '자막 없음'}</p><span className="meta"><span>{c.rough ? 'ROUGH CUT' : 'RAW'}</span><span>9:16</span></span></div></div>
        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          <div className="field">
            <div className="field-h">러프 컷 타임라인{c.rough && <span className="t num">{c.rough.length}개 구간</span>}</div>
            {c.rough ? <div className="tl">{c.rough.map((r, i) => <i key={i} style={{ flex: r.len }} title={r.label}>{r.label}</i>)}</div>
              : <div className="empty" style={{ padding: 12 }}><span>없음</span></div>}
          </div>
          <div className="field">
            <div className="field-h">자막{c.subs && <span className="t num">{c.subs.length}줄</span>}</div>
            {c.subs ? <div className="subs">{c.subs.map((s, i) => <div className="sub-row" key={i}><span className="num muted">{ts(s.at)}</span><span>{s.text}</span></div>)}</div>
              : <div className="empty" style={{ padding: 12 }}><span>없음</span></div>}
          </div>
        </div>
      </div>
      <div className="field">
        <div className="field-h">표지 시안</div>
        {c.thumbs ? <div className="thumbs">{c.thumbs.map((t, i) => <ThumbView key={i} t={t} i={i} sel={c.thumbSel === i} onClick={() => run('thumb', () => selectThumb(c.id, i), { silent: true })} />)}</div>
          : <div className="empty" style={{ padding: 12 }}><span>없음</span></div>}
      </div>
    </>
  );
}

/* ---------- ⑥ 게시 ---------- */
function highlight(text: string, flags: Flag[], active: string | null, onFlag: (id: string) => void): ReactNode[] {
  const pats: { s: string; f: Flag; fixed: boolean }[] = [
    ...flags.filter((f) => f.decision === 'fix').map((f) => ({ s: f.fix, f, fixed: true })),
    ...flags.filter((f) => f.decision !== 'fix').map((f) => ({ s: f.text, f, fixed: false })),
  ].filter((x) => x.s);
  const out: ReactNode[] = [];
  let i = 0, key = 0;
  while (i < text.length) {
    let best: { at: number; p: (typeof pats)[number] } | null = null;
    for (const p of pats) {
      const at = text.indexOf(p.s, i);
      if (at > -1 && (!best || at < best.at || (at === best.at && p.s.length > best.p.s.length))) best = { at, p };
    }
    if (!best) { out.push(text.slice(i)); break; }
    if (best.at > i) out.push(text.slice(i, best.at));
    const { p } = best;
    out.push(p.fixed
      ? <span key={key++} className="fixed">{p.s}</span>
      : <mark key={key++} className={`${p.f.decision === 'keep' ? 'keep' : ''} ${active === p.f.id ? 'on' : ''}`} title={`#${p.f.rule} ${p.f.ruleName}`} onClick={() => onFlag(p.f.id)}>{p.s}</mark>);
    i = best.at + p.s.length;
  }
  return out;
}

function CaptionField({ c }: { c: Content }) {
  return <NoteField key={c.updatedAt} c={c} field="caption" label={`캡션 · 게시일 ${c.due}`} hint="" rows={5} placeholder="캡션 초안 버튼을 누르거나 직접 적어요" />;
}

function WorkReview({ c, run, busy }: { c: Content; run: Run; busy: string | null }) {
  const [active, setActive] = useState<string | null>(null);
  const [keeping, setKeeping] = useState<string | null>(null);
  const [keepReason, setKeepReason] = useState('');
  const keepRef = useRef<HTMLInputElement>(null);
  useEffect(() => { if (keeping) keepRef.current?.focus(); }, [keeping]);

  if (!c.flags || !c.script) {
    return (
      <>
        <div className="work-h"><h2>⑥ 게시 · 캡션과 의료광고 체크</h2></div>
        <CaptionField c={c} />
        <div className="rv-cta">
          <p>스크리닝 전</p>
          <button className="btn primary lg" disabled={!!busy} onClick={() => run('ai-screen', () => runAI(c.id, 'screen'))}>
            {busy === 'ai-screen' ? <><span className="spin" /> 스크리닝 중…</> : <><Icon name="spark" />1차 스크리닝 실행</>}
          </button>
        </div>
        <ScriptRead s={c.script} />
      </>
    );
  }
  const flags = c.flags;
  const rules = new Set(flags.map((f) => f.rule)), pend = flags.filter((f) => !f.decision).length;
  const onFlag = (id: string) => { setActive(id); document.getElementById('flag-' + id)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
  const judge = (fid: string, action: 'fix' | 'keep' | 'undo', reason?: string) => run('judge', () => judgeFlag(c.id, fid, action, reason), { silent: true });

  return (
    <>
      <div className="work-h"><h2>⑥ 게시 · 캡션과 의료광고 체크</h2>{pend ? <span className="chip warn">판정 남음 {pend}</span> : <span className="chip ok">판정 완료</span>}</div>
      <CaptionField c={c} />
      <p className="principle-line"><Icon name="shield" />AI는 표시만 합니다. 판정은 PD, 게시 승인은 원장님이 합니다.</p>
      <div className="rv-sum">
        <span className="big">{CHECKLIST_TOTAL - rules.size}<small> / {CHECKLIST_TOTAL} 통과</small></span>
        <span className="judge-bar" style={{ paddingBottom: 8 }}>
          AI 1차 결과 · 주의 표현 {flags.length}개
          {flags.length > 0 && <><span className="bar"><i className="d" style={{ width: `${((flags.length - pend) / flags.length) * 100}%` }} /></span>PD 판정 {flags.length - pend}/{flags.length}</>}
        </span>
        <div className="rv-meter" aria-hidden="true">{Array.from({ length: CHECKLIST_TOTAL }, (_, i) => <i key={i} className={i >= CHECKLIST_TOTAL - rules.size ? 'f' : ''} />)}</div>
      </div>
      <div className="rule-list" aria-label="체크리스트 항목별 결과">
        {RULES.map((r) => {
          const hit = flags.filter((f) => f.rule === r.no);
          const left = hit.filter((f) => !f.decision).length;
          return <span key={r.no} className={`chip ${hit.length ? (left ? 'warn' : 'ok') : ''}`}><Icon name={hit.length && left ? 'shield' : 'check'} />#{r.no} {r.name}{hit.length ? ` · ${left ? '주의 ' + left : '판정 완료'}` : ' · 통과'}</span>;
        })}
        <span className="chip"><Icon name="check" />그 외 {CHECKLIST_TOTAL - RULES.length}개 항목 · 통과</span>
      </div>
      <div className="script-view">
        <p><b>후킹</b>{highlight(c.script.hook, flags, active, onFlag)}</p>
        <p><b>본문</b>{highlight(c.script.body, flags, active, onFlag)}</p>
        <p><b>마무리</b>{highlight(c.script.outro, flags, active, onFlag)}</p>
      </div>
      <div className="flags">
        {flags.length === 0 && <div className="empty"><span>AI가 표시한 표현이 없어요.</span></div>}
        {flags.map((f) => {
          const r = RULES.find((x) => x.no === f.rule);
          return (
            <div key={f.id} className={`flag ${active === f.id ? 'on' : ''}`} id={`flag-${f.id}`}>
              <div className="flag-h"><span className="chip ai"><Icon name="spark" />AI 표시</span><b>{f.ruleName}</b><span className="muted sm">{f.why}</span></div>
              <div className="basis">
                <span className="basis-l">근거</span>
                <span><span className={`chip ${f.decision === 'fix' ? 'ok' : f.decision === 'keep' ? '' : 'warn'}`}>체크리스트 #{f.rule}</span> <b>{r?.law}</b> <span className="muted">{r?.lawT}</span></span>
              </div>
              <div className="diff"><s>{f.text}</s><span>→ AI 수정안: {f.fix}</span></div>
              <div className="flag-act">
                {f.decision ? (
                  <>
                    <span className={`sm ${f.decision === 'fix' ? '' : 'muted'}`}><b>PD 판정</b> · {f.decision === 'fix' ? '✓ 수정안 적용' : '원문 유지' + (f.reason ? ` (사유: ${f.reason})` : '')} · {f.by}</span>
                    <button className="btn ghost sm" disabled={!!busy} onClick={() => { setActive(f.id); judge(f.id, 'undo'); }}><Icon name="undo" />되돌리기</button>
                  </>
                ) : keeping === f.id ? (
                  <>
                    <input ref={keepRef} className="keep-in" value={keepReason} onChange={(e) => setKeepReason(e.target.value)} placeholder="원문을 유지하는 사유 (이력에 남아요)" />
                    <button className="btn primary" disabled={!!busy} onClick={async () => {
                      const r = await judge(f.id, 'keep', keepReason);
                      if (r?.ok) { setKeeping(null); setKeepReason(''); } else keepRef.current?.focus();
                    }}>유지로 판정</button>
                    <button className="btn" onClick={() => { setKeeping(null); setKeepReason(''); }}>취소</button>
                  </>
                ) : (
                  <>
                    <span className="muted sm">PD 판정:</span>
                    <button className="btn primary" disabled={!!busy} onClick={() => { setActive(f.id); judge(f.id, 'fix'); }}><Icon name="check" />수정안 적용</button>
                    <button className="btn" onClick={() => { setKeeping(f.id); setActive(f.id); }}>원문 유지</button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <p className="muted sm">조문·항목 번호는 예시 (체크리스트 확정 전)</p>
    </>
  );
}

/* ---------- 완료 ---------- */
function WorkDone({ c }: { c: Content }) {
  const t = c.thumbs && c.thumbSel != null ? c.thumbs[c.thumbSel] : null;
  return (
    <>
      <div className="work-h"><h2>최종본</h2><span className="chip ok">게시 완료</span></div>
      <div className="edit-grid">
        {t ? <ThumbView t={t} i={c.thumbSel!} /> : <div className="gf"><div className="phone"><span className="corners"><i /><i /><i /><i /></span><svg className="play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5-11-6.5Z" /></svg><span className="meta"><span>FINAL</span><span>9:16</span></span></div></div>}
        <div className="field" style={{ minWidth: 0 }}><div className="field-h">최종 대본</div><ScriptRead s={c.script} /></div>
      </div>
    </>
  );
}
