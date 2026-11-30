'use client';

import { Missing, Screen, type ScreenCtx } from '@/components/Screen';
import { ContentsView } from '@/components/ContentsView';
import { TopBar } from '@/components/TopBar';
import { isMockAI } from '@/lib/ai';
import { todayKST } from '@/lib/domain';
import { listClients, listContents, listProjects } from '@/lib/repo';


function ContentsPageInner({ user, sp }: ScreenCtx) {
  const projects = listProjects();
  return (
    <>
      <TopBar user={user} mockAI={isMockAI()} />
      <main className="wrap">
        <ContentsView contents={listContents().filter((c) => projects.some((p) => p.id === c.projectId))} projects={projects} clients={listClients()} user={user} today={todayKST()} openNew={sp.new === '1'} />
      </main>
    </>
  );
}

export default function ContentsPage() {
  return <Screen>{(ctx) => <ContentsPageInner {...ctx} />}</Screen>;
}
