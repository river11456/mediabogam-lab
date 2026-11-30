'use client';

import Link from 'next/link';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

type ToastMsg = { msg: string; link?: [label: string, href: string] };
const Ctx = createContext<(msg: string, link?: [string, string]) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<ToastMsg | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((msg: string, link?: [string, string]) => {
    setT({ msg, link });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setT(null), 3200);
  }, []);
  return (
    <Ctx.Provider value={show}>
      {children}
      <div id="toast">
        {t && (
          <div className="toast" role="status">
            <span>{t.msg}</span>
            {t.link && <Link href={t.link[1]}>{t.link[0]}</Link>}
          </div>
        )}
      </div>
    </Ctx.Provider>
  );
}

export const useToast = () => useContext(Ctx);
