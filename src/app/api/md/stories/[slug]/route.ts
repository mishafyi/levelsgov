import { getStats } from "@/lib/filters";
import { formatSnapshotDate } from "@/lib/format";
import { markdownNotFound, markdownResponse, storyMarkdown } from "@/lib/markdown";
import { getStory } from "@/lib/stories";

/** GET /api/md/stories/[slug]: a story as Markdown, also at `/stories/<slug>.md`. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  const { slug } = await params;
  const [story, stats] = await Promise.all([getStory(slug), getStats()]);
  if (!story) return markdownNotFound("There is no such story.");
  return markdownResponse(storyMarkdown(story, formatSnapshotDate(stats.latest_snapshot)), `/stories/${slug}`);
}
