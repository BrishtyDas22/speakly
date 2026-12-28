// Who may call the courses routes. RoleGuard runs for real, with a fake AuthService: no database needed.
import type { ExecutionContext, HttpException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { AuthService, Role, SessionUser } from "../auth/auth.service";
import { RoleGuard } from "../auth/require-role";
import { CoursesController } from "./courses.controller";
import type { CoursesService } from "./courses.service";
import { LearnerCoursesController } from "./learner-courses.controller";
import type { VideoProgressService } from "./video-progress.service";

const session = (role: Role, id = "u1") => ({ id, role }) as SessionUser;

type Controller = typeof CoursesController | typeof LearnerCoursesController;

const routes = (controller: Controller): string[] =>
  Object.getOwnPropertyNames(controller.prototype).filter((name) => name !== "constructor");

const ctx = (controller: Controller, route: string) =>
  ({
    getHandler: () => (controller.prototype as unknown as Record<string, () => void>)[route],
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => ({ headers: {} }), getResponse: () => ({ append: jest.fn() }) }),
  }) as unknown as ExecutionContext;

const status = (run: () => Promise<boolean>) =>
  run().then(
    () => 200,
    (e: HttpException) => e.getStatus(),
  );

const guardFor = (user: SessionUser | null) =>
  new RoleGuard(new Reflector(), { getSessionUser: () => Promise.resolve(user) } as unknown as AuthService);

describe("admin course routes", () => {
  it("has the routes we expect, so a new route cannot slip in unchecked", () => {
    expect(routes(CoursesController)).toEqual(
      expect.arrayContaining(["list", "lessonLibrary", "get", "create", "update", "remove", "assign"]),
    );
  });

  it.each(routes(CoursesController))(
    "%s: 401 without a session, 403 for a learner, ok for the admin",
    async (route) => {
      const c = ctx(CoursesController, route);
      expect(await status(() => guardFor(null).canActivate(c))).toBe(401);
      expect(await status(() => guardFor(session("user")).canActivate(c))).toBe(403);
      expect(await status(() => guardFor(session("admin")).canActivate(c))).toBe(200);
    },
  );
});

describe("learner course routes", () => {
  it("has the routes we expect, so a new route cannot slip in unchecked", () => {
    expect(routes(LearnerCoursesController)).toEqual(
      expect.arrayContaining(["mine", "detail", "videoProgress", "recordVideoProgress"]),
    );
  });

  it.each(routes(LearnerCoursesController))(
    "%s: 401 without a session, 403 for the admin, ok for a learner",
    async (route) => {
      const c = ctx(LearnerCoursesController, route);
      expect(await status(() => guardFor(null).canActivate(c))).toBe(401);
      expect(await status(() => guardFor(session("admin")).canActivate(c))).toBe(403);
      expect(await status(() => guardFor(session("user")).canActivate(c))).toBe(200);
    },
  );
});

describe("a learner only reaches their own data", () => {
  const courses = {
    mine: jest.fn().mockResolvedValue([]),
    detail: jest.fn().mockResolvedValue({}),
  };
  const videos = {
    get: jest.fn().mockResolvedValue({}),
    record: jest.fn().mockResolvedValue({}),
  };
  const controller = new LearnerCoursesController(
    courses as unknown as CoursesService,
    videos as unknown as VideoProgressService,
  );
  const me = session("user", "u1");
  const tick = { youtubeId: "03S22a4K18I", positionSec: 1, durationSec: 100, ended: false };

  beforeEach(() => jest.clearAllMocks());

  it("lets a learner read their own courses and progress", async () => {
    await controller.mine("u1", me);
    await controller.detail("u1", "c1", me);
    await controller.videoProgress("u1", "l1", me);
    await controller.recordVideoProgress("u1", "l1", tick, me);
    expect(courses.mine).toHaveBeenCalledWith("u1");
    expect(courses.detail).toHaveBeenCalledWith("u1", "c1");
    expect(videos.get).toHaveBeenCalledWith("u1", "l1");
    expect(videos.record).toHaveBeenCalledTimes(1);
  });

  it("403 for another learner's id, and the data is never read or written", () => {
    const forbidden = (run: () => unknown) => {
      try {
        run();
      } catch (e) {
        return (e as HttpException).getStatus();
      }
      return 200;
    };
    expect(forbidden(() => controller.mine("u2", me))).toBe(403);
    expect(forbidden(() => controller.detail("u2", "c1", me))).toBe(403);
    expect(forbidden(() => controller.videoProgress("u2", "l1", me))).toBe(403);
    expect(forbidden(() => controller.recordVideoProgress("u2", "l1", tick, me))).toBe(403);
    expect(courses.mine).not.toHaveBeenCalled();
    expect(courses.detail).not.toHaveBeenCalled();
    expect(videos.get).not.toHaveBeenCalled();
    expect(videos.record).not.toHaveBeenCalled();
  });
});
