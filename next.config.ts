import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  async rewrites() {
    return [
      {
        source: '/mbti',
        destination: '/mbti/index.html',
      },
      {
        source: '/mbti/',
        destination: '/mbti/index.html',
      },
    ];
  },
};

export default nextConfig;
