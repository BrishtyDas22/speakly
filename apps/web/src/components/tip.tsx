import type { IconType } from "react-icons";
import { cn } from "@/lib/cn";

const TONES = {
  brand: "bg-brand-50 text-brand-700",
  amber: "bg-sun-100 text-sun-700",
  green: "bg-emerald-50 text-emerald-800",
};

/** A tinted box with an icon and a short title, so feedback can be skimmed. */
export function Tip({
  tone,
  Icon,
  title,
  children,
}: {
  tone: keyof typeof TONES;
  Icon: IconType;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex gap-2.5 rounded-xl p-3", TONES[tone])}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold tracking-wide uppercase">{title}</p>
        <div className="mt-0.5 text-[13px] leading-relaxed text-ink">{children}</div>
      </div>
    </div>
  );
}
