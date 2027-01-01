import { describe, expect, it } from "vitest";
import { classifyOfferReply, offerText } from "./topic-offer";

describe("classifyOfferReply", () => {
  it.each([
    ["Yes", "yes"],
    ["yeah sure, let's go", "yes"],
    ["Okay, sounds good", "yes"],
    ["Another topic please", "another"],
    ["No, something else", "another"],
    ["Yes, but a different one", "another"],
    ["I don’t want this one", "another"],
    ["Can we change it?", "another"],
    ["", "unclear"],
    ["I don't know", "unclear"],
    ["hmm", "unclear"],
  ])("%s -> %s", (said, expected) => {
    expect(classifyOfferReply(said)).toBe(expected);
  });
});

describe("offerText", () => {
  const topic = {
    id: "t1",
    title: "Missing a flight",
    situation: "",
    aiRole: "Airline desk agent",
    userRole: "Passenger",
  };
  it("names the topic and both roles and asks", () => {
    expect(offerText(topic, true)).toBe(
      "Let's talk about this: Missing a flight. I'll be the airline desk agent, and you'll be the passenger. Shall we talk about this?",
    );
  });
  it("says it once when both play the same role", () => {
    expect(offerText({ ...topic, aiRole: "Friend", userRole: "Friend" }, true)).toContain(
      "I'll be one friend, and you'll be the other.",
    );
  });
  it("leaves the roles out when they are unknown", () => {
    expect(offerText({ ...topic, aiRole: "", userRole: "" }, false)).toBe(
      "How about this one: Missing a flight. Shall we talk about this?",
    );
  });
});
