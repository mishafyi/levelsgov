import { unstable_cache } from "next/cache";
import { query } from "@/lib/db";
import { formatNumber, formatPay, formatSnapshotDate, titleCase } from "@/lib/format";
import { EXCLUDED_NAMES, getProfileList } from "@/lib/profiles";

// Data stories: pages written from OPM's numbers on each data refresh. A story is a list of blocks that the page
// and its Markdown version both render, so the two never disagree.

export interface BarRow {
  id: string;
  label: string;
  value: number;
  href: string | null;
  hint: string;
}

export type StoryBlock =
  | { type: "text"; text: string }
  | { type: "stats"; items: { label: string; value: string }[] }
  | { type: "bars"; title: string; unit: "people" | "pay"; rows: BarRow[] }
  | { type: "monthly"; title: string; rows: { month: string; hires: number; departures: number }[] }
  | { type: "table"; title: string; columns: string[]; rows: string[][] };

export interface StoryMeta {
  slug: string;
  title: string;
  description: string;
}

export interface Story extends StoryMeta {
  blocks: StoryBlock[];
}

export const STORIES: StoryMeta[] = [
  {
    slug: "federal-hiring-and-departures",
    title: "Federal hiring and departures, month by month",
    description: "How many people federal agencies hired and lost each month since January 2025, from OPM's personnel actions.",
  },
  {
    slug: "agencies-shrinking-and-growing",
    title: "Which federal agencies are shrinking, and which are growing",
    description: "Hires minus departures for every agency since January 2025, and the share of its staff each one gained or lost.",
  },
  {
    slug: "why-federal-employees-leave",
    title: "Why federal employees leave: quits, retirements and layoffs",
    description: "Federal departures by reason since January 2025, and the agencies with the most reductions in force.",
  },
  {
    slug: "highest-paying-federal-jobs",
    title: "The highest-paying federal jobs",
    description: "Federal occupations ranked by median pay, from OPM's latest workforce snapshot.",
  },
];

const FROM = "202501";

function pct(x: number): string {
  return `${Math.round(x * 100)}%`;
}

function signed(n: number): string {
  return n > 0 ? `+${formatNumber(n)}` : n < 0 ? `−${formatNumber(-n)}` : "0";
}

async function agencyHrefs(): Promise<Map<string, string>> {
  return new Map((await getProfileList("agencies")).map((a) => [a.code, `/agencies/${a.slug}`]));
}

async function hiringAndDepartures(meta: StoryMeta): Promise<Story> {
  const rows = (
    await query<{ m: string; hires: string; departures: string }>(
      `SELECT m, COALESCE(h, 0) AS hires, COALESCE(d, 0) AS departures FROM
         (SELECT personnel_action_effective_date_yyyymm AS m, SUM(employee_count) AS h FROM accessions
           WHERE personnel_action_effective_date_yyyymm >= $1 GROUP BY 1) a
         FULL JOIN
         (SELECT personnel_action_effective_date_yyyymm AS m, SUM(employee_count) AS d FROM separations
           WHERE personnel_action_effective_date_yyyymm >= $1 GROUP BY 1) s USING (m)
       ORDER BY m`,
      [FROM]
    )
  ).map((r) => ({ month: r.m, hires: Number(r.hires), departures: Number(r.departures) }));
  const hires = rows.reduce((s, r) => s + r.hires, 0);
  const departures = rows.reduce((s, r) => s + r.departures, 0);
  const worst = rows.reduce((a, b) => (b.departures > a.departures ? b : a));
  const last = rows[rows.length - 1];
  const streak = [...rows].reverse().findIndex((r) => r.hires <= r.departures);
  const run = streak === -1 ? rows.length : streak;
  const since =
    run > 1 ? ` Hires have outnumbered departures in each of the last ${run} months, since ${formatSnapshotDate(rows[rows.length - run].month)}.` : "";
  return {
    ...meta,
    blocks: [
      {
        type: "text",
        text: `From ${formatSnapshotDate(FROM)} to ${formatSnapshotDate(last.month)}, federal agencies hired ${formatNumber(hires)} people and lost ${formatNumber(departures)}: a net change of ${signed(hires - departures)}. The most departures came in ${formatSnapshotDate(worst.month)}, with ${formatNumber(worst.departures)}.${since}`,
      },
      {
        type: "stats",
        items: [
          { label: `Hired since ${formatSnapshotDate(FROM)}`, value: formatNumber(hires) },
          { label: `Left since ${formatSnapshotDate(FROM)}`, value: formatNumber(departures) },
          { label: "Net change", value: signed(hires - departures) },
          { label: `Net, ${formatSnapshotDate(last.month)}`, value: signed(last.hires - last.departures) },
        ],
      },
      { type: "monthly", title: "Hires and departures by month", rows },
      {
        type: "text",
        text: "Counts are OPM's accession and separation actions by the month they took effect. Agencies report some actions late, and OPM adds them to later files, so the latest months can still rise.",
      },
    ],
  };
}

