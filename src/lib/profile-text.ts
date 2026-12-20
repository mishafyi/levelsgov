import { formatNumber, formatPay, titleCase } from "@/lib/format";
import type { Profile, ProfileKind } from "@/lib/profiles";
import aiScores from "@/data/ai-exposure-scores.json";
import anthropicScores from "@/data/anthropic-exposure.json";
import { PRIVATE_PAY, gapWords, payGap, privatePayFor, socLabel } from "@/lib/private-pay";

// The words a profile page and its Markdown version share, so the two never disagree.

export const scores = aiScores as Record<string, { score: number; rationale: string }>;
export const anthropic = anthropicScores as Record<
  string,
  { soc: string; socTitle: string | null; observed: number | null; robot: number | null }
>;

export function profileHeading(p: Profile): string {
  const title = titleCase(p.name);
  if (p.kind === "jobs") return `${title} (${p.code}) federal salary and jobs`;
  if (p.kind === "agencies") return `${title}: federal pay and workforce`;
  return `Federal jobs and pay in ${title}`;
}

export function profileFaq(p: Profile, asOf: string): { q: string; a: string }[] {
  const title = titleCase(p.name);
  const pay =
    p.medianPay != null
      ? `The median annual pay is ${formatPay(p.medianPay)}${p.p25Pay != null && p.p75Pay != null ? `, and the middle half earn ${formatPay(p.p25Pay)} to ${formatPay(p.p75Pay)}` : ""}, in OPM's ${asOf} data.`
      : `OPM withholds pay for most of these employees.`;
  const who =
    p.kind === "jobs" ? `federal ${title} employees` : p.kind === "agencies" ? `people at the ${title}` : `federal employees in ${title}`;
  const top = (p.kind === "agencies" ? p.topJobs : p.topAgencies).slice(0, 3).map((x) => titleCase(x.name));
  const vsPrivate = privatePayText(p);
  const topQ =
    p.kind === "jobs"
      ? `Which agencies employ the most ${title} staff?`
      : p.kind === "agencies"
        ? `What jobs do most people at the ${title} do?`
        : `Which agencies employ the most federal workers in ${title}?`;
  return [
    { q: `How much do ${who} make?`, a: pay },
    {
      q: `How many ${who} are there?`,
      a: `${formatNumber(p.employees)} as of ${asOf}, with ${formatNumber(p.hires12)} hired and ${formatNumber(p.departures12)} leaving over the latest twelve months of data.`,
    },
    ...(top.length ? [{ q: topQ, a: `${top.join(", ")}.` }] : []),
    ...(vsPrivate ? [{ q: `Do federal ${title} employees earn more than the private sector?`, a: vsPrivate }] : []),
  ];
}

/** A job's federal median beside BLS's private-sector median for the matching occupation, or null. */
export function privatePayText(p: Profile): string | null {
  const priv = p.kind === "jobs" ? privatePayFor(p.code) : null;
  if (!priv || p.medianPay == null) return null;
  return `The federal median of ${formatPay(p.medianPay)} is ${gapWords(payGap(p.medianPay, priv.median))} the private sector's ${formatPay(priv.median)} for ${socLabel(priv)}, in BLS's May ${PRIVATE_PAY.year} estimates.`;
}

/** The page's opening sentences: who, how many, what they're paid, who joined and left. */
export function profileSummary(p: Profile, asOf: string): string {
  const title = titleCase(p.name);
  const who =
    p.kind === "jobs"
      ? `${formatNumber(p.employees)} federal employees work as ${title} (series ${p.code})`
      : p.kind === "agencies"
        ? `The ${title} employs ${formatNumber(p.employees)} people`
        : `${formatNumber(p.employees)} federal employees work in ${title}`;
  const pay =
    p.medianPay != null
      ? `Their median pay is ${formatPay(p.medianPay)}${p.p25Pay != null && p.p75Pay != null ? `; the middle half earn ${formatPay(p.p25Pay)} to ${formatPay(p.p75Pay)}` : ""}.`
      : "OPM withholds most of their pay.";
  return `${who} as of ${asOf}. ${pay} Over the latest twelve months, ${formatNumber(p.hires12)} were hired and ${formatNumber(p.departures12)} left.`;
}

/** The AI exposure sentence of a job's page, or null for agencies, states and unscored series. */
export function aiExposureText(p: Profile): string | null {
  if (p.kind !== "jobs") return null;
  const ai = scores[p.code];
  const claude = anthropic[p.code];
  if (!ai && !claude) return null;
  return [
    ai ? `AI score ${ai.score}/10: ${ai.rationale}` : "",
    claude?.observed != null
      ? `People already use Claude for ${Math.round(claude.observed * 100)}% of the tasks LLMs could speed up in the matching occupation (SOC ${claude.soc}${claude.socTitle ? `, ${claude.socTitle}` : ""}), in the Anthropic Economic Index.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export const INDEX_COPY: Record<ProfileKind, { title: string; description: string; column: string }> = {
  jobs: {
    title: "Federal jobs: pay and headcount for every occupation series",
    description: "Median pay, headcount, hires and departures for every federal occupation series with 50 or more employees, from OPM's data.",
    column: "Occupation series",
  },
  agencies: {
    title: "Federal agencies: pay and headcount",
    description: "Median pay, headcount, hires and departures for every federal agency, from OPM's data.",
    column: "Agency",
  },
  states: {
    title: "Federal jobs and pay by state",
    description: "Federal employees, median pay, hires and departures in every state, from OPM's data.",
    column: "State",
  },
};
