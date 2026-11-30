/* 홈페이지와 같은 규칙의 선 아이콘 (24 격자, 둥근 선) */
import type { Stage } from '@/lib/domain';

const PATHS = {
  arrow: ['M5 12h14M13 6l6 6-6 6'],
  out: ['M7 17 17 7M9 7h8v8'],
  back: ['M19 12H5M11 6l-6 6 6 6'],
  plus: ['M12 5v14M5 12h14'],
  x: ['M6 6l12 12M18 6 6 18'],
  check: ['m5 12.5 4.5 4.5L19 7.5'],
  trash: ['M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5'],
  undo: ['M9 14 4 9l5-5', 'M4 9h10a6 6 0 0 1 0 12h-3'],
  edit: ['M4 20h4L19 9l-4-4L4 16v4Z', 'm13.5 6.5 4 4'],
  spark: ['M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z', 'M19 16v4M17 18h4'],
  // 홈페이지 4가지 차별점 아이콘과 같은 그림
  layers: ['M12 3 3 8l9 5 9-5-9-5Z', 'm3 12 9 5 9-5', 'm3 16 9 5 9-5'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 7v5l3.5 2'],
  shield: ['M12 3 4.5 6v5.5c0 4.6 3.1 8 7.5 9.5 4.4-1.5 7.5-4.9 7.5-9.5V6L12 3Z', 'm8.8 12 2.3 2.3 4.2-4.6'],
  bars: ['M5 20v-5M10 20v-9M15 20V8M20 20V4'],
  // 메뉴
  calendar: ['M4 6h16v14H4V6Z', 'M4 10h16M8 3.5v4M16 3.5v4'],
  gear: ['M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', 'M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14 3h-4l-.6 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5a7 7 0 0 0 0 2.4l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2 1.2L10 21h4l.6-2.6a7 7 0 0 0 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z'],
  home: ['M4 11.5 12 4l8 7.5V20h-5.5v-5.5h-5V20H4v-8.5Z'],
  play: ['M4 5h16v14H4V5Z', 'M10 9.2v5.6l5-2.8-5-2.8Z'],
  users: ['M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z', 'M3 20a6 6 0 0 1 12 0', 'M16 4.6a3.5 3.5 0 0 1 0 6.3M17.5 14.6A6 6 0 0 1 21 20'],
  // 단계
  mic: ['M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Z', 'M6 11.5a6 6 0 0 0 12 0M12 17.5V21M9 21h6'],
  frame: ['M4 5h16v14H4V5Z', 'm4 16 4.5-4.5 4 4 2.5-2.5 5 5'],
  send: ['M21 3 3 10.5l7 3 3 7L21 3Z', 'm10 13.5 4-4'],
  doc: ['M7 3h7l4 4v14H7V3Z', 'M14 3v4h4M10 12h5M10 16h5'],
  camera: ['M4 8h3l1.5-2.5h7L17 8h3v11H4V8Z', 'M12 16.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z'],
  cut: ['M7.5 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM7.5 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z', 'M9.6 8.4 20 18M9.6 15.6 20 6'],
  done: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'm8.5 12.2 2.4 2.4 4.6-5'],
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = 'ic' }: { name: IconName; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      {PATHS[name].map((d, i) => <path key={i} d={d} />)}
    </svg>
  );
}

export const STAGE_ICON: Record<Stage, IconName> = { plan: 'doc', shoot: 'camera', edit: 'cut', review: 'send', done: 'done' };
/** 단계 번호를 홈페이지식 표기(STEP 02)로 */
export const STAGE_NO: Record<Stage, string> = { plan: '03', shoot: '04', edit: '05', review: '06', done: 'OK' };
export const STAGE_EN: Record<Stage, string> = { plan: 'Plan', shoot: 'Shoot', edit: 'Edit', review: 'Release', done: 'Done' };
