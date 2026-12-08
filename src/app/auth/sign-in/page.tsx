import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/forms/auth-card";
import { SignInForm } from "@/components/forms/auth-forms";
import { Notice } from "@/components/ui/notice";
import { getSessionUser, workspaceHome } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/format";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function SignInPage({ searchParams }: PageProps<"/auth/sign-in">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNextPath(sp.next, "") || null : null;
  const user = await getSessionUser();
  if (user) redirect(next ?? workspaceHome(user));

  return (
    <AuthCard
      title="Welcome back"
      description="Sign in to manage your listings, applications and lease records."
      footer={
        <>
          New here?{" "}
          <Link href={`/auth/sign-up${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-amalfi hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      {sp.error === "link" ? (
        <Notice tone="warning" className="mb-5" title="That link has expired or was already used">
          Sign in, or request a new link.
        </Notice>
      ) : null}
      <SignInForm next={next} />
    </AuthCard>
  );
}
