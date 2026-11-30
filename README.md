# 미디어보감Lab (사내 AI 워크플로 툴 · 시연 버전)

미디어보감 팀이 한의원 숏폼을 만드는 과정을 한 화면에서 보는 도구예요.
7단계(① 인터뷰 ② 설계 ③ 기획 ④ 촬영 ⑤ 편집 ⑥ 게시 ⑦ 리포트)마다 AI가 초안을 만들고, 판단과 승인은 사람이 해요.

## 지금 버전의 동작 방식

- **서버가 없어요.** 정적 파일만으로 돌아가서 GitHub Pages 에 그대로 올릴 수 있어요.
- **데이터는 각자 브라우저에만 저장돼요.** 처음 열면 시연 데이터(`public/demo.db`)가 들어 있고, 눌러서 바꾼 내용은 그 브라우저의 localStorage 에만 남아요. 다른 사람 화면과 공유되지 않아요.
- 설정 화면의 **처음 상태로 되돌리기**를 누르면 시연 데이터로 돌아가요.
- AI는 아직 예시 응답이에요 (`lib/ai/mock.ts`). 실제 모델 연결은 `lib/ai/index.ts` 자리에 넣어요.

## 내 컴퓨터에서 보기

Node.js 22 이상이 필요해요.

```bash
cd ~/workspace/미디어보감Lab/web
npm install
npm run dev
```

브라우저에서 http://localhost:3100 을 열면 돼요.

## 배포 (GitHub Pages)

`main` 에 올리면 `.github/workflows/pages.yml` 이 자동으로 빌드해서 배포해요.
직접 빌드하려면 아래처럼 하고, `out` 폴더가 결과물이에요.

```bash
NEXT_PUBLIC_BASE_PATH=/저장소이름 npm run build
```

## 시연 데이터 바꾸기

1. `data/lab.db` 를 고쳐요 (이 파일은 저장소에 올라가지 않아요).
2. `npm run demo-db` 로 `public/demo.db` 를 다시 만들어요.
3. `lib/db.ts` 의 `SEED_VERSION` 을 바꿔요. 그래야 이미 열어 본 사람 화면에도 새 데이터가 보여요.

## 폴더 구성

- `app/` 화면(주소)과 동작(`actions.ts`, `assistant-actions.ts`)
- `components/` 화면 조각. `Screen.tsx` 가 데이터를 불러온 뒤 화면을 그려요
- `lib/db.ts` 브라우저 안 SQLite(sql.js) + localStorage 저장. 서버 방식으로 되돌릴 때는 이 파일을 바꿔요
- `lib/domain.ts` 단계·플랜·체크 규칙, `lib/assistant.ts` AI 비서, `lib/ai/` AI 연결 자리
- `public/demo.db` 시연 초기 데이터, `public/sql-wasm.*` 브라우저용 SQLite

## 알아 둘 점

- 의료광고 체크리스트의 조문·번호와 제작 시간 전후 비교 숫자는 예시예요.
- 서버에 저장하던 이전 버전은 `../web-server-version-1130.tar.gz` 에 보관돼 있어요.
