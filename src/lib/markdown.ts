// The Markdown version of a page (`<page>.md`, or the page URL with `Accept: text/markdown`), for AI crawlers and
// AI search: the same facts as the page, as text and tables, with links to the other pages' Markdown.
import { markdownTable } from "markdown-table";
import { formatNumber, formatPay, titleCase } from "@/lib/format";
import { profileSlug, type Breakdown, type GradeProfile, type Profile, type ProfileKind, type ProfileListItem } from "@/lib/profiles";
import { gradeFaq, gradeHeading, gradeSummary, locality } from "@/lib/grade-text";
import { GRADES, GS, localitiesByPay } from "@/lib/gs-pay";
import { OTHER_NUMBERS, PAY_2027, PAY_2027_FAQ, PLAN_SUMMARY, SOURCES, payOrderStatus, type PayOrder } from "@/lib/pay-2027";
import { aiExposureText, anthropic, privatePayText, profileFaq, profileHeading, profileSummary, scores } from "@/lib/profile-text";
import { gapWords, privatePaySource, type PayComparison } from "@/lib/private-pay";
import { STORIES, type Story, type StoryBlock } from "@/lib/stories";

export const SITE = "https://levelsgov.com";
const TYPE = "text/markdown; charset=utf-8";
const FOOTER =
  "*Source: [LevelsGov](https://levelsgov.com), U.S. federal pay and workforce data from OPM's Federal Workforce Data.*";

export function markdownResponse(markdown: string, pagePath: string): Response {
  return new Response(markdown, {
    headers: {
      "Content-Type": TYPE,
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
      Link: `<${SITE}${pagePath}>; rel="canonical"`,
      Vary: "Accept",
    },
  });
}

export function markdownNotFound(message: string): Response {
  return new Response(`# Not found\n\n${message}\n`, { status: 404, headers: { "Content-Type": TYPE, "Cache-Control": "no-store" } });
}

/** A `## heading`, its lines and a blank line, or nothing for no lines. */
function section(heading: string, lines: string[]): string[] {
  return lines.length === 0 ? [] : [`## ${heading}`, "", ...lines, ""];
}

function pay(n: number | null): string {
  return n != null ? formatPay(n) : "—";
}

function breakdownTable(kind: ProfileKind, rows: Breakdown[], column: string): string[] {
  if (rows.length === 0) return [];
  return [
    markdownTable(
      [
        [column, "Employees", "Median pay"],
        ...rows.map((r) => [
          `[${titleCase(r.name)}](${SITE}/${kind}/${profileSlug(kind, r.code, r.name)}.md)`,
          formatNumber(r.employees),
          pay(r.medianPay),
        ]),
      ],
      { align: ["l", "r", "r"] }
    ),
  ];
}

export function profileMarkdown(p: Profile, asOf: string): string {
  const faq = profileFaq(p, asOf);
  const ai = aiExposureText(p);
  const vsPrivate = privatePayText(p);
  const grades = p.byGrade.length
    ? [
        markdownTable(
          [["Grade", "Employees", "Median pay"], ...p.byGrade.map((g) => [`GS-${g.code}`, formatNumber(g.employees), pay(g.medianPay)])],
          { align: ["l", "r", "r"] }
        ),
      ]
    : [];
  return [
    `# ${profileHeading(p)}`,
    "",
    profileSummary(p, asOf),
    "",
    ...section("Pay by GS grade", grades),
    ...section("Agencies employing the most", breakdownTable("agencies", p.topAgencies, "Agency")),
    ...section("Largest occupations", breakdownTable("jobs", p.topJobs, "Occupation")),
    ...section("States with the most", breakdownTable("states", p.topStates, "State")),
    ...section("AI exposure", ai ? [ai] : []),
    ...section("Federal vs private pay", vsPrivate ? [`${vsPrivate} ${privatePaySource()} All jobs: ${SITE}/pay/federal-vs-private.md`] : []),
    ...section("Questions", faq.flatMap((x) => [`**${x.q}** ${x.a}`, ""])),
    `Data: OPM Federal Workforce Data, ${asOf}. Page: ${SITE}/${p.kind}/${p.slug}. CSV: ${SITE}/api/profiles/${p.kind}/${encodeURIComponent(p.code)}`,
    "",
    "---",
    FOOTER,
    "",
  ].join("\n");
}

export function indexMarkdown(kind: ProfileKind, title: string, description: string, items: ProfileListItem[], asOf: string): string {
  const column = kind === "jobs" ? "Occupation series" : kind === "agencies" ? "Agency" : "State";
  return [
    `# ${title}`,
    "",
    `${description} ${formatNumber(items.length)} in all, as of ${asOf}.`,
    "",
    markdownTable(
      [
        [column, "Employees", "Median pay"],
        ...items.map((i) => [
          `[${titleCase(i.name)}${kind === "jobs" ? ` (${i.code})` : ""}](${SITE}/${kind}/${i.slug}.md)`,
          formatNumber(i.employees),
          pay(i.medianPay),
        ]),
      ],
      { align: ["l", "r", "r"] }
    ),
    "",
    "---",
    FOOTER,
    "",
  ].join("\n");
}

