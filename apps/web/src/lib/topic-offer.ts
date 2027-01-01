import type { OfferedTopic } from "./roleplay-api";

export type OfferReply = "yes" | "another" | "unclear";

// "another" wins over "yes": "yes, another one please" means switch.
const ANOTHER =
  /\b(another|different|change|switch|skip|next|other|something else|no|nope|nah|not (this|that|really)|(don't|do not) (want|like))\b/;
const YES =
  /\b(yes|yeah|yep|yup|sure|ok|okay|alright|all right|fine|good|great|start|let's go|let's do it|go ahead|of course|why not|sounds good)\b/;

/** What the learner said to the topic offer, from the browser's live transcript. */
export function classifyOfferReply(transcript: string): OfferReply {
  const text = transcript.toLowerCase().replace(/[’‘]/g, "'");
  if (ANOTHER.test(text)) return "another";
  if (YES.test(text)) return "yes";
  return "unclear";
}

/** What the AI says when it suggests a topic (spoken and shown). */
export function offerText(topic: OfferedTopic, first: boolean): string {
  const lead = first ? "Let's talk about this" : "How about this one";
  const ai = topic.aiRole.toLowerCase();
  const you = topic.userRole.toLowerCase();
  const roles =
    !ai || !you
      ? ""
      : ai === you
        ? ` I'll be one ${ai}, and you'll be the other.`
        : ` I'll be the ${ai}, and you'll be the ${you}.`;
  return `${lead}: ${topic.title}.${roles} Shall we talk about this?`;
}
