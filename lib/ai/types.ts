import type { CueRow, Flag, RoughSeg, Script, Sub, Thumb } from '../domain';

/** AI가 하는 일의 목록. 실제 모델로 바꿀 때는 이 모양만 지키면 돼요. */
export interface ContentCtx {
  title: string;
  question: string;
  clientName: string;
}
export interface CollectedQuestion { q: string; cat: string; n: number; src: string }

export interface AIProvider {
  readonly name: string;
  /** ③ 기획: 환자 질문을 바탕으로 대본 초안 */
  draftScript(ctx: ContentCtx): Promise<Script>;
  /** ③ 기획: 후킹 문구 후보 3개 */
  suggestHooks(ctx: ContentCtx, script: Script | null): Promise<string[]>;
  /** ④ 촬영: 대본을 컷 단위 큐시트로 */
  cueSheet(script: Script): Promise<CueRow[]>;
  /** ⑤ 편집: 자막 / 러프 컷 / 표지 문구 */
  subtitles(script: Script): Promise<Sub[]>;
  roughCut(script: Script): Promise<RoughSeg[]>;
  thumbnails(ctx: ContentCtx): Promise<Thumb[]>;
  /** ⑥ 게시: 위험 표현 "표시"만 (판정은 사람) */
  screen(script: Script): Promise<Flag[]>;
  /** ⑥ 게시: 게시 글 캡션 초안 */
  caption(ctx: ContentCtx, script: Script | null): Promise<string>;
  /** ① 인터뷰: 원장님 인터뷰 녹취를 요약하고, 환자 질문을 뽑아 분류 */
  summarizeInterview(clientName: string, transcript: string): Promise<{ summary: string; questions: { q: string; cat: string }[] }>;
  /** ② 설계: 레퍼런스 · 표지 · 자막 시안 */
  designDraft(clientName: string, summary: string): Promise<{ refs: string[]; covers: string[]; subStyles: string[] }>;
  /** ③ 기획: 환자 질문 수집·분류 */
  collectQuestions(clientName: string): Promise<CollectedQuestion[]>;
}
