import { getStats } from "@/lib/filters";
import { formatSnapshotDate } from "@/lib/format";
import { gradeFromSlug } from "@/lib/gs-pay";
import { gradeMarkdown, markdownNotFound, markdownResponse } from "@/lib/markdown";
import { getGradeProfile } from "@/lib/profiles";

/** GET /api/md/pay/[grade]: a GS grade page's Markdown, also at `/pay/gs-<n>.md`. */
export async function GET(_request: Request, { params }: { params: Promise<{ grade: string }> }): Promise<Response> {
  const grade = gradeFromSlug((await params).grade);
  if (!grade) return markdownNotFound("There is no such GS grade.");
  const [actual, stats] = await Promise.all([getGradeProfile(grade.padStart(2, "0")), getStats()]);
  return markdownResponse(gradeMarkdown(grade, actual, formatSnapshotDate(stats.latest_snapshot)), `/pay/gs-${grade}`);
}
