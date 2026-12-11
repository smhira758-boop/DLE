/**
 * Central brand and navigation configuration. The product name is a working
 * name: change NEXT_PUBLIC_BRAND_NAME (or the fallback here) to rebrand.
 */
export const PRICING_SUMMARY = "Free to browse. Plans from $29/month to make deals.";

function contactEmail(value: string | undefined): string | null {
  const email = value?.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || /@example\.(com|org|net)$/i.test(email)) return null;
  return email;
}

export const siteConfig = {
  name: process.env.NEXT_PUBLIC_BRAND_NAME || "DLE",
  shortName: "DLE",
  tagline: "Where digital projects find their next operator.",
  principle: "Discover. Lease. Operate. Grow.",
  description:
    "A marketplace where creators list digital projects they own and operators discover opportunities to lease, operate and grow them.",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""),
  /** Public contact address, or null when unset (placeholder example.* addresses count as unset). */
  contactEmail: contactEmail(process.env.NEXT_PUBLIC_CONTACT_EMAIL),
  showDemoData: process.env.NEXT_PUBLIC_SHOW_DEMO_DATA === "true",
  /** Show "Continue with Google". Turn on only after enabling Google in Supabase (Auth → Providers). */
  googleAuth: process.env.NEXT_PUBLIC_GOOGLE_AUTH === "true",
} as const;

/**
 * Brand assets and voice. Swap the files in /public/brand (keeping the names) or
 * edit these values to rebrand after final name clearance.
 */
export const brandAssets = {
  /** Transparent "dle" script mark, one file per colour. Aspect ratio 480:422. */
  mark: {
    navy: "/brand/dle-mark-navy.png",
    cream: "/brand/dle-mark-cream.png",
    white: "/brand/dle-mark-white.png",
    width: 480,
    height: 422,
  },
  /** Square navy tile with the cream mark (app icon style). */
  tile: "/brand/dle-mark-tile.png",
  /** Full lockups with the wordmark, for press and social use. */
  lockup: { navy: "/brand/dle-lockup-navy.png", cream: "/brand/dle-lockup-cream.png" },
} as const;

export const brandCopy = {
  headline: ["Find a digital project to operate.", "Or put yours to work."],
  creator: "You built it. Someone else can operate it.",
  operator: "Find an existing project. Build on its potential.",
} as const;

export const mainNav = [
  { href: "/marketplace", label: "Explore" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/for-creators", label: "For creators" },
  { href: "/for-operators", label: "For operators" },
  { href: "/pricing", label: "Pricing" },
] as const;

export const footerNav = [
  {
    title: "Marketplace",
    links: [
      { href: "/marketplace", label: "Explore projects" },
      { href: "/marketplace?category=saas", label: "SaaS products" },
      { href: "/marketplace?category=web_app", label: "Web applications" },
      { href: "/marketplace?category=tool", label: "Tools & utilities" },
    ],
  },
  {
    title: "Participate",
    links: [
      { href: "/for-creators", label: "For creators" },
      { href: "/for-operators", label: "For operators" },
      { href: "/creator/projects/new", label: "List your project" },
      { href: "/auth/sign-up", label: "Create an account" },
    ],
  },
  {
    title: "Platform",
    links: [
      { href: "/how-it-works", label: "How it works" },
      { href: "/pricing", label: "Pricing" },
      { href: "/trust", label: "Trust & review" },
      { href: "/legal/terms", label: "Terms" },
      { href: "/legal/privacy", label: "Privacy" },
    ],
  },
] as const;
