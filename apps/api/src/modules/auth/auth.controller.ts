import { Body, Controller, Get, HttpCode, Patch, Post, Req, Res, UseGuards } from "@nestjs/common";
import type { Request, Response } from "express";
import { ApiError } from "./auth.errors";
import { AuthService, type SessionUser } from "./auth.service";
import { OriginGuard } from "./origin.guard";
import { requestHeaders } from "./request-headers";

// Anyone can send any JSON, so every field is forced to a string before the service sees it.
const str = (v: unknown) => (typeof v === "string" ? v : "");
const fields = (body: unknown) => (body && typeof body === "object" ? (body as Record<string, unknown>) : {});

@Controller("auth")
@UseGuards(OriginGuard)
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  private send(res: Response, headers: Headers, user: SessionUser) {
    res.setHeader("set-cookie", headers.getSetCookie());
    return { user };
  }

  @Post("signup")
  async signup(@Body() body: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const b = fields(body);
    const r = await this.auth.signup(
      {
        name: str(b.name),
        email: str(b.email),
        password: str(b.password),
        invite: str(b.invite),
        jobRole: str(b.jobRole),
      },
      requestHeaders(req),
    );
    return this.send(res, r.headers, r.user);
  }

  @Post("login")
  @HttpCode(200)
  async login(@Body() body: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const b = fields(body);
    const r = await this.auth.login({ email: str(b.email), password: str(b.password) }, requestHeaders(req), "user");
    return this.send(res, r.headers, r.user);
  }

  @Post("admin/login")
  @HttpCode(200)
  async adminLogin(@Body() body: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const b = fields(body);
    const r = await this.auth.login({ email: str(b.email), password: str(b.password) }, requestHeaders(req), "admin");
    return this.send(res, r.headers, r.user);
  }

  @Post("logout")
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    res.setHeader("set-cookie", (await this.auth.logout(requestHeaders(req))).getSetCookie());
  }

  @Get("me")
  async me(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const user = await this.auth.getSessionUser(requestHeaders(req), (c) => res.append("set-cookie", c));
    if (!user) throw new ApiError("not_logged_in");
    return { user };
  }

  @Patch("me/job-role")
  async setJobRole(@Body() body: unknown, @Req() req: Request) {
    return { user: await this.auth.setJobRole(str(fields(body).jobRole), requestHeaders(req)) };
  }

  @Post("invite/check")
  @HttpCode(200)
  inviteCheck(@Body() body: unknown) {
    return this.auth.checkInvite(str(fields(body).token));
  }

  @Post("password/forgot")
  @HttpCode(204)
  async forgot(@Body() body: unknown, @Req() req: Request) {
    await this.auth.requestReset(str(fields(body).email), requestHeaders(req));
  }

  @Post("password/reset/check")
  @HttpCode(200)
  resetCheck(@Body() body: unknown) {
    return this.auth.checkReset(str(fields(body).token));
  }

  @Post("password/reset")
  @HttpCode(200)
  resetPassword(@Body() body: unknown) {
    const b = fields(body);
    return this.auth.resetPassword(str(b.token), str(b.password));
  }
}
