import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ensure proxy/middleware runs in production
  experimental: {
    // Force proxy/middleware to run on all routes
    proxyPrefetch: 'strict',
  },
  
  async headers() {
    return [
      {
        // Add CORP header for lucide icons bundle to allow cross-origin loading
        source: '/lucide-icons-bundle.js',
        headers: [
          {
            key: 'Cross-Origin-Resource-Policy',
            value: 'cross-origin',
          },
          {
            key: 'Access-Control-Allow-Origin',
            value: '*',
          },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin',
          },
          {
            key: 'Cross-Origin-Embedder-Policy',
            value: 'require-corp',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
