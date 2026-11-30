import type { Metadata } from 'next';
import { Suspense, type ReactNode } from 'react';
import { Assistant } from '@/components/Assistant';
import { ToastProvider } from '@/components/Toast';
import './globals.css';

export const metadata: Metadata = {
  title: '미디어보감Lab',
  description: '미디어보감 사내 AI 워크플로 툴',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" />
        <meta name="theme-color" content="#5b2fd6" />
      </head>
      <body>
        <ToastProvider>
          {children}
          <Suspense fallback={null}><Assistant /></Suspense>
        </ToastProvider>
      </body>
    </html>
  );
}