export function aiExposureMarkdown(jobs: ProfileListItem[], asOf: string): string {
  const rows = jobs.filter((j) => scores[j.code] || anthropic[j.code]);
  let weighted = 0;
  let counted = 0;
  for (const j of rows) {
    const observed = anthropic[j.code]?.observed;
    if (observed != null) {
      weighted += observed * j.employees;
      counted += j.employees;
    }
  }
  return [
    "# AI exposure of the U.S. federal workforce",
    "",
    `Every federal occupation series with 50 or more employees, as of ${asOf}. People already use Claude for ${Math.round((weighted / counted) * 100)}% of federal job tasks that LLMs could speed up, weighted by headcount.`,
    "",
    "- **AI score**: how much AI can reshape the work, 0 to 10 (Claude Opus against a written rubric, March 2026).",
    "- **Claude use**: the share of the occupation's tasks that LLMs could speed up and that people already use Claude for at work: Anthropic's observed exposure (Anthropic Economic Index, December 2026 update).",
    "- **Robots**: how much of the work robots can already do, 0 to 3: Anthropic's robot exposure index.",
    "",
    "Occupation series are matched to SOC codes through the EEOC's cross-classification table; a series that maps to a group of SOC codes gets the group's average.",
    "",
    markdownTable(
      [
        ["Occupation series", "Employees", "AI score", "Claude use", "Robots"],
        ...rows.map((j) => {
          const a = anthropic[j.code];
          return [
            `[${titleCase(j.name)} (${j.code})](${SITE}/jobs/${j.slug}.md)`,
            formatNumber(j.employees),
            scores[j.code] ? `${scores[j.code].score}/10` : "—",
            a?.observed != null ? `${Math.round(a.observed * 100)}%` : "—",
            a?.robot != null ? a.robot.toFixed(2) : "—",
          ];
        }),
      ],
      { align: ["l", "r", "r", "r", "r"] }
    ),
    "",
    "Sources: OPM Federal Workforce Data; Anthropic Economic Index (https://huggingface.co/datasets/Anthropic/EconomicIndex, CC BY), built on O*NET (U.S. Department of Labor, CC BY 4.0); EEOC Federal Sector Occupation Cross-Classification Table.",
    "",
    "---",
    FOOTER,
    "",
  ].join("\n");
}

function gradeRangeTable(): string {
  const rest = locality("RUS");
  const dc = locality("DCB");
  return markdownTable(
    [
      ["Grade", "Rest of U.S.", "Washington, DC"],
      ...GRADES.map((g) => [
        `[GS-${g}](${SITE}/pay/gs-${g}.md)`,
        `${formatPay(rest.rates[g][0])} to ${formatPay(rest.rates[g][9])}`,
        `${formatPay(dc.rates[g][0])} to ${formatPay(dc.rates[g][9])}`,
      ]),
    ],
    { align: ["l", "r", "r"] }
  );
}

export function pay2027Markdown(order: PayOrder | null, now: Date): string {
  return [
    `# ${PAY_2027.heading}`,
    "",
    `${PLAN_SUMMARY} ${payOrderStatus(order, now)}${order ? ` ${order.html_url}` : ""}`,
    "",
    "## Every grade in 2027, as planned",
    "",
    gradeRangeTable(),
    "",
    "## Why you see different numbers",
    "",
    ...OTHER_NUMBERS.map((n) => `- ${n.number}: ${n.what}`),
    "",
    ...section("Questions", PAY_2027_FAQ.flatMap((x) => [`**${x.q}** ${x.a}`, ""])),
    `Sources: ${SOURCES.map((s) => `[${s.name}](${s.url})`).join("; ")}. Page: ${SITE}/pay/2027`,
    "",
    "---",
    FOOTER,
    "",
  ].join("\n");
}

export function payIndexMarkdown(): string {
  return [
    `# ${GS.year} GS pay: every grade`,
    "",
    `General Schedule pay for ${GS.year}: the base table plus locality pay in ${GS.localities.length} areas, from OPM's salary tables (${GS.source}). The calculator is at ${SITE}/pay.`,
    "",
    gradeRangeTable(),
    "",
    "---",
    FOOTER,
    "",
  ].join("\n");
}

