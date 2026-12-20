import type { Metadata } from "next";
import Link from "next/link";
import { GsCalculator } from "@/components/gs-calculator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatPay } from "@/lib/format";
import { locality } from "@/lib/grade-text";
import { GRADES, GS } from "@/lib/gs-pay";

export const metadata: Metadata = {
  title: `${GS.year} GS pay calculator: salary by grade, step and locality`,
  description: `Work out ${GS.year} General Schedule pay for any grade, step and locality pay area, from OPM's salary tables, with every grade's range.`,
  alternates: { canonical: "/pay", types: { "text/markdown": "/pay.md" } },
};

export default function PayPage(): React.JSX.Element {
  const rest = locality("RUS");
  const dc = locality("DCB");
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{GS.year} GS pay calculator</h1>
      <p className="mt-3 max-w-3xl text-muted-foreground">
        General Schedule pay for {GS.year}: the base table plus locality pay in {GS.localities.length} areas, from OPM&apos;s
        salary tables. Pick an area, a grade and a step, or see{" "}
        <Link href="/pay/federal-vs-private" className="underline">
          how federal pay compares with the private sector
        </Link>
        , job by job.
      </p>
      <div className="mt-6">
        <GsCalculator />
      </div>
      <h2 className="mt-10 text-xl font-semibold">Every grade</h2>
      <Table className="mt-2">
        <TableHeader>
          <TableRow>
            <TableHead>Grade</TableHead>
            <TableHead className="text-right">Rest of U.S.</TableHead>
            <TableHead className="text-right">Washington, DC</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {GRADES.map((g) => (
            <TableRow key={g}>
              <TableCell>
                <Link href={`/pay/gs-${g}`} className="font-medium hover:underline">
                  GS-{g}
                </Link>
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatPay(rest.rates[g][0])}–{formatPay(rest.rates[g][9])}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatPay(dc.rates[g][0])}–{formatPay(dc.rates[g][9])}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
