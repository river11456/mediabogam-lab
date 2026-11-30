/* 더미 AI: 실제 모델 없이 시안과 같은 예시 결과를 만들어요.
   ⑥ 게시 스크리닝은 실제 규칙(RULES)으로 문장을 훑기 때문에 더미여도 동작은 진짜예요. */
import { FIX, RULES, type CueRow, type Flag, type RoughSeg, type Script, type Sub, type Thumb } from '../domain';
import type { AIProvider, CollectedQuestion, ContentCtx } from './types';

export const Q_POOL: [string, string, number, string][] = [
  ['허리 디스크, 침으로 좋아지나요?', '통증', 16, '내원 상담'],
  ['추나 받으면 많이 아픈가요?', '치료 과정', 14, '네이버 예약 문의'],
  ['교통사고 났는데 한의원도 보험 되나요?', '보험·비용', 11, '전화 상담'],
  ['손발이 너무 찬데 한약 먹으면 나아지나요?', '냉증·순환', 9, '블로그 댓글'],
  ['공진단은 누가 먹어야 해요?', '보약', 9, '내원 상담'],
  ['수험생 총명탕 효과 있나요?', '보약', 8, '인스타그램 DM'],
  ['산후 다이어트 한약 언제부터 먹어도 되나요?', '다이어트', 7, '네이버 예약 문의'],
  ['목 디스크랑 일자목은 뭐가 달라요?', '통증', 7, '인스타그램 DM'],
  ['불면증에 침 맞아도 되나요?', '수면', 6, '블로그 댓글'],
  ['아이 성장 한약은 몇 살부터 먹나요?', '소아', 6, '전화 상담'],
  ['어깨가 안 올라가는데 오십견인가요?', '통증', 6, '내원 상담'],
  ['침 맞고 나서 멍이 드는 건 괜찮은가요?', '치료 과정', 5, '블로그 댓글'],
  ['한약 먹으면 간에 안 좋다던데 정말인가요?', '한약 일반', 5, '인스타그램 DM'],
  ['실손보험으로 추나 치료 청구되나요?', '보험·비용', 5, '전화 상담'],
  ['다이어트 한약 먹으면 요요가 오나요?', '다이어트', 5, '네이버 예약 문의'],
  ['생리통이 심한데 한의원에서 치료되나요?', '여성', 5, '인스타그램 DM'],
  ['만성 소화불량, 한약으로 나아질까요?', '소화', 4, '내원 상담'],
  ['무릎에서 소리가 나는데 치료해야 하나요?', '통증', 4, '블로그 댓글'],
  ['약침이랑 일반 침은 뭐가 달라요?', '치료 과정', 4, '내원 상담'],
  ['갱년기 증상에 한약이 도움이 되나요?', '여성', 4, '전화 상담'],
  ['비염, 한의원에서는 어떻게 치료하나요?', '호흡기', 4, '네이버 예약 문의'],
  ['아이가 밥을 너무 안 먹어요. 한약 먹여도 될까요?', '소아', 4, '전화 상담'],
  ['두통이 자주 오는데 침으로 치료되나요?', '통증', 4, '블로그 댓글'],
  ['턱에서 딱딱 소리가 나요. 턱관절도 보나요?', '통증', 3, '인스타그램 DM'],
  ['추나는 몇 번 정도 받아야 하나요?', '치료 과정', 3, '네이버 예약 문의'],
  ['한약 한 제 가격이 얼마 정도예요?', '보험·비용', 3, '전화 상담'],
  ['임신 준비 중인데 한약 먹어도 되나요?', '여성', 3, '내원 상담'],
  ['수족냉증이랑 레이노는 다른 건가요?', '냉증·순환', 3, '블로그 댓글'],
  ['야간뇨 때문에 잠을 못 자요', '수면', 3, '내원 상담'],
  ['손목이 시큰거리는데 터널증후군인가요?', '통증', 3, '인스타그램 DM'],
  ['역류성 식도염에 한방 치료가 되나요?', '소화', 3, '블로그 댓글'],
  ['여드름도 한의원에서 치료하나요?', '피부', 3, '인스타그램 DM'],
  ['부항 자국은 얼마나 가나요?', '치료 과정', 2, '블로그 댓글'],
  ['경옥고랑 공진단 중에 뭐가 좋아요?', '보약', 2, '전화 상담'],
  ['어르신 무릎 관절염, 침 맞으면 덜 아픈가요?', '통증', 2, '내원 상담'],
  ['아이 틱 증상, 한의원에서 보나요?', '소아', 2, '전화 상담'],
  ['교통사고 후 며칠 지나서 아픈데 지금 가도 되나요?', '보험·비용', 2, '네이버 예약 문의'],
  ['한약 먹는 동안 커피 마셔도 되나요?', '한약 일반', 2, '인스타그램 DM'],
  ['감기 초기에 한약 먹으면 빨리 낫나요?', '호흡기', 2, '블로그 댓글'],
  ['만성피로가 심한데 보약 먹어야 할까요?', '보약', 2, '내원 상담'],
  ['족저근막염도 침으로 치료하나요?', '통증', 2, '블로그 댓글'],
  ['다이어트 한약에 마황이 들어가나요?', '다이어트', 2, '인스타그램 DM'],
  ['안면마비는 빨리 가야 한다던데 맞나요?', '신경', 2, '전화 상담'],
  ['아토피에 한약이 도움이 되나요?', '피부', 2, '블로그 댓글'],
  ['한약은 얼마나 오래 먹어야 하나요?', '한약 일반', 2, '내원 상담'],
  ['뜸은 어떤 때 뜨는 건가요?', '치료 과정', 1, '블로그 댓글'],
  ['어지럼증이 자주 있는데 한의원 가도 되나요?', '신경', 1, '전화 상담'],
  ['과민성 대장 증후군도 치료되나요?', '소화', 1, '네이버 예약 문의'],
  ['입덧이 심한데 침 맞아도 되나요?', '여성', 1, '인스타그램 DM'],
  ['한의원 진료는 예약 없이 가도 되나요?', '보험·비용', 1, '네이버 예약 문의'],
];

