import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StoryView } from "@/components/story-view";
import { getStats } from "@/lib/filters";
import { formatSnapshotDate } from "@/lib/format";
import { STORIES, getStory } from "@/lib/stories";

export const revalidate = 86400;
export const dynamicParams = true;

export function generateStaticParams(): { slug: string }[] {
  return [];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const meta = STORIES.find((s) => s.slug === slug);
  if (!meta) return {};
  return {
    title: meta.title,
    description: meta.description,
    alternates: { canonical: `/stories/${slug}`, types: { "text/markdown": `/stories/${slug}.md` } },
    openGraph: { type: "article", title: meta.title, description: meta.description },
  };
}

export default async function StoryPage({ params }: { params: Promise<{ slug: string }> }): Promise<React.JSX.Element> {
  const { slug } = await params;
  const [story, stats] = await Promise.all([getStory(slug), getStats()]);
  if (!story) notFound();
  return <StoryView story={story} asOf={formatSnapshotDate(stats.latest_snapshot)} />;
}
