import bundleAnalyzer from '@next/bundle-analyzer'
import type { NextConfig } from 'next'

import { securityHeaders } from './lib/security-headers'

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === 'true',
})

const nextConfig: NextConfig = {
  // Renovate handles upgrades, so agents get no upgrade reminders.
  experimental: { agentUpgrade: false },
  // The server telemetry hook logs a route pattern instead of the full URL.
  logging: { incomingRequests: false },
  async headers() {
    return [
      {
        headers: [...securityHeaders],
        source: '/(.*)',
      },
    ]
  },
  output: 'standalone',
  reactCompiler: true,
  reactStrictMode: true,
}

export default withBundleAnalyzer(nextConfig)
