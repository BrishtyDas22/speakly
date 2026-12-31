import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // "standalone" makes a small self-contained server for the Docker image.
  output: "standalone",
  // Monorepo: trace files from the repo root, not only apps/web.
  outputFileTracingRoot: path.join(__dirname, "../../"),
  // Speech analysis and the course AI take longer than the proxy's 30 s default. The api gives up at 120 s.
  experimental: { proxyTimeout: 130_000 },
  // Role Play: the browser reaches the Role Play backend through this proxy.
  async rewrites() {
    const api = process.env.ROLEPLAY_API_URL ?? "http://127.0.0.1:4000";
    // Only routes with a login check are open: other API routes get a path here once they have @RequireRole.
    const auth = process.env.API_URL ?? "http://127.0.0.1:4000";
    return [
      { source: "/rp-api/:path*", destination: `${api}/roleplay/:path*` },
      { source: "/api/auth/:path*", destination: `${auth}/auth/:path*` },
      // Speech Analyzer: analysis, coaching, saved reports and sessions.
      { source: "/api/speech/:path*", destination: `${auth}/speech/:path*` },
      // First assessment (login needed).
      { source: "/api/assessment/:path*", destination: `${auth}/assessment/:path*` },
      // Courses: admin routes and the learner's own routes (both need a login).
      { source: "/api/admin/courses/:path*", destination: `${auth}/admin/courses/:path*` },
      { source: "/api/users/:userId/courses/:path*", destination: `${auth}/users/:userId/courses/:path*` },
      { source: "/api/users/:userId/lessons/:path*", destination: `${auth}/users/:userId/lessons/:path*` },
      { source: "/api/admin/users/:path*", destination: `${auth}/admin/users/:path*` },
      { source: "/api/admin/teams/:path*", destination: `${auth}/admin/teams/:path*` },
    ];
  },
};

export default nextConfig;
