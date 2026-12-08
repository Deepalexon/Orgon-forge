import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  // react-syntax-highlighter@16 импортирует 'refractor/lib/all',
  // а refractor@5 экспортирует этот модуль как 'refractor/all'
  turbopack: {
    resolveAlias: {
      'refractor/lib/all': 'refractor/all',
    },
  },
};

export default nextConfig;
