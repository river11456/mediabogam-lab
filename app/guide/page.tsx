'use client';

import { Missing, Screen, type ScreenCtx } from '@/components/Screen';
import { Icon, type IconName } from '@/components/Icon';
import { TopBar } from '@/components/TopBar';
import { isMockAI } from '@/lib/ai';
import { WORKFLOW } from '@/lib/domain';


const FLOW_ICON: Record<string, IconName> = { interview: 'mic', design: 'frame', plan: 'doc', shoot: 'camera', edit: 'cut', release: 'send', report: 'bars' };
const GROUPS = [
  { scope: 'client', title: '보감 진단', sub: '고객마다 처음 1회 + 분기 갱신 · 고객 화면에서' },
  { scope: 'round', title: '회차 제작', sub: '회차마다 반복 · 프로젝트 보드에서' },
] as const;

/* 워크플로 안내: 7단계에서 AI가 하는 일과 사람이 판단하는 일 */
function GuidePageInner({ user, sp }: ScreenCtx) {
  return (
    <>
      <TopBar user={user} mockAI={isMockAI()} />
      <main className="wrap">
        <section className="page-head">
          <div><h1>워크플로 안내</h1></div>
          <div className="legend">
            <span className="r-ai"><Icon name="spark" />AI가 하는 일</span>
            <span className="r-hu"><Icon name="check" />사람이 판단하는 일</span>
          </div>
        </section>
        <div className="flow-groups">
          {GROUPS.map((g) => {
            const steps = WORKFLOW.filter((w) => w.scope === g.scope);
            return (
              <section key={g.scope} style={{ flex: steps.length }}>
                <div className="section-head"><h2>{g.title}</h2><span className="muted sm">{g.sub}</span></div>
                <ol className="flow" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
                  {steps.map((w) => (
                    <li key={w.key}>
                      <div className="flow-in">
                        <i>STEP {w.no} · {w.en}</i>
                        <span className="name"><Icon name={FLOW_ICON[w.key]} />{w.name}</span>
                        <span className="r-ai"><Icon name="spark" />{w.ai}</span>
                        <span className="r-hu"><Icon name="check" />{w.human}</span>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            );
          })}
        </div>
      </main>
    </>
  );
}

export default function GuidePage() {
  return <Screen>{(ctx) => <GuidePageInner {...ctx} />}</Screen>;
}
