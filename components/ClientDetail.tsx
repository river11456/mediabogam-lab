'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { confirmOnboard, runClientAI, saveOnboardText } from '@/app/actions';
import { mmdd, period, renewState, roundLeft, targetLabel, type Client, type Content, type Project } from '@/lib/domain';
import { Icon } from './Icon';
import { ProgressBar } from './ProgressBar';
import { useRun } from './useRun';

type TextField = Parameters<typeof saveOnboardText>[1];

/** 타이핑이 멈추면 저장 (화면은 새로 그리지 않아요) */
function AutoText({ clientId, field, value, rows, placeholder }: { clientId: string; field: TextField; value: string; rows: number; placeholder: string }) {
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef<string | null>(null);
  const flush = () => {
    if (t.current) clearTimeout(t.current);
    if (latest.current !== null) { const v = latest.current; latest.current = null; void saveOnboardText(clientId, field, v); }
  };
  useEffect(() => () => flush(), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <textarea rows={rows} defaultValue={value} placeholder={placeholder}
      onChange={(e) => { latest.current = e.target.value; if (t.current) clearTimeout(t.current); t.current = setTimeout(flush, 500); }} onBlur={flush} />
  );
}

/** 완료 · 갱신 상태 한 줄 + 확정 버튼 */
function Confirm({ at, by, today, label, redo, busy, onDone, onUndo }: { at: string; by: string; today: string; label: string; redo: string; busy: boolean; onDone: () => void; onUndo: () => void }) {
  const { state, next } = renewState(at, today);
  if (state === 'none') return <div className="ob-foot"><button className="btn primary" disabled={busy} onClick={onDone}><Icon name="check" />{label}</button></div>;
  return (
    <div className="ob-foot">
      <span className={`chip ${state === 'due' ? 'warn' : 'ok'}`}>{state === 'due' ? '갱신 필요' : <><Icon name="check" />완료</>}</span>
      <span className="muted sm">{mmdd(at)} {by} · 다음 갱신 {mmdd(next)}</span>
      <span className="sp" />
      <button className="btn ghost sm" disabled={busy} onClick={onUndo}><Icon name="undo" />되돌리기</button>
      <button className={`btn sm ${state === 'due' ? 'primary' : ''}`} disabled={busy} onClick={onDone}>{redo}</button>
    </div>
  );
}