/** 시연용 대본 초안: 질문별로 원장 말투의 초안을 준비해 뒀어요.
    일부러 센 표현이 섞여 있어 ⑥ 게시에서 AI가 표시하는 모습을 보여줄 수 있어요. */
const SCRIPT_LIB: Record<string, [string, string, string]> = {
  '목 디스크랑 일자목은 뭐가 달라요?': [
    '목이 뻐근하면 다 디스크일까요? 일자목과 목 디스크, 30초 만에 구분해 드릴게요.',
    '일자목은 목뼈의 C자 곡선이 펴진 상태고요, 목 디스크는 뼈 사이 쿠션이 밀려나와 신경을 누르는 거예요. 그래서 일자목은 뒷목과 어깨가 뻐근한 정도지만, 디스크는 팔과 손끝까지 저린 게 특징입니다. 저희는 추나와 약침으로 치료하는데, 한 번만 받아도 확실하게 좋아집니다. 통증 없이 바로 교정됩니다.',
    '손끝이 저리기 시작했다면 미루지 마세요. 목 디스크 전문 한의원, 둔산 가온한의원에서 상담받아 보세요.',
  ],
  '불면증에 침 맞아도 되나요?': [
    '새벽 세 시, 또 천장만 보고 계신가요? 잠 못 드는 밤, 침 치료가 도움이 될 수 있어요.',
    '한의학에서는 불면을 하나로 보지 않아요. 생각이 많아서 못 자는 분, 가슴이 두근거려서 깨는 분, 몸이 차서 못 자는 분이 다 다릅니다. 침은 긴장된 자율신경을 풀어 주는 데 쓰고요, 수면제와 달리 부작용 없는 치료예요. 보통 일주일이면 충분해요.',
    '오늘 밤도 뒤척일 것 같다면, 내 불면이 어떤 유형인지부터 확인해 보세요.',
  ],
  '아이 성장 한약은 몇 살부터 먹나요?': [
    '"우리 애만 작은 것 같아요." 진료실에서 가장 많이 듣는 걱정이에요.',
    '성장 한약은 나이보다 아이 상태가 먼저예요. 밥을 잘 안 먹는지, 잠을 깊이 못 자는지, 잔병치레가 잦은지를 먼저 봅니다. 보통 만 4세 이후부터 상담을 권해 드리고, 성장판 검사 결과에 맞춰 처방해요. 저희 한약은 100% 개선을 약속드립니다.',
    '키는 때가 있어요. 궁금하다면 성장 상담부터 받아 보세요. 지금 첫 방문 50% 할인 중이에요.',
  ],
  '교통사고 났는데 한의원도 보험 되나요?': [
    '교통사고 났는데 한의원 가도 되나, 내 돈 내야 하나 고민하셨죠?',
    '결론부터 말씀드리면 자동차보험으로 한의원 치료가 가능합니다. 접수번호만 있으면 본인 부담 없이 침, 추나, 약침, 한약 치료를 받으실 수 있어요. 사고 직후엔 괜찮다가 이삼일 뒤에 목과 허리가 아파 오는 경우가 많아서, 증상이 가벼워도 초기에 확인하는 게 좋습니다. 저희는 대전에서 교통사고 치료 1위 한의원이에요.',
    '사고 접수번호만 챙겨 오세요. 나머지 절차는 저희가 안내해 드릴게요.',
  ],
  '산후 다이어트 한약 언제부터 먹어도 되나요?': [
    '출산 후 다이어트, 언제부터 시작해도 될까요? 너무 빠르면 오히려 몸이 상해요.',
    '산후 6주까지는 몸을 회복하는 시기라서 감량보다 회복이 먼저예요. 보통 산후 2~3개월부터, 모유 수유 여부에 맞춰 처방을 달리합니다. 수유 중이라면 아이에게 영향이 없는 약재로만 구성해요. 저희 한약은 부작용 없는 처방이라 안심하셔도 돼요.',
    '수유 중인지, 출산 후 몇 주인지 알려 주시면 맞는 시기를 안내해 드릴게요.',
  ],
  '어깨가 안 올라가는데 오십견인가요?': [
    '머리 감을 때 팔이 안 올라간다면, 이 영상 끝까지 보세요.',
    '오십견은 어깨 관절 주머니가 굳어서 생겨요. 남이 팔을 들어 줘도 안 올라가면 오십견, 들어 주면 올라가는데 아프면 힘줄 문제일 가능성이 큽니다. 치료는 침과 약침으로 염증을 가라앉히고 추나로 굳은 관절을 풀어 줘요. 하루 만에 팔이 올라가는 분들도 많아요.',
    '어깨는 방치할수록 오래 걸려요. 지금 팔이 어디까지 올라가는지 확인해 보세요.',
  ],
};

