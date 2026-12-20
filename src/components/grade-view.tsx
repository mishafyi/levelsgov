import Link from "next/link";
import type { FAQPage, WithContext } from "schema-dts";
import { JsonLd, breadcrumbData } from "@/components/json-ld";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmployeeBarList } from "@/components/bar-lists";
import { formatPay, titleCase } from "@/lib/format";
import { gradeFaq, gradeHeading, gradeSummary, locality } from "@/lib/grade-text";
import { GS, localitiesByPay } from "@/lib/gs-pay";
import { profileSlug, type Breakdown, type GradeProfile, type ProfileKind } from "@/lib/profiles";

const COLUMNS = ["RUS", "DCB", "SF"];

function items(kind: ProfileKind, rows: Breakdown[]): { id: string; label: string; value: number; href: string }[] {
  return rows.map((r) => ({ id: r.code, label: titleCase(r.name), value: r.employees, href: `/${kind}/${profileSlug(kind, r.code, r.name)}` }));
}

export function GradeView({ grade, actual, asOf }: { grade: string; actual: GradeProfile | null; asOf: string }): React.JSX.Element {
  const questions = gradeFaq(grade, actual, asOf);
  const columns = COLUMNS.map(locality);
  const jsonLd: WithContext<FAQPage> = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: questions.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
  };
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <JsonLd<FAQPage> data={jsonLd} />
      <JsonLd data={breadcrumbData([["Home", ""], ["Pay", "/pay"], [`GS-${grade}`, `/pay/gs-${grade}`]])} />
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/">Home</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href="/pay">Pay</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>GS-{grade}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{gradeHeading(grade)}</h1>
      <p className="mt-3 max-w-3xl text-muted-foreground">{gradeSummary(grade, actual, asOf)}</p>
      <p className="mt-2 text-sm">
        <Link href="/pay" className="underline">
          Work out any grade, step and area with the calculator
        </Link>
      </p>

      <h2 className="mt-8 text-xl font-semibold">Pay by step</h2>
      <Table className="mt-2">
        <TableHeader>
          <TableRow>
            <TableHead>Step</TableHead>
            <TableHead className="text-right">Base</TableHead>
            {columns.map((c) => (
              <TableHead key={c.code} className="text-right">
                {c.code === "RUS" ? "Rest of U.S." : c.code === "DCB" ? "Washington, DC" : "San Francisco"}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {GS.base[grade].map((b, i) => (
            <TableRow key={i}>
              <TableCell>Step {i + 1}</TableCell>
              <TableCell className="text-right tabular-nums">{formatPay(b)}</TableCell>
              {columns.map((c) => (
                <TableCell key={c.code} className="text-right tabular-nums">
                  {formatPay(c.rates[grade][i])}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {actual && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Where GS-{grade} employees work</h2>
          <div className="mt-4 grid gap-8 md:grid-cols-3">
            <EmployeeBarList title="Occupations" items={items("jobs", actual.topJobs)} limit={5} />
            <EmployeeBarList title="Agencies" items={items("agencies", actual.topAgencies)} limit={5} />
            <EmployeeBarList title="States" items={items("states", actual.topStates)} limit={5} />
          </div>
        </section>
      )}

      <h2 className="mt-10 text-xl font-semibold">GS-{grade} pay in every locality</h2>
      <Table className="mt-2">
        <TableHeader>
          <TableRow>
            <TableHead>Locality pay area</TableHead>
            <TableHead className="text-right">Locality pay</TableHead>
            <TableHead className="text-right">Step 1</TableHead>
            <TableHead className="text-right">Step 10</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {localitiesByPay(grade)
            .reverse()
            .map((l) => (
              <TableRow key={l.code}>
                <TableCell className="whitespace-normal">{l.name}</TableCell>
                <TableCell className="text-right tabular-nums">{l.localityPct}%</TableCell>
                <TableCell className="text-right tabular-nums">{formatPay(l.rates[grade][0])}</TableCell>
                <TableCell className="text-right tabular-nums">{formatPay(l.rates[grade][9])}</TableCell>
              </TableRow>
            ))}
        </TableBody>
      </Table>

      <section className="mt-10">
        <h2 className="text-xl font-semibold">Questions</h2>
        <Accordion type="single" collapsible className="mt-2">
          {questions.map((x) => (
            <AccordionItem key={x.q} value={x.q}>
              <AccordionTrigger>{x.q}</AccordionTrigger>
              <AccordionContent>{x.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
      <p className="mt-6 text-xs text-muted-foreground">
        Sources: OPM&apos;s {GS.year} General Schedule salary tables (
        <a className="underline" href={GS.source}>
          opm.gov
        </a>
        ); actual pay and headcount from OPM Federal Workforce Data, {asOf}.
      </p>
    </div>
  );
}
