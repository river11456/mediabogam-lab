'use client';

import { Missing, Screen, type ScreenCtx } from '@/components/Screen';
import { ContentView } from '@/components/ContentView';
import { TopBar } from '@/components/TopBar';
import { isMockAI } from '@/lib/ai';
import { todayKST } from '@/lib/domain';
import { getContent, getProject, listHistory } from '@/lib/repo';


function ContentPageInner({ user, sp }: ScreenCtx) {
  const id = sp.id ?? '';
  const c = getContent(id);
  if (!c) return <Missing user={user} />;
  const p = getProject(c.projectId)!;
  const mock = isMockAI();
  return (
    <>
      <TopBar user={user} mockAI={mock} crumbs={[['프로젝트', '/projects'], [p.name, `/project?id=${p.id}`], [c.title]]} />
      <main className="wrap">
        <ContentView key={c.id} c={c} project={p} history={listHistory(c.id)} today={todayKST()} mockAI={mock} />
      </main>
    </>
  );
}

export default function ContentPage() {
  return <Screen>{(ctx) => <ContentPageInner {...ctx} />}</Screen>;
}
