import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // "standalone" makes a small self-contained server for the Docker image.
  output: "standalone",
  // Monorepo: trace files from the repo root, not only apps/web.
  outputFileTracingRoot: path.join(__dirname, "../../"),
};

export default nextConfig;
