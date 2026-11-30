import Link from 'next/link';
import { checksDone, dday, mmdd, SM, type Content } from '@/lib/domain';
import { Icon, STAGE_ICON } from './Icon';

/** 목록 한 줄: 마감 · 제목 · 프로젝트/담당 · 상태 */
export function ContentRow({ c, projectName, today }: { c: Content; projectName?: string; today: string }) {
  const [a, b] = checksDone(c);
  const late = c.stage !== 'done' && c.due < today;
  return (
    <Link href={`/content?id=${c.id}`} className={c.rework ? 'is-rework' : ''}>
      <i className={late ? 'late' : ''}>{c.stage === 'done' ? mmdd(c.due) : dday(c.due, today)}</i>
      <span className="t"><b>{c.title}</b><p>{[projectName, c.assignee, c.format].filter(Boolean).join(' · ')}</p></span>
      <span className="row-tags">
        {c.archived && <span className="chip">보관됨</span>}
        {c.rework && <span className="chip danger"><Icon name="undo" />수정 요청</span>}
        {b > 0 && <span className="chip num">{a}/{b}</span>}
        <span className={`chip ${b > 0 && a === b ? 'accent' : ''}`}><Icon name={STAGE_ICON[c.stage]} />{SM[c.stage].name}</span>
      </span>
    </Link>
  );
}
