import "dotenv/config";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { AppModule } from "./app.module";
import { useTunnelAddress } from "./tunnel";

async function bootstrap(): Promise<void> {
  await useTunnelAddress(); // sets WEB_ORIGIN, which the app reads while it is created
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // req.ip (used by the login limits) is the client behind this many proxies. Too high lets callers fake it.
  app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS ?? 1));
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? "http://localhost:3000" });
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT ?? 4000), "0.0.0.0");
}

void bootstrap();
