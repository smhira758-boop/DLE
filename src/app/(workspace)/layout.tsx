import Link from "next/link";
import { siteConfig } from "@/config/site";

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main id="main" className="min-h-[calc(100dvh-8rem)]">
        {children}
      </main>
      <footer className="border-t border-line">
        <div className="container-page flex flex-wrap items-center justify-between gap-3 py-5 text-xs text-muted">
          <p>
            {siteConfig.name} records coordination between creators and operators. It does not process payments or execute
            contracts.
          </p>
          <nav className="flex gap-4" aria-label="Footer">
            <Link href="/trust" className="hover:text-ink">Trust & review</Link>
            <Link href="/legal/terms" className="hover:text-ink">Terms</Link>
            <Link href="/legal/privacy" className="hover:text-ink">Privacy</Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
