import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';
import path from 'node:path';

export default function createNextConfig(phase: string): NextConfig {
  return {
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next',
    reactStrictMode: true,
    outputFileTracingRoot: path.resolve(__dirname),
    experimental: {
      optimizePackageImports: ['lucide-react', 'recharts'],
    },
  };
}
