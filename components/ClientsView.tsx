'use client';

import Link from 'next/link';
import { useState } from 'react';
import { saveClient } from '@/app/actions';
import { DEFAULT_PLAN, planOf, PLANS, renewState, won, type Client, type Content, type Project } from '@/lib/domain';
import { Icon } from './Icon';
import { ProgressBar } from './ProgressBar';
import { useRun } from './useRun';

/** 인터뷰·설계 상태 칩: 전 / 완료 / 갱신 필요 */
export function OnboardChip({ label, at }: { label: string; at: string }) {
  const st = renewState(at).state;
  return <span className={`chip ${st === 'ok' ? 'ok' : st === 'due' ? 'warn' : ''}`}>{st === 'ok' && <Icon name="check" />}{label}{st === 'due' ? ' 갱신 필요' : st === 'none' ? ' 전' : ''}</span>;
}

type Form = { id?: string; name: string; short: string; plan: string; monthlyFee: number; director: string };

export function ClientsView({ clients, projects, contents }: { clients: Client[]; projects: Project[]; contents: Content[] }) {
  const [form, setForm] = useState<Form | null>(null);
  const { run, busy } = useRun();
  const [q, setQ] = useState('');
  const [plan, setPlan] = useState('');
  const plans = [...new Set(clients.map((c) => c.plan))];
  const rows = clients
    .filter((cl) => (!plan || cl.plan === plan) && (!q.trim() || cl.name.toLowerCase().includes(q.trim().toLowerCase())))
    .map((cl) => {
      const ps = projects.filter((p) => p.clientId === cl.id).sort((a, b) => b.round - a.round);
      const cs = contents.filter((c) => ps.some((p) => p.id === c.projectId));
      const last = ps[0], lc = last ? cs.filter((c) => c.projectId === last.id) : [];
      return {
        cl, last, lastCs: lc.length, lastDone: lc.filter((c) => c.stage === 'done').length,
        working: cs.filter((c) => c.stage !== 'done').length, done: cs.filter((c) => c.stage === 'done').length,
        newp: cs.reduce((a, c) => a + (c.metrics?.newp ?? 0), 0),
      };
    });
  const submit = async () => { if (!form) return; const r = await run('client', () => saveClient(form)); if (r?.ok) setForm(null); };
  return (
    <>
      <section className="page-head">
        <div><h1>고객</h1></div>
        <div className="head-actions"><button className="btn primary" onClick={() => setForm({ name: '', short: '', plan: DEFAULT_PLAN, monthlyFee: planOf(DEFAULT_PLAN)!.fee, director: '' })}><Icon name="plus" />고객 추가</button></div>
      </section>
      <div className="filters">
        <p className="count num muted" style={{ margin: 0 }}>{rows.length}곳</p>
        <div className="filter-r">
          <select value={plan} onChange={(e) => setPlan(e.target.value)} aria-label="플랜"><option value="">플랜 전체</option>{plans.map((p) => <option key={p}>{p}</option>)}</select>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="한의원 검색" aria-label="검색" />
        </div>
      </div>
      <div className="tbl-wrap">
        <table>
          <thead><tr><th>한의원</th><th>인터뷰 · 설계</th><th>플랜</th><th className="r">월 제작비</th><th style={{ width: '20%' }}>최근 프로젝트</th><th className="r">제작 중</th><th className="r">누적 완료</th><th className="r">누적 신환</th><th /></tr></thead>
          <tbody>
            {rows.map(({ cl, last, lastCs, lastDone, working, done, newp }) => (
              <tr key={cl.id}>
                <td><Link href={`/client?id=${cl.id}`}><b>{cl.name}</b></Link><div className="muted sm">{cl.director ? `${cl.director} 원장 · ` : ''}프로젝트 {projects.filter((p) => p.clientId === cl.id).length}개</div></td>
                <td><Link href={`/client?id=${cl.id}`} className="row-tags" style={{ justifyContent: 'flex-start' }}><OnboardChip label="인터뷰" at={cl.onboard.interviewAt} /><OnboardChip label="설계" at={cl.onboard.designAt} /></Link></td>
                <td><span className="chip">{cl.plan}</span></td>
                <td className="r num">{cl.monthlyFee ? won(cl.monthlyFee) : '—'}</td>
                <td>{last ? <Link href={`/project?id=${last.id}`} className="last-p"><b>{last.name}</b><ProgressBar done={lastDone} started={lastCs} total={Math.max(last.target, lastCs)} /></Link> : <span className="muted sm">없음</span>}</td>
                <td className={`r num ${working ? '' : 'zero'}`}>{working || '·'}</td>
                <td className="r num">{done}편</td>
                <td className="r num"><b>{newp}명</b></td>
                <td className="r"><button className="btn ghost sm" onClick={() => setForm({ id: cl.id, name: cl.name, short: cl.short, plan: cl.plan, monthlyFee: cl.monthlyFee, director: cl.director })}><Icon name="edit" />수정</button></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={9} className="muted">조건에 맞는 고객이 없어요.</td></tr>}
          </tbody>
        </table>
      </div>
      {form && (
        <div className="ov" onClick={(e) => e.target === e.currentTarget && setForm(null)} onKeyDown={(e) => e.key === 'Escape' && setForm(null)}>
          <div className="dlg sm" role="dialog" aria-modal="true" aria-labelledby="cl-t">
            <div className="dlg-h"><h2 id="cl-t">{form.id ? '고객 수정' : '고객 추가'}</h2><button className="btn ghost sm x" onClick={() => setForm(null)} aria-label="닫기"><Icon name="x" /></button></div>
            <form className="dlg-b form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
              <label>한의원 이름 <input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
              <label>대표 원장님 <input value={form.director} onChange={(e) => setForm({ ...form, director: e.target.value })} placeholder="이름" /></label>
              <div className="split">
                <label>짧은 이름 <input value={form.short} onChange={(e) => setForm({ ...form, short: e.target.value })} placeholder="프로젝트 이름에 쓰여요" /></label>
                <label>플랜
                  <select value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value, monthlyFee: planOf(e.target.value)?.fee ?? form.monthlyFee })}>
                    {PLANS.map((p) => <option key={p.name} value={p.name}>{p.name} · {p.note}</option>)}
                    {!planOf(form.plan) && <option value={form.plan}>{form.plan}</option>}
                  </select>
                </label>
              </div>
              <label>{planOf(form.plan)?.per === '1회' ? '1회 비용 (원)' : '월 제작비 (원)'} <input type="number" min={0} step={10000} value={form.monthlyFee} onChange={(e) => setForm({ ...form, monthlyFee: +e.target.value })} /></label>
              <button type="submit" hidden />
            </form>
            <div className="dlg-f">
              <button className="btn" onClick={() => setForm(null)}>취소</button>
              <button className="btn primary" onClick={submit} disabled={!!busy || !form.name.trim()}>저장</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
