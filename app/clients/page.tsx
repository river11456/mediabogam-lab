'use client';

import { Missing, Screen, type ScreenCtx } from '@/components/Screen';
import { ClientsView } from '@/components/ClientsView';
import { TopBar } from '@/components/TopBar';
import { isMockAI } from '@/lib/ai';
import { listClients, listContents, listProjects } from '@/lib/repo';


function ClientsPageInner({ user, sp }: ScreenCtx) {
  return (
    <>
      <TopBar user={user} mockAI={isMockAI()} />
      <main className="wrap">
        <ClientsView clients={listClients()} projects={listProjects()} contents={listContents().filter((c) => !c.archived)} />
      </main>
    </>
  );
}

export default function ClientsPage() {
  return <Screen>{(ctx) => <ClientsPageInner {...ctx} />}</Screen>;
}
