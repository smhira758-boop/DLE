import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/forms/auth-card";
import { SignUpForm } from "@/components/forms/auth-forms";
import { getSessionUser, workspaceHome } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/format";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default async function SignUpPage({ searchParams }: PageProps<"/auth/sign-up">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNextPath(sp.next, "") || null : null;
  const user = await getSessionUser();
  if (user) redirect(next ?? workspaceHome(user));

  return (
    <AuthCard
      title="Create your account"
      description="Free to browse. List a project you own, or apply to operate one."
      footer={
        <>
          Already have an account?{" "}
          <Link href={`/auth/sign-in${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-amalfi hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <SignUpForm next={next} />
    </AuthCard>
  );
}