export function ClientDetail({ client: cl, projects, contents, today }: { client: Client; projects: Project[]; contents: Content[]; today: string }) {
  const { run, busy } = useRun();
  const o = cl.onboard;
  const hasDesign = o.refs.length + o.covers.length + o.subStyles.length > 0;
  return (
    <>
      <nav className="crumbs" style={{ paddingTop: 0 }}><Link href="/clients">고객</Link><span>/</span><span className="cur">{cl.name}</span></nav>
      <section className="page-head tight">
        <div><p className="tag">{cl.director ? `${cl.director} 원장 · ` : ''}{cl.plan}</p><h1>{cl.name}</h1></div>
      </section>

      <div className="ob-grid">
        <section className="card ob">
          <div className="card-h"><h2>① 인터뷰</h2><span className="muted sm">처음 1회 + 분기 갱신</span></div>
          <div className="ob-b">
            <div className="field">
              <div className="field-h">원장님 인터뷰 녹취</div>
              <AutoText clientId={cl.id} field="transcript" value={o.transcript} rows={7} placeholder="녹취를 글로 풀어 붙여 넣어요" />
            </div>
            <button className="btn ai" disabled={!!busy} onClick={() => run('ai-interview', () => runClientAI(cl.id, 'interview'))}>
              {busy === 'ai-interview' ? <><span className="spin" /> 정리하는 중…</> : <><Icon name="spark" />{o.summary ? '다시: ' : ''}녹취 요약 · 환자 질문 분류</>}
            </button>
            {(o.summary || o.questions.length > 0) && (
              <>
                <div className="field">
                  <div className="field-h">요약</div>
                  <AutoText key={o.summary} clientId={cl.id} field="summary" value={o.summary} rows={4} placeholder="" />
                </div>
                <div className="field">
                  <div className="field-h">환자 질문<span className="t">{o.questions.length}개 · 회차 주제 선정에 올라가요</span></div>
                  {o.questions.length ? (
                    <ul className="ob-list">{o.questions.map((q, i) => <li key={i}><span className="chip">{q.cat}</span><span>{q.q}</span></li>)}</ul>
                  ) : <p className="muted sm" style={{ margin: 0 }}>물음표로 끝나는 질문을 찾지 못했어요.</p>}
                </div>
              </>
            )}
          </div>
          <Confirm at={o.interviewAt} by={o.interviewBy} today={today} label="원장님 인터뷰 완료" redo="오늘 갱신으로 기록" busy={!!busy}
            onDone={() => run('ob', () => confirmOnboard(cl.id, 'interview', true))} onUndo={() => run('ob', () => confirmOnboard(cl.id, 'interview', false))} />
        </section>

        <section className="card ob">
          <div className="card-h"><h2>② 설계</h2><span className="muted sm">처음 1회 + 분기 갱신</span></div>
          <div className="ob-b">
            <button className="btn ai" disabled={!!busy} onClick={() => run('ai-design', () => runClientAI(cl.id, 'design'))}>
              {busy === 'ai-design' ? <><span className="spin" /> 만드는 중…</> : <><Icon name="spark" />{hasDesign ? '다시: ' : ''}레퍼런스 · 표지 · 자막 시안</>}
            </button>
            {hasDesign && (
              <div className="ob-3" style={{ gridTemplateColumns: `repeat(${[o.refs, o.covers, o.subStyles].filter((x) => x.length).length}, minmax(0, 1fr))` }}>
                {([['레퍼런스', o.refs], ['표지 시안', o.covers], ['자막 시안', o.subStyles]] as const).filter(([, list]) => list.length > 0).map(([t, list]) => (
                  <div className="field" key={t}>
                    <div className="field-h">{t}</div>
                    <ul className="ob-list plain">{list.map((x, i) => <li key={i}>{x}</li>)}</ul>
                  </div>
                ))}
              </div>
            )}
            <div className="field">
              <div className="field-h">톤 · 비주얼 가이드</div>
              <AutoText clientId={cl.id} field="guide" value={o.guide} rows={6} placeholder="말투, 색, 글꼴, 표지 구성, 피해야 할 표현" />
            </div>
          </div>
          <Confirm at={o.designAt} by={o.designBy} today={today} label="가이드 확정" redo="오늘 갱신으로 기록" busy={!!busy}
            onDone={() => run('ob', () => confirmOnboard(cl.id, 'design', true))} onUndo={() => run('ob', () => confirmOnboard(cl.id, 'design', false))} />
        </section>
      </div>

      <section className="card" style={{ marginTop: 16 }}>
        <div className="card-h"><h2>회차</h2><span className="cnt">{projects.length}</span><Link className="link" href="/projects?new=1">새 프로젝트 →</Link></div>
        {projects.length ? (
          <div className="tbl-wrap">
            <table>
              <thead><tr><th>회차</th><th>기간</th><th>목표</th><th>진행</th></tr></thead>
              <tbody>
                {[...projects].sort((a, b) => b.round - a.round).map((p) => {
                  const cs = contents.filter((c) => c.projectId === p.id), done = cs.filter((c) => c.stage === 'done').length;
                  return (
                    <tr key={p.id}>
                      <td><Link href={`/project?id=${p.id}`}><b>{p.name}</b></Link></td>
                      <td>{period(p)}<small>{roundLeft(p, today).text}</small></td>
                      <td>{targetLabel(p)}</td>
                      <td><ProgressBar done={done} started={cs.length} total={Math.max(p.target, cs.length)} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <div className="rows-empty" style={{ borderTop: '1px solid var(--line)' }}>아직 회차가 없어요.</div>}
      </section>
    </>
  );
}
