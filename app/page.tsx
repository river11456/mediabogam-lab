'use client';

import { Missing, Screen, type ScreenCtx } from '@/components/Screen';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { ProgressBar } from '@/components/ProgressBar';
import { TopBar } from '@/components/TopBar';
import { isMockAI } from '@/lib/ai';
import { briefing } from '@/lib/assistant';
import {
  addDays, checksDone, DATE_LABEL, dday, EVENT_KINDS, koDateLabel, mmdd, period, roundLeft, SM, STAGES, TEAM, todayKST,
  type Content, type DateKey,
} from '@/lib/domain';
import { listClients, listContents, listEvents, listProjects } from '@/lib/repo';


const DOW = '일월화수목금토';
const dow = (d: string) => DOW[new Date(d + 'T12:00:00Z').getUTCDay()];

/* 내 할 일: 요약 → 할 일 → 일정 → 진행 중인 회차 */
function HomePageInner({ user, sp }: ScreenCtx) {
  const showAll = sp.all === '1';
  const today = todayKST(), week = addDays(today, 7), twoWeeks = addDays(today, 14);
  const projects = listProjects(), clients = listClients(), events = listEvents();
  const P = (id: string) => projects.find((p) => p.id === id);
  const all = listContents().filter((c) => !c.archived && P(c.projectId));
  const active = all.filter((c) => c.stage !== 'done');
  const isReady = (c: Content) => { const [a, b] = checksDone(c); return a === b; };
  const byDue = (a: Content, b: Content) => Number(!!b.rework) - Number(!!a.rework) || a.due.localeCompare(b.due);
  const mine = active.filter((c) => c.assignee === user).sort(byDue);
  const tasks = showAll ? [...active].sort(byDue) : mine;
  const mineLate = mine.filter((c) => c.due <= today);

  // 일정: 팀 일정(내가 참석하거나 전체) + 내 콘텐츠의 단계별 날짜, 앞으로 2주
  type Ev = { date: string; time: string; title: string; tone: string; href: string; sub?: string };
  const evs: Ev[] = [];
  events.filter((e) => (e.endDate || e.date) >= today && e.date <= twoWeeks && (!e.who.length || e.who.includes(user))).forEach((e) => {
    const kd = Math.max(0, (EVENT_KINDS as readonly string[]).indexOf(e.kind));
    evs.push({ date: e.date < today ? today : e.date, time: e.endDate ? `~${mmdd(e.endDate)}` : e.start, title: e.title, tone: `kd${kd}`, href: `/calendar?d=${e.date}` });
  });
  mine.forEach((c) => (['shoot', 'edit', 'review'] as DateKey[]).forEach((k, n) => {
    const d = c.dates?.[k];
    if (d && d >= today && d <= twoWeeks && STAGES.indexOf(c.stage) <= n + 1) evs.push({ date: d, time: DATE_LABEL[k].slice(0, 2), title: c.title, tone: 'ty-' + k, href: `/content?id=${c.id}` });
  }));
  evs.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  const days = [...new Set(evs.map((e) => e.date))].slice(0, 6).map((d) => ({ d, items: evs.filter((e) => e.date === d) }));
  const todayEv = evs.filter((e) => e.date === today);
  const nextShoot = events.filter((e) => e.kind === '촬영' && e.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];

  const brief = briefing(user, today);

  const rounds = projects
    .map((p) => { const cs = all.filter((c) => c.projectId === p.id), live = cs.filter((c) => c.stage !== 'done'); return { p, cs, done: cs.length - live.length, total: Math.max(p.target, cs.length), late: live.filter((c) => c.due < today).length, rework: live.filter((c) => c.rework).length, ready: live.filter(isReady).length }; })
    .filter((x) => x.total ? x.done < x.total : x.p.endDate >= today)
    .sort((a, b) => a.p.endDate.localeCompare(b.p.endDate));
  const load = TEAM.map((t) => { const cs = active.filter((c) => c.assignee === t); return { t, n: cs.length, late: cs.filter((c) => c.due < today).length, rework: cs.filter((c) => c.rework).length, ready: cs.filter(isReady).length }; });
  const stageMix = (['plan', 'shoot', 'edit', 'review'] as const).map((st) => [SM[st].name, mine.filter((c) => c.stage === st).length] as const).filter((x) => x[1]).map(([n, c]) => `${n} ${c}`).join(' · ');

  return (
    <>
      <TopBar user={user} mockAI={isMockAI()} />
      <main className="wrap">
        <section className="page-head">
          <div><p className="tag">{koDateLabel(today).replace(/\((.)\)/, '$1요일')}</p><h1>{user}님의 할 일</h1></div>
          <div className="head-actions">
            <Link className="btn" href="/calendar?new=1"><Icon name="plus" />일정 추가</Link>
            <Link className="btn primary" href={projects.length ? '/contents?new=1' : '/projects?new=1'}><Icon name="plus" />{projects.length ? '콘텐츠 추가' : '프로젝트 만들기'}</Link>
          </div>
        </section>

        <section className="brief"><Icon name="spark" /><b>오늘 브리핑</b><span>{brief.line}{brief.first ? ` · 먼저 볼 것: ${brief.first.title}` : ''}</span>{brief.first && <Link href={`/content?id=${brief.first.id}`}>열기 →</Link>}</section>

        <section className="stats">
          <div className="stat"><span>오늘 일정</span><b>{todayEv.length}</b><small>{todayEv.length ? todayEv.slice(0, 2).map((e) => e.title).join(' · ') : '없음'}</small></div>
          <div className="stat"><span>내 담당 콘텐츠</span><b>{mine.length}</b><small>{stageMix || '없음'}</small></div>
          <div className={`stat ${mineLate.length ? 'hot' : ''}`}><span>오늘까지 마감</span><b>{mineLate.length}</b><small>{mineLate[0]?.title ?? '없음'}</small></div>
          <div className="stat"><span>다음 촬영</span><b>{nextShoot ? mmdd(nextShoot.date) : '—'}</b><small>{nextShoot ? `${nextShoot.title}${nextShoot.start ? ' · ' + nextShoot.start : ''}` : '잡힌 촬영 없음'}</small></div>
        </section>

        <div className="grid">
          <div>
            <section className="card">
              <div className="card-h"><h2>할 일</h2><span className="cnt">{tasks.length}</span>
                <nav className="tabs" style={{ marginLeft: 'auto' }}>
                  <Link href="/" aria-current={!showAll ? 'page' : undefined}>내 담당</Link>
                  <Link href="/?all=1" aria-current={showAll ? 'page' : undefined}>팀 전체</Link>
                </nav>
              </div>
              {tasks.length ? (
                <ul className="list">
                  {tasks.slice(0, 8).map((c) => (
                    <li key={c.id} className={c.rework ? 'is-rework' : ''}>
                      <span className={`badge st-${c.stage}`}>{SM[c.stage].name}</span>
                      <Link className="tt" href={`/content?id=${c.id}`}><b>{c.title}</b><small>{P(c.projectId)?.name}{showAll ? ` · ${c.assignee}` : ''}{c.rework ? ' · 수정 요청 받음' : ''}</small></Link>
                      <span className={`due ${c.due <= today ? 'now' : ''}`}>{c.due === today ? '오늘' : dday(c.due, today)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="rows-empty" style={{ borderTop: '1px solid var(--line)' }}>
                  {projects.length ? '할 일이 없어요.' : '아직 프로젝트가 없어요. 고객과 프로젝트를 먼저 만들어 주세요.'}
                </div>
              )}
              <Link className="more" href="/contents">콘텐츠 전체 보기</Link>
            </section>

            <section className="card">
              <div className="card-h"><h2>진행 중인 회차</h2><span className="cnt">{rounds.length}</span><Link className="link" href="/projects">프로젝트 →</Link></div>
              {rounds.length ? (
                <div className="tbl-wrap">
                  <table>
                    <thead><tr><th>회차</th><th>기간</th><th>진행</th><th>챙길 것</th></tr></thead>
                    <tbody>
                      {rounds.slice(0, 8).map(({ p, cs, done, total, late, rework, ready }) => {
                        const left = roundLeft(p, today);
                        return (
                          <tr key={p.id}>
                            <td><Link href={`/project?id=${p.id}`}><b>{p.name}</b></Link><small>{clients.find((c) => c.id === p.clientId)?.name}</small></td>
                            <td>{period(p)}<small className={left.state === 'over' ? 'bad-t' : ''}>{left.text}</small></td>
                            <td><ProgressBar done={done} started={cs.length} total={total} /></td>
                            <td><span className="row-tags" style={{ justifyContent: 'flex-start' }}>
                              {late > 0 && <span className="chip danger">마감 지남 {late}</span>}
                              {rework > 0 && <span className="chip danger">수정 요청 {rework}</span>}
                              {ready > 0 && <span className="chip accent">승인 대기 {ready}</span>}
                              {cs.length === 0 && <span className="chip warn">주제 선정 전</span>}
                            </span></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : <div className="rows-empty" style={{ borderTop: '1px solid var(--line)' }}>진행 중인 회차가 없어요.</div>}
            </section>
          </div>

          <div>
            <section className="card">
              <div className="card-h"><h2>일정</h2><Link className="link" href="/calendar">캘린더 →</Link></div>
              {days.length ? days.map(({ d, items }) => (
                <div className="day" key={d}>
                  <div className="day-h"><b>{d === today ? '오늘' : `${dow(d)}요일`}</b><span>{mmdd(d)}</span></div>
                  {items.map((e, i) => <Link key={i} className={`ev ${e.tone}`} href={e.href}><i />{e.time && <time>{e.time}</time>}<span>{e.title}</span></Link>)}
                </div>
              )) : <div className="rows-empty" style={{ borderTop: '1px solid var(--line)' }}>2주 안에 잡힌 일정이 없어요.</div>}
            </section>

            {active.length > 0 && (
              <section className="card">
                <div className="card-h"><h2>팀 현황</h2></div>
                <div className="tbl-wrap">
                  <table>
                    <thead><tr><th>담당</th><th className="r">진행</th><th className="r">마감 지남</th><th className="r">수정 요청</th><th className="r">승인 대기</th></tr></thead>
                    <tbody>
                      {load.map((x) => (
                        <tr key={x.t} className={x.t === user ? 'me-row' : ''}>
                          <td><b>{x.t}</b></td><td className="r num">{x.n}</td>
                          <td className={`r num ${x.late ? 'bad' : 'zero'}`}>{x.late || '·'}</td>
                          <td className={`r num ${x.rework ? 'bad' : 'zero'}`}>{x.rework || '·'}</td>
                          <td className={`r num ${x.ready ? '' : 'zero'}`}>{x.ready || '·'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
        </div>
      </main>
    </>
  );
}

export default function HomePage() {
  return <Screen>{(ctx) => <HomePageInner {...ctx} />}</Screen>;
}
