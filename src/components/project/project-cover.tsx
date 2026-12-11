import Image from "next/image";
import { AppWindow, Boxes, Wrench } from "lucide-react";
import { publicMediaUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";
import type { ProjectCategory } from "@/types/domain";

/** Category colour, as a gradient, plus the category icon. */
const covers: Record<ProjectCategory, { gradient: string; ink: string; Icon: typeof AppWindow }> = {
  saas: {
    gradient: "linear-gradient(135deg, var(--color-amalfi) 0%, var(--color-navy) 100%)",
    ink: "text-white",
    Icon: Boxes,
  },
  web_app: {
    gradient: "linear-gradient(135deg, var(--color-cream-soft) 0%, var(--color-cream) 55%, var(--color-citrus) 140%)",
    ink: "text-navy",
    Icon: AppWindow,
  },
  tool: {
    gradient: "linear-gradient(135deg, var(--color-sea-soft) 0%, var(--color-sea) 100%)",
    ink: "text-navy",
    Icon: Wrench,
  },
};

/**
 * Listing cover. Uses the creator's first screenshot when there is one;
 * otherwise a gradient in the category colour with the category icon (never a stand-in "screenshot").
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

  const cover = covers[category ?? "saas"];
  return (
    <div className={cn("relative overflow-hidden", className)} style={{ backgroundImage: cover.gradient }} aria-hidden>
      <div className="grid-paper absolute inset-0 opacity-25 mix-blend-overlay" />
      <div className="absolute inset-0 flex items-center justify-center">
        <cover.Icon className={cn("size-[34%] max-h-24 min-h-12 opacity-90", cover.ink)} strokeWidth={1.5} />
      </div>
    </div>
  );
}
