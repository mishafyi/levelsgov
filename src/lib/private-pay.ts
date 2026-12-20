import privatePayData from "@/data/private-pay.json";
import exposureData from "@/data/anthropic-exposure.json";
import type { ProfileListItem } from "@/lib/profiles";

// Private-sector pay from BLS OEWS (scripts/bls_private_pay.py), matched to each OPM series through the EEOC's
// series-to-SOC crosswalk that the AI exposure data already carries.
interface PrivatePayFile {
  source: string;
  year: string;
  retrieved: string;
  disclaimer: string;
  bySoc: Record<string, { median: number | null }>;
}
const data = privatePayData as PrivatePayFile;
const socBySeries = exposureData as Record<string, { soc: string; socTitle: string | null }>;

export const PRIVATE_PAY = { source: data.source, year: data.year, retrieved: data.retrieved, disclaimer: data.disclaimer };

/** BLS's required citation: the retrieval date and its disclaimer. */
export function privatePaySource(): string {
  return `Private-sector pay: BLS Occupational Employment and Wage Statistics, May ${PRIVATE_PAY.year}, retrieved ${PRIVATE_PAY.retrieved} through the BLS API. ${PRIVATE_PAY.disclaimer}`;
}

export interface PrivatePay {
  soc: string;
  socTitle: string | null;
  median: number;
}

/**
 * Only a series matched to one detailed occupation compares: a group code (ending in 0, as 53-6000) or an "All
 * Other" catch-all (ending in 99) pools jobs paid far apart, and student trainee series (OPM's xx99) are trainees.
 */
export function privatePayFor(seriesCode: string): PrivatePay | null {
  const match = socBySeries[seriesCode];
  if (seriesCode.endsWith("99") || !match || match.soc.endsWith("0") || match.soc.endsWith("99")) return null;
  const median = data.bySoc[match.soc]?.median;
  return median != null ? { soc: match.soc, socTitle: match.socTitle, median } : null;
}

/** "Computer and Information Systems Managers (SOC 11-3021)", or "SOC 11-3010" without a title. */
export function socLabel(p: PrivatePay): string {
  return p.socTitle ? `${p.socTitle} (SOC ${p.soc})` : `SOC ${p.soc}`;
}

/** Federal pay over private pay, minus one: 0.1 means federal pays 10% more. */
export function payGap(federal: number, privateMedian: number): number {
  return federal / privateMedian - 1;
}

/** "12% more than", "8% less than" or "about the same as". */
export function gapWords(gap: number): string {
  const pct = Math.round(Math.abs(gap) * 100);
  return pct === 0 ? "about the same as" : `${pct}% ${gap > 0 ? "more than" : "less than"}`;
}

export interface PayComparison extends PrivatePay {
  code: string;
  name: string;
  slug: string;
  employees: number;
  federal: number;
  gap: number;
}

/** Every job series with both a federal median and a private-sector match, federal's biggest lead first. */
export function payComparisons(jobs: ProfileListItem[]): PayComparison[] {
  return jobs
    .flatMap((j) => {
      const priv = privatePayFor(j.code);
      return priv && j.medianPay != null
        ? [{ ...priv, code: j.code, name: j.name, slug: j.slug, employees: j.employees, federal: j.medianPay, gap: payGap(j.medianPay, priv.median) }]
        : [];
    })
    .sort((a, b) => b.gap - a.gap);
}
