"use client";

import { useEffect, useRef, useState } from "react";
import { LuPanelLeft, LuSparkles, LuX } from "react-icons/lu";
import { cn } from "@/lib/cn";

/**
 * ChatLayout — sidebar (optional) + header + scrolling messages + input bar.
 * Shared by Role Play and the AI Course Builder.
 */
export function ChatLayout({
  sidebar,
  header,
  input,
  children,
  scrollKey,
  className,
}: {
  sidebar?: React.ReactNode;
  header?: React.ReactNode;
  input?: React.ReactNode;
  children: React.ReactNode;
  /** change this to auto-scroll to the bottom (e.g. message count) */
  scrollKey?: unknown;
  className?: string;
}) {
  const scroller = useRef<HTMLDivElement | null>(null);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [scrollKey]);

  return (
    <div className={cn("card flex h-[calc(100vh-9.5rem)] min-h-[520px] overflow-hidden", className)}>
      {sidebar && (
        <>
          <aside className="hidden w-72 shrink-0 flex-col border-r border-line bg-canvas/40 md:flex">{sidebar}</aside>
          {drawer && (
            <div className="fixed inset-0 z-40 md:hidden">
              <div className="absolute inset-0 bg-ink/30" onClick={() => setDrawer(false)} />
              <aside
                className="animate-rise absolute inset-y-0 left-0 flex w-80 max-w-[85vw] flex-col bg-canvas shadow-lift"
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("[data-close-drawer]")) setDrawer(false);
                }}
              >
                <button
                  onClick={() => setDrawer(false)}
                  className="absolute top-3 right-3 z-10 rounded-full p-2 hover:bg-ink/5"
                  aria-label="Close"
                >
                  <LuX className="size-4" />
                </button>
                {sidebar}
              </aside>
            </div>
          )}
        </>
      )}
      <section className="flex min-w-0 flex-1 flex-col">
        {header && (
          <div className="flex min-h-16 items-center gap-3 border-b border-line px-4 py-3 sm:px-6">
            {sidebar && (
              <button
                onClick={() => setDrawer(true)}
                className="-ml-1 rounded-full p-2 text-ink-soft hover:bg-ink/5 md:hidden"
                aria-label="Show chats"
              >
                <LuPanelLeft className="size-5" />
              </button>
            )}
            {header}
          </div>
        )}
        <div ref={scroller} data-chat-scroller className="relative min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          {children}
        </div>
        {input && <div className="border-t border-line bg-white/80 p-3 sm:p-4">{input}</div>}
      </section>
    </div>
  );
}

export function AiAvatar({ className }: { className?: string }) {
  return (
    <span
      className={cn("flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white", className)}
    >
      <LuSparkles className="size-4" />
    </span>
  );
}

export function AiBubble({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("animate-rise flex max-w-[85%] items-end gap-2.5", className)}>
      <AiAvatar />
      <div className="rounded-2xl rounded-bl-md bg-canvas px-4 py-3 text-sm leading-relaxed text-ink ring-1 ring-ink/[0.05]">
        {children}
      </div>
    </div>
  );
}

export function UserBubble({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("animate-rise ml-auto flex max-w-[85%] flex-col items-end", className)}>
      <div className="rounded-2xl rounded-br-md bg-brand-600 px-4 py-3 text-sm leading-relaxed text-white shadow-soft">
        {children}
      </div>
    </div>
  );
}

export function TypingIndicator() {
  return (
    <div className="flex items-end gap-2.5" aria-label="AI is typing">
      <AiAvatar />
      <div className="flex gap-1 rounded-2xl rounded-bl-md bg-canvas px-4 py-4 ring-1 ring-ink/[0.05]">
        <span className="typing-dot size-2 rounded-full bg-ink-faint" />
        <span className="typing-dot size-2 rounded-full bg-ink-faint" />
        <span className="typing-dot size-2 rounded-full bg-ink-faint" />
      </div>
    </div>
  );
}
