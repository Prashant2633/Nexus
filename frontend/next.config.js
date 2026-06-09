/** @type {import('next').NextConfig} */
const nextConfig = {
  // CRITICAL: transpile packages that use ESM/CJS mixed exports
  // @novnc/novnc uses internal path imports like @novnc/novnc/core/rfb
  // three uses ESM and needs transpilation for Next.js
  transpilePackages: ['@novnc/novnc', 'three'],

  webpack: (config, { isServer }) => {
    // noVNC uses browser globals (WebSocket, document, etc.)
    // Must be excluded from server-side bundle entirely
    if (isServer) {
      config.externals = [
        ...(Array.isArray(config.externals) ? config.externals : []),
        '@novnc/novnc',
      ]
    }

    // Suppress noVNC's use of 'fs' module (it's browser-only)
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
    }

    return config
  },

  // Suppress the "Can't resolve 'fs'" warning from noVNC
  experimental: {
    esmExternals: 'loose',
  },
}

module.exports = nextConfig
