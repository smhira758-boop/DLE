import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/forms/auth-card";
import { ResetPasswordForm } from "@/components/forms/auth-forms";
import { getSessionUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default async function ResetPasswordPage() {
  const user = await getSessionUser();
  return (
    <AuthCard title="Choose a new password" description={user ? "Use at least 8 characters." : undefined}>
      {user ? (
        <ResetPasswordForm />
      ) : (
        <p className="text-sm leading-relaxed text-muted">
          This page opens from the link in your reset email. The link may have expired.{" "}
          <Link href="/auth/forgot-password" className="font-medium text-amalfi hover:underline">
            Request a new link
          </Link>
          .
        </p>
      )}
    </AuthCard>
  );
}
