import { DEFAULT_USER, TEAM } from './domain';

const KEY = 'mb_user';
/** 지금 화면을 쓰는 사람 (사이드바 이름 선택). 로그인은 없고, 이 브라우저에만 기억해요. */
export function getUser(): string {
  if (typeof window === 'undefined') return DEFAULT_USER;
  const v = window.localStorage.getItem(KEY) ?? DEFAULT_USER;
  return TEAM.includes(v) ? v : DEFAULT_USER;
}
export const saveUser = (name: string) => window.localStorage.setItem(KEY, name);
export async function currentUser() { return getUser(); }
