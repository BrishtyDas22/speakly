// Prisma config. The database address comes from DATABASE_URL in apps/api/.env (never committed).
import { existsSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "prisma/config";

const envFile = path.join(__dirname, ".env");
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

export default defineConfig({
  schema: path.join("prisma", "schema.prisma"),
});
