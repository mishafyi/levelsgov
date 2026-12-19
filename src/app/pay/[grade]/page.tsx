import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GradeView } from "@/components/grade-view";
import { getStats } from "@/lib/filters";
import { formatSnapshotDate } from "@/lib/format";
import { gradeHeading, gradeSummary } from "@/lib/grade-text";
import { gradeFromSlug } from "@/lib/gs-pay";
import { getGradeProfile } from "@/lib/profiles";

// Rendered on a page's first visit, then cached for a day, like the job pages.
export const revalidate = 86400;
export const dynamicParams = true;

export function generateStaticParams(): { grade: string }[] {
  return [];
}

export async function generateMetadata({ params }: { params: Promise<{ grade: string }> }): Promise<Metadata> {
  const grade = gradeFromSlug((await params).grade);
  if (!grade) return {};
  return {
    title: gradeHeading(grade),
    description: gradeSummary(grade, null, ""),
    alternates: { canonical: `/pay/gs-${grade}`, types: { "text/markdown": `/pay/gs-${grade}.md` } },
  };
}

export default async function Page({ params }: { params: Promise<{ grade: string }> }): Promise<React.JSX.Element> {
  const grade = gradeFromSlug((await params).grade);
  if (!grade) notFound();
  const [actual, stats] = await Promise.all([getGradeProfile(grade.padStart(2, "0")), getStats()]);
  return <GradeView grade={grade} actual={actual} asOf={formatSnapshotDate(stats.latest_snapshot)} />;
}
