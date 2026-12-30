// Turns one spoken (or typed) sentence into "which course, for whom". No AI: names are matched in the browser.

export interface Named {
  id: string;
  name: string;
}

export interface Target extends Named {
  kind: "user" | "team";
}

/** `choices` holds one item when the name is clear, several when the admin must pick, none when nothing fits. */
export interface Heard<T> {
  said: string;
  choices: T[];
}

export interface AssignCommand {
  course: Heard<Named>;
  targets: Heard<Target>[];
}

const FILLER = new Set(["a", "an", "the", "course", "please", "user", "learner", "called", "named", "to"]);

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w && !FILLER.has(w));

/** True when the two words differ by at most one letter ("tense" and "tenses"). Short words must be equal. */
function close(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  return Math.max(a.length, b.length) - start - end <= 1;
}

/** How well `said` fits `name`: share of the spoken words found, then share of the name that was said. */
function score(said: string[], name: string): [number, number] {
  const have = words(name);
  if (!said.length || !have.length) return [0, 0];
  if (said.join("") === have.join("")) return [1, 1]; // "s q a" is "SQA"
  const found = said.filter((w) => have.some((h) => close(w, h))).length;
  return [found / said.length, Math.min(found, have.length) / have.length];
}

export function match<T extends Named>(said: string, items: T[]): Heard<T> {
  const spoken = words(said);
  const scored = items.map((item) => ({ item, s: score(spoken, item.name) })).filter(({ s }) => s[0] >= 0.5);
  scored.sort((a, b) => b.s[0] - a.s[0] || b.s[1] - a.s[1]);
  const [first] = scored;
  if (!first) return { said, choices: [] };
  const equal = scored.filter(({ s }) => s[0] === first.s[0] && s[1] === first.s[1]);
  // Only a sentence whose every word was found is trusted without asking.
  const choices = first.s[0] === 1 ? equal : scored.slice(0, 5);
  return { said, choices: choices.map((c) => c.item) };
}

const certain = <T>(h: Heard<T>) => (h.choices.length === 1 ? 2 : h.choices.length ? 1 : 0);

/**
 * Understands "assign <course> to <people or teams>" (also "give", "add") and "give <person> the <course> course".
 * Returns null when the sentence is not an assign request.
 */
export function parseAssign(text: string, courses: Named[], targets: Target[]): AssignCommand | null {
  const clean = text.trim().replace(/[.?!]+$/, "");
  const start = clean.match(/\b(assign|give|add|send)\b\s+(.+)$/i);
  if (!start) return null;
  const rest = start[2]!;

  const toTargets = (part: string) =>
    part
      .split(/\s*(?:,|\band\b)\s*/i)
      .filter((p) => words(p).length)
      .map((said) => match(said, targets));

  const options: AssignCommand[] = [];
  // Course names may contain "to" ("How to apologise"), so every "to" is tried.
  for (const to of rest.matchAll(/\s+to\s+/gi)) {
    options.push({
      course: match(rest.slice(0, to.index), courses),
      targets: toTargets(rest.slice(to.index + to[0].length)),
    });
  }
  // "give Rahim the tenses course": the person comes first.
  for (const the of rest.matchAll(/\s+(?:the|a|an)\s+/gi)) {
    options.push({
      course: match(rest.slice(the.index + the[0].length), courses),
      targets: toTargets(rest.slice(0, the.index)),
    });
  }

  const rank = (c: AssignCommand) => certain(c.course) * 10 + Math.min(0, ...c.targets.map((t) => certain(t) - 2));
  return options.filter((o) => o.targets.length).sort((a, b) => rank(b) - rank(a))[0] ?? null;
}

export function answer(text: string): "yes" | "no" | null {
  const said = text
    .toLowerCase()
    .replace(/[^a-z\s]/g, "")
    .trim();
  if (/^(yes|yes please|confirm|assign|do it|ok|okay)$/.test(said)) return "yes";
  if (/^(no|cancel|stop|no thanks)$/.test(said)) return "no";
  return null;
}
