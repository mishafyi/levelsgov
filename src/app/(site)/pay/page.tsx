import type { Metadata } from "next";
import Link from "next/link";
import { GradeTable } from "@/components/grade-table";
import { GsCalculator } from "@/components/gs-calculator";
import { GS } from "@/lib/gs-pay";

export const metadata: Metadata = {
  title: `${GS.year} GS pay calculator: salary by grade, step and locality`,
  description: `Work out ${GS.year} General Schedule pay for any grade, step and locality pay area, from OPM's salary tables, with every grade's range.`,
  alternates: { canonical: "/pay", types: { "text/markdown": "/pay.md" } },
};

export default function PayPage(): React.JSX.Element {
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
      <p className="mt-2 text-sm">
        <Link href="/pay/2027" className="underline">
          2027 GS pay: what&apos;s planned and what isn&apos;t final
        </Link>
      </p>
      <div className="mt-6">
        <GsCalculator period={String(GS.year)} />
      </div>
      <h2 className="mt-10 text-xl font-semibold">Every grade</h2>
      <GradeTable />
    </div>
  );
}
