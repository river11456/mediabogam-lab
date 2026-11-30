'use client';

import { useMemo, useState } from 'react';
import { STAGES, stageLabel, TEAM, type Client, type Content, type Project, type Stage } from '@/lib/domain';
import { ContentRow } from './ContentRow';
import { Icon } from './Icon';
import { NewContentDialog } from './NewContentDialog';

type StageF = 'working' | Stage | 'archived';

const PAGE = 40;

export function ContentsView({ contents, projects, clients, user, today, openNew }: { contents: Content[]; projects: Project[]; clients: Client[]; user: string; today: string; openNew?: boolean }) {
  const [stage, setStage] = useState<StageF>('working');
  const [who, setWho] = useState('');
  const [pid, setPid] = useState('');
  const [cid, setCid] = useState('');
  const [only, setOnly] = useState<'' | 'late' | 'rework'>('');
  const [limit, setLimit] = useState(PAGE);
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(!!openNew && projects.length > 0);
  const live = contents.filter((c) => !c.archived);
  const n = (f: StageF) => f === 'archived' ? contents.filter((c) => c.archived).length : f === 'working' ? live.filter((c) => c.stage !== 'done').length : live.filter((c) => c.stage === f).length;
  const list = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return contents
      .filter((c) => stage === 'archived' ? c.archived : !c.archived && (stage === 'working' ? c.stage !== 'done' : c.stage === stage))
      .filter((c) => !who || c.assignee === who)
      .filter((c) => !pid || c.projectId === pid)
      .filter((c) => !cid || projects.find((p) => p.id === c.projectId)?.clientId === cid)
      .filter((c) => !only || (only === 'late' ? c.stage !== 'done' && c.due < today : !!c.rework))
      .filter((c) => !kw || (c.title + ' ' + c.question).toLowerCase().includes(kw))
      .sort((a, b) => stage === 'done' ? b.due.localeCompare(a.due) : a.due.localeCompare(b.due));
  }, [contents, stage, who, pid, cid, only, q, projects, today]);
  const pOpts = projects.filter((p) => !cid || p.clientId === cid);
  const tabs: [StageF, string][] = [['working', '제작 중'], ...STAGES.map((s) => [s, stageLabel(s)] as [StageF, string]), ['archived', '보관함']];

  return (
    <>
      <section className="page-head">
        <div><h1>콘텐츠</h1></div>
        <div className="head-actions"><button className="btn primary" onClick={() => setAdding(true)} disabled={!projects.length}><Icon name="plus" />콘텐츠 추가</button></div>
      </section>
      <div className="filters">
        <div className="chips">
          {tabs.map(([k, label]) => <button key={k} aria-pressed={stage === k} onClick={() => setStage(k)}>{label} <span className="num">{n(k)}</span></button>)}
        </div>
        <div className="filter-r">
          <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="담당자"><option value="">담당 전체</option>{TEAM.map((t) => <option key={t}>{t}</option>)}</select>
          <select value={only} onChange={(e) => setOnly(e.target.value as typeof only)} aria-label="상태"><option value="">상태 전체</option><option value="late">마감 지남</option><option value="rework">수정 요청 받음</option></select>
          <select value={cid} onChange={(e) => { setCid(e.target.value); setPid(''); }} aria-label="고객"><option value="">고객 전체</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select value={pid} onChange={(e) => setPid(e.target.value)} aria-label="프로젝트"><option value="">프로젝트 전체</option>
            {[...pOpts].sort((a, b) => a.name.localeCompare(b.name)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="제목·질문 검색" aria-label="검색" />
        </div>
      </div>
      <p className="count num muted">{list.length}편</p>
      <div className="rows">
        {list.length ? list.slice(0, limit).map((c) => <ContentRow key={c.id} c={c} projectName={projects.find((p) => p.id === c.projectId)?.name} today={today} />)
          : <p className="rows-empty">조건에 맞는 콘텐츠가 없어요.</p>}
        {list.length > limit && <button className="more" onClick={() => setLimit(limit + PAGE)}>{list.length - limit}편 더 보기</button>}
      </div>
      {adding && <NewContentDialog projects={projects} user={user} today={today} onClose={() => setAdding(false)} />}
    </>
  );
}
