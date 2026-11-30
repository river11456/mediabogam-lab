'use client';

import { Missing, Screen, type ScreenCtx } from '@/components/Screen';
import { CalendarView } from '@/components/CalendarView';
import { TopBar } from '@/components/TopBar';
import { isMockAI } from '@/lib/ai';
import { todayKST } from '@/lib/domain';
import { listClients, listContents, listEvents, listProjects } from '@/lib/repo';


/* 캘린더: 콘텐츠의 단계별 일정과 팀 공통 일정을 한 화면에서 */
function CalendarPageInner({ user, sp }: ScreenCtx) {
  const projects = listProjects();
  // 화면에 필요한 칸만 넘겨요 (대본 같은 큰 내용은 뺌)
  const contents = listContents()
    .filter((c) => !c.archived && projects.some((p) => p.id === c.projectId))
    .map((c) => ({ id: c.id, projectId: c.projectId, title: c.title, stage: c.stage, assignee: c.assignee, due: c.due, dates: c.dates || {}, rework: !!c.rework }));
  return (
    <>
      <TopBar user={user} mockAI={isMockAI()} />
      <main className="wrap">
        <CalendarView contents={contents} projects={projects} clients={listClients()} events={listEvents()} user={user} today={todayKST()}
          initialDate={/^\d{4}-\d{2}-\d{2}$/.test(sp.d ?? '') ? sp.d : undefined} initialView={sp.view === 'week' ? 'week' : 'month'} openNew={sp.new === '1'} />
      </main>
    </>
  );
}

export default function CalendarPage() {
  return <Screen>{(ctx) => <CalendarPageInner {...ctx} />}</Screen>;
}
