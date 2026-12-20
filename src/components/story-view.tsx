import Link from "next/link";
import type { Article } from "schema-dts";
import { PayBarList, RankedCountBarList } from "@/components/bar-lists";
import { EmbedDialog } from "@/components/embed-dialog";
import { JsonLd, breadcrumbData } from "@/components/json-ld";
import { MonthlyFlowChart } from "@/components/monthly-flow-chart";
import { ShareLinks } from "@/components/share-links";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatNumber, formatSnapshotDate } from "@/lib/format";
import { SITE } from "@/lib/markdown";
import type { Story, StoryBlock } from "@/lib/stories";

function DataTable({ columns, rows }: { columns: string[]; rows: string[][] }): React.JSX.Element {
  return (
    <Table className="mt-2">
      <TableHeader>
        <TableRow>
          {columns.map((c, i) => (
            <TableHead key={c} className={i > 0 ? "text-right" : undefined}>
              {c}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r[0]}>
            {r.map((cell, i) => (
              <TableCell key={i} className={i > 0 ? "text-right tabular-nums" : "whitespace-normal"}>
                {cell}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function StoryBlockView({ block }: { block: StoryBlock }): React.JSX.Element {
  switch (block.type) {
    case "text":
      return <p className="max-w-3xl text-muted-foreground">{block.text}</p>;
    case "stats":
      return (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {block.items.map((s) => (
            <Card key={s.label} className="gap-1 py-4">
              <CardHeader className="px-4">
                <CardTitle className="text-sm font-medium text-muted-foreground">{s.label}</CardTitle>
              </CardHeader>
              <CardContent className="px-4 text-2xl font-semibold tabular-nums">{s.value}</CardContent>
            </Card>
          ))}
        </div>
      );
    case "bars": {
      const items = block.rows.map((r) => ({ id: r.id, label: r.label, value: r.value, href: r.href ?? undefined, hint: r.hint || undefined }));
      return block.unit === "pay" ? <PayBarList title={block.title} items={items} /> : <RankedCountBarList title={block.title} items={items} />;
    }
    case "monthly":
      return (
        <section>
          <h2 className="text-xl font-semibold">{block.title}</h2>
          <div className="mt-3">
            <MonthlyFlowChart rows={block.rows} />
          </div>
          <details className="mt-2 text-sm">
            <summary className="cursor-pointer text-muted-foreground">The numbers</summary>
            <DataTable
              columns={["Month", "Hires", "Departures", "Net"]}
              rows={block.rows.map((r) => [
                formatSnapshotDate(r.month),
                formatNumber(r.hires),
                formatNumber(r.departures),
                formatNumber(r.hires - r.departures),
              ])}
            />
          </details>
        </section>
      );
    case "table":
      return (
        <section>
          <h2 className="text-xl font-semibold">{block.title}</h2>
          <DataTable columns={block.columns} rows={block.rows} />
        </section>
      );
  }
}

export function StoryView({ story, asOf }: { story: Story; asOf: string }): React.JSX.Element {
  const url = `${SITE}/stories/${story.slug}`;
  const article: Article = {
    "@type": "Article",
    headline: story.title,
    description: story.description,
    url,
    author: { "@type": "Organization", name: "LevelsGov", url: SITE },
    publisher: { "@type": "Organization", name: "LevelsGov", url: SITE },
    isBasedOn: "https://data.opm.gov",
  };
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <JsonLd<Article> data={{ "@context": "https://schema.org", ...article }} />
      <JsonLd data={breadcrumbData([["Home", ""], ["Stories", "/stories"], [story.title, `/stories/${story.slug}`]])} />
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
              <Link href="/stories">Stories</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{story.title}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{story.title}</h1>
      <div className="mt-6 flex flex-col gap-8">
        {story.blocks.map((b, i) => (
          <StoryBlockView key={i} block={b} />
        ))}
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        <ShareLinks url={url} title={story.title} />
        <EmbedDialog path={`/stories/${story.slug}`} title={`${story.title} (LevelsGov)`} height={460} />
      </div>
      <p className="mt-6 text-xs text-muted-foreground">
        Source: OPM Federal Workforce Data, through {asOf}. This page updates when OPM publishes new data. Markdown version:{" "}
        <a href={`/stories/${story.slug}.md`} className="underline">
          {story.slug}.md
        </a>
        .
      </p>
    </div>
  );
}
