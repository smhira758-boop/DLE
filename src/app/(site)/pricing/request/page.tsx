import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PlanRequestForm } from "@/components/plans/plan-request-form";
import { requireUser } from "@/lib/auth/session";
import { PLAN_META } from "@/lib/plans";
import { getPlan, getProSeatsLeft } from "@/lib/queries/plan";

export const metadata: Metadata = { title: "Request a plan", robots: { index: false } };

export default async function PlanRequestPage({ searchParams }: PageProps<"/pricing/request">) {
  const { plan: requested } = await searchParams;
  const initial = requested === "pro" ? "pro" : "basic";
  await requireUser(`/pricing/request?plan=${initial}`);
  const [{ plan }, seatsLeft] = await Promise.all([getPlan(), getProSeatsLeft()]);

  return (
    <div className="container-page max-w-2xl pt-8 pb-24 sm:pt-12">
      <Link href="/pricing" className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> Pricing
      </Link>
      <h1 className="mt-6 text-[28px] leading-tight font-semibold tracking-tight text-ink sm:text-[32px]">Request access</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
        Online payment is not live yet. Tell us which plan you want and an administrator will switch it on by hand.
        {plan !== "free" ? ` You are currently on ${PLAN_META[plan].name}.` : null}
      </p>
      <div className="mt-8">
        <PlanRequestForm initialPlan={initial === "pro" && seatsLeft === 0 ? "basic" : initial} proSeatsLeft={seatsLeft} />
      </div>
    </div>
  );
}
