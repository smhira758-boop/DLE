"use client";

import { useState } from "react";
import { updateHandle } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { useFormAction } from "@/hooks/use-form-action";
import { formatDate } from "@/lib/format";

export function HandleForm({ handle, changedAt, siteUrl }: { handle: string; changedAt: string | null; siteUrl: string }) {
  const [value, setValue] = useState(handle);
  const [saved, setSaved] = useState(handle);
  const { pending, onSubmit, fieldError } = useFormAction(updateHandle, {
    onSuccess: (state) => setSaved(state.data?.handle ?? value),
  });
  const nextChange = changedAt ? new Date(new Date(changedAt).getTime() + 30 * 24 * 3600 * 1000) : null;
  const locked = nextChange !== null && nextChange > new Date();
  const host = siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field
        id="handle"
        label="Handle"
        error={fieldError("handle")}
        hint={
          locked
            ? `You can change it again on ${formatDate(nextChange!.toISOString())}.`
            : "3 to 24 lowercase letters, numbers or underscores. You can change it once every 30 days, and your old handle stays reserved for 30 days."
        }
      >
        <div className="flex items-stretch">
          <span className="inline-flex items-center rounded-l-[10px] border border-r-0 border-line bg-mist px-3 text-sm text-muted">
            {host}/u/
          </span>
          <Input
            id="handle"
            name="handle"
            value={value}
            onChange={(e) => setValue(e.target.value.toLowerCase())}
            minLength={3}
            maxLength={24}
            pattern="[a-z0-9_]{3,24}"
            autoComplete="off"
            spellCheck={false}
            disabled={locked}
            className="rounded-l-none"
            error={fieldError("handle")}
            hasHint
          />
        </div>
      </Field>
      <Button type="submit" variant="secondary" pending={pending} disabled={locked || value === saved}>
        Save handle
      </Button>
    </form>
  );
}
