"use client";

import Link from "next/link";
import { useState } from "react";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { requestPasswordReset, signIn, signUp, updatePassword } from "@/app/actions/auth";
import { GoogleSignIn } from "@/components/forms/google-sign-in";
import { useFormAction } from "@/hooks/use-form-action";

export function SignInForm({ next }: { next: string | null }) {
  const { pending, onSubmit, fieldError, state } = useFormAction(signIn.bind(null, next));
  return (
    <>
      <GoogleSignIn next={next} />
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <Field id="email" label="Email" error={fieldError("email")}>
          <Input id="email" name="email" type="email" autoComplete="email" required error={fieldError("email")} />
        </Field>
        <Field id="password" label="Password" error={fieldError("password")}>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            error={fieldError("password")}
          />
        </Field>
        {state && !state.ok && !state.fieldErrors ? (
          <p className="text-sm text-danger" role="alert">
            {state.message}
          </p>
        ) : null}
        <Button type="submit" variant="brand" size="lg" className="w-full" pending={pending}>
          Sign in
        </Button>
        <p className="text-center text-sm">
          <Link href="/auth/forgot-password" className="text-muted hover:text-ink">
            Forgot your password?
          </Link>
        </p>
      </form>
    </>
  );
}

export function SignUpForm({ next }: { next: string | null }) {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { pending, onSubmit, fieldError } = useFormAction(signUp.bind(null, next), {
    onSuccess: (s) => s.data?.checkEmail && setSentTo(s.data.email),
  });

  if (sentTo) {
    return (
      <div className="space-y-3 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-success-soft text-success">
          <MailCheck className="size-6" />
        </span>
        <h2 className="text-lg font-semibold text-ink">Check your email</h2>
        <p className="text-sm leading-relaxed text-muted">
          We sent a confirmation link to <span className="font-medium text-ink">{sentTo}</span>. Open it to finish
          creating your account.
        </p>
      </div>
    );
  }

  return (
    <>
      <GoogleSignIn next={next} label="Sign up with Google" />
      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <Field
          id="full_name"
          label="Full name"
          error={fieldError("full_name")}
          hint="Private. Other members see an anonymous name until you choose one."
        >
          <Input
            id="full_name"
            name="full_name"
            autoComplete="name"
            required
            maxLength={120}
            error={fieldError("full_name")}
            hasHint
          />
        </Field>
        <Field id="email" label="Email" error={fieldError("email")}>
          <Input id="email" name="email" type="email" autoComplete="email" required error={fieldError("email")} />
        </Field>
        <Field id="password" label="Password" error={fieldError("password")} hint="At least 8 characters.">
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={72}
            error={fieldError("password")}
            hasHint
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" pending={pending}>
          Create account
        </Button>
        <p className="text-center text-xs leading-relaxed text-muted">
          By creating an account you agree to the{" "}
          <Link href="/legal/terms" className="underline underline-offset-2 hover:text-ink">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/legal/privacy" className="underline underline-offset-2 hover:text-ink">
            Privacy notice
          </Link>
          .
        </p>
      </form>
    </>
  );
}

export function ForgotPasswordForm() {
  const [done, setDone] = useState(false);
  const { pending, onSubmit, fieldError } = useFormAction(requestPasswordReset, { onSuccess: () => setDone(true) });
  if (done) {
    return (
      <p className="rounded-[12px] bg-success-soft px-4 py-3 text-sm text-success" role="status">
        If an account exists for that address, a reset link is on its way.
      </p>
    );
  }
  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <Field id="email" label="Email" error={fieldError("email")}>
        <Input id="email" name="email" type="email" autoComplete="email" required error={fieldError("email")} />
      </Field>
      <Button type="submit" variant="brand" size="lg" className="w-full" pending={pending}>
        Send reset link
      </Button>
    </form>
  );
}

export function ResetPasswordForm() {
  const { pending, onSubmit, fieldError } = useFormAction(updatePassword);
  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <Field id="password" label="New password" error={fieldError("password")}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          error={fieldError("password")}
        />
      </Field>
      <Field id="confirm" label="Confirm new password" error={fieldError("confirm")}>
        <Input
          id="confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          error={fieldError("confirm")}
        />
      </Field>
      <Button type="submit" variant="brand" size="lg" className="w-full" pending={pending}>
        Update password
      </Button>
    </form>
  );
}
