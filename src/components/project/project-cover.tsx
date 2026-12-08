import Image from "next/image";
import { AppWindow, Boxes, Wrench } from "lucide-react";
import { publicMediaUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";
import type { ProjectCategory } from "@/types/domain";

const palettes: Record<ProjectCategory, { bg: string; plot: string; ink: string; Icon: typeof AppWindow }> = {
  saas: { bg: "bg-amalfi-soft", plot: "bg-amalfi", ink: "text-white", Icon: Boxes },
  web_app: { bg: "bg-cream-soft", plot: "bg-[#f3d77a]", ink: "text-ink", Icon: AppWindow },
  tool: { bg: "bg-sea-soft", plot: "bg-sea", ink: "text-ink", Icon: Wrench },
};

/**
 * Listing cover. Uses the creator's first screenshot when there is one;
 * otherwise a typographic cover (never a stand-in "screenshot").
 */
export function ProjectCover({
  title,
  category,
  coverPath,
  className,
  priority,
  sizes = "(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw",
}: {
  title: string;
  category: ProjectCategory | null;
  coverPath: string | null;
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  const url = publicMediaUrl(coverPath);
  if (url) {
    return (
      <div className={cn("relative overflow-hidden bg-mist", className)}>
        <Image
          src={url}
          alt={`Screenshot of ${title}`}
          fill
          sizes={sizes}
          priority={priority}
          className="object-cover object-top"
          unoptimized={!process.env.NEXT_PUBLIC_SUPABASE_URL}
        />
      </div>
    );
  }

  const p = palettes[category ?? "saas"];
  const letters = title
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  return (
    <div className={cn("relative overflow-hidden", p.bg, className)} aria-hidden>
      <div className="grid-paper absolute inset-0 opacity-70" />
      <div className="absolute inset-0 flex items-center justify-center">
        <div className={cn("relative flex size-[38%] max-h-28 min-h-16 items-center justify-center rounded-[22%]", p.plot)}>
          <span className={cn("text-[clamp(1.25rem,3.2vw,2.5rem)] font-semibold tracking-tight", p.ink)}>{letters}</span>
          <span className="absolute -right-2 -bottom-2 flex size-8 items-center justify-center rounded-full border border-line bg-surface text-ink-soft shadow-[var(--shadow-card)]">
            <p.Icon className="size-4" />
          </span>
        </div>
      </div>
    </div>
  );
}
