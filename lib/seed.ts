/* 시연용 예시 데이터. 처음 켤 때, 그리고 화면 아래 "시연 처음 상태로"를 누를 때 들어가요.
   날짜는 모두 "오늘" 기준으로 계산해서, 발표하는 날에 맞춰 자연스럽게 보여요. */
import type { DB } from './db';
import { addDays, emptyData, roundEnd, SM, STAGES, stageLabel, todayKST, type ContentData, type Stage } from './domain';
import { genCue, genRough, genScript, genSubs, genThumbs, Q_POOL, scriptOf } from './ai/mock';

export function clearDatabase(db: DB) {
  db.exec('DELETE FROM events; DELETE FROM questions; DELETE FROM history; DELETE FROM contents; DELETE FROM projects; DELETE FROM clients;');
}

export function seedDatabase(db: DB) {
  const now = new Date().toISOString();
  const today = todayKST();
  const at = (daysAgo: number, hm: string) => `${addDays(today, -daysAgo)}T${hm}:00+09:00`;

  const insClient = db.prepare('INSERT INTO clients (id,name,short,plan,monthly_fee,created_at) VALUES (?,?,?,?,?,?)');
  insClient.run('dunsan', '대전 둔산 가온한의원', '둔산', '스탠다드', 1500000, now);
  insClient.run('cheongju', '청주 가온한의원', '청주', '보감 진단', 590000, now);

  /* 프로젝트 = 고객별 회차. 고객마다 시작일이 달라요 (startOff = 오늘 기준 며칠 뒤에 시작했는지) */
  const insProject = db.prepare('INSERT INTO projects (id,client_id,round,start_date,end_date,name,target,budget,proof_note,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)');
  const proj = (clientId: string, short: string, round: number, startOff: number, target: number, budget: number, note = '') => {
    const id = `${clientId}-r${round}`, start = addDays(today, startOff);
    insProject.run(id, clientId, round, start, roundEnd(start), `${short} ${round}차`, target, budget, note, now);
    return id;
  };
  const D0 = proj('dunsan', '둔산', 1, -36, 6, 1500000, '허리·통증 주제가 신환으로 가장 많이 이어졌어요(디스크 편 7명). 2차에도 통증 주제를 2편 이상 유지하고, 정보형 주제는 마지막에 예약 안내를 더 분명히 넣기로 함.');
  const D1 = proj('dunsan', '둔산', 2, -5, 6, 1500000);
  const C1 = proj('cheongju', '청주', 1, -3, 3, 0);

  const insContent = db.prepare('INSERT INTO contents (id,project_id,title,format,stage,assignee,due,question,data,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
  const insHist = db.prepare('INSERT INTO history (content_id,at,stage,by,text,kind) VALUES (?,?,?,?,?,?)');
  let n = 0;
  /** 오늘에서 n일 뒤 날짜. 주말이면 가까운 평일로 */
  const wd = (off: number) => {
    const d = addDays(today, off), w = new Date(d + 'T12:00:00Z').getUTCDay();
    return w === 6 ? addDays(d, -1) : w === 0 ? addDays(d, 1) : d;
  };
  const wdOff = (off: number) => Math.round((Date.parse(wd(off)) - Date.parse(today)) / 864e5);
  type H = [at: string, stage: Stage, by: string, text: string, kind?: string];

  /** ago = 마지막 승인이 며칠 전이었는지 */
  function mk(pid: string, title: string, format: string, stage: Stage, assignee: string, dueIn: number, question: string, ago: number,
    fill: (d: ContentData) => void = () => {}, extraHist: H[] = []) {
    const id = 'c' + ++n;
    const d = emptyData();
    const idx = STAGES.indexOf(stage);
    const hist: H[] = [];
    STAGES.slice(0, idx).forEach((st, i) => {
      const back = ago + (idx - 1 - i) * 2;
      hist.push([at(back + 1, `10:${10 + i * 7}`), st, 'AI', ({ plan: '대본 초안 생성', shoot: '큐시트 정리', edit: '자막·러프 컷·표지 시안 생성', review: '1차 스크리닝 (40개 항목)' } as Record<string, string>)[st]]);
      hist.push([at(back, `16:${20 + i * 5}`), st, st === 'review' ? '원장님' : '민서연', '승인 → ' + stageLabel(STAGES[i + 1])]);
      d.checks[st] = Object.fromEntries(SM[st].checks.map((k) => [k[0], true]));
    });
    fill(d);
    // 단계별 일정이 비어 있으면 업로드 예정일에서 거꾸로 잡아요 (주말은 평일로)
    if (stage !== 'done' && !d.dates.shoot) d.dates = { shoot: wd(dueIn - 12), edit: wd(dueIn - 6), review: wd(dueIn - 3) };
    hist.push(...extraHist);
    insContent.run(id, pid, title, format, stage, assignee, addDays(today, dueIn), question, JSON.stringify(d), now, now);
    hist.forEach((h) => insHist.run(id, h[0], h[1], h[2], h[3], h[4] ?? null));
    return id;
  }

  // 둔산 1차 (모두 완료, ⑦ 리포트 시연용)
  const done: [string, string, number, number, number, number][] = [
    ['겨울 감기, 한약으로 버텨도 될까?', '감기 초기에 한약 먹으면 빨리 낫나요?', 4120, 96, 9, 3],
    ['허리 디스크, 침으로 좋아지나요?', '허리 디스크, 침으로 좋아지나요?', 8930, 212, 21, 7],
    ['목이 뻣뻣한 아침, 일자목 체크법', '목 디스크랑 일자목은 뭐가 달라요?', 5240, 131, 12, 4],
    ['소화 안 될 때 누르는 혈자리', '만성 소화불량, 한약으로 나아질까요?', 6610, 158, 8, 2],
    ['한의원 첫 방문, 뭘 물어보나요?', '한의원 진료는 예약 없이 가도 되나요?', 2980, 64, 7, 2],
    ['다이어트 한약, 누가 먹으면 안 될까?', '다이어트 한약에 마황이 들어가나요?', 3870, 88, 10, 3],
  ];
  done.forEach((r, i) => mk(D0, r[0], i === 5 ? '롱폼' : '숏폼', 'done', '민서연', -26 + i * 3, r[1], 28 - i * 3, (d) => {
    d.script = genScript(r[0]);
    d.script.body = d.script.body.replace('확실하게 좋아집니다', '도움이 될 수 있어요');
    d.thumbs = genThumbs(r[0]); d.thumbSel = i % 3;
    d.metrics = { views: r[2], react: r[3], action: r[4], newp: r[5] };
  }));

  // 둔산 2차 (시연 동선: 단계마다 카드 한 장씩)
  mk(D1, '겨울철 손발이 찬 이유', '숏폼', 'done', '민서연', 3, '손발이 너무 찬데 한약 먹으면 나아지나요?', 3, (d) => {
    d.script = scriptOf('손발이 얼음장 같은 분, 이 영상 꼭 보세요.', '손발이 찬 건 혈액순환만의 문제가 아니라 몸의 열을 만드는 힘이 약해서일 수 있어요. 한의학에서는 체질에 따라 원인을 나눠서 봅니다.', '내 손발이 왜 찬지 궁금하다면 진료 때 물어보세요.');
    d.thumbs = genThumbs('겨울철 손발이 찬 이유'); d.thumbSel = 1;
    d.metrics = { views: 3410, react: 84, action: 6, newp: 2 };
  });
  mk(D1, '허리 디스크, 수술 전에 이것부터', '숏폼', 'done', '민서연', 5, '허리 디스크, 침으로 좋아지나요?', 2, (d) => {
    d.script = scriptOf('디스크 진단 받으셨나요? 수술 전에 이것부터.', '디스크 증상은 침과 약침, 추나를 함께 써서 통증을 줄이는 치료를 해요. 상태에 따라 치료 기간은 달라집니다.', '내 허리 상태가 궁금하면 상담 예약을 남겨 주세요.');
    d.thumbs = genThumbs('허리 디스크, 수술 전에 이것부터'); d.thumbSel = 0;
    d.metrics = { views: 6120, react: 149, action: 15, newp: 5 };
  });
  // ⑥ 게시: 스크리닝 전 상태. 시연에서 "1차 스크리닝 실행"을 눌러 표시가 뜨는 모습을 보여줘요.
  mk(D1, '추나요법, 받으면 아픈가요?', '숏폼', 'review', '민서연', 8, '추나 받으면 많이 아픈가요?', 1, (d) => {
    d.script = scriptOf('추나요법, 아플까 봐 망설이셨죠?', '추나는 틀어진 척추와 관절을 손으로 바로잡는 치료예요. 저희 한의원에서는 통증 없이 바로 교정됩니다. 한 번만 받아도 디스크가 완치되는 분들도 많아요.', '대전에서 추나 제일 잘하는 곳, 둔산 가온한의원에서 상담받아 보세요.');
    d.direction = '첫 문장은 원장님 정면, 본문은 추나 시연 인서트와 교차.';
    d.thumbs = genThumbs('추나요법, 받으면 아픈가요?'); d.thumbSel = 0;
    d.subs = genSubs(d.script); d.rough = genRough(d.script); d.cue = genCue(d.script);
  });
  // ⑤ 편집: 검수에서 한 번 돌려보낸 카드 (수정 요청 흐름 시연용)
  mk(D1, '공진단, 누가 먹으면 좋을까', '숏폼', 'edit', '강도현', 11, '공진단은 누가 먹어야 해요?', 2, (d) => {
    d.script = scriptOf('공진단, 비싼 만큼 효과가 있을까요?', '공진단은 기력이 떨어지고 쉽게 지치는 분들께 쓰는 대표 처방이에요. 녹용, 사향 같은 귀한 약재가 들어가 체력 회복에 도움이 될 수 있어요. 체질에 따라 맞지 않을 수 있으니 꼭 진료 후 드세요.', '연말 선물로 고민 중이라면 먼저 상담받아 보세요.');
    d.cue = genCue(d.script); d.subs = genSubs(d.script); d.checks.edit = { rhythm: true };
    d.rework = { from: 'review', reason: '자막 셋째 줄 오타가 있고, 배경음이 원장님 목소리보다 커요.', by: '민서연', at: at(1, '17:30') };
  }, [
    [at(2, '15:40'), 'edit', 'AI', '자막 생성 (7줄)'],
    [at(1, '10:05'), 'edit', '강도현', '승인 → ⑥ 게시'],
    [at(1, '17:30'), 'review', '민서연', '수정 요청 → ⑤ 편집: 자막 셋째 줄 오타가 있고, 배경음이 원장님 목소리보다 커요.', 'reject'],
  ]);
  mk(D1, '수험생 집중력과 총명탕', '숏폼', 'shoot', '민서연', 14, '수험생 총명탕 효과 있나요?', 1, (d) => {
    d.script = scriptOf('시험은 끝나도 공부는 계속, 총명탕 먹으면 머리가 좋아질까요?', '총명탕은 마음을 안정시키고 기억력을 돕는 약재로 구성된 처방이에요. 다만 체질에 따라 맞는 처방이 달라서 진료 후 조절이 필요합니다. 부작용 없는 한약이라 안심하셔도 돼요.', '우리 아이에게 맞는지 궁금하다면 상담 예약을 남겨 주세요.');
    d.direction = '책상 인서트로 시작, 본문은 원장님 바스트.';
    d.shootNote = '원장님 진료실, 창가 자연광 + 키라이트 1개. 약재 인서트 따로 촬영.';
  });
  mk(D1, '교통사고 후, 한의원도 보험 되나요?', '롱폼', 'plan', '민서연', 17, '교통사고 났는데 한의원도 보험 되나요?', 0);

  // 청주 (시범 제작)
  mk(C1, '산후 다이어트 한약, 언제부터?', '숏폼', 'plan', '민서연', 15, '산후 다이어트 한약 언제부터 먹어도 되나요?', 0);
  mk(C1, '불면증, 침 맞아도 될까', '숏폼', 'plan', '강도현', 17, '불면증에 침 맞아도 되나요?', 0, (d) => {
    d.script = genScript('불면증, 침 맞아도 될까', '불면증에 침 맞아도 되나요?'); d.checks.plan = { pd: true };
  }, [[at(1, '17:05'), 'plan', 'AI', '대본 초안 생성']]);

  /* ---------- 고객·프로젝트가 많은 상황 (자동 생성) ---------- */
  let seed = 20261125;
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
  const TEAM3 = ['민서연', '강도현', '윤지호'];
  type Mode = 'past' | 'closing' | 'active' | 'early';
  /** [회차, 시작(오늘 기준), 상태] — 고객마다 시작일이 다르고 1·2·3차가 섞여요 */
  const more: [id: string, name: string, short: string, plan: string, fee: number, target: number, rounds: [number, number, Mode][]][] = [
    ['sejong', '세종 나래한의원', '세종', '스탠다드', 1500000, 12, [[1, -48, 'past'], [2, -17, 'active']]],
    ['yuseong', '대전 유성 온기한의원', '유성', '프리미엄', 2500000, 13, [[1, -62, 'past'], [2, -32, 'closing'], [3, -1, 'early']]],
    ['cheonan', '천안 바른결한의원', '천안', '라이트', 1190000, 8, [[1, -27, 'active']]],
  ];
  const genProjects: string[] = [];
  const shootDays: [string, number][] = [];
  const mkMany = (pid: string, mode: Mode, target: number, startOff: number) => {
    const pool = [...Q_POOL].sort(() => rnd() - 0.5);
    const shootPlan = ri(5, 14), shootNow = ri(0, 4);
    if (mode === 'active' || mode === 'early') shootDays.push([pid, shootPlan], ...(mode === 'active' ? [[pid, shootNow] as [string, number]] : []));
    const chain = (sh: number): [number, number, number, number] => { const ed = sh + ri(5, 7), rv = ed + ri(2, 3); return [sh, ed, rv, rv + ri(2, 4)]; };
    const sched: Record<string, [number, number, number, number]> = { plan: chain(shootPlan), shoot: chain(shootNow), edit: chain(-ri(3, 9)), review: chain(-ri(8, 12)), done: chain(-ri(15, 20)) };
    // 지난 달 업로드는 주 2회 정해진 요일에 나갔다고 가정
    const drop = [ri(0, 2), ri(3, 5)];
    for (let i = 0; i < target; i++) {
      const [q] = pool[i % pool.length];
      const title = q, who = pick(TEAM3), fmt = target === 13 && i === target - 1 ? '롱폼' : '숏폼';
      const metrics = () => { const views = ri(1500, 9200), react = Math.round(views * (0.018 + rnd() * 0.014)), action = Math.max(1, Math.round(react * (0.05 + rnd() * 0.07))); return { views, react, action, newp: Math.min(8, Math.round(action * (0.15 + rnd() * 0.3))) }; };
      const base = (d: ContentData, risky = false) => { d.script = genScript(title, q); if (!risky) d.script.body = d.script.body.replace('확실하게 좋아집니다', '도움이 될 수 있어요'); };
      if (mode === 'past' || mode === 'closing') {
        // 지난 달: 대부분 완료. 이번 달 프로젝트 일부는 검수·편집에 한두 편 남음
        const late = mode === 'closing' && i >= target - 2;
        if (late) {
          const st: Stage = rnd() < 0.6 ? 'review' : 'edit';
          mk(pid, title, fmt, st, who, ri(-4, 3), q, 1, (d) => { base(d, true); d.cue = genCue(d.script!); d.subs = genSubs(d.script!); if (st === 'review') { d.rough = genRough(d.script!); d.thumbs = genThumbs(title); d.thumbSel = 0; } });
        } else {
          // 회차 기간 안에서 주 2회 정해진 요일에 업로드
          const off = Math.max(2, -(startOff + 9 + ri(0, 2) * 7 + pick(drop)));
          mk(pid, title, fmt, 'done', who, -off, q, off, (d) => { base(d); d.thumbs = genThumbs(title); d.thumbSel = ri(0, 2); d.metrics = metrics(); });
        }
        continue;
      }
      // 다음 달분: 제작 중. 단계가 고르게 섞임
      const r = rnd();
      const st: Stage = mode === 'early' ? (r < 0.8 ? 'plan' : 'shoot') : r < 0.15 ? 'done' : r < 0.32 ? 'review' : r < 0.55 ? 'edit' : r < 0.75 ? 'shoot' : 'plan';
      // 촬영은 프로젝트마다 하루에 몰아서(원장님 월 1~2회 방문), 그 뒤 편집 → 검수 → 업로드 순서
      // 같은 단계의 콘텐츠는 같은 날 촬영한 묶음이라 편집·검수·업로드 날짜도 같이 움직여요
      const [sh, ed, rv, up] = sched[st];
      const due = st === 'done' ? wdOff(Math.min(-1, up)) : wdOff(up);
      mk(pid, title, fmt, st, who, due, q, st === 'done' ? ri(1, 5) : ri(0, 2), (d) => {
        d.dates = { shoot: wd(sh), edit: wd(ed), review: wd(rv) };
        if (st === 'plan') { if (rnd() < 0.5) { base(d, true); d.checks.plan = rnd() < 0.5 ? { pd: true } : rnd() < 0.3 ? { pd: true, doc: true } : {}; } return; }
        base(d, st !== 'done');
        if (st === 'shoot') { if (rnd() < 0.6) d.cue = genCue(d.script!); d.checks.shoot = rnd() < 0.4 ? { set: true } : rnd() < 0.2 ? { set: true, raw: true } : {}; return; }
        d.cue = genCue(d.script!);
        if (st === 'edit') {
          if (rnd() < 0.7) d.subs = genSubs(d.script!);
          if (rnd() < 0.5) { d.rough = genRough(d.script!); d.thumbs = genThumbs(title); d.thumbSel = rnd() < 0.6 ? 0 : null; }
          d.checks.edit = rnd() < 0.5 ? { rhythm: true } : rnd() < 0.25 ? { rhythm: true, color: true, sound: true } : {};
          if (rnd() < 0.22) d.rework = { from: 'review', reason: pick(['자막 오타가 두 군데 있어요.', '배경음이 원장님 목소리보다 커요.', '표지 문구를 질문형으로 바꿔 주세요.', '중간 컷 전환이 너무 빨라요.']), by: pick(TEAM3), at: at(ri(0, 2), '17:30') };
          return;
        }
        d.subs = genSubs(d.script!); d.rough = genRough(d.script!); d.thumbs = genThumbs(title); d.thumbSel = ri(0, 2);
        if (st === 'done') { if (rnd() < 0.4) d.metrics = metrics(); }
      });
    }
  };
  const NOTES = ['통증 주제가 문의로 가장 많이 이어짐. 다음 회차에도 2편 이상 유지.', '정보형 주제는 조회는 높지만 문의 전환이 낮음. 마무리에 예약 안내를 넣기로 함.', '보약·다이어트 주제 반응이 좋았음. 계절 주제를 한 편 더 넣기로 함.'];
  more.forEach(([id, name, short, plan, fee, target, rounds]) => {
    insClient.run(id, name, short, plan, fee, now);
    rounds.forEach(([round, startOff, mode]) => {
      const pid = proj(id, short, round, startOff, target, fee, mode === 'past' || mode === 'closing' ? pick(NOTES) : '');
      mkMany(pid, mode, target, startOff);
      if (mode === 'active' || mode === 'early') genProjects.push(pid);
    });
  });
  // 천안은 2차가 곧 시작 (아직 주제 선정 전)
  proj('cheonan', '천안', 2, 16, 8, 1000000);

  /* ---------- 팀 공통 일정 ---------- */
  const insEv = db.prepare('INSERT INTO events (id,title,kind,date,start_t,end_t,client_id,who,place,note,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
  let en = 0;
  const ev = (title: string, kind: string, date: string, start: string, end: string, clientId: string | null, who: string[], place = '', note = '') =>
    insEv.run('ev' + ++en, title, kind, date, start, end, clientId, JSON.stringify(who), place, note, now);
  const dow = new Date(today + 'T12:00:00Z').getUTCDay();
  const monday = addDays(today, -((dow + 6) % 7));
  for (let w = -2; w <= 5; w++) ev('주간 제작 회의', '미팅', addDays(monday, w * 7), '10:00', '11:00', null, TEAM3, '사무실', '지난주 진행 상황, 이번 주 촬영·마감 확인');
  for (let w = -1; w <= 5; w++) ev('검수 리뷰', '미팅', addDays(monday, w * 7 + 3), '16:00', '17:00', null, ['민서연', '강도현'], '사무실', '이번 주 검수 대기 콘텐츠 함께 보기');
  // 촬영일: 한의원 방문 일정 (콘텐츠의 촬영일과 같은 날)
  const short = (pid: string) => more.find((m) => pid.startsWith(m[0] + '-'));
  const seen = new Set<string>();
  shootDays.forEach(([pid, off], i) => {
    const m = short(pid); if (!m) return;
    const date = wd(off), key = m[0] + date; if (seen.has(key)) return; seen.add(key);
    const h = 13 + (i % 3);
    ev(`${m[2]} 촬영`, '촬영', date, `${h}:00`, `${h + 2}:00`, m[0], [pick(TEAM3), pick(TEAM3)].filter((x, k, a) => a.indexOf(x) === k), `${m[1]} 진료실`, '원장님 진료 사이 2시간. 조명 2개, 무선 마이크');
  });
  ev('둔산 촬영', '촬영', wd(2), '14:00', '16:00', 'dunsan', ['민서연'], '대전 둔산 가온한의원 진료실', '창가 자연광 + 키라이트 1개. 약재 인서트 따로');
  ev('청주 촬영', '촬영', wd(6), '15:00', '17:00', 'cheongju', ['민서연', '강도현'], '청주 가온한의원 진료실');
  ev('둔산 1차 리포트 전달', '납품', wd(1), '11:00', '11:30', 'dunsan', ['윤지호'], '', '1차 성과 리포트와 해석 메모 전달');
  ev('세종 1차 리포트 전달', '납품', wd(2), '11:00', '11:30', 'sejong', ['윤지호'], '', '1차 성과 리포트와 해석 메모 전달');
  ev('유성 2차 리포트 전달', '납품', wd(4), '11:00', '11:30', 'yuseong', ['윤지호'], '', '2차 성과 리포트와 해석 메모 전달');
  ev('천안 2차 킥오프', '미팅', wd(15), '13:00', '14:00', 'cheonan', ['윤지호', '강도현'], '천안 바른결한의원', '2차 주제 방향과 촬영일 잡기');
  ev('유성 원장 미팅', '미팅', wd(3), '12:30', '13:30', 'yuseong', ['윤지호', '민서연'], '대전 유성 온기한의원', '3차 주제 확정, 롱폼 1편 방향 논의');
  ev('세종 원장 미팅', '미팅', wd(8), '13:00', '14:00', 'sejong', ['윤지호'], '화상', '3차 주제와 촬영 일정 협의');
  ev('청주 시범 제작 중간 점검', '미팅', wd(10), '17:00', '17:40', 'cheongju', ['강도현'], '전화');
  ev('창업동아리 발표', '기타', wd(12), '14:00', '16:00', null, TEAM3, '', '워크플로 툴 시연 포함');
  ev('촬영 장비 점검', '기타', wd(1), '09:30', '10:00', null, ['강도현'], '사무실');
  ev('정산 · 세금계산서', '기타', wd(1), '', '', null, ['윤지호']);

  // 주제 선정: 환자 질문
  const insQ = db.prepare('INSERT INTO questions (project_id,q,cat,n,src,used_content_id) VALUES (?,?,?,?,?,?)');
  const findUsed = db.prepare('SELECT id FROM contents WHERE project_id = ? AND question = ? LIMIT 1');
  const addQs = (pid: string, pool: typeof Q_POOL) =>
    pool.forEach(([q, cat, cnt, src]) => {
      const u = findUsed.get(pid, q) as { id: string } | undefined;
      insQ.run(pid, q, cat, cnt, src, u?.id ?? null);
    });
  addQs(D1, Q_POOL);
  addQs(C1, Q_POOL.filter((_, i) => i % 3 !== 1).slice(0, 18));
  genProjects.forEach((pid, k) => addQs(pid, Q_POOL.filter((_, i) => (i + k) % 5 !== 0)));
}
