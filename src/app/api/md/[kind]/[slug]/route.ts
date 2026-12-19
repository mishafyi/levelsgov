import { getStats } from "@/lib/filters";
import { formatSnapshotDate } from "@/lib/format";
import { SITE, markdownNotFound, markdownResponse, profileMarkdown } from "@/lib/markdown";
import { isProfileKind, profileFor } from "@/lib/profiles";

/** GET /api/md/[kind]/[slug]: a job, agency or state page's Markdown, also at `/<kind>/<slug>.md`. */
export async function GET(_request: Request, { params }: { params: Promise<{ kind: string; slug: string }> }): Promise<Response> {
  const { kind, slug } = await params;
  if (!isProfileKind(kind)) return markdownNotFound("There is no such page.");
  const [p, stats] = await Promise.all([profileFor(kind, slug), getStats()]);
  if (!p) return markdownNotFound("There is no such page.");
  if (p.slug !== slug) return Response.redirect(`${SITE}/${kind}/${p.slug}.md`, 308);
  return markdownResponse(profileMarkdown(p, formatSnapshotDate(stats.latest_snapshot)), `/${kind}/${p.slug}`);
}
