import Link from "next/link";
import { footerNav, siteConfig } from "@/config/site";
import { Logo } from "@/components/layout/logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="container-page grid gap-12 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-sm space-y-4">
          <Logo wordmark />
          <p className="text-[15px] font-medium text-ink">{siteConfig.tagline}</p>
          <p className="text-sm leading-relaxed text-muted">
            A marketplace for leasing and operating digital projects. Creators keep ownership; operators earn the right to
            run and grow what already exists.
          </p>
          {siteConfig.contactEmail ? (
            <p className="text-sm text-muted">
              <a className="text-amalfi underline-offset-4 hover:underline" href={`mailto:${siteConfig.contactEmail}`}>
                {siteConfig.contactEmail}
              </a>
            </p>
          ) : null}
        </div>
        {footerNav.map((group) => (
          <div key={group.title}>
            <h2 className="text-[13px] font-semibold text-ink">{group.title}</h2>
            <ul className="mt-4 space-y-2.5">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-muted transition-colors hover:text-ink">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="container-page flex flex-col gap-3 py-6 text-xs leading-relaxed text-muted md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getFullYear()} {siteConfig.name}. Listings are provided by creators. Leasing is access to an
            opportunity, not a guarantee of income or returns.
          </p>
          <p>The platform does not hold funds or execute contracts.</p>
        </div>
      </div>
    </footer>
  );
}
