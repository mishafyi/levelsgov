import type { MetadataRoute } from "next";
import { getPublishedPosts } from "@/lib/pb";
import { getStats } from "@/lib/filters";
import { getProfileList, type ProfileKind } from "@/lib/profiles";
import { STORIES } from "@/lib/stories";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://levelsgov.com";

  // 200 covers ~1 month of publishing at the current cadence; the silent
  // truncation point is far away, and PB's perPage caps at 500 anyway.
  const posts = await getPublishedPosts(200);
  const kinds: ProfileKind[] = ["jobs", "agencies", "states"];
  const [lists, stats] = await Promise.all([Promise.all(kinds.map((k) => getProfileList(k))), getStats()]);
  const updated = new Date(stats.data_updated);
  const profileEntries: MetadataRoute.Sitemap = kinds.flatMap((k, i) => [
    { url: `${baseUrl}/${k}`, lastModified: updated, changeFrequency: "weekly" as const, priority: 0.8 },
    ...lists[i].map((item) => ({
      url: `${baseUrl}/${k}/${item.slug}`,
      lastModified: updated,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ]);

  const postEntries: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${baseUrl}/insights/${post.slug}`,
    lastModified: post.published_at ? new Date(post.published_at) : new Date(),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [
    { url: baseUrl, lastModified: updated, changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/employment`, lastModified: updated, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/accessions`, lastModified: updated, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/separations`, lastModified: updated, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/org-chart`, lastModified: updated, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/ai-exposure`, lastModified: updated, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/insights`, lastModified: updated, changeFrequency: "daily", priority: 0.7 },
    { url: `${baseUrl}/pay`, lastModified: updated, changeFrequency: "monthly", priority: 0.9 },
    { url: `${baseUrl}/pay/2027`, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/pay/federal-vs-private`, lastModified: updated, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/stories`, lastModified: updated, changeFrequency: "monthly", priority: 0.8 },
    ...STORIES.map((st) => ({ url: `${baseUrl}/stories/${st.slug}`, lastModified: updated, changeFrequency: "monthly" as const, priority: 0.8 })),
    ...Array.from({ length: 15 }, (_, i) => ({
      url: `${baseUrl}/pay/gs-${i + 1}`,
      lastModified: updated,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...profileEntries,
    ...postEntries,
  ];
}
