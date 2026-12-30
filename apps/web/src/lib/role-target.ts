/* Compares one report with the target of the learner's job role. The scores themselves are not changed. */
import { LEVEL_TARGETS } from "./job-roles";
import type { Report } from "./types";

export interface RoleVerdict {
  /** null: there is not enough speech to judge. */
  met: boolean | null;
  yours: string;
  target: string;
  advice: string[];
}

export function roleVerdict(report: Report): RoleVerdict | null {
  const target = report.roleTarget;
  if (!target) return null;

  if (report.category === "pronunciation") {
    if (!report.pronunciation) return null;
    const { score } = report.pronunciation;
    const met = score >= target.pronunciation;
    return {
      met,
      yours: `${score}%`,
      target: `${target.pronunciation}%`,
      advice: met ? [] : ["Practise the red and amber words below, then read the sentences again."],
    };
  }

  const fluency = report.fluency;
  if (!fluency) return null;
  const goal = `band ${target.fluencyBand}`;
  if (fluency.band.too_short) {
    return { met: null, yours: "too short", target: goal, advice: ["Say at least 30 words so we can judge."] };
  }

  const met = fluency.band.band >= target.fluencyBand;
  const advice: string[] = [];
  if (!met) {
    const words = report.timedWords?.length ?? 0;
    const hesitations =
      fluency.pauses.long_total + fluency.fillers.total + fluency.repetitions.total + fluency.selfCorrections.total;
    const per100 = words ? Math.round((hesitations / words) * 100) : 0;
    const most = LEVEL_TARGETS[target.level].maxHesitations;
    if (per100 > most) {
      advice.push(
        `You had about ${per100} pauses, fillers or repeats in every 100 words. Your role aims for ${most} or fewer.`,
      );
    }
    if (fluency.wpm < 90) advice.push("Speak a little faster: aim for 110 to 160 words a minute.");
    if (fluency.wpm > 190) advice.push("Slow down a little so people can follow you.");
    if (fluency.linkers.total_strong === 0) {
      advice.push("Join your ideas with words like 'because', 'however' or 'for example'.");
    }
    if (advice.length === 0) advice.push("Give longer answers and join your ideas with linking words.");
  }
  return { met, yours: `band ${fluency.band.band}`, target: goal, advice };
}
