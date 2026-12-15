import { Global, Module } from "@nestjs/common";
import { PrismaService } from "./prisma.service";

/** One shared database client for modules that import nothing else (auth uses it). */
@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}
