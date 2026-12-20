import Link from "next/link";
import type { Dataset, FAQPage, WithContext } from "schema-dts";
import { JsonLd, breadcrumbData } from "@/components/json-ld";
import { SITE } from "@/lib/markdown";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { EmployeeBarList, PayBarList } from "@/components/bar-lists";
import { EmbedDialog } from "@/components/embed-dialog";
import { profileSlug, type Breakdown, type Profile, type ProfileKind } from "@/lib/profiles";
import { formatNumber, formatPay, titleCase } from "@/lib/format";
import { privatePaySource } from "@/lib/private-pay";
import { aiExposureText, privatePayText, profileFaq, profileHeading, profileSummary } from "@/lib/profile-text";

const KIND_LABEL: Record<ProfileKind, { index: string; filter: string }> = {
  jobs: { index: "Jobs", filter: "occupational_series_code" },
  agencies: { index: "Agencies", filter: "agency_code" },
  states: { index: "States", filter: "duty_station_state_abbreviation" },
};

// Occupational groups whose private-sector counterparts Zero G Talent lists: engineering, physical sciences,
// mathematics and statistics, IT.
const ZGT_GROUPS = ["08", "13", "15", "22"];



function linkedItems(kind: ProfileKind, rows: Breakdown[]): { id: string; label: string; value: number; href: string; hint: string }[] {
  return rows.map((r) => ({
    id: r.code,
    label: titleCase(r.name),
    value: r.employees,
    href: `/${kind}/${profileSlug(kind, r.code, r.name)}`,
    hint: r.medianPay != null ? `median ${formatPay(r.medianPay)}` : "",
  }));
}


export function ProfileView({ profile: p, asOf }: { profile: Profile; asOf: string }): React.JSX.Element {
  const title = titleCase(p.name);
  const label = KIND_LABEL[p.kind];
  const questions = profileFaq(p, asOf);
  const aiText = aiExposureText(p);
  const vsPrivate = privatePayText(p);
  const zgt = p.kind === "jobs" && ZGT_GROUPS.includes(p.code.slice(0, 2));
  const jsonLd: WithContext<FAQPage> = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: questions.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
  };

  const month = (yyyymm: string): string => `${yyyymm.slice(0, 4)}-${yyyymm.slice(4, 6)}`;
  // For Google Dataset Search: the page's figures as a dataset, with its CSV and Markdown as downloads.
  const dataset: WithContext<Dataset> = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `${profileHeading(p)}, ${asOf}`,
    description: profileSummary(p, asOf),
    url: `${SITE}/${p.kind}/${p.slug}`,
    creator: { "@type": "Organization", name: "U.S. Office of Personnel Management", url: "https://www.opm.gov" },
    publisher: { "@type": "Organization", name: "LevelsGov", url: SITE },
    license: "https://www.usa.gov/government-works",
    isAccessibleForFree: true,
    isBasedOn: "https://data.opm.gov",
    temporalCoverage: `${month(p.flowFrom)}/${month(p.flowTo)}`,
    spatialCoverage: p.kind === "states" ? `${title}, United States` : "United States",
    variableMeasured: ["Employees", "Median annual pay", "Hires", "Departures"],
    distribution: [
      { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: `${SITE}/api/profiles/${p.kind}/${encodeURIComponent(p.code)}` },
      { "@type": "DataDownload", encodingFormat: "text/markdown", contentUrl: `${SITE}/${p.kind}/${p.slug}.md` },
    ],
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <JsonLd<FAQPage> data={jsonLd} />
      <JsonLd<Dataset> data={dataset} />
      <JsonLd data={breadcrumbData([["Home", ""], [label.index, `/${p.kind}`], [title, `/${p.kind}/${p.slug}`]])} />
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
              <Link href={`/${p.kind}`}>{label.index}</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{title}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{profileHeading(p)}</h1>
      <p className="mt-3 max-w-3xl text-muted-foreground">
        {profileSummary(p, asOf)}
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { k: "Employees", v: formatNumber(p.employees) },
          { k: "Median pay", v: p.medianPay != null ? formatPay(p.medianPay) : "Withheld" },
          { k: "Hired, 12 months", v: formatNumber(p.hires12) },
          { k: "Left, 12 months", v: formatNumber(p.departures12) },
        ].map((s) => (
          <Card key={s.k} className="gap-1 py-4">
            <CardHeader className="px-4">
              <CardTitle className="text-sm font-medium text-muted-foreground">{s.k}</CardTitle>
            </CardHeader>
            <CardContent className="px-4 text-2xl font-semibold tabular-nums">{s.v}</CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        {p.byGrade.length > 0 && (
          <PayBarList
            title="Median pay by GS grade"
            items={p.byGrade
              .filter((g) => g.medianPay != null)
              .map((g) => ({ id: g.code, label: `GS-${g.code}`, value: g.medianPay ?? 0, hint: `${formatNumber(g.employees)} people` }))}
          />
        )}
        {p.topAgencies.length > 0 && <EmployeeBarList title="Agencies employing the most" items={linkedItems("agencies", p.topAgencies)} limit={5} />}
        {p.topJobs.length > 0 && <EmployeeBarList title="Largest occupations" items={linkedItems("jobs", p.topJobs)} limit={5} />}
        {p.topStates.length > 0 && <EmployeeBarList title="States with the most" items={linkedItems("states", p.topStates)} limit={5} />}
      </div>

      {aiText && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">AI exposure</h2>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
            {aiText}{" "}
            <Link href="/ai-exposure" className="underline">
              Every occupation, ranked
            </Link>
          </p>
        </section>
      )}

      {vsPrivate && (
        <section className="mt-10">
          <h2 className="text-xl font-semibold">Federal vs private pay</h2>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
            {vsPrivate}{" "}
            <Link href="/pay/federal-vs-private" className="underline">
              Every job, compared
            </Link>
          </p>
        </section>
      )}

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

      <div className="mt-8 flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link href={`/employment?${label.filter}=${encodeURIComponent(p.code)}`}>Browse every record</Link>
        </Button>
        <Button asChild variant="outline">
          <a href={`/api/profiles/${p.kind}/${encodeURIComponent(p.code)}`} download>
            Download CSV
          </a>
        </Button>
        <EmbedDialog path={`/${p.kind}/${p.slug}`} title={`${title}: federal pay (LevelsGov)`} height={p.kind === "states" ? 520 : 600} />
        {zgt && (
          <Button asChild variant="outline">
            <a href={`https://zerogtalent.com/jobs?q=${encodeURIComponent(title)}`}>
              Similar jobs at space, AI and defense companies
            </a>
          </Button>
        )}
      </div>
      <p className="mt-6 text-xs text-muted-foreground">
        Source: OPM Federal Workforce Data, {asOf}; hires and departures {p.flowFrom.slice(4)}/{p.flowFrom.slice(0, 4)} to{" "}
        {p.flowTo.slice(4)}/{p.flowTo.slice(0, 4)}. Pay is annualized adjusted basic pay; OPM withholds it for some agencies.
        {vsPrivate && ` ${privatePaySource()}`}
      </p>
    </div>
  );
}
