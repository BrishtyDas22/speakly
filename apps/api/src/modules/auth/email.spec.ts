// Which sender the app's emails go through. Nothing is really sent.
import { createTransport } from "nodemailer";
import { inviteEmail, sendEmail } from "./email";

jest.mock("nodemailer", () => ({ createTransport: jest.fn() }));

const KEYS = ["GMAIL_USER", "GMAIL_APP_PASSWORD", "EMAIL_API_KEY", "EMAIL_FROM", "APP_ENV"];
const mail = inviteEmail("learner@example.com", "https://x.trycloudflare.com/signup?invite=t");
const sendMail = jest.fn();

describe("sendEmail", () => {
  const before = { ...process.env };
  const realFetch = global.fetch;
  const fetchMock = jest.fn();

  beforeEach(() => {
    KEYS.forEach((k) => delete process.env[k]);
    jest
      .mocked(createTransport)
      .mockReset()
      .mockReturnValue({ sendMail } as never);
    sendMail.mockReset().mockResolvedValue({});
    fetchMock.mockReset().mockResolvedValue({ ok: true });
    global.fetch = fetchMock as typeof fetch;
  });
  afterAll(() => {
    process.env = before;
    global.fetch = realFetch;
  });

  it("sends through Gmail when a Gmail account is set, even with a Resend key", async () => {
    process.env.GMAIL_USER = "speakly.app@gmail.com";
    process.env.GMAIL_APP_PASSWORD = "abcd efgh ijkl mnop";
    process.env.EMAIL_API_KEY = "re_key";
    process.env.EMAIL_FROM = "Speakly <noreply@example.com>";
    await sendEmail(mail);
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        service: "gmail",
        auth: { user: "speakly.app@gmail.com", pass: "abcdefghijklmnop" },
        connectionTimeout: 10_000,
      }),
    );
    expect(sendMail).toHaveBeenCalledWith({ from: "Speakly <speakly.app@gmail.com>", ...mail });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses Resend when the Gmail values are still placeholders", async () => {
    process.env.GMAIL_USER = "REPLACE_ME";
    process.env.GMAIL_APP_PASSWORD = "REPLACE_ME";
    process.env.EMAIL_API_KEY = "re_key";
    process.env.EMAIL_FROM = "Speakly <noreply@example.com>";
    await sendEmail(mail);
    expect(createTransport).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith("https://api.resend.com/emails", expect.anything());
  });

  it("fails outside development when nothing is set", async () => {
    process.env.APP_ENV = "production";
    await expect(sendEmail(mail)).rejects.toThrow("GMAIL_USER");
  });
});
