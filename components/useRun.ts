'use client';

import { useCallback, useState } from 'react';
import type { Result } from '@/app/actions';
import { useToast } from './Toast';

/** 서버 동작을 부르고, 실패하면 안내 문구를 띄워요. busy 로 "처리 중"을 알 수 있어요. */
export function useRun() {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const run = useCallback(
    async <T,>(key: string, fn: () => Promise<Result<T>>, opts: { silent?: boolean } = {}): Promise<Result<T> | null> => {
      setBusy(key);
      try {
        const r = await fn();
        if (!r.ok) toast(r.error);
        else if (r.msg && !opts.silent) toast(r.msg);
        return r;
      } catch {
        toast('서버와 연결이 끊겼어요. 잠시 뒤 다시 시도해 주세요');
        return null;
      } finally {
        setBusy(null);
      }
    },
    [toast],
  );
  return { run, busy, toast };
}
