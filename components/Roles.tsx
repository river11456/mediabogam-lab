import { Icon } from './Icon';

export type RoleItem = { label: string; on: boolean };

/** 단계 화면 위 한 줄: AI가 준비한 것(연보라) · 사람이 확인할 것(보라) */
export function Roles({ aiItems, humanItems }: { aiItems: RoleItem[]; humanItems: RoleItem[] }) {
  return (
    <div className="roleline">
      <span className="rl-h"><Icon name="spark" />AI</span>
      {aiItems.map((x) => <span key={x.label} className={`rl ai ${x.on ? 'on' : ''}`}>{x.on && <Icon name="check" />}{x.label}</span>)}
      <span className="rl-sep" />
      <span className="rl-h hu">사람</span>
      {humanItems.map((x) => <span key={x.label} className={`rl hu ${x.on ? 'on' : ''}`}>{x.on && <Icon name="check" />}{x.label}</span>)}
    </div>
  );
}
