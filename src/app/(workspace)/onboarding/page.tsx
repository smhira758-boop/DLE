import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingWizard } from "@/components/forms/onboarding-wizard";
import { LogoTile } from "@/components/layout/logo";
import { completeOnboarding } from "@/app/actions/auth";
import { requireUser, workspaceHome } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/format";

export const metadata: Metadata = { title: "Set up your account", robots: { index: false } };

export default async function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNextPath(sp.next, "") || null : null;
  const user = await requireUser("/onboarding", { allowUnonboarded: true });
  if (user.profile?.onboarded_at) redirect(next ?? workspaceHome(user));

  return (
    <div className="container-page flex justify-center py-12 sm:py-16">
      <div className="w-full max-w-[560px] rounded-[20px] border border-line bg-surface p-7 shadow-[var(--shadow-raised)] sm:p-10">
        <LogoTile />
        <h1 className="mt-6 text-2xl font-semibold tracking-tight text-ink">Set up your account</h1>
        <p className="mt-2 mb-8 text-sm leading-relaxed text-muted">
          Three quick steps. You appear as{" "}
          <span className="font-medium text-ink">{user.profile?.display_name ?? "an anonymous member"}</span> until you
          choose a display name in Settings. Your email and real name are never shown to other members.
        </p>
        <OnboardingWizard action={completeOnboarding.bind(null, next)} />
      </div>
    </div>
  );
}
