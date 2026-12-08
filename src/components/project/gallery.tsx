"use client";

import Image from "next/image";
import { useState } from "react";
import { publicMediaUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";
import type { ProjectMedia } from "@/types/domain";

export function Gallery({ media, title }: { media: ProjectMedia[]; title: string }) {
  const images = media.filter((m) => m.media_type === "image");
  const [active, setActive] = useState(0);
  const current = images[active];
  if (!current) return null;
  const unoptimized = !process.env.NEXT_PUBLIC_SUPABASE_URL;

  return (
    <div className="space-y-3">
      <div className="relative aspect-[16/10] overflow-hidden rounded-[16px] border border-line bg-mist">
        <Image
          key={current.id}
          src={publicMediaUrl(current.file_path) ?? ""}
          alt={current.caption || `${title} screenshot ${active + 1}`}
          fill
          priority
          sizes="(min-width: 1024px) 760px, 100vw"
          className="object-contain"
          unoptimized={unoptimized}
        />
      </div>
      {current.caption ? <p className="text-sm text-muted">{current.caption}</p> : null}
      {images.length > 1 ? (
        <ul className="flex gap-2 overflow-x-auto pb-1" aria-label="Screenshots">
          {images.map((img, i) => (
            <li key={img.id}>
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Show screenshot ${i + 1}`}
                aria-current={i === active ? "true" : undefined}
                className={cn(
                  "relative block h-16 w-24 overflow-hidden rounded-[10px] border bg-mist transition",
                  i === active ? "border-amalfi ring-2 ring-amalfi/25" : "border-line opacity-75 hover:opacity-100",
                )}
              >
                <Image
                  src={publicMediaUrl(img.file_path) ?? ""}
                  alt=""
                  fill
                  sizes="96px"
                  className="object-cover object-top"
                  unoptimized={unoptimized}
                />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
