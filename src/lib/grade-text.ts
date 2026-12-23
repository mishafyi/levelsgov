import { formatNumber, formatPay, titleCase } from "@/lib/format";
import { GS, localitiesByPay, type Locality } from "@/lib/gs-pay";
import type { GradeProfile } from "@/lib/profiles";

// The words a GS grade page and its Markdown version share.

/** A locality code the GS data file doesn't have. */
export class UnknownLocalityError extends Error {}

export function locality(code: string): Locality {
  const found = GS.localities.find((l) => l.code === code);
  if (!found) throw new UnknownLocalityError(`No ${GS.year} locality ${code} in src/data/gs-2026.json`);
  return found;
}

export function gradeHeading(grade: string): string {
  return `GS-${grade} pay in ${GS.year}: salary by step and locality`;
}

export function gradeSummary(grade: string, actual: GradeProfile | null, asOf: string): string {
  const base = GS.base[grade];
  const areas = localitiesByPay(grade);
  const low = areas[0];
  const high = areas[areas.length - 1];
  const official = `The ${GS.year} GS-${grade} base salary runs from ${formatPay(base[0])} at step 1 to ${formatPay(base[9])} at step 10. With locality pay, step 1 runs from ${formatPay(low.rates[grade][0])} (${low.name}) to ${formatPay(high.rates[grade][0])} (${high.name}).`;
  const real = actual
    ? ` ${formatNumber(actual.employees)} federal employees were GS-${grade} in ${asOf}${actual.medianPay != null ? `, with median pay of ${formatPay(actual.medianPay)}` : ""}.`
    : "";
  return official + real;
}

export function gradeFaq(grade: string, actual: GradeProfile | null, asOf: string): { q: string; a: string }[] {
  const dc = locality("DCB");
  const rest = locality("RUS");
  const areas = localitiesByPay(grade);
  const high = areas[areas.length - 1];
  return [
    {
      q: `How much does a GS-${grade} make in ${GS.year}?`,
      a: `${formatPay(rest.rates[grade][0])} to ${formatPay(rest.rates[grade][9])} in the Rest of U.S. locality, ${formatPay(dc.rates[grade][0])} to ${formatPay(dc.rates[grade][9])} in Washington-Baltimore, and up to ${formatPay(high.rates[grade][9])} in ${high.name}.`,
    },
    {
      q: `What is GS-${grade} step 1 pay in Washington, DC?`,
      a: `${formatPay(dc.rates[grade][0])} a year in ${GS.year}, including ${dc.localityPct}% locality pay.`,
    },
    { q: `How much will a GS-${grade} make in ${GS.year + 1}?`, a: `If the planned pay freeze holds, the same: ${formatPay(rest.rates[grade][0])} to ${formatPay(rest.rates[grade][9])} in the Rest of U.S. locality.` },
    ...(actual
      ? [
          {
            q: `How many federal employees are GS-${grade}?`,
            a: `${formatNumber(actual.employees)} as of ${asOf}. The largest occupations at this grade: ${actual.topJobs
              .slice(0, 3)
              .map((j) => titleCase(j.name))
              .join(", ")}.`,
          },
        ]
      : []),
  ];
}
