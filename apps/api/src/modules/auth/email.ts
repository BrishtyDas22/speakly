// The app's emails, sent through Resend's web API.
import { Logger } from "@nestjs/common";

export interface Email {
  to: string;
  subject: string;
  text: string;
}

export type SendEmail = (mail: Email) => Promise<unknown>;

/** Injection token for the function that sends emails (tests pass their own). */
export const SEND_EMAIL = "SEND_EMAIL";

/** Without a key, development prints the email in the API terminal. Anywhere else that is an error. */
export async function sendEmail(mail: Email) {
  const [key, from] = [process.env.EMAIL_API_KEY, process.env.EMAIL_FROM].map((v) =>
    v?.startsWith("REPLACE_ME") ? "" : v?.trim(),
  );
  if (!key || !from) {
    if (process.env.APP_ENV !== "development") throw new Error("EMAIL_API_KEY and EMAIL_FROM are not set.");
    new Logger("Email").log(`Not sent (no EMAIL_API_KEY)\nTo: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, ...mail }),
    signal: AbortSignal.timeout(10_000), // signup waits for the welcome email
  });
  if (!res.ok) throw new Error(`Email provider answered ${res.status}: ${await res.text()}`);
}

export const welcomeEmail = (to: string): Email => ({
  to,
  subject: "Welcome to Speakly",
  text: "Welcome to Speakly. Your account has been created.",
});

export const inviteEmail = (to: string, link: string): Email => ({
  to,
  subject: "You're invited to Speakly",
  text: `You've been invited to Speakly.\n\nCreate your account: ${link}\n\nThe link works once and expires in 7 days.`,
});

export const resetEmail = (to: string, link: string): Email => ({
  to,
  subject: "Reset your Speakly password",
  text: `Someone asked to reset the password for this Speakly account.\n\nSet a new password: ${link}\n\nThe link works once and expires in 1 hour. If you didn't ask for this, ignore this email.`,
});
