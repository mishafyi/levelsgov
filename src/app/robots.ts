import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        // The per-page CSVs are the datasets' downloads (schema.org Dataset), so crawlers may fetch them.
        allow: ["/", "/api/profiles/"],
        disallow: "/api/",
      },
    ],
    sitemap: "https://levelsgov.com/sitemap.xml",
  };
}
