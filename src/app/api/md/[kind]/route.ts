import { getStats } from "@/lib/filters";
import { formatSnapshotDate } from "@/lib/format";
import { indexMarkdown, markdownNotFound, markdownResponse } from "@/lib/markdown";
import { INDEX_COPY } from "@/lib/profile-text";
import { getProfileList, isProfileKind } from "@/lib/profiles";

/** GET /api/md/[kind]: a list page's Markdown, also at `/<kind>.md`. */
export async function GET(_request: Request, { params }: { params: Promise<{ kind: string }> }): Promise<Response> {
  const { kind } = await params;
  if (!isProfileKind(kind)) return markdownNotFound("There is no such list.");
  const [items, stats] = await Promise.all([getProfileList(kind), getStats()]);
  const copy = INDEX_COPY[kind];
  return markdownResponse(indexMarkdown(kind, copy.title, copy.description, items, formatSnapshotDate(stats.latest_snapshot)), `/${kind}`);
}
