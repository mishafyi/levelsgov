import pRetry, { AbortError } from "p-retry";
import { formatPay } from "@/lib/format";
import { locality } from "@/lib/grade-text";
import { GS } from "@/lib/gs-pay";

// The words and facts the 2027 pay page and its Markdown version share. Once OPM posts its tables,
// `scripts/gs_pay_tables.py 2027` replaces the planned numbers.

export const PAY_2027 = {
  heading: "2027 GS pay scale: a 0% raise is planned",
  title: "2027 GS pay scale and federal pay raise: what's decided so far",
  description:
    "Will federal employees get a raise in 2027? The plan, what Congress can still change, when it's final, and every GS grade's pay for 2027 as planned.",
};

export const SOURCES = [
  { name: "the president's pay plan (House Document 119-189)", url: "https://www.govinfo.gov/content/pkg/CDOC-119hdoc189/html/CDOC-119hdoc189.htm" },
  {
    name: "OPM on 2027 law enforcement pay",
    url: "https://www.opm.gov/policy-data-oversight/pay-leave/2027-special-rates-for-certain-law-enforcement-personnel/",
  },
  {
    name: "Federal News Network on the FAIR Act",
    url: "https://federalnewsnetwork.com/pay-benefits/2026/09/democrats-planning-last-ditch-attempt-at-a-federal-pay-raise-in-2027/",
  },
  { name: "last year's pay order", url: "https://www.federalregister.gov/documents/2025/12/23/2025-23844/adjustments-of-certain-rates-of-pay" },
];

const ORDER_SEARCH = `https://www.federalregister.gov/api/v1/documents.json?${new URLSearchParams([
  ["conditions[term]", '"adjustments of certain rates of pay"'],
  ["conditions[type][]", "PRESDOCU"],
  ["conditions[publication_date][gte]", "2026-12-01"],
  ["fields[]", "signing_date"],
  ["fields[]", "html_url"],
])}`;

export interface PayOrder {
  signing_date: string;
  html_url: string;
}

/** The Federal Register's API failed, or answered in a shape this page doesn't know. */
export class FederalRegisterError extends Error {}

/** The search's documents; it leaves `results` out when nothing matches. */
function isOrderSearch(body: unknown): body is { count: number; results?: PayOrder[] } {
  return typeof body === "object" && body !== null && "count" in body && (body.count === 0 || "results" in body);
}

/** The year-end order that sets 2027 pay, or null until the Federal Register publishes it. */
export async function payOrder(): Promise<PayOrder | null> {
  const body: unknown = await pRetry(
    async () => {
      const res = await fetch(ORDER_SEARCH);
      if (res.ok) return res.json();
      const error = new FederalRegisterError(`GET ${ORDER_SEARCH} -> ${res.status}: ${(await res.text()).slice(0, 300)}`);
      throw res.status < 500 && res.status !== 429 ? new AbortError(error) : error;
    },
    {
      retries: 3,
      onFailedAttempt: ({ error, attemptNumber }) => console.warn("Federal Register search failed", { attemptNumber, error: error.message }),
    }
  );
  if (!isOrderSearch(body)) throw new FederalRegisterError(`GET ${ORDER_SEARCH}: unknown answer ${JSON.stringify(body).slice(0, 300)}`);
  return body.results?.[0] ?? null;
}

function longDate(date: Date, timeZone: string): string {
  return date.toLocaleDateString("en-US", { dateStyle: "long", timeZone });
}

/** Where the raise stands today, in one sentence. */
export function payOrderStatus(order: PayOrder | null, now: Date): string {
  return order
    ? `The president signed the order that sets 2027 pay on ${longDate(new Date(order.signing_date), "UTC")}. OPM's 2027 tables come next.`
    : `It isn't final: as of ${longDate(now, "America/New_York")}, the order that sets 2027 pay hasn't been published.`;
}

export const PLAN_SUMMARY =
  "Base pay and locality pay for General Schedule employees stay at the 2026 rates under the president's plan of August 26, 2026.";

export const OTHER_NUMBERS: { number: string; what: string }[] = [
  { number: "0%", what: "The president's plan for base and locality pay. It holds unless Congress passes another number." },
  { number: "3.1%", what: "The base raise the pay law would have given without a plan, with 20.6% more locality pay on average. The plan replaces both." },
  { number: "3.8%", what: "The raise the president told OPM to give law enforcement officers through special rates, planned for January 10, 2027." },
  { number: "4.1%", what: "What the FAIR Act, a bill in Congress, asks for. It would have to pass first." },
  { number: "1%", what: "The 2026 raise, for comparison: base pay only, with locality rates unchanged." },
];

/** What a grade would be paid in 2027 as planned. */
export function plannedPay(grade: string): string {
  const rest = locality("RUS").rates[grade];
  const dc = locality("DCB").rates[grade];
  return `As planned, the same as in ${GS.year}: ${formatPay(rest[0])} to ${formatPay(rest[9])} in the Rest of U.S. locality and ${formatPay(dc[0])} to ${formatPay(dc[9])} in Washington, DC.`;
}

export const PAY_2027_FAQ: { q: string; a: string }[] = [
  {
    q: "Will federal employees get a raise in 2027?",
    a: "Not under the president's plan, which keeps base and locality pay at the 2026 rates. Congress can still pass another number. It did in 2019: a planned freeze became a 1.9% raise, paid back to January.",
  },
  {
    q: "When will the 2027 GS pay tables come out?",
    a: "After the president signs the year-end pay order. The last three were signed between December 18 and December 23, and the Federal Register published them five to seven days later.",
  },
  {
    q: "When does 2027 pay start?",
    a: "With the first pay period that begins on or after January 1, 2027. For most agencies that is January 10.",
  },
  {
    q: "Do federal law enforcement officers get a raise in 2027?",
    a: "The president told OPM to raise their pay by 3.8% through special rates. OPM plans to start them on January 10, 2027, and will name the covered jobs when it posts the tables.",
  },
  { q: "How much will a GS-12 make in 2027?", a: plannedPay("12") },
];
