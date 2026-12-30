"use client";

import { useEffect, useRef, useState } from "react";
import { LuArrowUp, LuMic, LuSquare } from "react-icons/lu";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/primitives";
import { courseAdminApi } from "@/lib/courses-api";
import { answer, label, parseAssign, tellApart, type AssignCommand, type Named, type Target } from "./voice-command";

interface Recognition {
  lang: string;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
}

/** The browser's own speech-to-text (Chrome and Edge). Other browsers get the typing box only. */
function createRecognition(): Recognition | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

function say(text: string) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const speech = new SpeechSynthesisUtterance(text);
  speech.lang = "en-US";
  window.speechSynthesis.speak(speech);
}

const HELP = "Say for example: “Assign the tenses course to Rahim”.";

const list = (names: string[]) =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

export function VoiceAssign({ onClose, onAssigned }: { onClose: () => void; onAssigned: () => void }) {
  const [lines, setLines] = useState<{ from: "admin" | "app"; text: string }[]>([]);
  const [command, setCommand] = useState<AssignCommand | null>(null);
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  // The dialog only exists after a click in the browser, so this can be read at once.
  const [micReady] = useState(() => createRecognition() !== null);
  const recognition = useRef<Recognition | null>(null);

  // Closing the dialog removes it, so stop the microphone and the voice then.
  useEffect(
    () => () => {
      recognition.current?.abort();
      window.speechSynthesis?.cancel();
    },
    [],
  );

  const reply = (message: string) => {
    setLines((l) => [...l, { from: "app", text: message }]);
    say(message);
  };

  const course = command?.course.sure ? command.course.choices[0]! : null;
  const people = command?.targets.flatMap((t) => (t.sure ? [t.choices[0]!] : [])) ?? [];
  const ready = !!command && !!course && people.length === command.targets.length;

  const question = (c: Named, to: Target[]) => `Assign “${c.name}” to ${list(to.map(label))}?`;

  /** Says what is still unclear, or asks for the final yes. */
  const review = (next: AssignCommand) => {
    const unknown = [next.course, ...next.targets].find((h) => !h.sure);
    if (!unknown)
      return reply(
        question(
          next.course.choices[0]!,
          next.targets.map((t) => t.choices[0]!),
        ),
      );
    reply(
      unknown.choices.length
        ? `I am not sure what you mean by “${unknown.said}”. Please pick below, or say it again.`
        : `I could not find “${unknown.said}”. Please say it again.`,
    );
  };

  const confirm = async () => {
    if (!ready) return;
    setBusy(true);
    try {
      const reached = await courseAdminApi.assign(
        course.id,
        people.filter((p) => p.kind === "user").map((p) => p.id),
        people.filter((p) => p.kind === "team").map((p) => p.id),
      );
      setCommand(null);
      reply(`Done. “${course.name}” reached ${reached} ${reached === 1 ? "learner" : "learners"}.`);
      onAssigned();
    } catch (e) {
      reply(e instanceof Error ? e.message : "Couldn't assign the course.");
    } finally {
      setBusy(false);
    }
  };

  const hear = async (said: string) => {
    const sentence = said.trim();
    if (!sentence || busy) return;
    setText("");
    setLines((l) => [...l, { from: "admin", text: sentence }]);

    const yesNo = command ? answer(sentence) : null;
    if (yesNo === "no") {
      setCommand(null);
      return reply("Cancelled. Nothing was assigned.");
    }
    if (yesNo === "yes" && command) return ready ? confirm() : review(command); // a "yes" never skips a pick

    setBusy(true);
    try {
      const [courses, users, teams] = await Promise.all([
        courseAdminApi.courses(),
        courseAdminApi.allUsers(),
        courseAdminApi.teams(),
      ]);
      const next = parseAssign(
        sentence,
        courses.map(({ course: c }) => ({ id: c.id, name: c.name })),
        tellApart([
          ...users.map((u): Target => ({ id: u.id, kind: "user", name: u.name || u.email, detail: u.email })),
          ...teams.map(({ team }): Target => ({ id: team.id, kind: "team", name: team.name, detail: "team" })),
        ]),
      );
      setCommand(next);
      if (next) review(next);
      else reply(`I can only assign courses. ${HELP}`);
    } catch (e) {
      reply(e instanceof Error ? e.message : "Couldn't load courses and users.");
    } finally {
      setBusy(false);
    }
  };

  const talk = () => {
    if (listening) return recognition.current?.abort();
    const r = createRecognition();
    if (!r) return;
    window.speechSynthesis?.cancel(); // so the app does not hear itself
    r.lang = "en-US";
    r.onresult = (e) => void hear(e.results[0]?.[0]?.transcript ?? "");
    r.onerror = (e) => {
      if (e.error === "not-allowed") reply("The microphone is blocked. Allow it in the browser, or type instead.");
      else if (e.error !== "aborted") reply("I did not hear you. Please try again, or type instead.");
    };
    r.onend = () => setListening(false);
    recognition.current = r;
    r.start();
    setListening(true);
  };

  const pick = (part: number, choice: Named) => {
    if (!command) return;
    const next: AssignCommand =
      part === -1
        ? { ...command, course: { ...command.course, choices: [choice], sure: true } }
        : {
            ...command,
            targets: command.targets.map((t, i) =>
              i === part ? { ...t, choices: [choice as Target], sure: true } : t,
            ),
          };
    setCommand(next);
    review(next);
  };

  const unclear = command
    ? [command.course, ...command.targets]
        .map((h, i) => ({ ...h, part: i - 1 }))
        .filter((h) => !h.sure && h.choices.length > 0)
    : [];

  return (
    <Modal open onClose={onClose} title="Voice assign" description={HELP}>
      <div className="space-y-3 pb-4">
        <div className="max-h-64 space-y-2 overflow-y-auto" aria-live="polite">
          {lines.map((l, i) => (
            <p
              key={i}
              className={
                l.from === "admin"
                  ? "ml-auto w-fit rounded-2xl bg-brand-600 px-4 py-2 text-sm text-white"
                  : "w-fit rounded-2xl bg-canvas px-4 py-2 text-sm"
              }
            >
              {l.text}
            </p>
          ))}
        </div>

        {unclear.map((h) => (
          <div key={h.part} className="flex flex-wrap gap-2">
            {h.choices.map((c) => (
              <Button key={c.id} size="sm" variant="secondary" onClick={() => pick(h.part, c)}>
                {label(c)}
              </Button>
            ))}
          </div>
        ))}

        {ready && (
          <div className="flex gap-2">
            <Button onClick={confirm} loading={busy}>
              Yes, assign
            </Button>
            <Button variant="secondary" onClick={() => void hear("cancel")} disabled={busy}>
              Cancel
            </Button>
          </div>
        )}

        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void hear(text);
          }}
        >
          {micReady && (
            <Button
              type="button"
              className="size-11 px-0"
              onClick={talk}
              aria-label={listening ? "Stop listening" : "Start talking"}
              aria-pressed={listening}
            >
              {listening ? <LuSquare className="size-4" /> : <LuMic className="size-5" />}
            </Button>
          )}
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={listening ? "Listening…" : "Or type it here"}
            aria-label="Type the request"
            className="min-h-11 flex-1 rounded-2xl border border-ink/10 bg-canvas/60 px-4 text-sm focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100 focus:outline-none"
          />
          <Button type="submit" variant="secondary" className="size-11 px-0" disabled={!text.trim()} aria-label="Send">
            <LuArrowUp className="size-5" />
          </Button>
        </form>
        <p className="text-xs text-ink-faint">
          Chrome and Edge send your voice to their own speech service to turn it into text.
        </p>
      </div>
    </Modal>
  );
}