async function agenciesShrinkingAndGrowing(meta: StoryMeta): Promise<Story> {
  const [rows, hrefs] = await Promise.all([
    query<{ code: string; name: string; hires: string; departures: string; employees: string }>(
      `WITH h AS (SELECT agency_code AS c, MAX(agency) AS n, SUM(employee_count) AS v FROM accessions
                   WHERE personnel_action_effective_date_yyyymm >= $1 GROUP BY 1),
            d AS (SELECT agency_code AS c, MAX(agency) AS n, SUM(employee_count) AS v FROM separations
                   WHERE personnel_action_effective_date_yyyymm >= $1 GROUP BY 1),
            e AS (SELECT agency_code AS c, SUM(employee_count) AS v FROM employment GROUP BY 1)
       SELECT COALESCE(h.c, d.c) AS code, COALESCE(h.n, d.n) AS name, COALESCE(h.v, 0) AS hires,
              COALESCE(d.v, 0) AS departures, COALESCE(e.v, 0) AS employees
         FROM h FULL JOIN d ON h.c = d.c LEFT JOIN e ON e.c = COALESCE(h.c, d.c)
        WHERE COALESCE(h.n, d.n) NOT IN ${EXCLUDED_NAMES}`,
      [FROM]
    ),
    agencyHrefs(),
  ]);
  const agencies = rows
    .map((r) => {
      const hires = Number(r.hires);
      const departures = Number(r.departures);
      const employees = Number(r.employees);
      const net = hires - departures;
      const start = employees - net;
      return { code: r.code, name: titleCase(r.name), hires, departures, net, start, share: start > 0 ? net / start : 0 };
    })
    .filter((a) => a.start >= 500);
  const bar = (a: (typeof agencies)[number]): BarRow => ({
    id: a.code,
    label: a.name,
    value: Math.abs(a.net),
    href: hrefs.get(a.code) ?? null,
    hint: `${a.net < 0 ? "−" : "+"}${pct(Math.abs(a.share))} of its staff`,
  });
  const losses = agencies.filter((a) => a.net < 0).sort((a, b) => a.net - b.net);
  const gains = agencies.filter((a) => a.net > 0).sort((a, b) => b.net - a.net);
  const byShare = [...losses].sort((a, b) => a.share - b.share);
  const most = losses[0];
  const relative = byShare[0];
  return {
    ...meta,
    blocks: [
      {
        type: "text",
        text: [
          `${losses.length} of the ${agencies.length} agencies that had 500 or more staff in January 2025 have lost more people than they hired since then.`,
          most ? `The ${most.name} lost the most: ${formatNumber(most.departures)} departures against ${formatNumber(most.hires)} hires, ${signed(most.net)} in all.` : "",
          relative ? `For its size, the ${relative.name} shrank the most, by about ${pct(-relative.share)}.` : "",
        ]
          .filter(Boolean)
          .join(" "),
      },
      { type: "bars", title: "Biggest net losses since January 2025", unit: "people", rows: losses.slice(0, 15).map(bar) },
      { type: "bars", title: "Biggest net gains since January 2025", unit: "people", rows: gains.slice(0, 10).map(bar) },
      { type: "bars", title: "Biggest losses for their size", unit: "people", rows: byShare.slice(0, 10).map(bar) },
      {
        type: "text",
        text: "Net change is hires minus departures since January 2025. An agency's January 2025 size is estimated as today's headcount minus that net change; agencies under 500 are left out. A transfer between agencies counts as a departure from one and a hire at the other.",
      },
    ],
  };
}

