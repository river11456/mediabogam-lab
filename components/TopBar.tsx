'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Fragment, useState, useTransition } from 'react';
import { setUser } from '@/app/actions';
import { TEAM } from '@/lib/domain';
import { Icon, type IconName } from './Icon';
import { LogoMark } from './Logo';

export type Crumb = [label: string, href?: string];

/* 왼쪽 사이드바: 로고 · 메뉴 · (아래) 사용자와 새 프로젝트. 좁은 화면에서는 위쪽 바로 접혀요. */
const NAV: [label: string, href: string, icon: IconName, match: (p: string) => boolean][] = [
  ['내 할 일', '/', 'home', (p) => p === '/'],
  ['캘린더', '/calendar', 'calendar', (p) => p.startsWith('/calendar')],
  ['프로젝트', '/projects', 'layers', (p) => p.startsWith('/project')],
  ['콘텐츠', '/contents', 'play', (p) => p.startsWith('/content')],
  ['고객', '/clients', 'users', (p) => p.startsWith('/client')],
  ['리포트', '/reports', 'bars', (p) => p.startsWith('/reports')],
];
const SUB: [label: string, href: string, icon: IconName][] = [['워크플로 안내', '/guide', 'doc'], ['설정', '/settings', 'gear']];

export function TopBar({ crumbs = [], user, mockAI }: { crumbs?: Crumb[]; user: string; mockAI: boolean }) {
  const [, start] = useTransition();
  const [open, setOpen] = useState(false);
  const path = usePathname();
  return (
    <>
      <header className="mast">
        <Link className="brand" href="/" aria-label="미디어보감Lab 홈">
          <LogoMark /><span>미디어보감</span><span className="brand-lab">Lab</span>
        </Link>
        <button className="menu" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>메뉴</button>
        <nav id="nav" aria-label="주 메뉴" onClick={() => setOpen(false)}>
          {NAV.map(([label, href, icon, match]) => (
            <Link key={href} href={href} aria-current={match(path) ? 'page' : undefined}><Icon name={icon} />{label}</Link>
          ))}
        </nav>
        <div className="mast-r">
          <div className="sub-nav">{SUB.map(([label, href, icon]) => <Link key={href} href={href} aria-current={path.startsWith(href) ? 'page' : undefined}><Icon name={icon} />{label}</Link>)}</div>
          <label className="me-sel">
            <span className="av" aria-hidden="true">{user.slice(0, 1)}</span>
            <select className="user-sel" value={user} onChange={(e) => start(() => { void setUser(e.target.value); })} aria-label="지금 사용하는 사람" title="이력에 이 이름으로 기록돼요">
              {TEAM.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          {mockAI && <span className="mock-tag" title="실제 AI 모델이 아직 연결되지 않아 예시 결과가 채워져요">AI · 예시 응답</span>}
        </div>
      </header>
      {crumbs.length > 0 && (
        <nav className="crumbs wrap" aria-label="현재 위치">
          {crumbs.map(([label, href], i) => (
            <Fragment key={i}>
              {i > 0 && <span>/</span>}
              {href ? <Link href={href}>{label}</Link> : <span className="cur">{label}</span>}
            </Fragment>
          ))}
        </nav>
      )}
    </>
  );
}
