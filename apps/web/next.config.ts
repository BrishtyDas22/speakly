import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // "standalone" makes a small self-contained server for the Docker image.
  output: "standalone",
  // Monorepo: trace files from the repo root, not only apps/web.
  outputFileTracingRoot: path.join(__dirname, "../../"),
  // Role Play: the browser reaches the Role Play backend through this proxy.
  async rewrites() {
    const api = process.env.ROLEPLAY_API_URL ?? "http://127.0.0.1:4000";
    // Auth: the browser calls /api/auth/..., so the session cookie stays on our own origin.
    const auth = process.env.API_URL ?? "http://127.0.0.1:4000";
    return [
      { source: "/rp-api/:path*", destination: `${api}/roleplay/:path*` },
      { source: "/api/:path*", destination: `${auth}/:path*` },
    ];
  },
};

export default nextConfig;
