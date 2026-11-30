import type { NextConfig } from 'next';

/* 서버 없이 정적 파일로 내보내요 (out 폴더). 깃허브 페이지에 그대로 올릴 수 있어요.
   하위 주소(https://이름.github.io/저장소)로 올릴 때는 NEXT_PUBLIC_BASE_PATH=/저장소 로 빌드해요. */
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: 'export',
  trailingSlash: true,
  basePath: base || undefined,
  images: { unoptimized: true },
};

export default nextConfig;