export function gradeMarkdown(grade: string, actual: GradeProfile | null, asOf: string): string {
  const faq = gradeFaq(grade, actual, asOf);
  return [
    `# ${gradeHeading(grade)}`,
    "",
    gradeSummary(grade, actual, asOf),
    "",
    "## Pay by step",
    "",
    markdownTable(
      [
        ["Step", "Base", "Rest of U.S.", "Washington, DC", "San Francisco"],
        ...GS.base[grade].map((b, i) => [
          `Step ${i + 1}`,
          formatPay(b),
          formatPay(locality("RUS").rates[grade][i]),
          formatPay(locality("DCB").rates[grade][i]),
          formatPay(locality("SF").rates[grade][i]),
        ]),
      ],
      { align: ["l", "r", "r", "r", "r"] }
    ),
    "",
    ...section("Largest occupations at this grade", actual ? breakdownTable("jobs", actual.topJobs, "Occupation") : []),
    ...section("Agencies with the most", actual ? breakdownTable("agencies", actual.topAgencies, "Agency") : []),
    ...section("States with the most", actual ? breakdownTable("states", actual.topStates, "State") : []),
    `## GS-${grade} pay in every locality`,
    "",
    markdownTable(
      [
        ["Locality pay area", "Locality pay", "Step 1", "Step 10"],
        ...localitiesByPay(grade)
          .reverse()
          .map((l) => [l.name, `${l.localityPct}%`, formatPay(l.rates[grade][0]), formatPay(l.rates[grade][9])]),
      ],
      { align: ["l", "r", "r", "r"] }
    ),
    "",
    ...section("Questions", faq.flatMap((x) => [`**${x.q}** ${x.a}`, ""])),
    `Sources: OPM's ${GS.year} General Schedule salary tables (${GS.source}); actual pay and headcount from OPM Federal Workforce Data, ${asOf}. Page: ${SITE}/pay/gs-${grade}`,
    "",
    "---",
    FOOTER,
    "",
  ].join("\n");
}

export function federalVsPrivateMarkdown(rows: PayComparison[], asOf: string): string {
  const higher = rows.filter((r) => r.gap > 0).length;
  return [
    "# Federal vs private pay, job by job",
    "",
    `${rows.length} federal occupation series compared with the private-sector occupation they match: federal median pay is higher in ${higher} and lower in ${rows.length - higher}.`,
    "",
    markdownTable(
      [
        ["Federal job", "Employees", "Federal median", "Private median", "Private occupation", "Federal pays"],
        ...rows.map((r) => [
          `[${titleCase(r.name)} (${r.code})](${SITE}/jobs/${r.slug}.md)`,
          formatNumber(r.employees),
          formatPay(r.federal),
          formatPay(r.median),
          r.socTitle ? `${r.socTitle} (${r.soc})` : r.soc,
          gapWords(r.gap).replace(" than", "").replace(" as", ""),
        ]),
      ],
      { align: ["l", "r", "r", "r", "l", "r"] }
    ),
    "",
    `Federal pay: OPM Federal Workforce Data, ${asOf}, median annualized adjusted basic pay. Matching: the EEOC's federal occupation to SOC crosswalk; series matched only to a group of occupations or a catch-all ("All Other"), and student trainee series, are left out. Experience and location aren't matched: the federal median covers every grade and locality pay area, the private one the whole private workforce in that occupation. ${privatePaySource()}`,
    "",
    "---",
    FOOTER,
    "",
  ].join("\n");
}

function storyBlockMarkdown(b: StoryBlock): string[] {
  switch (b.type) {
    case "text":
      return [b.text, ""];
    case "stats":
      return [...b.items.map((s) => `- **${s.label}:** ${s.value}`), ""];
    case "bars":
      return section(b.title, [
        markdownTable(
          [
            ["Name", b.unit === "pay" ? "Median pay" : "People", "Note"],
            ...b.rows.map((r) => [
              r.href ? `[${r.label}](${SITE}${r.href}.md)` : r.label,
              b.unit === "pay" ? formatPay(r.value) : formatNumber(r.value),
              r.hint,
            ]),
          ],
          { align: ["l", "r", "l"] }
        ),
      ]);
    case "monthly":
      return section(b.title, [
        markdownTable(
          [
            ["Month", "Hires", "Departures", "Net"],
            ...b.rows.map((r) => [r.month.slice(0, 4) + "-" + r.month.slice(4, 6), formatNumber(r.hires), formatNumber(r.departures), formatNumber(r.hires - r.departures)]),
          ],
          { align: ["l", "r", "r", "r"] }
        ),
      ]);
    case "table":
      return section(b.title, [markdownTable([b.columns, ...b.rows], { align: ["l", ...b.columns.slice(1).map((): "r" => "r")] })]);
  }
}

export function storyMarkdown(story: Story, asOf: string): string {
  return [
    `# ${story.title}`,
    "",
    ...story.blocks.flatMap(storyBlockMarkdown),
    `Data: OPM Federal Workforce Data, through ${asOf}. Page: ${SITE}/stories/${story.slug}`,
    "",
    "---",
    FOOTER,
    "",
  ].join("\n");
}

export function storiesIndexMarkdown(): string {
  return [
    "# Federal workforce data stories",
    "",
    "What OPM's numbers say about federal hiring, departures, layoffs and pay, rewritten when OPM publishes a new month.",
    "",
    ...STORIES.map((s) => `- [${s.title}](${SITE}/stories/${s.slug}.md): ${s.description}`),
    `- [Federal vs private pay, job by job](${SITE}/pay/federal-vs-private.md)`,
    `- [AI exposure of every federal job](${SITE}/ai-exposure.md)`,
    "",
    "---",
    FOOTER,
    "",
  ].join("\n");
}
