import gs2026 from "@/data/gs-2026.json";

export interface Locality {
  code: string;
  name: string;
  localityPct: number;
  rates: Record<string, number[]>;
}

export const GS = gs2026 as { year: number; source: string; base: Record<string, number[]>; localities: Locality[] };

export const GRADES = Array.from({ length: 15 }, (_, i) => String(i + 1));

/** OPM's hourly rate: annual pay over 2,087 hours. */
export function hourly(annual: number): number {
  return Math.round((annual / 2087) * 100) / 100;
}

/** "gs-13" -> "13", or null for anything else. */
export function gradeFromSlug(slug: string): string | null {
  const m = /^gs-(\d{1,2})$/.exec(slug);
  return m && Number(m[1]) >= 1 && Number(m[1]) <= 15 ? String(Number(m[1])) : null;
}

/** Localities ordered by step 1 pay at a grade, lowest first. */
export function localitiesByPay(grade: string): Locality[] {
  return [...GS.localities].sort((a, b) => a.rates[grade][0] - b.rates[grade][0]);
}
