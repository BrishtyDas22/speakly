import { HttpException } from "@nestjs/common";

/** Codes, statuses and texts follow the API contract (sections 2 and 4). `invalid_input` always brings its own text. */
const ERRORS = {
  invalid_input: [400, "That input is not valid."],
  account_exists: [409, "An account with this email already exists."],
  invite_required: [
    409,
    "You've been invited. Use the link in your invitation email, or ask your administrator to resend it.",
  ],
  invite_invalid: [400, "This invitation link is not valid. Ask your administrator to resend it."],
  invite_expired: [400, "Your invitation has expired. Ask your administrator to resend it."],
  bad_credentials: [401, "Email or password is incorrect."],
  account_deactivated: [403, "Your account has been deactivated. Contact your administrator."],
  too_many_attempts: [429, "Too many attempts. Try again later."],
  link_invalid: [400, "This reset link is not valid or has expired."],
  not_logged_in: [401, "Please log in."],
  forbidden: [403, "You don't have access to this."],
} as const;

export type ErrorCode = keyof typeof ERRORS;

/** Body: `{ "error": { "code", "message", "field"? } }`. */
export class ApiError extends HttpException {
  constructor(code: ErrorCode, extra: { message?: string; field?: string; userId?: string } = {}) {
    const { message, ...rest } = extra;
    super({ error: { code, message: message ?? ERRORS[code][1], ...rest } }, ERRORS[code][0]);
  }
}
