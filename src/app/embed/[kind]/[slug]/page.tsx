import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EmployeeBarList, PayBarList, RankedCountBarList } from "@/components/bar-lists";
import { MonthlyFlowChart } from "@/components/monthly-flow-chart";
import { getStats } from "@/lib/filters";
import { formatNumber, formatPay, formatSnapshotDate, titleCase } from "@/lib/format";
import { SITE } from "@/lib/markdown";
import { isProfileKind, profileFor, type Profile } from "@/lib/profiles";
import { getStory, type Story } from "@/lib/stories";

// A chart for other sites' iframes: no navigation, links open levelsgov.com in a new tab, kept out of search
// results (the page it comes from is the one to rank).
export const revalidate = 86400;
export const dynamicParams = true;

export function generateStaticParams(): { kind: string; slug: string }[] {
  return [];
}

export const metadata: Metadata = { robots: { index: false, follow: true } };

function Frame({ title, href, asOf, children }: { title: string; href: string; asOf: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex min-h-screen flex-col gap-4 bg-background p-4">
      <a href={`${SITE}${href}`} target="_blank" rel="noopener" className="text-lg font-semibold leading-snug hover:underline">
        {title}
      </a>
      <div className="flex-1">{children}</div>
      <p className="text-xs text-muted-foreground">
        Data: OPM Federal Workforce Data, {asOf} ·{" "}
        <a href={SITE} target="_blank" rel="noopener" className="underline">
          LevelsGov
        </a>
      </p>
    </div>
  );
}

function ProfileChart({ p }: { p: Profile }): React.JSX.Element {
  const stats = [
    { k: "Employees", v: formatNumber(p.employees) },
    { k: "Median pay", v: p.medianPay != null ? formatPay(p.medianPay) : "Withheld" },
    { k: "Hired, 12 months", v: formatNumber(p.hires12) },
    { k: "Left, 12 months", v: formatNumber(p.departures12) },
  ];
  const grades = p.byGrade.filter((g) => g.medianPay != null);
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.k} className="rounded-lg border p-3">
            <dt className="text-xs text-muted-foreground">{s.k}</dt>
            <dd className="text-lg font-semibold tabular-nums">{s.v}</dd>
          </div>
        ))}
      </dl>
      {p.kind === "states" || grades.length === 0 ? (
        <EmployeeBarList
          title="Agencies employing the most"
          items={p.topAgencies.map((a) => ({ id: a.code, label: titleCase(a.name), value: a.employees }))}
          limit={6}
        />
      ) : (
        <PayBarList
          title="Median pay by GS grade"
          items={grades.map((g) => ({ id: g.code, label: `GS-${g.code}`, value: g.medianPay ?? 0, hint: `${formatNumber(g.employees)} people` }))}
        />
      )}
    </div>
  );
}

function StoryChart({ story }: { story: Story }): React.JSX.Element | null {
  const block = story.blocks.find((b) => b.type === "monthly" || b.type === "bars");
  if (!block) return null;
  if (block.type === "monthly") return <MonthlyFlowChart rows={block.rows} />;
  if (block.type !== "bars") return null;
  const items = block.rows.map((r) => ({ id: r.id, label: r.label, value: r.value, hint: r.hint || undefined }));
  return block.unit === "pay" ? <PayBarList title={block.title} items={items} /> : <RankedCountBarList title={block.title} items={items} />;
}

export default async function EmbedPage({ params }: { params: Promise<{ kind: string; slug: string }> }): Promise<React.JSX.Element> {
  const { kind, slug } = await params;
  const asOf = formatSnapshotDate((await getStats()).latest_snapshot);
  if (kind === "stories") {
    const story = await getStory(slug);
    if (!story) notFound();
    return (
      <Frame title={story.title} href={`/stories/${story.slug}`} asOf={asOf}>
        <StoryChart story={story} />
      </Frame>
    );
  }
  if (!isProfileKind(kind)) notFound();
  const p = await profileFor(kind, slug);
  if (!p) notFound();
  return (
    <Frame title={kind === "jobs" ? `${titleCase(p.name)} (${p.code}): federal pay` : `${titleCase(p.name)}: federal pay and jobs`} href={`/${kind}/${p.slug}`} asOf={asOf}>
      <ProfileChart p={p} />
    </Frame>
  );
}
