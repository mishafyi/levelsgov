import type { BreadcrumbList, Thing, WithContext } from "schema-dts";
import { SITE } from "@/lib/markdown";

/** Structured data, as Next.js's JSON-LD guide renders it: "<" escaped so a value can't close the script tag. */
export function JsonLd<T extends Thing>({ data }: { data: WithContext<T> }): React.JSX.Element {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/** The page's visible breadcrumb trail as BreadcrumbList data: `[name, path]` pairs from Home down. */
export function breadcrumbData(trail: [string, string][]): WithContext<BreadcrumbList> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}${path}` })),
  };
}
