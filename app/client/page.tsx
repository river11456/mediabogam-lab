'use client';

import { Missing, Screen, type ScreenCtx } from '@/components/Screen';
import { ClientDetail } from '@/components/ClientDetail';
import { TopBar } from '@/components/TopBar';
import { isMockAI } from '@/lib/ai';
import { todayKST } from '@/lib/domain';
import { getClient, listContents, listProjects } from '@/lib/repo';


/* 고객 한 곳: ① 인터뷰 · ② 설계 (처음 1회 + 분기 갱신) 와 회차 목록 */
function ClientPageInner({ user, sp }: ScreenCtx) {
  const id = sp.id ?? '';
  const client = getClient(id);
  if (!client) return <Missing user={user} />;
  const projects = listProjects().filter((p) => p.clientId === client.id);
  const contents = listContents().filter((c) => !c.archived && projects.some((p) => p.id === c.projectId));
  return (
    <>
      <TopBar user={user} mockAI={isMockAI()} />
      <main className="wrap">
        <ClientDetail client={client} projects={projects} contents={contents} today={todayKST()} />
      </main>
    </>
  );
}

export default function ClientPage() {
  return <Screen>{(ctx) => <ClientPageInner {...ctx} />}</Screen>;
}
