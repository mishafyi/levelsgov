import { getStats } from "@/lib/filters";
import { formatSnapshotDate } from "@/lib/format";
import { federalVsPrivateMarkdown, markdownResponse } from "@/lib/markdown";
import { payComparisons } from "@/lib/private-pay";
import { getProfileList } from "@/lib/profiles";

/** GET /api/md/pay/federal-vs-private: the comparison page's Markdown, also at `/pay/federal-vs-private.md`. */
export async function GET(): Promise<Response> {
  const [jobs, stats] = await Promise.all([getProfileList("jobs"), getStats()]);
  return markdownResponse(federalVsPrivateMarkdown(payComparisons(jobs), formatSnapshotDate(stats.latest_snapshot)), "/pay/federal-vs-private");
}
