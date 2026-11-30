'use client';

import { Missing, Screen, type ScreenCtx } from '@/components/Screen';
import { BoardView } from '@/components/BoardView';
import { TopBar } from '@/components/TopBar';
import { isMockAI } from '@/lib/ai';
import { todayKST } from '@/lib/domain';
import { getClient, getProject, listContents, listProjects, listQuestions } from '@/lib/repo';


function ProjectPageInner({ user, sp }: ScreenCtx) {
  const id = sp.id ?? '';
  const p = getProject(id);
  if (!p) return <Missing user={user} />;
  const cl = getClient(p.clientId)!;
  const prev = listProjects()
    .filter((x) => x.clientId === p.clientId && x.round < p.round && x.proofNote)
    .sort((a, b) => b.round - a.round)[0] ?? null;
  return (
    <>
      <TopBar user={user} mockAI={isMockAI()} crumbs={[['프로젝트', '/projects'], [p.name]]} />
      <main className="wrap">
        <BoardView
          key={p.id}
          project={p}
          client={cl}
          contents={listContents(p.id).filter((c) => !c.archived)}
          user={user}
          questions={listQuestions(p.id)}
          prev={prev}
          today={todayKST()}
          flash={sp.flash}
          initialModal={sp.modal === 'proof' || sp.modal === 'analysis' ? sp.modal : null}
        />
      </main>
    </>
  );
}

export default function ProjectPage() {
  return <Screen>{(ctx) => <ProjectPageInner {...ctx} />}</Screen>;
}