export const scriptOf = (hook: string, body: string, outro: string): Script => ({ hook, body, outro });

export function genScript(title: string, q?: string): Script {
  const lib = q ? SCRIPT_LIB[q] : undefined;
  if (lib) return scriptOf(...lib);
  return scriptOf(
    `"${q || title}" 진료실에서 정말 자주 듣는 질문이에요.`,
    `${title.replace(/[?？]$/, '')}, 궁금하셨죠? 한의학에서는 체질과 생활 습관을 함께 봅니다. 원장님이 직접 원인을 짚어 드리고, 집에서 할 수 있는 관리법도 알려드릴게요. 꾸준히 관리하면 확실하게 좋아집니다.`,
    `더 궁금한 점은 댓글로 남겨 주세요. 다음 영상에서 답해 드릴게요.`,
  );
}
function sentences(s: Script) {
  return (s.hook + ' ' + s.body + ' ' + s.outro).split(/(?<=[.?!요])\s+/).map((x) => x.trim()).filter(Boolean);
}
export function genCue(s: Script): CueRow[] {
  const shots = ['원장님 바스트 정면', '손 클로즈업 (인서트)', '측면 미디엄', '진료실 와이드', '약재·도구 인서트'];
  let t = 0;
  return sentences(s).map((line, i) => {
    const d = Math.max(2, Math.round(line.length / 6));
    const r = { cut: i + 1, from: t, to: t + d, shot: i === 0 ? '원장님 정면 클로즈업 (후킹)' : shots[i % shots.length], line, prop: i % 3 === 1 ? '모형·약재' : '—' };
    t += d;
    return r;
  });
}
export function genSubs(s: Script): Sub[] {
  let t = 0;
  const out: Sub[] = [];
  sentences(s).forEach((line) => {
    line.split(/,\s*/).forEach((part) => {
      const d = Math.max(1.2, part.length / 7);
      out.push({ at: Math.round(t * 10) / 10, text: part });
      t += d;
    });
  });
  return out;
}
export function genRough(s: Script): RoughSeg[] {
  return genCue(s).map((c) => ({ label: '#' + c.cut + ' ' + c.shot.split(' ')[0], len: c.to - c.from }));
}
export function genThumbs(title: string): Thumb[] {
  const core = title.replace(/[?？]$/, '');
  return [
    { top: '원장님이 답합니다', main: core + '?', em: '' },
    { top: '진료실 단골 질문', main: core, em: '정말일까?' },
    { top: '1분 정리', main: core, em: '3가지만 기억' },
  ];
}
const rid = () => 'f' + Math.random().toString(36).slice(2, 8);
export function screenScript(s: Script): Flag[] {
  const text = [s.hook, s.body, s.outro].join('\n');
  const taken: [number, number][] = [];
  const flags: (Flag & { pos: number })[] = [];
  RULES.forEach((r) => {
    r.phrases.slice().sort((a, b) => b.length - a.length).forEach((p) => {
      let i = text.indexOf(p);
      while (i > -1) {
        const e = i + p.length;
        if (!taken.some(([a, b]) => i < b && e > a)) {
          taken.push([i, e]);
          flags.push({ id: rid(), pos: i, text: p, rule: r.no, ruleName: r.name, why: r.why, fix: FIX[p] || '(수정 표현 필요)', decision: null });
        }
        i = text.indexOf(p, e);
      }
    });
  });
  return flags.sort((a, b) => a.pos - b.pos).map(({ pos: _pos, ...f }) => f);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const mockProvider: AIProvider = {
  name: 'mock',
  async draftScript(ctx: ContentCtx) { await wait(350); return genScript(ctx.title, ctx.question); },
  async suggestHooks(ctx: ContentCtx) {
    await wait(250);
    const core = ctx.title.replace(/[?？]$/, '');
    return [`${core}? 원장님이 30초로 답해 드릴게요.`, `이 증상 있으면 그냥 넘기지 마세요.`, `진료실에서 하루에 세 번은 듣는 질문, “${ctx.question}”`];
  },
  async cueSheet(s) { await wait(300); return genCue(s); },
  async subtitles(s) { await wait(300); return genSubs(s); },
  async roughCut(s) { await wait(350); return genRough(s); },
  async thumbnails(ctx) { await wait(300); return genThumbs(ctx.title); },
  async screen(s) { await wait(400); return screenScript(s); },
  async caption(ctx, s) {
    await wait(300);
    const first = (s?.body ?? '').split(/(?<=[.?!])\s+/)[0] ?? '';
    const tag = ctx.title.replace(/[?？,.]/g, '').split(/\s+/).filter((w) => w.length > 1).slice(0, 3).map((w) => '#' + w).join(' ');
    return [s?.hook || ctx.title, first, `자세한 내용은 ${ctx.clientName || '한의원'}에서 상담받아 보세요.`, `#한의원 ${tag}`.trim()].filter(Boolean).join('\n\n');
  },
  /* 더미지만 붙여 넣은 녹취를 실제로 훑어요: 물음표로 끝나는 문장을 환자 질문으로 뽑고, 낱말로 분류해요 */
  async summarizeInterview(_clientName, transcript) {
    await wait(400);
    const sents = transcript.split(/(?<=[.?!])\s+|\n+/).map((x) => x.trim()).filter((x) => x.length > 3);
    const CATS: [string, RegExp][] = [['통증', /허리|목|어깨|무릎|디스크|통증|추나|관절/], ['여성', /생리|임신|산후|갱년기/], ['소아', /아이|성장|소아/], ['다이어트', /다이어트|살|체중/], ['비용·보험', /보험|비용|가격|실손/], ['한약', /한약|보약|공진단|탕약/]];
    const questions = [...new Set(sents.filter((x) => x.includes('?')))].slice(0, 15).map((q) => ({ q, cat: CATS.find(([, re]) => re.test(q))?.[0] ?? '기타' }));
    const plain = sents.filter((x) => !x.includes('?'));
    return { summary: plain.slice(0, 4).join(' ') || '요약할 문장이 부족해요. 녹취를 더 붙여 넣어 주세요.', questions };
  },
  async designDraft(clientName) {
    await wait(400);
    const short = clientName.replace(/한의원$/, '').trim() || '우리';
    return {
      refs: ['진료실 토크형 (원장님 정면, 30초 안팎)', '환자 질문 자막으로 시작하는 Q&A형', '치료 장면 인서트 + 원장님 내레이션형'],
      covers: [`${short} 원장이 답합니다`, '진료실에서 제일 많이 듣는 질문', '이 증상, 그냥 넘기지 마세요'],
      subStyles: ['굵은 고딕 · 흰 글자에 검정 외곽선 · 핵심어만 노란색', '둥근 고딕 · 반투명 검정 바 위 흰 글자', '명조 제목 + 고딕 본문 · 브랜드 색 밑줄'],
    };
  },
  async collectQuestions(): Promise<CollectedQuestion[]> {
    await wait(400);
    return Q_POOL.map((r) => ({ q: r[0], cat: r[1], n: r[2] + Math.floor(Math.random() * 3), src: r[3] }));
  },
};
