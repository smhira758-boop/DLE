import type { Metadata } from "next";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { Notice } from "@/components/ui/notice";
import { OperatorPrefsForm, PrivateDetailsForm, ProfileForm } from "@/components/forms/profile-form";
import { updateOperatorPrefs, updatePrivateDetails, updateProfile } from "@/app/actions/auth";
import { requireUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { HandleForm } from "@/components/forms/handle-form";
import { ProBadge } from "@/components/plans/pro-badge";
import { siteConfig } from "@/config/site";
import { PLAN_META } from "@/lib/plans";
import { getPlan } from "@/lib/queries/plan";
import type { OperatorPrefs, PrivateProfile } from "@/types/domain";

export const metadata: Metadata = { title: "Settings", robots: { index: false } };


export default async function SettingsPage() {
  const user = await requireUser("/settings");
  const supabase = await createClient();
  // RLS limits each of these to the signed-in member's own row.
  const [{ data: details }, { data: prefs }, viewerPlan] = await Promise.all([
    supabase.from("profiles_private").select("id, email, phone, legal_name").eq("id", user.id).maybeSingle(),
    supabase.from("operator_prefs").select("user_id, niches, skills, budget_monthly, hours_per_week").eq("user_id", user.id).maybeSingle(),
    getPlan(),
  ]) as [{ data: PrivateProfile | null }, { data: OperatorPrefs | null }, Awaited<ReturnType<typeof getPlan>>];
  const plan = viewerPlan.plan;
  const lapsed = plan === "free" && viewerPlan.recordedPlan !== "free";
  return (
    <div className="container-page max-w-3xl py-8 lg:py-12">
      <PageHeader title="Settings" description="Your public profile and account." />
      {user.profile?.suspended_at ? (
        <Notice tone="danger" className="mb-6" title="This account is suspended">
          You can view your records, but you cannot create listings, apply to projects or update lease records. Contact the
          moderation team if you think this is a mistake.
        </Notice>
      ) : null}
      <div className="space-y-6">
        <Card>
          <CardHeader title="Plan" />
          <CardBody className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-semibold text-ink">{PLAN_META[plan].name}</span>
              {plan === "pro" ? <ProBadge /> : null}
              <span className="text-muted">
                {PLAN_META[plan].price} {PLAN_META[plan].period}
              </span>
            </div>
            {plan !== "free" && viewerPlan.periodEnd ? (
              <p className="text-ink-soft">Active until {formatDate(viewerPlan.periodEnd)}. It is not renewed automatically.</p>
            ) : null}
            {lapsed ? (
              <p className="text-ink-soft">
                Your {PLAN_META[viewerPlan.recordedPlan].name} plan ended
                {viewerPlan.periodEnd ? ` on ${formatDate(viewerPlan.periodEnd)}` : ""}. Published listings are paused until
                you renew; leases you are in keep working.
              </p>
            ) : null}
            {plan === "free" && !lapsed ? (
              <p className="text-ink-soft">Browse, save projects and draft listings for free. Basic lets you publish and apply.</p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <LinkButton href="/pricing" variant="secondary" size="sm">
                Manage plan
              </LinkButton>
              {plan === "pro" && siteConfig.contactEmail ? (
                <LinkButton href={`mailto:${siteConfig.contactEmail}?subject=${encodeURIComponent("DLE Pro support")}`} variant="ghost" size="sm">
                  Priority support
                </LinkButton>
              ) : null}
            </div>
          </CardBody>
        </Card>
        {user.profile ? (
          <Card>
            <CardHeader
              title="Public URL"
              description={<>Your profile page shows your display name, headline, bio, niches and published listings. Never your email or real name.</>}
            />
            <CardBody className="space-y-4">
              <HandleForm handle={user.profile.handle} changedAt={user.profile.handle_changed_at} siteUrl={siteConfig.url} />
              <LinkButton href={`/u/${user.profile.handle}`} variant="ghost" size="sm">
                View your public profile
              </LinkButton>
            </CardBody>
          </Card>
        ) : null}
        <Card>
          <CardHeader title="Public profile" description="Visible to anyone, including people who are not signed in." />
          <CardBody>
            <ProfileForm action={updateProfile} profile={user.profile} />
          </CardBody>
        </Card>
        {user.profile?.is_operator ? (
          <Card>
            <CardHeader
              title="What you are looking for"
              description="Private. Used to match you with listings; other members never see it."
            />
            <CardBody>
              <OperatorPrefsForm action={updateOperatorPrefs} prefs={prefs} />
            </CardBody>
          </Card>
        ) : null}
        <Card>
          <CardHeader title="Private details" description="Only you and DLE administrators can see these." />
          <CardBody>
            <PrivateDetailsForm action={updatePrivateDetails} details={details} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Account" />
          <CardBody className="space-y-4 text-sm">
            <p>
              <span className="text-muted">Email: </span>
              <span className="font-medium text-ink">{user.email}</span>
              <span className="ml-2 text-xs text-muted">(private)</span>
            </p>
            <p className="text-muted">Member since {formatDate(user.profile?.created_at)}</p>
            <div className="flex flex-wrap gap-2">
              <LinkButton href="/auth/forgot-password" variant="secondary" size="sm">
                Change password
              </LinkButton>
              <form action="/auth/sign-out" method="post">
                <button type="submit" className="inline-flex h-8 items-center rounded-full px-3.5 text-[13px] font-medium text-ink-soft hover:bg-mist hover:text-ink">
                  Sign out
                </button>
              </form>
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
