import { unstable_cache } from "next/cache";
import { query } from "@/lib/db";

export type ProfileKind = "jobs" | "agencies" | "states";

export const PROFILE_KINDS: readonly ProfileKind[] = ["jobs", "agencies", "states"];

export function isProfileKind(k: string): k is ProfileKind {
  return (PROFILE_KINDS as readonly string[]).includes(k);
}

// Column names come from this map only, never from a request, so they can go into the SQL text.
const COLUMNS: Record<ProfileKind, { code: string; name: string; minEmployees: number }> = {
  jobs: { code: "occupational_series_code", name: "occupational_series", minEmployees: 50 },
  agencies: { code: "agency_code", name: "agency", minEmployees: 20 },
  states: { code: "duty_station_state_abbreviation", name: "duty_station_state", minEmployees: 1 },
};

export const EXCLUDED_NAMES = "('', 'INVALID', 'REDACTED', 'NO DATA REPORTED')";

export interface ProfileListItem {
  code: string;
  name: string;
  slug: string;
  employees: number;
  medianPay: number | null;
}

export interface Breakdown {
  code: string;
  name: string;
  employees: number;
  medianPay: number | null;
}

export interface Profile {
  kind: ProfileKind;
  code: string;
  name: string;
  slug: string;
  employees: number;
  medianPay: number | null;
  p25Pay: number | null;
  p75Pay: number | null;
  hires12: number;
  departures12: number;
  flowFrom: string;
  flowTo: string;
  byGrade: Breakdown[];
  topJobs: Breakdown[];
  topAgencies: Breakdown[];
  topStates: Breakdown[];
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function profileSlug(kind: ProfileKind, code: string, name: string): string {
  return kind === "states" ? slugify(name) : `${code.toLowerCase()}-${slugify(name)}`;
}

function toNumber(v: unknown): number | null {
  return v === null || v === undefined ? null : Math.round(Number(v));
}

export const getProfileList = unstable_cache(
  async (kind: ProfileKind): Promise<ProfileListItem[]> => {
    const { code, name, minEmployees } = COLUMNS[kind];
    const rows = await query<{ code: string; name: string; employees: string; median_pay: string | null }>(
      `SELECT ${code} AS code, MAX(${name}) AS name, SUM(employee_count) AS employees,
              percentile_cont(0.5) WITHIN GROUP (ORDER BY annualized_adjusted_basic_pay) AS median_pay
         FROM employment
        WHERE ${code} IS NOT NULL AND ${code} NOT IN ${EXCLUDED_NAMES} AND ${name} NOT IN ${EXCLUDED_NAMES}
        GROUP BY ${code}
       HAVING SUM(employee_count) >= $1
        ORDER BY employees DESC`,
      [minEmployees]
    );
    return rows.map((r) => ({
      code: r.code,
      name: r.name,
      slug: profileSlug(kind, r.code, r.name),
      employees: Number(r.employees),
      medianPay: toNumber(r.median_pay),
    }));
  },
  ["profile-list"],
  { revalidate: 86400, tags: ["profiles"] }
);

async function breakdown(
  filterColumn: string,
  value: string,
  groupCode: string,
  groupName: string,
  extraWhere: string,
  orderBy: string,
  limit: number
): Promise<Breakdown[]> {
  const rows = await query<{ code: string; name: string; employees: string; median_pay: string | null }>(
    `SELECT ${groupCode} AS code, MAX(${groupName}) AS name, SUM(employee_count) AS employees,
            percentile_cont(0.5) WITHIN GROUP (ORDER BY annualized_adjusted_basic_pay) AS median_pay
       FROM employment
      WHERE ${filterColumn} = $1 AND ${groupCode} IS NOT NULL AND ${groupCode} NOT IN ${EXCLUDED_NAMES}
            AND ${groupName} NOT IN ${EXCLUDED_NAMES} ${extraWhere}
      GROUP BY ${groupCode}
      ORDER BY ${orderBy}
      LIMIT ${limit}`,
    [value]
  );
  return rows.map((r) => ({
    code: r.code,
    name: r.name,
    employees: Number(r.employees),
    medianPay: toNumber(r.median_pay),
  }));
}

async function flow(table: "accessions" | "separations", filterColumn: string, value: string, from: string): Promise<number> {
  const rows = await query<{ n: string | null }>(
    `SELECT SUM(employee_count) AS n FROM ${table} WHERE ${filterColumn} = $1 AND personnel_action_effective_date_yyyymm >= $2`,
    [value, from]
  );
  return Number(rows[0]?.n ?? 0);
}

/** The first and last month of the latest twelve months of hires and departures. */
async function flowWindow(): Promise<{ from: string; to: string }> {
  const rows = await query<{ latest: string }>(
    "SELECT MAX(personnel_action_effective_date_yyyymm) AS latest FROM accessions"
  );
  const latest = rows[0].latest;
  const d = new Date(Number(latest.slice(0, 4)), Number(latest.slice(4, 6)) - 1 - 11, 1);
  return { from: `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}`, to: latest };
}

export const getProfile = unstable_cache(
  async (kind: ProfileKind, value: string): Promise<Profile | null> => {
    const { code, name } = COLUMNS[kind];
    const summary = await query<{
      name: string | null;
      employees: string | null;
      p25: string | null;
      median: string | null;
      p75: string | null;
    }>(
      `SELECT MAX(${name}) AS name, SUM(employee_count) AS employees,
              percentile_cont(0.25) WITHIN GROUP (ORDER BY annualized_adjusted_basic_pay) AS p25,
              percentile_cont(0.5) WITHIN GROUP (ORDER BY annualized_adjusted_basic_pay) AS median,
              percentile_cont(0.75) WITHIN GROUP (ORDER BY annualized_adjusted_basic_pay) AS p75
         FROM employment WHERE ${code} = $1`,
      [value]
    );
    const s = summary[0];
    if (!s || !s.name || !s.employees) return null;

    const window = await flowWindow();
    const [byGrade, topJobs, topAgencies, topStates, hires12, departures12] = await Promise.all([
      breakdown(code, value, "grade", "grade", "AND pay_plan_code = 'GS' AND grade ~ '^[0-9]{2}$'", "code", 15),
      kind === "jobs"
        ? Promise.resolve([])
        : breakdown(code, value, "occupational_series_code", "occupational_series", "", "employees DESC", 10),
      kind === "agencies" ? Promise.resolve([]) : breakdown(code, value, "agency_code", "agency", "", "employees DESC", 10),
      kind === "states"
        ? Promise.resolve([])
        : breakdown(code, value, "duty_station_state_abbreviation", "duty_station_state", "", "employees DESC", 10),
      flow("accessions", code, value, window.from),
      flow("separations", code, value, window.from),
    ]);

    return {
      kind,
      code: value,
      name: s.name,
      slug: profileSlug(kind, value, s.name),
      employees: Number(s.employees),
      medianPay: toNumber(s.median),
      p25Pay: toNumber(s.p25),
      p75Pay: toNumber(s.p75),
      hires12,
      departures12,
      flowFrom: window.from,
      flowTo: window.to,
      byGrade,
      topJobs,
      topAgencies,
      topStates,
    };
  },
  ["profile"],
  { revalidate: 86400, tags: ["profiles"] }
);

async function codeForSlug(kind: ProfileKind, slug: string): Promise<string | null> {
  if (kind === "jobs") return /^\d{4}(-|$)/.test(slug) ? slug.slice(0, 4) : null;
  if (kind === "agencies") return slug.split("-")[0].toUpperCase() || null;
  const states = await getProfileList("states");
  return states.find((s) => s.slug === slug)?.code ?? null;
}

export async function profileFor(kind: ProfileKind, slug: string): Promise<Profile | null> {
  const code = await codeForSlug(kind, slug);
  return code ? getProfile(kind, code) : null;
}

export interface GradeProfile {
  grade: string;
  employees: number;
  medianPay: number | null;
  p25Pay: number | null;
  p75Pay: number | null;
  topJobs: Breakdown[];
  topAgencies: Breakdown[];
  topStates: Breakdown[];
}

/** What GS employees at one grade (two digits, "01" to "15") are actually paid, and where they work. */
export const getGradeProfile = unstable_cache(
  async (grade: string): Promise<GradeProfile | null> => {
    const gs = "AND pay_plan_code = 'GS'";
    const summary = await query<{ employees: string | null; p25: string | null; median: string | null; p75: string | null }>(
      `SELECT SUM(employee_count) AS employees,
              percentile_cont(0.25) WITHIN GROUP (ORDER BY annualized_adjusted_basic_pay) AS p25,
              percentile_cont(0.5) WITHIN GROUP (ORDER BY annualized_adjusted_basic_pay) AS median,
              percentile_cont(0.75) WITHIN GROUP (ORDER BY annualized_adjusted_basic_pay) AS p75
         FROM employment WHERE grade = $1 ${gs}`,
      [grade]
    );
    const s = summary[0];
    if (!s?.employees) return null;
    const [topJobs, topAgencies, topStates] = await Promise.all([
      breakdown("grade", grade, "occupational_series_code", "occupational_series", gs, "employees DESC", 10),
      breakdown("grade", grade, "agency_code", "agency", gs, "employees DESC", 10),
      breakdown("grade", grade, "duty_station_state_abbreviation", "duty_station_state", gs, "employees DESC", 10),
    ]);
    return {
      grade,
      employees: Number(s.employees),
      medianPay: toNumber(s.median),
      p25Pay: toNumber(s.p25),
      p75Pay: toNumber(s.p75),
      topJobs,
      topAgencies,
      topStates,
    };
  },
  ["grade-profile"],
  { revalidate: 86400, tags: ["profiles"] }
);
