"use client";

import { useState } from "react";
import type { IconType } from "react-icons";
import {
  LuApple,
  LuBookOpen,
  LuBriefcase,
  LuChefHat,
  LuClapperboard,
  LuCloudRain,
  LuHeart,
  LuHouse,
  LuLanguages,
  LuLaptop,
  LuLeaf,
  LuMic,
  LuMusic,
  LuPartyPopper,
  LuPlane,
  LuRocket,
  LuShoppingCart,
  LuSmartphone,
  LuSparkles,
  LuStar,
  LuTent,
  LuThumbsUp,
  LuTrophy,
  LuUsers,
} from "react-icons/lu";
import { cn } from "@/lib/cn";

const ICONS: Record<string, IconType> = {
  hometown: LuHouse,
  technology: LuSmartphone,
  journey: LuPlane,
  "work-from-home": LuLaptop,
  "healthy-habits": LuApple,
  "social-media": LuThumbsUp,
  shopping: LuShoppingCart,
  "mock-interview": LuBriefcase,
  food: LuChefHat,
  movies: LuClapperboard,
  music: LuMusic,
  sports: LuTrophy,
  "family-friends": LuUsers,
  weekend: LuTent,
  weather: LuCloudRain,
  books: LuBookOpen,
  "learning-english": LuLanguages,
  "dream-job": LuRocket,
  environment: LuLeaf,
  festivals: LuPartyPopper,
};

// teal + amber "mix": alternate scene tints
const SCENES = [
  { bg: "bg-brand-100", blob: "bg-brand-200", tile: "text-brand-600", deco: "text-brand-400" },
  { bg: "bg-sun-100", blob: "bg-sun-200", tile: "text-sun-600", deco: "text-sun-500" },
  { bg: "bg-brand-50", blob: "bg-brand-100", tile: "text-brand-700", deco: "text-sun-500" },
];

/**
 * Topic picture. If you add a real photo at /public/topics/<id>.jpg it is used
 * automatically; otherwise an on-brand illustration is drawn.
 */
export function TopicImage({
  id,
  index,
  alt,
  className,
}: {
  id: string;
  index: number;
  alt: string;
  className?: string;
}) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const [photoLoaded, setPhotoLoaded] = useState(false);
  const Icon = ICONS[id] ?? LuMic;
  const s = SCENES[index % SCENES.length];
  const Deco = [LuSparkles, LuStar, LuHeart][index % 3];

  return (
    <div className={cn("relative isolate overflow-hidden rounded-xl", s.bg, className)} role="img" aria-label={alt}>
      {/* illustration */}
      <span className={cn("animate-morph absolute -top-6 -left-6 -z-10 size-24", s.blob)} />
      <span
        className={cn(
          "animate-morph absolute -right-8 -bottom-8 -z-10 size-28 opacity-70 [animation-delay:-4s]",
          s.blob,
        )}
      />
      <span className="absolute inset-0 flex items-center justify-center">
        <span className="flex size-14 -rotate-6 items-center justify-center rounded-2xl bg-white shadow-soft transition duration-300 group-hover:rotate-3 group-hover:scale-110">
          <Icon className={cn("size-7", s.tile)} />
        </span>
      </span>
      <Deco className={cn("animate-float absolute top-3 right-4 size-4", s.deco)} />
      <span
        className={cn("animate-float absolute bottom-4 left-4 size-2 rounded-full bg-white/80 [animation-delay:1s]")}
      />

      {/* optional real photo on top */}
      {!photoFailed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/topics/${id}.jpg`}
          alt=""
          onLoad={() => setPhotoLoaded(true)}
          onError={() => setPhotoFailed(true)}
          className={cn(
            "absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105",
            photoLoaded ? "opacity-100" : "opacity-0",
          )}
        />
      )}
    </div>
  );
}
