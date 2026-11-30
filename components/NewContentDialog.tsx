'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createContent } from '@/app/actions';
import { addDays, FORMATS, TEAM, type Project } from '@/lib/domain';
import { Icon } from './Icon';
import { useRun } from './useRun';

/** 콘텐츠 직접 추가 (주제 선정을 거치지 않고 카드 만들기) */
export function NewContentDialog({ projects, projectId, user, today, onClose }: { projects: Project[]; projectId?: string; user: string; today: string; onClose: () => void }) {
  const router = useRouter();
  const { run, busy } = useRun();
  const [f, setF] = useState({ projectId: projectId ?? projects[0]?.id ?? '', title: '', question: '', assignee: user, due: addDays(today, 14), format: FORMATS[0] });
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  const submit = async () => {
    const r = await run('newc', () => createContent(f));
    if (r?.ok && r.data) { onClose(); router.push(`/content?id=${r.data.id}`); }
  };
  return (
    <div className="ov" onClick={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="dlg sm" role="dialog" aria-modal="true" aria-labelledby="nc-t">
        <div className="dlg-h"><h2 id="nc-t">콘텐츠 추가</h2><button className="btn ghost sm x" onClick={onClose} aria-label="닫기"><Icon name="x" /></button></div>
        <form className="dlg-b form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <label>제목 <input autoFocus value={f.title} onChange={(e) => set('title', e.target.value)} /></label>
          <label>환자 질문 (선택) <input value={f.question} onChange={(e) => set('question', e.target.value)} /></label>
          {!projectId && (
            <label>프로젝트
              <select value={f.projectId} onChange={(e) => set('projectId', e.target.value)}>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            </label>
          )}
          <div className="split">
            <label>담당 <select value={f.assignee} onChange={(e) => set('assignee', e.target.value)}>{TEAM.map((t) => <option key={t}>{t}</option>)}</select></label>
            <label>형식 <select value={f.format} onChange={(e) => set('format', e.target.value)}>{FORMATS.map((t) => <option key={t}>{t}</option>)}</select></label>
          </div>
          <label>마감 <input type="date" value={f.due} onChange={(e) => set('due', e.target.value)} /></label>
          <button type="submit" hidden />
        </form>
        <div className="dlg-f">
          <button className="btn" onClick={onClose}>취소</button>
          <button className="btn primary" onClick={submit} disabled={!!busy || !f.title.trim()}>{busy ? '추가하는 중…' : '추가'}</button>
        </div>
      </div>
    </div>
  );
}
