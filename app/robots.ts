import type { MetadataRoute } from "next";

/*
 * Nothing is cleared as public yet (see docs/v2/phase-0.md, the IP decision), so search engines are asked to stay away.
 * When parts of the site are cleared (the rules pages, say), allow just those paths here and drop the noindex in app/layout.tsx.
 */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", disallow: "/" }] };
}
