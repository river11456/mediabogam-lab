'use client';

import { Missing, Screen, type ScreenCtx } from '@/components/Screen';
import { ProjectsView } from '@/components/ProjectsView';
import { TopBar } from '@/components/TopBar';
import { isMockAI } from '@/lib/ai';
import { todayKST } from '@/lib/domain';
import { listClients, listContents, listProjects } from '@/lib/repo';


function ProjectsPageInner({ user, sp }: ScreenCtx) {
  return (
    <>
      <TopBar user={user} mockAI={isMockAI()} />
      <main className="wrap">
        <ProjectsView clients={listClients()} projects={listProjects()} contents={listContents().filter((c) => !c.archived)} today={todayKST()} openNew={sp.new === '1'} />
      </main>
    </>
  );
}

export default function ProjectsPage() {
  return <Screen>{(ctx) => <ProjectsPageInner {...ctx} />}</Screen>;
}
