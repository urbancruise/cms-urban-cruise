// ============================================================
// Static website content changes take effect after the next export and deployment.
// ============================================================

interface RevalidatePayload {
  tags?: string[];
  paths?: string[];
}

const WEBSITE_CONTENT_PATHS = ["/", "/blog", "/sitemap.xml"];

export function getWebsiteBlogRevalidationPaths(
  slugs: string[],
  citySlugs: string[]
): string[] {
  const paths = new Set(WEBSITE_CONTENT_PATHS);
  const validSegment = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const validCitySlugs = citySlugs.filter((slug) => validSegment.test(slug));

  for (const slug of slugs) {
    if (!validSegment.test(slug)) continue;
    paths.add(`/blog/${slug}`);
    for (const citySlug of validCitySlugs) {
      paths.add(`/${citySlug}/blog`);
      paths.add(`/${citySlug}/${slug}`);
    }
  }

  if (slugs.length === 0) {
    for (const citySlug of validCitySlugs) {
      paths.add(`/${citySlug}/blog`);
    }
  }

  return [...paths];
}

export async function revalidateWebsite(_payload: RevalidatePayload): Promise<void> {
  console.info(
    "[revalidate] Static website content will update after the next export and deployment."
  );
}