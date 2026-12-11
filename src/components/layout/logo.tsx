import Image from "next/image";
import Link from "next/link";
import { brandAssets, siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

type Tone = "navy" | "cream" | "white";

/** The "dle" script mark on a transparent background. Size it with a height class. */
export function LogoMark({ className, tone = "navy", priority }: { className?: string; tone?: Tone; priority?: boolean }) {
  return (
    <Image
      src={brandAssets.mark[tone]}
      width={brandAssets.mark.width}
      height={brandAssets.mark.height}
      alt=""
      aria-hidden
      priority={priority}
      className={cn("h-8 w-auto select-none", className)}
    />
  );
}

/** The mark inside a navy tile, for app-icon style placements (auth, onboarding). */
export function LogoTile({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex size-12 items-center justify-center rounded-[12px] bg-navy", className)} aria-hidden>
      <LogoMark tone="cream" className="h-[62%]" />
    </span>
  );
}

/**
 * Link home. The header shows only the "dle" mark (named "DLE" for screen readers);
 * the footer passes `wordmark` to add the name beside it.
 */
export function Logo({
  className,
  inverted,
  wordmark,
  href = "/",
}: {
  className?: string;
  inverted?: boolean;
  wordmark?: boolean;
  href?: string;
}) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5 rounded-md", className)} aria-label={siteConfig.shortName}>
      <LogoMark tone={inverted ? "cream" : "navy"} className="h-[30px]" priority />
      {wordmark ? (
        <span
          aria-hidden
          className={cn("text-[13px] leading-none font-bold tracking-[-0.01em] uppercase", inverted ? "text-white" : "text-navy")}
        >
          {siteConfig.name}
        </span>
      ) : null}
    </Link>
  );
}
