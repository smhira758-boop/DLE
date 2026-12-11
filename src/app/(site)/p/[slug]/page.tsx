import { notFound, permanentRedirect } from "next/navigation";

/** Short listing links: /p/<slug> -> /projects/<slug>. Slugs are unique and never contain ids. */
export default async function ShortListingLink({ params }: PageProps<"/p/[slug]">) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) notFound();
  permanentRedirect(`/projects/${slug}`);
}
