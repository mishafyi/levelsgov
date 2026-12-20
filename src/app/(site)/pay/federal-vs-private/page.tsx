import type { Metadata } from "next";
import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getStats } from "@/lib/filters";
import { formatNumber, formatPay, formatSnapshotDate, titleCase } from "@/lib/format";
import { PRIVATE_PAY, payComparisons, privatePaySource } from "@/lib/private-pay";
import { getProfileList } from "@/lib/profiles";

export const revalidate = 86400;

export const metadata: Metadata = {
  title: "Federal vs private pay, job by job",
  description: `Median federal pay for each occupation series beside the private sector's median for the same job (BLS, May ${PRIVATE_PAY.year}).`,
  alternates: { canonical: "/pay/federal-vs-private", types: { "text/markdown": "/pay/federal-vs-private.md" } },
};

function signedPct(gap: number): string {
  const pct = Math.round(gap * 100);
  return pct > 0 ? `+${pct}%` : pct < 0 ? `−${-pct}%` : "0%";
}

export default async function FederalVsPrivatePage(): Promise<React.JSX.Element> {
  const [jobs, stats] = await Promise.all([getProfileList("jobs"), getStats()]);
  const rows = payComparisons(jobs);
  const higher = rows.filter((r) => r.gap > 0).length;
  const asOf = formatSnapshotDate(stats.latest_snapshot);
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Federal vs private pay, job by job</h1>
      <p className="mt-3 max-w-3xl text-muted-foreground">
        {rows.length} federal occupation series beside the private-sector occupation they match. Federal median pay is
        higher in {higher} and lower in {rows.length - higher}. Federal pay is OPM&apos;s, {asOf}; private pay is BLS&apos;s
        May {PRIVATE_PAY.year} median for private employers. See also the{" "}
        <Link href="/pay" className="underline">
          GS pay calculator
        </Link>
        .
      </p>
      <Table className="mt-6">
        <TableHeader>
          <TableRow>
            <TableHead>Federal job</TableHead>
            <TableHead className="hidden text-right sm:table-cell">Employees</TableHead>
            <TableHead className="text-right">Federal</TableHead>
            <TableHead className="text-right">Private</TableHead>
            <TableHead className="text-right">Difference</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.code}>
              <TableCell className="whitespace-normal">
                <Link href={`/jobs/${r.slug}`} className="font-medium hover:underline">
                  {titleCase(r.name)}
                </Link>
                <div className="text-xs text-muted-foreground">vs {r.socTitle ?? `SOC ${r.soc}`}</div>
              </TableCell>
              <TableCell className="hidden text-right tabular-nums sm:table-cell">{formatNumber(r.employees)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatPay(r.federal)}</TableCell>
              <TableCell className="text-right tabular-nums">{formatPay(r.median)}</TableCell>
              <TableCell className="text-right font-medium tabular-nums">{signedPct(r.gap)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="mt-6 text-xs text-muted-foreground">
        Federal pay: median annualized adjusted basic pay, OPM Federal Workforce Data, {asOf}. Each OPM series is matched
        to one private-sector occupation through the EEOC&apos;s federal occupation to SOC crosswalk, so a series that
        spans several jobs compares with only one of them. Series matched only to a group of occupations or a catch-all
        (&ldquo;All Other&rdquo;), and student trainee series, are left out. Experience and location aren&apos;t matched: the federal
        median covers every grade and locality pay area, the private one the whole private workforce in that
        occupation. {privatePaySource()}
      </p>
    </div>
  );
}
