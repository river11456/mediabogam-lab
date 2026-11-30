'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { addQuestion, addTopics, collectQuestions, fillExampleMetrics, saveMetrics, saveProofNote, updateProject } from '@/app/actions';
import {
  checksDone, dday, fmtN, mmdd, period, roundLeft, SM, stageLabel, STAGES, targetLabel, TEAM, won,
  type Client, type Content, type Metrics, type Project, type Question,
} from '@/lib/domain';
import { BASE } from '@/lib/store';
import { Icon, STAGE_NO } from './Icon';
import { NewContentDialog } from './NewContentDialog';
import { ProgressBar } from './ProgressBar';
import { useRun } from './useRun';

type ModalKind = 'analysis' | 'proof' | null;

export function BoardView(props: {
  project: Project; client: Client; contents: Content[]; questions: Question[]; prev: Project | null;
  today: string; flash?: string; initialModal: ModalKind; user: string;
}) {
  const { project: p, client: cl, contents: cs, questions, today } = props;
  const router = useRouter();
  const [modal, setModal] = useState<ModalKind>(props.initialModal);
  const [flash, setFlash] = useState(props.flash);
  const [who, setWho] = useState('');
  const [adding, setAdding] = useState(false);
  const done = cs.filter((c) => c.stage === 'done').length, total = Math.max(p.target, cs.length);

  useEffect(() => {
    if (!flash) return;
    document.querySelector(`[data-card="${flash}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' });
    const t = setTimeout(() => setFlash(undefined), 1700);
    // 주소창의 ?flash= 는 지워 둬요 (새로고침 때 다시 반짝이지 않게)
    window.history.replaceState(null, '', `${BASE}/project?id=${p.id}`);
    return () => clearTimeout(t);
  }, [flash, p.id]);

  const closeModal = () => { setModal(null); if (props.initialModal) window.history.replaceState(null, '', `${BASE}/project?id=${p.id}`); };

  return (
    <>
      <section className="page-head tight">
        <div>
          <p className="tag">{cl.name} · {p.round}차</p>
          <h1>{p.name}</h1>
          <PeriodEdit p={p} today={today} />
          <ProgressBar done={done} started={cs.length} total={total} style={{ maxWidth: 420, marginTop: 14 }} />
        </div>
        <div className="head-actions">
          <select className="sel" value={who} onChange={(e) => setWho(e.target.value)} aria-label="담당자"><option value="">담당 전체</option>{TEAM.map((t) => <option key={t}>{t}</option>)}</select>
          <button className="btn primary" onClick={() => setAdding(true)}><Icon name="plus" />콘텐츠 추가</button>
        </div>
      </section>
      <div className="proj-tools">
        <button className="tool" onClick={() => setModal('analysis')}>
          <Icon name="doc" className="tool-ico" />
          <span><b>③ 기획 · 주제 선정</b><span>환자 질문 {questions.length}개</span></span>
          <Icon name="out" />
        </button>
        <button className="tool" onClick={() => setModal('proof')}>
          <Icon name="bars" className="tool-ico" />
          <span><b>⑦ 리포트 · {p.round}차 성과 리포트</b><span>게시 {cs.filter((c) => c.metrics).length}편 · 신환 {cs.reduce((a, c) => a + (c.metrics?.newp ?? 0), 0)}명</span></span>
          <Icon name="out" />
        </button>
      </div>
      {cs.length === 0 && (
        <div className="empty" style={{ marginBottom: 32 }}>
          <span>콘텐츠가 없어요.</span>
          <button className="btn primary" onClick={() => setModal('analysis')}>주제 선정 열기 <Icon name="arrow" className="ic go" /></button>
        </div>
      )}
      <div className="cols-wrap">
        <div className="cols">
          {STAGES.map((st) => {
            const list = cs.filter((c) => c.stage === st && (!who || c.assignee === who)).sort((a, b) => a.due.localeCompare(b.due));
            return (
              <section key={st} className={`col ${st === 'done' ? 'done-col' : ''}`}>
                <div className="col-h"><i>{st === 'done' ? 'DONE' : 'STEP ' + STAGE_NO[st]}</i><b>{SM[st].name}</b><span className="n num">{list.length}</span></div>
                {list.length ? list.map((c) => <Card key={c.id} c={c} today={today} flash={flash === c.id} onOpen={() => router.push(`/content?id=${c.id}`)} />)
                  : <div className="col-empty">— 없음</div>}
              </section>
            );
          })}
        </div>
      </div>
      {modal === 'analysis' && (
        <AnalysisModal project={p} questions={questions} prev={props.prev} onClose={closeModal}
          onAdded={(id) => { closeModal(); setFlash(id); }} />
      )}
      {adding && <NewContentDialog projects={[p]} projectId={p.id} user={props.user} today={today} onClose={() => setAdding(false)} />}
      {modal === 'proof' && <ProofModal project={p} contents={cs} onClose={closeModal} />}
    </>
  );
}

/** 회차 기간: 눌러서 시작일·종료일·목표 편수를 고쳐요 */
function PeriodEdit({ p, today }: { p: Project; today: string }) {
  const { run, busy } = useRun();
  const [f, setF] = useState<{ startDate: string; endDate: string; targetShort: number; targetLong: number } | null>(null);
  const left = roundLeft(p, today);
  if (!f) {
    return (
      <p className="period">
        <span className="num">{period(p)}</span>
        <span className={`chip ${left.state === 'over' ? 'danger' : left.state === 'soon' ? '' : 'accent'}`}>{left.text}</span>
        <span className="muted sm">목표 {targetLabel(p)}</span>
        <button className="btn ghost sm" onClick={() => setF({ startDate: p.startDate, endDate: p.endDate, targetShort: p.target - p.targetLong, targetLong: p.targetLong })}><Icon name="edit" />기간·목표 고치기</button>
      </p>
    );
  }
  return (
    <form className="period" onSubmit={async (e) => { e.preventDefault(); const r = await run('period', () => updateProject(p.id, f)); if (r?.ok) setF(null); }}>
      <label>시작 <input type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></label>
      <label>종료 <input type="date" value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} /></label>
      <label>숏폼 <input type="number" min={0} max={30} value={f.targetShort} onChange={(e) => setF({ ...f, targetShort: +e.target.value })} style={{ width: 64 }} />편</label>
      <label>롱폼 <input type="number" min={0} max={30} value={f.targetLong} onChange={(e) => setF({ ...f, targetLong: +e.target.value })} style={{ width: 64 }} />편</label>
      <button className="btn primary sm" type="submit" disabled={!!busy}>저장</button>
      <button className="btn sm" type="button" onClick={() => setF(null)}>취소</button>
    </form>
  );
}

function Card({ c, today, flash, onOpen }: { c: Content; today: string; flash: boolean; onOpen: () => void }) {
  const [a, b] = c.stage === 'done' ? [0, 0] : checksDone(c);
  const pending = c.stage === 'review' && c.flags ? c.flags.filter((f) => !f.decision).length : 0;
  return (
    <button className={`card ${flash ? 'flash' : ''} ${c.rework ? 'is-rework' : ''}`} data-card={c.id} onClick={onOpen}>
      <div className="card-m">
        <span className="chip">{c.format}</span>
        {c.rework && <span className="chip danger"><Icon name="undo" />수정 요청</span>}
        {c.stage === 'plan' && !c.script && <span className="chip">대본 없음</span>}
        {pending > 0 && <span className="chip warn">주의 표현 {pending}</span>}
        {c.stage === 'done' && c.metrics && <span className="chip ok">신환 {c.metrics.newp}명</span>}
      </div>
      <div className="card-t">{c.title}</div>
      <div className="card-m">
        <span className="av">{c.assignee[0]}</span>{c.assignee}
        {b > 0 && <span className="num">· 승인 {a}/{b}</span>}
        <span className="sp num">{c.stage === 'done' ? mmdd(c.due) : dday(c.due, today)}</span>
      </div>
    </button>
  );
}

function useEsc(onClose: () => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
}

function AnalysisModal({ project: p, questions, prev, onClose, onAdded }: {
  project: Project; questions: Question[]; prev: Project | null; onClose: () => void; onAdded: (id?: string) => void;
}) {
  useEsc(onClose);
  const { run, busy } = useRun();
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [nq, setNq] = useState({ q: '', cat: '' });
  const qs = useMemo(() => [...questions].sort((a, b) => b.n - a.n), [questions]);
  const catArr = useMemo(() => {
    const cats: Record<string, number> = {};
    qs.forEach((q) => { cats[q.cat] = (cats[q.cat] || 0) + q.n; });
    return Object.entries(cats).sort((a, b) => b[1] - a[1]);
  }, [qs]);
  const max = catArr.length ? catArr[0][1] : 1;
  const toggle = (id: number, on: boolean) => setSel((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });

  return (
    <div className="ov" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dlg" role="dialog" aria-modal="true" aria-labelledby="dlg-t">
        <div className="dlg-h">
          <div><h2 id="dlg-t">③ 기획 · {p.round}차 주제 선정</h2><p className="lead">{p.name}</p></div>
          <button className="btn ghost sm x" onClick={onClose} aria-label="닫기"><Icon name="x" /></button>
        </div>
        <div className="dlg-b">
          {prev && <div className="note"><p className="tag">지난 회차 해석 · {prev.name}</p>{prev.proofNote}</div>}
          <div className="toolbar">
            <span className="ai-h"><Icon name="spark" />AI 수집 · 분류</span>
            <span className="muted sm">질문 {qs.length}개 · {qs.reduce((a, q) => a + q.n, 0)}건 · 주제 {catArr.length}개</span>
            <button className="btn ai" disabled={!!busy}
              onClick={async () => { const r = await run('collect', () => collectQuestions(p.id)); if (r?.ok) setSel(new Set()); }}>
              {busy === 'collect' ? <><span className="spin" /> 모으는 중…</> : qs.length ? '질문 다시 모으기' : '질문 모으기'}
            </button>
          </div>
          {qs.length ? (
            <div className="split" style={{ gridTemplateColumns: '240px minmax(0,1fr)', alignItems: 'start' }}>
              <div className="cat-bar">
                <p className="tag" style={{ marginBottom: 6 }}>분류별 건수</p>
                {catArr.map(([k, v]) => (
                  <div className="cat-row" key={k}><span>{k}</span><span className="b" style={{ width: `${(v / max) * 100}%` }} /><span className="num muted">{v}</span></div>
                ))}
              </div>
              <div className="tbl-wrap" style={{ maxHeight: 440, overflowY: 'auto' }}>
                <table>
                  <thead><tr><th /><th>환자 질문</th><th>분류</th><th className="r">건수</th><th>출처</th></tr></thead>
                  <tbody>
                    {qs.map((q) => (
                      <tr key={q.id}>
                        <td>{!q.usedContentId && <input type="checkbox" id={`q-${q.id}`} checked={sel.has(q.id)} onChange={(e) => toggle(q.id, e.target.checked)} aria-label="주제로 선택" />}</td>
                        <td style={{ minWidth: 200 }}>
                          <label htmlFor={`q-${q.id}`}>{q.q}</label>{' '}
                          {q.usedContentId && <Link className="chip accent" href={`/content?id=${q.usedContentId}`}>콘텐츠 있음</Link>}
                        </td>
                        <td><span className="chip">{q.cat}</span></td>
                        <td className="r num">{q.n}</td>
                        <td className="muted sm" style={{ whiteSpace: 'nowrap' }}>{q.src}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="empty"><span>모은 질문이 없어요.</span></div>
          )}
          <form className="q-add" onSubmit={async (e) => {
            e.preventDefault();
            const r = await run('addq', () => addQuestion(p.id, nq.q, nq.cat));
            if (r?.ok) setNq({ q: '', cat: '' });
          }}>
            <span className="sm muted">질문 직접 추가</span>
            <input className="q" value={nq.q} onChange={(e) => setNq({ ...nq, q: e.target.value })} placeholder="예: 턱관절 소리 나는 것도 치료하나요?" />
            <input className="c" value={nq.cat} onChange={(e) => setNq({ ...nq, cat: e.target.value })} placeholder="분류" />
            <button className="btn" type="submit" disabled={!!busy || !nq.q.trim()}>추가</button>
          </form>
        </div>
        <div className="dlg-f">
          <button className="btn" onClick={onClose}>닫기</button>
          <button className="btn primary" disabled={!sel.size || !!busy}
            onClick={async () => { const r = await run('topics', () => addTopics(p.id, [...sel])); if (r?.ok) onAdded(r.data?.firstId); }}>
            선택한 {sel.size}개를 주제로 확정 <Icon name="arrow" className="ic go" />
          </button>
        </div>
      </div>
    </div>
  );
}

function ProofModal({ project: p, contents: cs, onClose }: { project: Project; contents: Content[]; onClose: () => void }) {
  useEsc(onClose);
  const { run, busy } = useRun();
  const [note, setNote] = useState(p.proofNote);
  const denom = Math.max(p.target, cs.length);
  const per = p.budget && cs.length ? p.budget / denom : null;
  const withM = cs.filter((c) => c.metrics);
  const sum = (k: keyof Metrics) => withM.reduce((a, c) => a + (c.metrics?.[k] ?? 0), 0);
  const tv = sum('views'), tr = sum('react'), ta = sum('action'), tn = sum('newp');
  const ranked = [...withM].sort((a, b) => b.metrics!.newp - a.metrics!.newp);
  const maxNew = Math.max(1, ...ranked.map((c) => c.metrics!.newp));

  return (
    <div className="ov" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dlg" role="dialog" aria-modal="true" aria-labelledby="dlg-t">
        <div className="dlg-h">
          <div><h2 id="dlg-t">⑦ 리포트 · {p.round}차 성과 리포트</h2><p className="lead">{p.name}</p></div>
          <button className="btn ghost sm x" onClick={onClose} aria-label="닫기"><Icon name="x" /></button>
        </div>
        <div className="dlg-b">
          <div className="toolbar">
            <span className="ai-h"><Icon name="spark" />AI 데이터 정리</span>
            <button className="btn ai" disabled={!!busy} onClick={() => run('report', () => fillExampleMetrics(p.id))}>
              {busy === 'report' ? <><span className="spin" /> 정리하는 중…</> : '빈 수치 채우기 (예시)'}
            </button>
          </div>
          <div className="figures compact">
            <ul>
              <li><b>{fmtN(tv)}</b><span>L1 조회 · 게시 {withM.length}편</span></li>
              <li><b>{fmtN(tr)}</b><span>L2 반응 · 좋아요·댓글·저장</span></li>
              <li><b>{fmtN(ta)}</b><span>L3 행동 · 프로필·예약 문의</span></li>
              <li className="key"><b>{tn}<small>명</small></b><span>L4 내원 · 영상 경로 신환</span></li>
              <li className="key"><b>{per && tn ? fmtN(Math.round((per * withM.length) / tn)) : '—'}{per && tn ? <small>원</small> : null}</b><span>L5 가치 · 신환당 비용</span></li>
            </ul>
          </div>
          <div>
            <div className="section-head" style={{ marginBottom: 12 }}><p className="tag" style={{ marginBottom: 0 }}>영상별 신환 · 신환당 비용</p></div>
            <div className="chart">
              {ranked.map((c, i) => (
                <div className={`chart-row ${i === 0 ? 'top' : ''}`} key={c.id}>
                  <div className="t"><b>{c.title}</b><span>조회 {fmtN(c.metrics!.views)} · 문의 {c.metrics!.action}</span></div>
                  <div className="chart-bar"><i style={{ width: `${(c.metrics!.newp / maxNew) * 78}%` }} /><b>{c.metrics!.newp}명</b></div>
                  <div className="cost">{per && c.metrics!.newp ? won(per / c.metrics!.newp) : '—'}<small>신환당 비용</small></div>
                </div>
              ))}
              {cs.filter((c) => !c.metrics).map((c) => (
                <div className="chart-row wait" key={c.id}><div className="t"><b>{c.title}</b></div><div>{c.stage === 'done' ? '게시 후 데이터 수집 대기' : `제작 중 · ${stageLabel(c.stage)}`}</div><div className="cost">—</div></div>
              ))}
              {cs.length === 0 && <p className="rows-empty">콘텐츠가 없어요.</p>}
            </div>
          </div>
          <p className="muted sm" style={{ marginTop: -14 }}>
            {per ? `편당 제작비 ${won(per)} 기준 (월 ${won(p.budget)} ÷ ${denom}편)` : '월 제작비가 0원(시범 제작)이라 비용 기준이 없어요.'}
          </p>
          <details className="edit-num">
            <summary>수치 직접 고치기</summary>
          <div className="tbl-wrap">
              <table>
                <thead><tr><th>콘텐츠</th><th className="r">조회</th><th className="r">반응</th><th className="r">문의</th><th className="r">신환</th><th className="r">신환당 비용</th></tr></thead>
                <tbody>
                  {cs.length === 0 && <tr><td colSpan={6} className="muted">콘텐츠가 없어요.</td></tr>}
                  {cs.map((c) => c.stage === 'done' ? (
                    <MetricsRow key={c.id + (c.metrics ? JSON.stringify(c.metrics) : '')} c={c} per={per}
                      onSave={(m) => run('m' + c.id, () => saveMetrics(c.id, m), { silent: true })} />
                  ) : (
                    <tr key={c.id}><td><Link href={`/content?id=${c.id}`} style={{ color: 'inherit' }}>{c.title}</Link></td><td colSpan={5} className="muted sm">제작 중 · {stageLabel(c.stage)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <div className="field">
            <div className="field-h">해석 · 다음 기획에 반영할 점<span className="t">다음 회차 주제 선정에 표시</span></div>
            <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="예: 통증 주제가 신환 전환이 높았다. 다음 달에도 2편 이상 유지." />
          </div>
        </div>
        <div className="dlg-f">
          <button className="btn" onClick={onClose}>닫기</button>
          <button className="btn primary" disabled={!!busy} onClick={async () => { const r = await run('note', () => saveProofNote(p.id, note)); if (r?.ok) onClose(); }}>해석 저장</button>
        </div>
      </div>
    </div>
  );
}

function MetricsRow({ c, per, onSave }: { c: Content; per: number | null; onSave: (m: Metrics) => void }) {
  const [m, setM] = useState<Metrics>(c.metrics ?? { views: 0, react: 0, action: 0, newp: 0 });
  const dirty = JSON.stringify(m) !== JSON.stringify(c.metrics ?? { views: 0, react: 0, action: 0, newp: 0 });
  const cell = (k: keyof Metrics) => (
    <td className="r">
      <input className="num-in" type="number" min={0} value={m[k]} aria-label={`${c.title} ${k}`}
        onChange={(e) => setM({ ...m, [k]: +e.target.value })}
        onBlur={() => dirty && onSave(m)} />
    </td>
  );
  return (
    <tr>
      <td style={{ minWidth: 200 }}><Link href={`/content?id=${c.id}`} style={{ color: 'inherit' }}>{c.title}</Link>{!c.metrics && <div className="muted sm">게시 후 수치를 적어 주세요</div>}</td>
      {cell('views')}{cell('react')}{cell('action')}{cell('newp')}
      <td className="r num">{per && m.newp ? won(per / m.newp) : '—'}</td>
    </tr>
  );
}
