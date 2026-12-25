import type { NextConfig } from 'next';

const config: NextConfig = {
  // Keeps Next.js from picking a lockfile in a parent folder as the root.
  turbopack: { root: import.meta.dirname },
};

export default config;
