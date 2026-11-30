'use client';

import { Missing, Screen, type ScreenCtx } from '@/components/Screen';
import { ResetDemo, ResetLocal } from '@/components/ResetDemo';
import { TopBar } from '@/components/TopBar';
import { isMockAI } from '@/lib/ai';
import { CHECKLIST_TOTAL, RULES, TEAM } from '@/lib/domain';


function SettingsPageInner({ user, sp }: ScreenCtx) {
  const mock = isMockAI();
  return (
    <>
      <TopBar user={user} mockAI={mock} />
      <main className="wrap">
        <section className="page-head"><div><h1>설정</h1></div></section>
        <dl className="settings">
          <div><dt>AI 연결</dt><dd>{mock ? <><span className="chip warn">예시 응답</span> 실제 모델 미연결</> : <span className="chip ok">연결됨</span>}</dd></div>
          <div><dt>팀원</dt><dd>{TEAM.join(' · ')}</dd></div>
          <div><dt>의료광고 체크리스트</dt><dd>전체 {CHECKLIST_TOTAL}개 중 자동 스크리닝 규칙 {RULES.length}개 · <span className="chip warn">조문·번호 예시</span></dd></div>
          <div><dt>데이터</dt><dd>이 브라우저에만 저장돼요. 다른 사람 화면과 공유되지 않아요. <ResetLocal /></dd></div>
          <div><dt>예시 데이터</dt><dd><ResetDemo /></dd></div>
        </dl>
      </main>
    </>
  );
}

export default function SettingsPage() {
  return <Screen>{(ctx) => <SettingsPageInner {...ctx} />}</Screen>;
}
