import { getStats } from "@/lib/filters";
import { formatSnapshotDate } from "@/lib/format";
import { aiExposureMarkdown, markdownResponse } from "@/lib/markdown";
import { getProfileList } from "@/lib/profiles";

/** GET /api/md/ai-exposure: the AI exposure ranking's Markdown, also at `/ai-exposure.md`. */
export async function GET(): Promise<Response> {
  const [jobs, stats] = await Promise.all([getProfileList("jobs"), getStats()]);
  return markdownResponse(aiExposureMarkdown(jobs, formatSnapshotDate(stats.latest_snapshot)), "/ai-exposure");
}
