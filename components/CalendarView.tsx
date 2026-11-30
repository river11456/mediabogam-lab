'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { deleteEvent, saveEvent } from '@/app/actions';
import {
  addDays, addMonths, CAL_TYPES, EVENT_KINDS, mmdd, monthLong, STAGES, TEAM,
  type CalType, type Client, type ContentDates, type Project, type Stage, type TeamEvent,
} from '@/lib/domain';
import { Icon } from './Icon';
import { useRun } from './useRun';

export interface CalContent { id: string; projectId: string; title: string; stage: Stage; assignee: string; due: string; dates: ContentDates; rework: boolean }

/** 캘린더 한 칸에 놓이는 일정. 같은 날 같은 프로젝트의 같은 종류는 하나로 묶어요 */
interface CalItem {
  key: string; date: string; type: CalType; label: string; time: string;
  clientId: string | null; done: boolean; late: boolean;
  contents: CalContent[]; event?: TeamEvent; projectId?: string; span?: 'first' | 'mid' | 'last';
}

const WEEK = ['월', '화', '수', '목', '금', '토', '일'];
const dowMon = (d: string) => (new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7;
const weekStart = (d: string) => addDays(d, -dowMon(d));
const TYPE_LABEL = Object.fromEntries(CAL_TYPES.map((t) => [t.key, t])) as Record<CalType, (typeof CAL_TYPES)[number]>;
/** 단계가 이 일정을 이미 지났는지 */
const passed = (stage: Stage, type: CalType) => STAGES.indexOf(stage) > ({ shoot: 1, edit: 2, review: 3, upload: 3, team: 9 } as Record<CalType, number>)[type];

type Form = { id?: string; title: string; kind: string; date: string; endDate: string; start: string; end: string; clientId: string; who: string[]; place: string; note: string };

export function CalendarView({ contents, projects, clients, events, user, today, initialDate, initialView = 'month', openNew }: {
  contents: CalContent[]; projects: Project[]; clients: Client[]; events: TeamEvent[]; user: string; today: string; initialDate?: string; initialView?: 'month' | 'week'; openNew?: boolean;
}) {
  const [view, setView] = useState<'month' | 'week'>(initialView);
  const [cursor, setCursor] = useState(initialDate ?? today);
  const [types, setTypes] = useState<Set<CalType>>(new Set(CAL_TYPES.map((t) => t.key)));
  const [who, setWho] = useState('');
  const [clientId, setClientId] = useState('');
  const [colorBy, setColorBy] = useState<'type' | 'client'>('type');
  const [day, setDay] = useState<string | null>(null);
  const [form, setForm] = useState<Form | null>(openNew ? { title: '', kind: '미팅', date: today, endDate: '', start: '', end: '', clientId: '', who: [user], place: '', note: '' } : null);
  const { run, busy } = useRun();

  const P = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);
  const clientIdx = useMemo(() => new Map(clients.map((c, i) => [c.id, i])), [clients]);

  const items = useMemo(() => {
    const groups = new Map<string, CalItem>();
    const push = (c: CalContent, type: CalType, date?: string) => {
      if (!date) return;
      const p = P.get(c.projectId);
      const key = `${type}|${c.projectId}|${date}`;
      const done = passed(c.stage, type) || (type === 'upload' && c.stage === 'done');
      const g = groups.get(key) ?? { key, date, type, label: '', time: '', clientId: p?.clientId ?? null, done: true, late: false, contents: [], projectId: c.projectId };
      g.contents.push(c);
      g.done = g.done && done;
      g.late = g.late || (!done && date < today);
      groups.set(key, g);
    };
    contents.forEach((c) => {
      if (who && c.assignee !== who) return;
      if (c.stage !== 'done') { push(c, 'shoot', c.dates.shoot); push(c, 'edit', c.dates.edit); push(c, 'review', c.dates.review); }
      push(c, 'upload', c.due);
    });
    const out: CalItem[] = [...groups.values()].map((g) => ({ ...g, label: g.contents.length > 1 ? `${P.get(g.projectId!)?.name ?? ''} ${g.contents.length}편` : g.contents[0].title }));
    events.forEach((e) => {
      if (who && e.who.length && !e.who.includes(who)) return;
      // 여러 날 일정은 기간의 날마다 한 칸씩
      const last = e.endDate && e.endDate > e.date ? e.endDate : e.date;
      for (let d = e.date, n = 0; d <= last && n < 62; d = addDays(d, 1), n++) {
        out.push({ key: `ev|${e.id}|${d}`, date: d, type: 'team', label: e.title, time: d === e.date ? e.start : '', clientId: e.clientId, done: last < today, late: false, contents: [], event: e, span: last > e.date ? (d === e.date ? 'first' : d === last ? 'last' : 'mid') : undefined });
      }
    });
    return out
      .filter((x) => types.has(x.type) && (!clientId || x.clientId === clientId))
      .sort((a, b) => a.date.localeCompare(b.date) || Number(b.type === 'team') - Number(a.type === 'team') || a.time.localeCompare(b.time) || a.type.localeCompare(b.type));
  }, [contents, events, P, who, clientId, types, today]);

  const byDate = useMemo(() => {
    const m = new Map<string, CalItem[]>();
    items.forEach((x) => { const l = m.get(x.date); if (l) l.push(x); else m.set(x.date, [x]); });
    return m;
  }, [items]);

  const month = cursor.slice(0, 7);
  const days = useMemo(() => {
    if (view === 'week') { const s = weekStart(cursor); return Array.from({ length: 7 }, (_, i) => addDays(s, i)); }
    const first = month + '-01', s = weekStart(first), last = addDays(addMonths(month, 1) + '-01', -1);
    const n = Math.ceil((dowMon(first) + Number(last.slice(8))) / 7) * 7;
    return Array.from({ length: n }, (_, i) => addDays(s, i));
  }, [view, cursor, month]);
  const move = (dir: number) => setCursor(view === 'week' ? addDays(cursor, dir * 7) : addMonths(month, dir) + '-01');
  const title = view === 'week' ? `${mmdd(days[0])} – ${mmdd(days[6])}` : monthLong(month);

  const tone = (x: CalItem) => colorBy === 'client' && x.clientId ? `cl${(clientIdx.get(x.clientId) ?? 0) % 12}` : x.event ? `kd${Math.max(0, (EVENT_KINDS as readonly string[]).indexOf(x.event.kind))}` : `ty-${x.type}`;
  const toggleType = (k: CalType) => setTypes((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const newEvent = (date: string) => setForm({ title: '', kind: '미팅', date, endDate: '', start: '', end: '', clientId: '', who: [user], place: '', note: '' });
  const editEvent = (e: TeamEvent) => setForm({ id: e.id, title: e.title, kind: e.kind, date: e.date, endDate: e.endDate, start: e.start, end: e.end, clientId: e.clientId ?? '', who: e.who, place: e.place, note: e.note });

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { if (form) setForm(null); else setDay(null); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [form]);

  const chip = (x: CalItem, full = false) => {
    const cls = `cal-ev ${tone(x)} ${x.done ? 'done' : ''} ${x.late ? 'late' : ''} ${x.span ? 'span ' + x.span : ''} ${x.span && dowMon(x.date) === 0 ? 'rs' : ''}`;
    const inner = (
      <>
        {x.type !== 'team' ? <span className="k">{TYPE_LABEL[x.type].short}</span> : x.time ? <span className="k">{x.time}</span> : null}
        <span className="l">{x.label}</span>
      </>
    );
    const tip = `${TYPE_LABEL[x.type].label} · ${x.label}`;
    if (x.event) return <button key={x.key} className={cls} title={tip} onClick={() => editEvent(x.event!)}>{inner}</button>;
    if (x.contents.length === 1) return <Link key={x.key} className={cls} title={tip} href={`/content?id=${x.contents[0].id}`}>{inner}</Link>;
    return <button key={x.key} className={cls} title={tip} onClick={() => setDay(x.date)}>{inner}{full ? null : null}</button>;
  };

  // 오른쪽 목록: 오늘부터의 일정 10건 (여러 날 일정은 한 번만)
  const agenda = useMemo(() => {
    const seen = new Set<string>();
    return items.filter((x) => {
      if (x.done && !x.event) return false;
      if (x.event) { if ((x.event.endDate || x.event.date) < today || seen.has(x.event.id)) return false; seen.add(x.event.id); return true; }
      return x.date >= today;
    }).slice(0, 10);
  }, [items, today]);
  const cap = view === 'week' ? 99 : 4;
  const dayItems = day ? byDate.get(day) ?? [] : [];

  return (
    <>
      <section className="page-head">
        <div><h1>캘린더</h1></div>
        <div className="head-actions"><button className="btn primary" onClick={() => newEvent(today)}><Icon name="plus" />일정 추가</button></div>
      </section>

      <div className="cal-bar">
        <div className="cal-nav">
          <button className="btn sm" onClick={() => move(-1)} aria-label="이전"><Icon name="back" /></button>
          <button className="btn sm" onClick={() => setCursor(today)}>오늘</button>
          <button className="btn sm" onClick={() => move(1)} aria-label="다음"><Icon name="arrow" /></button>
          <h2>{title}</h2>
        </div>
        <div className="filter-r">
          <div className="chips seg">
            <button aria-pressed={view === 'month'} onClick={() => setView('month')}>월</button>
            <button aria-pressed={view === 'week'} onClick={() => setView('week')}>주</button>
          </div>
          <select value={who} onChange={(e) => setWho(e.target.value)} aria-label="담당"><option value="">담당 전체</option>{TEAM.map((t) => <option key={t} value={t}>{t === user ? `${t} (나)` : t}</option>)}</select>
          <select value={clientId} onChange={(e) => setClientId(e.target.value)} aria-label="고객"><option value="">고객 전체</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select value={colorBy} onChange={(e) => setColorBy(e.target.value as 'type' | 'client')} aria-label="색 기준"><option value="type">색: 일정 종류</option><option value="client">색: 고객</option></select>
        </div>
      </div>
      <div className="cal-legend">
        {contents.length > 0 && CAL_TYPES.map((t) => (
          <button key={t.key} className={`cal-ev ${colorBy === 'type' ? 'ty-' + t.key : 'plain'} ${types.has(t.key) ? '' : 'off'}`} aria-pressed={types.has(t.key)} onClick={() => toggleType(t.key)}>
            <span className="l">{t.label}</span>
          </button>
        ))}
        {colorBy === 'type' && events.length > 0 && (
          <div className="cal-kinds">{EVENT_KINDS.filter((k) => events.some((e) => e.kind === k)).map((k) => <span key={k} className={`kd${(EVENT_KINDS as readonly string[]).indexOf(k)}`}><i />{k}</span>)}</div>
        )}
      </div>
      <div className="cal-wrap">
      <div className={`cal ${view}`}>
        {WEEK.map((w, i) => <div key={w} className={`cal-dow ${i > 4 ? 'we' : ''}`}>{w}</div>)}
        {days.map((d) => {
          const list = byDate.get(d) ?? [];
          const out = view === 'month' && d.slice(0, 7) !== month;
          return (
            <div key={d} className={`cal-cell ${out ? 'out' : ''} ${d === today ? 'today' : ''} ${dowMon(d) === 6 || list.some((x) => x.event?.kind === '공휴일') ? 'red' : ''}`}>
              <div className="cal-d">
                <button className="dnum" onClick={() => setDay(d)} aria-label={`${mmdd(d)} 일정 보기`}>{Number(d.slice(8)) === 1 || view === 'week' ? mmdd(d) : Number(d.slice(8))}</button>
                <button className="add" onClick={() => newEvent(d)} aria-label={`${mmdd(d)}에 일정 추가`}><Icon name="plus" /></button>
              </div>
              {list.slice(0, cap).map((x) => chip(x))}
              {list.length > cap && <button className="cal-more" onClick={() => setDay(d)}>+{list.length - cap}개</button>}
            </div>
          );
        })}
      </div>
        <aside className="agenda card">
          <div className="card-h"><h2>다가오는 일정</h2></div>
          {agenda.length === 0 && <p className="rows-empty">다가오는 일정이 없어요.</p>}
          {agenda.map((x) => {
            const when = <time>{mmdd(x.event?.date ?? x.date)}{x.event?.endDate ? `~${+x.event.endDate.slice(8)}` : ''}</time>;
            const body = <span>{x.type !== 'team' ? <small>{TYPE_LABEL[x.type].short} </small> : null}{x.label}{x.time ? <small> {x.time}</small> : null}</span>;
            if (x.event) return <button key={x.key} className={`ev ${tone(x)}`} onClick={() => editEvent(x.event!)}><i />{when}{body}</button>;
            if (x.contents.length === 1) return <Link key={x.key} className={`ev ${tone(x)}`} href={`/content?id=${x.contents[0].id}`}><i />{when}{body}</Link>;
            return <button key={x.key} className={`ev ${tone(x)}`} onClick={() => setDay(x.date)}><i />{when}{body}</button>;
          })}
        </aside>
      </div>

      {day && (
        <div className="ov" onClick={(e) => e.target === e.currentTarget && setDay(null)}>
          <div className="dlg sm" role="dialog" aria-modal="true" aria-labelledby="day-t">
            <div className="dlg-h"><h2 id="day-t">{mmdd(day)} ({WEEK[dowMon(day)]}) · {dayItems.length}건</h2><button className="btn ghost sm x" onClick={() => setDay(null)} aria-label="닫기"><Icon name="x" /></button></div>
            <div className="dlg-b day-list">
              {dayItems.length === 0 && <p className="muted sm">일정이 없어요.</p>}
              {dayItems.map((x) => x.event ? (
                <button key={x.key} className={`day-row ${tone(x)}`} onClick={() => { setDay(null); editEvent(x.event!); }}>
                  <i>{x.time || x.event.kind}</i>
                  <span><b>{x.label}</b><p>{[x.event.kind, clients.find((c) => c.id === x.clientId)?.name, x.event.place, x.event.who.join('·')].filter(Boolean).join(' · ')}</p></span>
                </button>
              ) : x.contents.map((c) => (
                <Link key={x.key + c.id} className={`day-row ${tone(x)} ${x.done ? 'done' : ''}`} href={`/content?id=${c.id}`}>
                  <i>{TYPE_LABEL[x.type].short}</i>
                  <span><b>{c.title}</b><p>{P.get(c.projectId)?.name} · {c.assignee}{!passed(c.stage, x.type) && x.date < today && c.stage !== 'done' ? ' · 지남' : ''}</p></span>
                </Link>
              )))}
            </div>
            <div className="dlg-f"><button className="btn" onClick={() => { const d = day; setDay(null); newEvent(d); }}><Icon name="plus" />이 날 일정 추가</button></div>
          </div>
        </div>
      )}

      {form && (
        <div className="ov" onClick={(e) => e.target === e.currentTarget && setForm(null)}>
          <div className="dlg sm" role="dialog" aria-modal="true" aria-labelledby="ev-t">
            <div className="dlg-h"><h2 id="ev-t">{form.id ? '일정 수정' : '일정 추가'}</h2><button className="btn ghost sm x" onClick={() => setForm(null)} aria-label="닫기"><Icon name="x" /></button></div>
            <form className="dlg-b form" onSubmit={async (e) => { e.preventDefault(); const r = await run('ev', () => saveEvent(form)); if (r?.ok) setForm(null); }}>
              <label>일정 이름 <input autoFocus value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
              <div className="split">
                <label>종류 <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>{EVENT_KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
                <label>고객 (선택) <select value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })}><option value="">없음</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
              </div>
              <div className="split">
                <label>날짜 <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
                <label>끝나는 날 (여러 날일 때) <input type="date" value={form.endDate} min={form.date} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></label>
              </div>
              <div className="split">
                <label>시작 시간 <input type="time" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} /></label>
                <label>끝 시간 <input type="time" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} /></label>
              </div>
              <div className="who-pick">
                <span className="sm muted">참석</span>
                {TEAM.map((t) => (
                  <label key={t} className={`chip ${form.who.includes(t) ? 'accent' : ''}`}>
                    <input type="checkbox" hidden checked={form.who.includes(t)} onChange={(e) => setForm({ ...form, who: e.target.checked ? [...form.who, t] : form.who.filter((w) => w !== t) })} />{t}
                  </label>
                ))}
              </div>
              <label>장소 <input value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} /></label>
              <label>메모 <textarea rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
              <button type="submit" hidden />
            </form>
            <div className="dlg-f">
              {form.id && <button className="btn ghost" style={{ marginRight: 'auto', color: 'var(--danger)' }} disabled={!!busy} onClick={async () => { const r = await run('evd', () => deleteEvent(form.id!)); if (r?.ok) setForm(null); }}><Icon name="trash" />삭제</button>}
              <button className="btn" onClick={() => setForm(null)}>취소</button>
              <button className="btn primary" disabled={!!busy || !form.title.trim()} onClick={async () => { const r = await run('ev', () => saveEvent(form)); if (r?.ok) setForm(null); }}>저장</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
