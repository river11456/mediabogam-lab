'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { resetDemo } from '@/app/actions';
import { resetLocal } from '@/lib/db';
import { Icon } from './Icon';
import { useRun } from './useRun';

/** 모든 데이터를 지우고 모두 지우고 예시 데이터 넣기 (설정 화면) */
export function ResetDemo() {
  const [ask, setAsk] = useState(false);
  const { run, busy } = useRun();
  const router = useRouter();
  if (!ask) return <button className="btn sm" onClick={() => setAsk(true)}><Icon name="undo" />모두 지우고 예시 데이터 넣기</button>;
  return (
    <span className="foot-links">
      고객·프로젝트·콘텐츠·일정이 모두 지워지고 예시로 바뀌어요.
      <button className="btn danger sm" disabled={!!busy} onClick={async () => { const r = await run('reset', () => resetDemo()); setAsk(false); if (r?.ok) router.refresh(); }}>
        {busy ? '되돌리는 중…' : '되돌리기'}
      </button>
      <button className="btn sm" onClick={() => setAsk(false)}>취소</button>
    </span>
  );
}

/** 이 브라우저에서 바꾼 내용을 지우고 처음 시연 데이터로 되돌려요 */
export function ResetLocal() {
  const [ask, setAsk] = useState(false);
  if (!ask) return <button className="btn sm" style={{ marginLeft: 8 }} onClick={() => setAsk(true)}><Icon name="undo" />처음 상태로 되돌리기</button>;
  return (
    <span style={{ marginLeft: 8, display: 'inline-flex', gap: 6 }}>
      <button className="btn danger sm" onClick={() => resetLocal()}>되돌리기</button>
      <button className="btn sm" onClick={() => setAsk(false)}>취소</button>
    </span>
  );
}
