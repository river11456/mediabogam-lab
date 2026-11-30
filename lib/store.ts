/* 화면 다시 그리기 신호. 데이터가 바뀌면 bump() 를 불러요. */
let version = 0;
const subs = new Set<() => void>();
export const getVersion = () => version;
export const subscribe = (fn: () => void) => { subs.add(fn); return () => { subs.delete(fn); }; };
export const bump = () => { version++; subs.forEach((f) => f()); };
/** 깃허브 페이지처럼 하위 주소(/저장소이름)에 올릴 때의 앞머리 */
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
