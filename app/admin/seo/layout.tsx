"use client";

import { usePathname } from "next/navigation";
import { useAuth } from "@/app/context/AuthContext";

const SEO_PERMISSION_BY_PATH: Array<[string, string]> = [
  ["/admin/seo/pages", "seo.pages.view"],
  ["/admin/seo/keywords", "seo.keywords.view"],
  ["/admin/seo/content", "seo.content.view"],
  ["/admin/seo/images", "seo.images.view"],
  ["/admin/seo/technical", "seo.technical.view"],
  ["/admin/seo/sitemap", "seo.sitemap.view"],
  ["/admin/seo/robots", "seo.robots.view"],
  ["/admin/seo/schema", "seo.schema.view"],
  ["/admin/seo/urls", "seo.urls.view"],
  ["/admin/seo/internal-links", "seo.internal_links.view"],
  ["/admin/seo/gsc", "seo.gsc.view"],
  ["/admin/seo/analytics", "seo.ga.view"],
  ["/admin/seo/cwv", "seo.cwv.view"],
  ["/admin/seo/audit", "seo.audit.view"],
  ["/admin/seo/issues", "seo.issues.view"],
  ["/admin/seo/social", "seo.social.view"],
  ["/admin/seo/location", "seo.location.view"],
  ["/admin/seo/settings", "seo.settings.view"],
];

export default function SeoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { hasPermission, loading } = useAuth();
  const requiredPermission =
    SEO_PERMISSION_BY_PATH.find(([path]) => pathname?.startsWith(path))?.[1] ??
    "seo.dashboard.view";

  if (loading) return null;

  if (!hasPermission(requiredPermission)) {
    return (
      <div className="p-8">
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
        >
          You do not have permission to access this SEO section.
        </div>
      </div>
    );
  }

  return children;
}
