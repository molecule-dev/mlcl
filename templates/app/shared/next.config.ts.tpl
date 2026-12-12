import type { NextConfig } from 'next'

const apiOrigin = (
  process.env.API_ORIGIN || `http://127.0.0.1:${process.env.API_PORT || '4000'}`
).replace(/\/+$/, '')

const nextConfig: NextConfig = {
  experimental: {
    extensionAlias: {
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
      '.cjs': ['.cts', '.cjs'],
    },
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${apiOrigin}/api/:path*`,
      },
      {
        source: '/health',
        destination: `${apiOrigin}/health`,
      },
      {
        source: '/socket.io/:path*',
        destination: `${apiOrigin}/socket.io/:path*`,
      },
    ]
  },
}

export default nextConfig
