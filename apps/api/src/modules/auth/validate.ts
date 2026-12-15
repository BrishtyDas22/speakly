// Field rules for the forms and the server. Each returns the error text, or null.

// The exact rule of zod's z.email(), which Better Auth applies at sign-in. A looser rule here would create
// accounts that can never log in. zod is not our direct dependency, so the pattern is copied; keep it in step.
const BETTER_AUTH_EMAIL =
  /^(?:[A-Za-z0-9_'+-]+\.)*[A-Za-z0-9_'+-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;

export function emailError(value: string): string | null {
  const v = value.trim();
  if (!v) return "Enter an email address.";
  if (v.length > 254 || !BETTER_AUTH_EMAIL.test(v)) return "Enter a valid email address.";
  return null;
}

export function nameError(value: string): string | null {
  const v = value.trim();
  if (!v) return "Enter your name.";
  return v.length > 120 ? "Name must be 120 characters or fewer." : null;
}

export function newPasswordError(value: string): string | null {
  if (value.length < 8) return "Password must be at least 8 characters.";
  return value.length > 128 ? "Password must be 128 characters or fewer." : null;
}

export function teamNameError(value: string): string | null {
  const n = value.trim().length;
  return n < 2 || n > 50 ? "Team name must be 2–50 characters." : null;
}

export function teamDescriptionError(value: string): string | null {
  return value.trim().length > 200 ? "Description must be 200 characters or fewer." : null;
}
