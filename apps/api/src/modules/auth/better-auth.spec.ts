import { hashPassword, verifyPassword } from "better-auth/crypto";

it("loads Better Auth", async () => {
  const hash = await hashPassword("correct-horse");
  await expect(verifyPassword({ hash, password: "correct-horse" })).resolves.toBe(true);
});
