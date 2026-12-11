import { redirect } from "next/navigation";
import { Hero } from "@/components/home/hero";
import { FeaturedProjects, FinalCta, HowItWorks, TrustSection, TwoSides } from "@/components/home/sections";
import { getSessionUser } from "@/lib/auth/session";
import { getFeaturedListings } from "@/lib/queries/marketplace";

export default async function HomePage() {
  const [user, featured] = await Promise.all([getSessionUser(), getFeaturedListings(3)]);
  if (user) redirect(user.profile?.onboarded_at ? "/dashboard" : "/onboarding");
  return (
    <>
      <Hero />
      <HowItWorks />
      <FeaturedProjects listings={featured} />
      <TwoSides />
      <TrustSection />
      <FinalCta />
    </>
  );
}
