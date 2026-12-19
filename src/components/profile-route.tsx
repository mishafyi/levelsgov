import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ProfileView } from "@/components/profile-view";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getProfileList, profileFor, type ProfileKind } from "@/lib/profiles";
import { getStats } from "@/lib/filters";
import { INDEX_COPY } from "@/lib/profile-text";
import { formatNumber, formatPay, formatSnapshotDate, titleCase } from "@/lib/format";




export async function profileMetadata(kind: ProfileKind, slug: string): Promise<Metadata> {
  const p = await profileFor(kind, slug);
  if (!p) return {};
  const title = titleCase(p.name);
  const name =
    kind === "jobs" ? `${title} (${p.code}) federal salary` : kind === "agencies" ? `${title} pay and workforce` : `Federal jobs and pay in ${title}`;
  return {
    title: name,
    description: `${formatNumber(p.employees)} federal employees${p.medianPay != null ? `, median pay ${formatPay(p.medianPay)}` : ""}; pay by grade, top ${kind === "agencies" ? "occupations" : "agencies"}, hires and departures.`,
    alternates: { canonical: `/${kind}/${p.slug}`, types: { "text/markdown": `/${kind}/${p.slug}.md` } },
  };
}

export async function ProfileRoute({ kind, slug }: { kind: ProfileKind; slug: string }): Promise<React.JSX.Element> {
  const [p, stats] = await Promise.all([profileFor(kind, slug), getStats()]);
  if (!p) notFound();
  if (p.slug !== slug) permanentRedirect(`/${kind}/${p.slug}`);
  return <ProfileView profile={p} asOf={formatSnapshotDate(stats.latest_snapshot)} />;
}

export function indexMetadata(kind: ProfileKind): Metadata {
  return {
    title: INDEX_COPY[kind].title,
    description: INDEX_COPY[kind].description,
    alternates: { canonical: `/${kind}`, types: { "text/markdown": `/${kind}.md` } },
  };
}

export async function ProfileIndex({ kind }: { kind: ProfileKind }): Promise<React.JSX.Element> {
  const [items, stats] = await Promise.all([getProfileList(kind), getStats()]);
  const copy = INDEX_COPY[kind];
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
      <p className="mt-3 max-w-3xl text-muted-foreground">
        {copy.description} {formatNumber(items.length)} in all, as of {formatSnapshotDate(stats.latest_snapshot)}.
      </p>
      <Table className="mt-6">
        <TableHeader>
          <TableRow>
            <TableHead>{copy.column}</TableHead>
            <TableHead className="text-right">Employees</TableHead>
            <TableHead className="text-right">Median pay</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((i) => (
            <TableRow key={i.code}>
              <TableCell className="whitespace-normal">
                <Link href={`/${kind}/${i.slug}`} className="font-medium hover:underline">
                  {titleCase(i.name)}
                </Link>
                {kind === "jobs" && <span className="ml-2 text-xs text-muted-foreground">{i.code}</span>}
              </TableCell>
              <TableCell className="text-right tabular-nums">{formatNumber(i.employees)}</TableCell>
              <TableCell className="text-right tabular-nums">{i.medianPay != null ? formatPay(i.medianPay) : "—"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
