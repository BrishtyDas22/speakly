/**
 * Parts of a question that the answer's words show no sign of, with how to say them next time.
 * Plain word rules, on purpose: they only report what can be checked, so they miss other shortcomings.
 */
export interface RelevanceGap {
  point: string;
  tip: string;
}

/** [the question asks for it, the answer shows it, what was missing, what to do next time] */
const ASKS: [RegExp, RegExp, string, string][] = [
  [
    /\bwhy\b/i,
    // "if ... " and "so ..." also give a reason without saying "because"
    /\b(because|since|so|if|otherwise|the reason|that's why|which is why|due to|that way|helps?)\b/i,
    "We could not find a clear reason in your answer.",
    "Add the reason: “… because …”.",
  ],
  [
    /\b(learn|learned|learnt|lesson)\b/i,
    /\b(learn\w*|lesson|realis\w*|realiz\w*|found out|now i know)\b/i,
    "You did not say what you learned.",
    "Finish with: “What I learned from this is …”.",
  ],
  [
    /\b(result|outcome|turn out|how did it go)\b/i,
    /\b(result\w*|outcome|worked|turned out|ended up|in the end|finally|better|worse|improved|got)\b/i,
    "You did not say what the result was.",
    "State the outcome: “In the end, …”.",
  ],
  [
    /\b(example|a time when|tell me about a time)\b/i,
    /\b(for example|for instance|one time|once|last \w+|when i)\b/i,
    "You did not give an example.",
    "Add one: “For example, last week …”.",
  ],
  [
    /\bhow (are|do) you (feel|feeling)\b/i,
    /\b(feel\w*|happy|positive|confident|worried|excited|nervous|good|bad)\b/i,
    "You did not say how you feel.",
    "Say it directly: “I feel … because …”.",
  ],
];

export function relevanceGaps(question: string, answer: string): RelevanceGap[] {
  return ASKS.filter(([asked, shown]) => asked.test(question) && !shown.test(answer)).map(([, , point, tip]) => ({
    point,
    tip,
  }));
}
