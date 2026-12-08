import { Hero } from "@/components/home/hero";
import {
  Features,
  FeaturedProjects,
  FinalCta,
  HowItWorks,
  LeasingModels,
  OfferBand,
  TrustSection,
  TwoSides,
} from "@/components/home/sections";
import { getFeaturedListings } from "@/lib/queries/marketplace";

export default async function HomePage() {
  const featured = await getFeaturedListings(3);
  return (
    <>
      <Hero />
      <OfferBand />
      <HowItWorks />
      <Features />
      <FeaturedProjects listings={featured} />
      <TwoSides />
      <LeasingModels />
      <TrustSection />
      <FinalCta />
    </>
  );
}
