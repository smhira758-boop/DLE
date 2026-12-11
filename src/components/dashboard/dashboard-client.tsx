"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Link2, X } from "lucide-react";
import { toast } from "sonner";
import { updateDisplayName } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { useFormAction } from "@/hooks/use-form-action";

const noopSubscribe = () => () => {};

/** "Good morning, Ada" in the member's own time zone; "Welcome back" while their name is the default. */
export function Greeting({ name }: { name: string | null }) {
  // The server cannot know the visitor's time of day, so it renders a neutral greeting first.
  const hour = useSyncExternalStore(
    noopSubscribe,
    () => new Date().getHours(),
    () => null,
  );
  if (!name) return <>Welcome back</>;
  const part = hour === null ? "Hello" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return (
    <>
      {part}, {name}
    </>
  );
}

export const NAME_BANNER_COOKIE = "dle_name_banner_dismissed";

/** One-time prompt for members still using the anonymous "user_xxxxxxxx" name. */
export function DisplayNameBanner() {
  const [hidden, setHidden] = useState(false);
  const { pending, onSubmit, fieldError } = useFormAction(updateDisplayName, {
    onSuccess: () => setHidden(true),
  });
  if (hidden) return null;

  function dismiss() {
    // Remember for a year; the banner is a nudge, not a requirement.
    document.cookie = `${NAME_BANNER_COOKIE}=1; path=/; max-age=31536000; samesite=lax`;
    setHidden(true);
  }

  return (
    <section
      aria-labelledby="name-banner-title"
      className="relative mb-6 rounded-[var(--radius-card)] border border-amalfi/25 bg-amalfi-soft/60 p-4"
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        className="absolute top-3 right-3 inline-flex size-8 items-center justify-center rounded-full text-ink-soft hover:bg-white/70"
      >
        <X className="size-4" />
      </button>
      <h2 id="name-banner-title" className="pr-10 text-[15px] font-semibold text-ink">
        Choose your display name
      </h2>
      <p className="mt-1 text-sm text-ink-soft">
        Other members currently see an anonymous handle. A first name or handle makes you easier to work with. It is
        public; your real name stays private.
      </p>
      <form onSubmit={onSubmit} noValidate className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="w-full sm:max-w-xs">
          <label htmlFor="banner_display_name" className="sr-only">
            Display name
          </label>
          <Input
            id="banner_display_name"
            name="display_name"
            required
            minLength={2}
            maxLength={40}
            autoComplete="nickname"
            placeholder="e.g. Ada or ada.builds"
            error={fieldError("display_name")}
          />
          {fieldError("display_name") ? (
            <p id="banner_display_name-error" className="mt-1 text-[13px] text-danger" role="alert">
              {fieldError("display_name")}
            </p>
          ) : null}
        </div>
        <Button type="submit" variant="brand" pending={pending}>
          Save name
        </Button>
      </form>
    </section>
  );
}

/** Copies a public listing link, for sharing a listing that has no applications yet. */
export function CopyLinkButton({ url, label = "Share your listing" }: { url: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy. The link is " + url);
    }
  }
  return (
    <Button type="button" variant="secondary" onClick={copy} icon={copied ? <Check /> : <Link2 />}>
      {copied ? "Copied" : label}
    </Button>
  );
}
