import type { Metadata } from "next";
import { GradeTable } from "@/components/grade-table";
import { GsCalculator } from "@/components/gs-calculator";
import { PageTrail } from "@/components/page-trail";
import { Questions } from "@/components/questions";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { OTHER_NUMBERS, PAY_2027, PAY_2027_FAQ, PLAN_SUMMARY, SOURCES, payOrder, payOrderStatus } from "@/lib/pay-2027";

// Rebuilt at most once an hour, so the status turns over the day the Federal Register has the order.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: PAY_2027.title,
  description: PAY_2027.description,
  alternates: { canonical: "/pay/2027", types: { "text/markdown": "/pay/2027.md" } },
};

export default async function Pay2027Page(): Promise<React.JSX.Element> {
  const order = await payOrder();
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <PageTrail section={["Pay", "/pay"]} page={["2027", "/pay/2027"]} />
      <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{PAY_2027.heading}</h1>
      <p className="mt-3 max-w-3xl text-muted-foreground">
        {PLAN_SUMMARY} {payOrderStatus(order, new Date())}
        {order && (
          <>
            {" "}
            <a href={order.html_url} className="underline">
              Read the order
            </a>
          </>
        )}
      </p>
      <h2 className="mt-8 text-xl font-semibold">What you&apos;d make in 2027</h2>
      <div className="mt-4">
        <GsCalculator period="2027 as planned" />
      </div>
      <h2 className="mt-10 text-xl font-semibold">Every grade in 2027, as planned</h2>
      <GradeTable />
      <h2 className="mt-10 text-xl font-semibold">Why you see different numbers</h2>
      <Table className="mt-2">
        <TableBody>
          {OTHER_NUMBERS.map((n) => (
            <TableRow key={n.number}>
              <TableCell className="font-medium tabular-nums">{n.number}</TableCell>
              <TableCell className="whitespace-normal">{n.what}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Questions items={PAY_2027_FAQ} />
      <p className="mt-6 text-xs text-muted-foreground">
        Sources:{" "}
        {SOURCES.map((s, i) => (
          <span key={s.url}>
            {i > 0 && "; "}
            <a className="underline" href={s.url}>
              {s.name}
            </a>
          </span>
        ))}
        .
      </p>
    </div>
  );
}
