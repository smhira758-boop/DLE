"use client";

import { useCallback, useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import type { ActionState } from "@/lib/actions";
import type { PaidPlan } from "@/lib/plans";

interface Options<T> {
  successMessage?: string | ((state: NonNullable<ActionState<T>>) => string | undefined);
  onSuccess?: (state: NonNullable<ActionState<T>>, form: HTMLFormElement) => void;
  resetOnSuccess?: boolean;
}

function isNavigationError(error: unknown) {
  const digest = (error as { digest?: unknown } | null)?.digest;
  return typeof digest === "string" && (digest.startsWith("NEXT_REDIRECT") || digest.startsWith("NEXT_HTTP_ERROR"));
}

/**
 * Submits a form to a server action without React's automatic form reset, so
 * the user's input survives validation errors. Guards against double submits,
 * surfaces field errors and shows toast feedback.
 */
export function useFormAction<T = undefined>(
  action: (formData: FormData) => Promise<ActionState<T>>,
  options: Options<T> = {},
) {
  const [state, setState] = useState<ActionState<T>>(null);
  const [pending, startTransition] = useTransition();
  // Set when the action needs a paid plan; the form renders <UpgradeDialog> for it.
  const [upgrade, setUpgrade] = useState<PaidPlan | null>(null);

  const onSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (pending) return;
      const form = event.currentTarget;
      const formData = new FormData(form);
      startTransition(async () => {
        try {
          const result = await action(formData);
          if (!result) return; // redirected
          setState(result);
          if (result.ok) {
            const msg =
              typeof options.successMessage === "function" ? options.successMessage(result) : options.successMessage;
            if (msg ?? result.message) toast.success(msg ?? result.message);
            if (options.resetOnSuccess) form.reset();
            options.onSuccess?.(result, form);
          } else if (result.upgrade) {
            setUpgrade(result.upgrade);
          } else {
            toast.error(result.message ?? "Please check the highlighted fields.");
            const firstInvalid = result.fieldErrors ? Object.keys(result.fieldErrors)[0] : undefined;
            if (firstInvalid) {
              const el = form.querySelector<HTMLElement>(`[name="${CSS.escape(firstInvalid)}"], [name="${CSS.escape(firstInvalid)}[]"]`);
              el?.focus();
            }
          }
        } catch (error) {
          if (isNavigationError(error)) throw error;
          console.error(error);
          const message = "We could not reach the server. Check your connection and try again.";
          setState({ ok: false, message });
          toast.error(message);
        }
      });
    },
    [action, options, pending],
  );

  const fieldError = useCallback((name: string) => state?.fieldErrors?.[name], [state]);

  const clearUpgrade = useCallback(() => setUpgrade(null), []);

  return { state, pending, onSubmit, fieldError, upgrade, clearUpgrade };
}
