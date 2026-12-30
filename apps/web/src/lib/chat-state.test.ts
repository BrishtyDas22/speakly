import { describe, expect, it } from "vitest";
import { reconcile } from "./chat-state";
import type { RoleplayChat } from "./types";

const chat = (more: Partial<RoleplayChat>) => ({ answeredCount: 0, ended: false, ...more }) as RoleplayChat;

describe("reconcile", () => {
  it("reopens an unanswered chat the server still has open", () => {
    expect(reconcile(chat({ ended: true }), "active")).toEqual({ ended: false, abandon: false });
  });

  it("closes an unanswered chat the server has closed", () => {
    expect(reconcile(chat({}), "abandoned")).toEqual({ ended: true, abandon: false });
  });

  it("tells the server about a chat ended only in the browser", () => {
    expect(reconcile(chat({ answeredCount: 2, ended: true }), "active")).toEqual({ ended: true, abandon: true });
    expect(reconcile(chat({ answeredCount: 2, ended: true }), "abandoned")).toEqual({ ended: true, abandon: false });
  });

  it("leaves a running chat alone", () => {
    expect(reconcile(chat({ answeredCount: 2 }), "active")).toEqual({ ended: false, abandon: false });
    expect(reconcile(chat({ answeredCount: 5, phase: "extended" }), "active")).toEqual({
      ended: false,
      abandon: false,
    });
  });
});
