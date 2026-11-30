'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { initDb } from '@/lib/db';
import { isMockAI } from '@/lib/ai';
import { getUser } from '@/lib/session';
import { getVersion, subscribe } from '@/lib/store';
import { TopBar } from './TopBar';

export interface ScreenCtx { user: string; sp: Record<string, string | undefined> }

/* 모든 화면의 틀.
   데이터는 이 브라우저 안(localStorage)에 있어요. 처음 열면 시연 데이터를 불러오고,
   무언가 바뀔 때마다(버전이 올라갈 때마다) 화면을 다시 그려요. */
function Inner({ children }: { children: (ctx: ScreenCtx) => ReactNode }) {
  const params = useSearchParams();
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  useSyncExternalStore(subscribe, getVersion, () => 0);
  useEffect(() => { initDb().then(() => setState('ready')).catch((e) => { console.error(e); setState('error'); }); }, []);
  if (state === 'loading') return <main className="wrap"><p className="muted" style={{ paddingTop: 40 }}>불러오는 중…</p></main>;
  if (state === 'error') return <main className="wrap"><p style={{ paddingTop: 40 }}>데이터를 불러오지 못했어요. 새로 고침해 주세요.</p></main>;
  return <>{children({ user: getUser(), sp: Object.fromEntries(params.entries()) })}</>;
}

export function Screen({ children }: { children: (ctx: ScreenCtx) => ReactNode }) {
  return <Suspense fallback={null}><Inner>{children}</Inner></Suspense>;
}

export function Missing({ user }: { user: string }) {
  return (
    <>
      <TopBar user={user} mockAI={isMockAI()} />
      <main className="wrap"><div className="empty" style={{ marginTop: 40 }}><span>찾을 수 없어요. 지워졌거나 주소가 바뀌었어요.</span><Link className="btn" href="/">내 할 일로</Link></div></main>
    </>
  );
}
