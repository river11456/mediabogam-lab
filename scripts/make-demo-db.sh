#!/bin/sh
# data/lab.db (작업용 원본)를 시연 초기 데이터 public/demo.db 로 내보내요.
# 브라우저 안 SQLite 는 WAL 방식 파일을 못 읽어서 일반 방식으로 바꿔 둬요.
# 내보낸 뒤에는 lib/db.ts 의 SEED_VERSION 을 바꿔야 이미 열어 본 사람 화면에도 새 데이터가 보여요.
set -e
cd "$(dirname "$0")/.."
sqlite3 data/lab.db "PRAGMA wal_checkpoint(FULL)" >/dev/null
cp data/lab.db public/demo.db
sqlite3 public/demo.db "PRAGMA journal_mode=DELETE; VACUUM;" >/dev/null
rm -f public/demo.db-shm public/demo.db-wal
echo "public/demo.db 를 만들었어요"
