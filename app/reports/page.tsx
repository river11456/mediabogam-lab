'use client';

import { Missing, Screen, type ScreenCtx } from '@/components/Screen';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { TopBar } from '@/components/TopBar';
import { isMockAI } from '@/lib/ai';
import { fmtN, period, won } from '@/lib/domain';
import { IMPACT } from '@/lib/impact';
import { listClients, listContents, listProjects } from '@/lib/repo';


const f = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/* 리포트: 프로젝트별 성과 / 제작 시간 전후 비교 */
function ReportsPageInner({ user, sp }: ScreenCtx) {
  const tab = sp.tab === 'time' ? 'time' : 'result';
  const allProjects = listProjects();
  const clients = listClients();
  const cid = clients.some((c) => c.id === sp.c) ? sp.c! : '';
  const projects = allProjects.filter((p) => !cid || p.clientId === cid);
  const contents = listContents().filter((c) => !c.archived);
  const rows = projects.map((p) => {
    const cs = contents.filter((c) => c.projectId === p.id), m = cs.filter((c) => c.metrics);
    const sum = (k: 'views' | 'react' | 'action' | 'newp') => m.reduce((a, c) => a + (c.metrics?.[k] ?? 0), 0);
    const per = p.budget && cs.length ? p.budget / Math.max(p.target, cs.length) : null;
    const newp = sum('newp');
    return { p, spent: per ? per * m.length : 0, posted: m.length, views: sum('views'), action: sum('action'), newp, cost: per && newp ? (per * m.length) / newp : null };
  });
  const tot = rows.reduce((a, r) => ({ posted: a.posted + r.posted, views: a.views + r.views, action: a.action + r.action, newp: a.newp + r.newp, spent: a.spent + r.spent }), { posted: 0, views: 0, action: 0, newp: 0, spent: 0 });
  const sorted = [...rows].sort((a, b) => b.p.startDate.localeCompare(a.p.startDate) || b.newp - a.newp);
  const before = IMPACT.steps.reduce((a, s) => a + s.before, 0), after = IMPACT.steps.reduce((a, s) => a + s.after, 0);
  const max = Math.max(...IMPACT.steps.map((s) => s.before));

  return (
    <>
      <TopBar user={user} mockAI={isMockAI()} />
      <main className="wrap">
        <section className="page-head"><div><h1>리포트</h1></div></section>
        <nav className="chips" style={{ marginBottom: 20 }}>
          <Link href="/reports" aria-current={tab === 'result' ? 'page' : undefined}>회차별 성과</Link>
          <Link href="/reports?tab=time" aria-current={tab === 'time' ? 'page' : undefined}>제작 시간 전후 비교</Link>
        </nav>
        {tab === 'result' ? (
          <>
          <div className="filters">
            <nav className="chips">
              <Link href="/reports" aria-current={!cid ? 'page' : undefined}>전체 고객</Link>
              {clients.map((c) => <Link key={c.id} href={`/reports?c=${c.id}`} aria-current={cid === c.id ? 'page' : undefined}>{c.short}</Link>)}
            </nav>
          </div>
          <section className="figures compact" style={{ marginBottom: 20 }}>
            <ul style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
              <li><b>{tot.posted}<small>편</small></b><span>게시</span></li>
              <li><b>{fmtN(tot.views)}</b><span>조회</span></li>
              <li><b>{fmtN(tot.action)}</b><span>문의</span></li>
              <li className="key"><b>{tot.newp}<small>명</small></b><span>신환</span></li>
              <li className="key"><b>{tot.newp && tot.spent ? fmtN(Math.round(tot.spent / tot.newp)) : '—'}{tot.newp && tot.spent ? <small>원</small> : null}</b><span>신환당 비용</span></li>
            </ul>
          </section>
          <div className="tbl-wrap">
            <table>
              <thead><tr><th>회차</th><th className="r">게시</th><th className="r">조회</th><th className="r">문의</th><th className="r">신환</th><th className="r">신환당 비용</th><th /></tr></thead>
              <tbody>
                {sorted.map(({ p, posted, views, action, newp, cost }) => (
                  <tr key={p.id}>
                    <td><b>{p.name} 성과</b><div className="muted sm num">{period(p)}</div></td>
                    <td className="r num">{posted}편</td>
                    <td className="r num">{posted ? fmtN(views) : '—'}</td>
                    <td className="r num">{posted ? fmtN(action) : '—'}</td>
                    <td className="r num"><b>{posted ? `${newp}명` : '—'}</b></td>
                    <td className="r num">{cost ? won(cost) : '—'}</td>
                    <td className="r"><Link className="btn sm" href={`/project?id=${p.id}&modal=proof`}>상세 <Icon name="out" className="ic go" /></Link></td>
                  </tr>
                ))}
                {rows.length === 0 && <tr><td colSpan={7} className="muted">프로젝트가 없어요.</td></tr>}
              </tbody>
            </table>
          </div>
          </>
        ) : (
          <>
            <section className="figures compact">
              <ul style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                <li><b>{f(before)}<small>{IMPACT.unit}</small></b><span>도입 전 · 편당</span></li>
                <li className="key"><b>{f(after)}<small>{IMPACT.unit}</small></b><span>도입 후 · 편당</span></li>
                <li><b>{Math.round((1 - after / before) * 100)}<small>%</small></b><span>단축</span></li>
              </ul>
            </section>
            {!IMPACT.measured && <p style={{ margin: '16px 0 0' }}><span className="ph">예시 수치 · 실제 측정 후 교체</span></p>}
            <section className="block">
              <div className="ba-rows">
                {IMPACT.steps.map((s) => (
                  <div className="ba-row" key={s.no}>
                    <i>STEP {s.no}</i>
                    <b>{s.name}</b>
                    <div className="ba-bars" role="img" aria-label={`${s.name}: ${f(s.before)}${IMPACT.unit}에서 ${f(s.after)}${IMPACT.unit}로`}>
                      <span className="b" style={{ width: `${(s.before / max) * 100}%` }} />
                      <span className="a" style={{ width: `${(s.after / max) * 100}%` }} />
                    </div>
                    <span className="v">{f(s.before)} → <b>{f(s.after)}</b> {IMPACT.unit}</span>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </>
  );
}

export default function ReportsPage() {
  return <Screen>{(ctx) => <ReportsPageInner {...ctx} />}</Screen>;
}