async function whyEmployeesLeave(meta: StoryMeta): Promise<Story> {
  const [reasons, rifs, hrefs] = await Promise.all([
    query<{ name: string; y: string; n: string }>(
      `SELECT MAX(separation_category) AS name, LEFT(personnel_action_effective_date_yyyymm, 4) AS y, SUM(employee_count) AS n
         FROM separations WHERE personnel_action_effective_date_yyyymm >= $1 AND separation_category IS NOT NULL
        GROUP BY separation_category_code, 2`,
      [FROM]
    ),
    query<{ code: string; name: string; n: string }>(
      `SELECT agency_code AS code, MAX(agency) AS name, SUM(employee_count) AS n FROM separations
        WHERE separation_category_code = 'SH' AND personnel_action_effective_date_yyyymm >= $1
        GROUP BY 1 ORDER BY 3 DESC LIMIT 10`,
      [FROM]
    ),
    agencyHrefs(),
  ]);
  const years = [...new Set(reasons.map((r) => r.y))].sort();
  const count = (name: string, y: string): number => Number(reasons.find((r) => r.name === name && r.y === y)?.n ?? 0);
  const total = (name: string): number => years.reduce((s, y) => s + count(name, y), 0);
  const ordered = [...new Set(reasons.map((r) => r.name))].sort((a, b) => total(b) - total(a));
  const all = ordered.reduce((s, n) => s + total(n), 0);
  const retired = ordered.filter((n) => n.startsWith("RETIREMENT")).reduce((s, n) => s + total(n), 0);
  const quit = total("QUIT");
  const rifTotal = rifs.reduce((s, r) => s + Number(r.n), 0);
  const latestYear = years[years.length - 1];
  return {
    ...meta,
    blocks: [
      {
        type: "text",
        text: `Of ${formatNumber(all)} federal departures since January 2025, ${formatNumber(quit)} (${pct(quit / all)}) were resignations and ${formatNumber(retired)} (${pct(retired / all)}) retirements. Reductions in force, the federal word for layoffs, came to ${formatNumber(rifTotal)}${rifs[0] ? `, the most at the ${titleCase(rifs[0].name)}` : ""}.`,
      },
      {
        type: "bars",
        title: "Departures by reason since January 2025",
        unit: "people",
        rows: ordered.map((n) => ({ id: n, label: titleCase(n), value: total(n), href: null, hint: pct(total(n) / all) })),
      },
      {
        type: "table",
        title: "Departures by reason and year",
        columns: ["Reason", ...years.map((y) => (y === latestYear ? `${y} so far` : y))],
        rows: ordered.map((n) => [titleCase(n), ...years.map((y) => formatNumber(count(n, y)))]),
      },
      {
        type: "bars",
        title: "Reductions in force by agency",
        unit: "people",
        rows: rifs.map((r) => ({ id: r.code, label: titleCase(r.name), value: Number(r.n), href: hrefs.get(r.code) ?? null, hint: "" })),
      },
      {
        type: "text",
        text: "Reasons are OPM's separation categories. OPM has no category for the 2025 deferred resignation offer; those departures appear as resignations or retirements.",
      },
    ],
  };
}

async function highestPayingJobs(meta: StoryMeta): Promise<Story> {
  const jobs = (await getProfileList("jobs")).flatMap((j) => (j.medianPay != null && j.employees >= 100 ? [{ ...j, pay: j.medianPay }] : []));
  const byPay = [...jobs].sort((a, b) => b.pay - a.pay);
  const row = (j: (typeof jobs)[number]): BarRow => ({
    id: j.code,
    label: titleCase(j.name),
    value: j.pay,
    href: `/jobs/${j.slug}`,
    hint: `${formatNumber(j.employees)} people`,
  });
  const top = byPay[0];
  const bottom = byPay[byPay.length - 1];
  return {
    ...meta,
    blocks: [
      {
        type: "text",
        text: `Of the ${jobs.length} federal occupations with 100 or more employees, ${titleCase(top.name)} has the highest median pay, ${formatPay(top.pay)}, and ${titleCase(bottom.name)} the lowest, ${formatPay(bottom.pay)}.`,
      },
      { type: "bars", title: "Highest median pay", unit: "pay", rows: byPay.slice(0, 20).map(row) },
      { type: "bars", title: "Lowest median pay", unit: "pay", rows: byPay.slice(-10).reverse().map(row) },
      {
        type: "text",
        text: "Pay is the median annualized adjusted basic pay, which includes locality pay but not bonuses or overtime. OPM withholds pay for some agencies, which are left out of the medians.",
      },
    ],
  };
}

const BUILDERS: Record<string, (meta: StoryMeta) => Promise<Story>> = {
  "federal-hiring-and-departures": hiringAndDepartures,
  "agencies-shrinking-and-growing": agenciesShrinkingAndGrowing,
  "why-federal-employees-leave": whyEmployeesLeave,
  "highest-paying-federal-jobs": highestPayingJobs,
};

export const getStory = unstable_cache(
  async (slug: string): Promise<Story | null> => {
    const meta = STORIES.find((s) => s.slug === slug);
    return meta ? BUILDERS[meta.slug](meta) : null;
  },
  ["story"],
  { revalidate: 86400, tags: ["profiles", "stories"] }
);
