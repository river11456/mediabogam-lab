'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { askAssistant, assistantHello, runAssistantAction } from '@/app/assistant-actions';
import type { AssistReply } from '@/lib/assistant';
import { Icon } from './Icon';

type Msg = { from: 'me'; text: string } | ({ from: 'ai'; done?: boolean } & AssistReply);

/** 모든 화면 오른쪽 아래의 AI 비서. 지금 보고 있는 화면을 알고 답해요. */
export function Assistant() {
  const qs = useSearchParams().toString();
  const path = usePathname() + (qs ? '?' + qs : '');
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [sug, setSug] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { if (open) assistantHello(path).then((r) => setSug(r.suggestions)).catch(() => {}); }, [open, path]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs, busy]);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  const push = (r: AssistReply) => { setMsgs((m) => [...m, { from: 'ai', ...r }]); if (r.suggestions) setSug(r.suggestions); };
  const ask = async (q: string) => {
    const v = q.trim();
    if (!v || busy) return;
    setText(''); setMsgs((m) => [...m, { from: 'me', text: v }]); setBusy(true);
    try { push(await askAssistant(v, path)); } catch { push({ text: '서버와 연결이 끊겼어요. 잠시 뒤 다시 시도해 주세요.' }); }
    setBusy(false);
  };
  const confirm = async (i: number, yes: boolean) => {
    const m = msgs[i];
    if (m.from !== 'ai' || !m.confirm || busy) return;
    setMsgs((all) => all.map((x, n) => (n === i ? { ...x, done: true } : x)));
    if (!yes) { push({ text: '실행하지 않았어요.' }); return; }
    setBusy(true);
    try { push(await runAssistantAction(m.confirm.action, path)); } catch { push({ text: '실행하다 오류가 났어요.' }); }
    setBusy(false);
  };

  if (!open) return <button className="as-fab" onClick={() => setOpen(true)} aria-label="AI 비서 열기"><Icon name="spark" />AI 비서</button>;
  return (
    <aside className="as" role="dialog" aria-label="AI 비서">
      <div className="as-h">
        <b><Icon name="spark" />AI 비서</b>
        {msgs.length > 0 && <button className="btn ghost sm" onClick={() => setMsgs([])}>지우기</button>}
        <button className="btn ghost sm x" onClick={() => setOpen(false)} aria-label="닫기"><Icon name="x" /></button>
      </div>
      <div className="as-b">
        {msgs.length === 0 && <p className="as-empty">할 일, 일정, 회차 상태를 묻거나 초안 만들기를 시킬 수 있어요.</p>}
        {msgs.map((m, i) => m.from === 'me' ? <div key={i} className="as-me">{m.text}</div> : (
          <div key={i} className="as-ai">
            <p>{m.text}</p>
            {m.items && m.items.length > 0 && (
              <ul>{m.items.map((it, n) => {
                const body = <><b>{it.label}</b>{it.sub && <small className={it.tone === 'hot' ? 'hot' : ''}>{it.sub}</small>}</>;
                return <li key={n}>{it.href ? <Link href={it.href}>{body}</Link> : <span>{body}</span>}</li>;
              })}</ul>
            )}
            {m.confirm && !m.done && (
              <div className="as-confirm">
                <button className="btn primary sm" disabled={busy} onClick={() => confirm(i, true)}><Icon name="spark" />{m.confirm.label}</button>
                <button className="btn sm" disabled={busy} onClick={() => confirm(i, false)}>취소</button>
              </div>
            )}
          </div>
        ))}
        {busy && <div className="as-ai"><p className="muted"><span className="spin" /> 확인하는 중…</p></div>}
        <div ref={end} />
      </div>
      <div className="as-sug">{sug.map((s) => <button key={s} disabled={busy} onClick={() => ask(s)}>{s}</button>)}</div>
      <form className="as-f" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
        <input ref={input} value={text} onChange={(e) => setText(e.target.value)} placeholder="물어보거나 시킬 일을 적어요" aria-label="AI 비서에게 보낼 말" />
        <button className="btn primary" type="submit" disabled={busy || !text.trim()} aria-label="보내기"><Icon name="arrow" /></button>
      </form>
    </aside>
  );
}
