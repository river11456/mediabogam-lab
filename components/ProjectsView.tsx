'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { createProject, deleteProject } from '@/app/actions';
import {
  DEFAULT_PLAN, planOf, PLANS,
  checksDone, period, roundEnd, roundLeft, SM, WORK_STAGES,
  type Client, type Content, type Project,
} from '@/lib/domain';
import { BASE } from '@/lib/store';
import { Icon } from './Icon';
import { ProgressBar } from './ProgressBar';
import { useRun } from './useRun';

type StatusF = 'open' | 'done' | 'all';

/* 프로젝트: 고객 × 월이 많아져도 한눈에 보이도록 표 + 필터 */
export function ProjectsView({ clients, projects, contents, today, openNew }: { clients: Client[]; projects: Project[]; contents: Content[]; today: string; openNew?: boolean }) {
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(!!openNew);
  const [status, setStatus] = useState<StatusF>('open');
  const [clientId, setClientId] = useState('');
  const [q, setQ] = useState('');
  const { run, busy } = useRun();

  useEffect(() => {
    if (openNew) { setShowNew(true); window.history.replaceState(null, '', BASE + '/projects'); }
  }, [openNew]);

  const rows = useMemo(() => projects.map((p) => {
    const cs = contents.filter((c) => c.projectId === p.id);
    const done = cs.filter((c) => c.stage === 'done').length, total = Math.max(p.target, cs.length);
    const live = cs.filter((c) => c.stage !== 'done');
    return {
      p, cl: clients.find((c) => c.id === p.clientId), cs, done, total, finished: total > 0 ? done === total : p.endDate < today,
      counts: WORK_STAGES.map((st) => cs.filter((c) => c.stage === st).length),
      late: live.filter((c) => c.due < today).length,
      rework: live.filter((c) => c.rework).length,
      ready: live.filter((c) => { const [a, b] = checksDone(c); return a === b; }).length,
    };
  }), [projects, contents, clients, today]);

  const kw = q.trim().toLowerCase();
  const list = rows
    .filter((r) => status === 'all' || (status === 'done') === r.finished)
    .filter((r) => !clientId || r.p.clientId === clientId)
    .filter((r) => !kw || (r.p.name + ' ' + (r.cl?.name ?? '')).toLowerCase().includes(kw))
    .sort((a, b) => a.p.endDate.localeCompare(b.p.endDate) || (a.cl?.name ?? '').localeCompare(b.cl?.name ?? ''));
  const n = (f: StatusF) => f === 'all' ? rows.length : rows.filter((r) => (f === 'done') === r.finished).length;
  // 진행 중 → 시작 전 → 완료 순서로 묶어요
  const stateOf = (r: (typeof rows)[number]) => r.finished ? 'done' : r.p.startDate > today ? 'soon' : 'on';
  const GROUPS: [string, string][] = [['on', '진행 중인 회차'], ['soon', '시작 전'], ['done', '완료된 회차']];
  const groups = GROUPS.filter(([k]) => list.some((r) => stateOf(r) === k));

  return (
    <>
      <section className="page-head">
        <div><h1>프로젝트</h1></div>
        <div className="head-actions">
          <button className="btn primary" onClick={() => setShowNew(true)}><Icon name="plus" />새 프로젝트</button>
        </div>
      </section>
      <div className="filters">
        <div className="chips">
          {([['open', '진행 중'], ['done', '완료'], ['all', '전체']] as [StatusF, string][]).map(([k, label]) => (
            <button key={k} aria-pressed={status === k} onClick={() => setStatus(k)}>{label} <span className="num">{n(k)}</span></button>
          ))}
        </div>
        <div className="filter-r">
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} aria-label="고객"><option value="">고객 전체</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="프로젝트·고객 검색" aria-label="검색" />
        </div>
      </div>

      {groups.length === 0 && <p className="rows-empty">조건에 맞는 프로젝트가 없어요.</p>}
      {groups.map(([m, label]) => {
        const g = list.filter((r) => stateOf(r) === m).sort((a, b) => m === 'done' ? b.p.endDate.localeCompare(a.p.endDate) : 0);
        return (
          <section className="grp" key={m}>
            <div className="grp-h"><h2>{label}</h2><span className="num muted">{g.length}개 · {g.reduce((a, r) => a + r.done, 0)}/{g.reduce((a, r) => a + r.total, 0)}편 완료</span></div>
            <div className="tbl-wrap">
              <table className="ptable">
                <thead><tr>
                  <th>회차</th><th>기간</th><th style={{ width: '22%' }}>진행</th>
                  {WORK_STAGES.map((st) => <th key={st} className="r">{SM[st].name}</th>)}
                  <th>챙길 것</th><th />
                </tr></thead>
                <tbody>
                  {g.map(({ p, cl, cs, done, total, counts, late, rework, ready, finished }) => (
                    <tr key={p.id} className={late || rework ? 'warn-row' : ''}>
                      <td><Link href={`/project?id=${p.id}`}><b>{p.name}</b></Link><div className="muted sm">{cl?.name} · {cl?.plan}</div></td>
                      <td><span className="num sm">{period(p)}</span><div className={`sm ${roundLeft(p, today).state === 'over' && !finished ? 'bad-t' : 'muted'}`}>{finished ? '완료' : roundLeft(p, today).text}</div></td>
                      <td><ProgressBar done={done} started={cs.length} total={total} /></td>
                      {counts.map((c, i) => <td key={i} className={`r num ${c ? '' : 'zero'}`}>{c || '·'}</td>)}
                      <td><span className="row-tags" style={{ justifyContent: 'flex-start' }}>
                        {late > 0 && <span className="chip danger">마감 지남 {late}</span>}
                        {rework > 0 && <span className="chip danger"><Icon name="undo" />{rework}</span>}
                        {ready > 0 && <span className="chip accent">승인 대기 {ready}</span>}
                        {finished && <span className="chip ok">전편 완료</span>}
                        {cs.length === 0 && <span className="chip warn">주제 선정 전</span>}
                      </span></td>
                      <td className="r" style={{ whiteSpace: 'nowrap' }}>
                        {confirmDel === p.id ? (
                          <>
                            <button className="btn danger sm" disabled={!!busy} onClick={async () => { await run('del', () => deleteProject(p.id)); setConfirmDel(null); }}>콘텐츠 {cs.length}편과 함께 삭제</button>{' '}
                            <button className="btn sm" onClick={() => setConfirmDel(null)}>취소</button>
                          </>
                        ) : (
                          <>
                            <Link className="btn sm" href={`/project?id=${p.id}`}>보드 <Icon name="out" className="ic go" /></Link>{' '}
                            <button className="btn ghost sm" onClick={() => setConfirmDel(p.id)} aria-label={`${p.name} 삭제`}><Icon name="trash" /></button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
      {showNew && <NewProjectDialog clients={clients} projects={projects} today={today} onClose={() => setShowNew(false)} />}
    </>
  );
}

function NewProjectDialog({ clients, projects, today, onClose }: { clients: Client[]; projects: Project[]; today: string; onClose: () => void }) {
  const router = useRouter();
  const { run, busy } = useRun();
  const [clientId, setClientId] = useState(clients[0]?.id ?? '__new');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(roundEnd(today));
  const [nc, setNc] = useState({ name: '', short: '', plan: DEFAULT_PLAN, monthlyFee: planOf(DEFAULT_PLAN)!.fee });
  const planName = clientId === '__new' ? nc.plan : clients.find((c) => c.id === clientId)?.plan ?? '';
  const plan = planOf(planName);
  // 플랜이 바뀌면 목표 편수를 플랜 기준으로 다시 채워요. 그 뒤에는 직접 고칠 수 있어요.
  const [tg, setTg] = useState({ short: plan?.short ?? 6, long: plan?.long ?? 0 });
  useEffect(() => { if (plan) setTg({ short: plan.short, long: plan.long }); }, [planName]); // eslint-disable-line react-hooks/exhaustive-deps
  const round = clientId === '__new' ? 1 : Math.max(0, ...projects.filter((p) => p.clientId === clientId).map((p) => p.round)) + 1;

  const submit = async () => {
    const r = await run('create', () => createProject({ clientId, startDate, endDate, targetShort: tg.short, targetLong: tg.long, newClient: clientId === '__new' ? nc : undefined }));
    if (r?.ok && r.data) { onClose(); router.push(`/project?id=${r.data.projectId}`); }
  };
  return (
    <div className="ov" onClick={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="dlg sm" role="dialog" aria-modal="true" aria-labelledby="dlg-t">
        <div className="dlg-h">
          <h2 id="dlg-t">새 프로젝트</h2>
          <button className="btn ghost sm x" onClick={onClose} aria-label="닫기"><Icon name="x" /></button>
        </div>
        <form className="dlg-b form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <label>고객
            <select value={clientId} onChange={(e) => setClientId(e.target.value)} autoFocus>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              <option value="__new">+ 새 고객 추가</option>
            </select>
          </label>
          {clientId === '__new' && (
            <div className="new-client">
              <label>한의원 이름 <input value={nc.name} onChange={(e) => setNc({ ...nc, name: e.target.value })} placeholder="예: 세종 가온한의원" /></label>
              <div className="split">
                <label>짧은 이름 <input value={nc.short} onChange={(e) => setNc({ ...nc, short: e.target.value })} placeholder="예: 세종" /></label>
                <label>플랜
                  <select value={nc.plan} onChange={(e) => setNc({ ...nc, plan: e.target.value, monthlyFee: planOf(e.target.value)?.fee ?? nc.monthlyFee })}>
                    {PLANS.map((p) => <option key={p.name} value={p.name}>{p.name} · {p.note}</option>)}
                    {!planOf(nc.plan) && <option value={nc.plan}>{nc.plan}</option>}
                  </select>
                </label>
              </div>
              <label>{plan?.per === '1회' ? '1회 비용 (원)' : '월 제작비 (원)'} <input type="number" min={0} step={10000} value={nc.monthlyFee} onChange={(e) => setNc({ ...nc, monthlyFee: +e.target.value })} /></label>
            </div>
          )}
          <p className="round-pill"><span className="chip accent">{round}차</span> 이 고객의 {round}번째 회차로 만들어져요</p>
          <div className="split">
            <label>시작일 <input type="date" value={startDate} onChange={(e) => { setStartDate(e.target.value); if (e.target.value) setEndDate(roundEnd(e.target.value)); }} /></label>
            <label>종료일 <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></label>
          </div>
          <div className="split">
            <label>숏폼 목표 (편) <input type="number" min={0} max={30} value={tg.short} onChange={(e) => setTg({ ...tg, short: +e.target.value })} /></label>
            <label>롱폼 목표 (편) <input type="number" min={0} max={30} value={tg.long} onChange={(e) => setTg({ ...tg, long: +e.target.value })} /></label>
          </div>
          {planName && <p className="muted sm" style={{ margin: 0 }}>{planName} 플랜{plan ? ` 기준 (${plan.note})` : ''}</p>}
          <button type="submit" hidden />
        </form>
        <div className="dlg-f">
          <button className="btn" onClick={onClose}>취소</button>
          <button className="btn primary" onClick={submit} disabled={!!busy}>{busy ? '만드는 중…' : <>만들기 <Icon name="arrow" className="ic go" /></>}</button>
        </div>
      </div>
    </div>
  );
}
