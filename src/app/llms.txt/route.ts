import { SITE } from "@/lib/markdown";
import { STORIES } from "@/lib/stories";
import { INDEX_COPY } from "@/lib/profile-text";
import { PROFILE_KINDS, getProfileList } from "@/lib/profiles";
import { titleCase } from "@/lib/format";
import { PAY_2027 } from "@/lib/pay-2027";

export const revalidate = 86400;

/** GET /llms.txt: what the site is and every page's Markdown version (https://llmstxt.org). */
export async function GET(): Promise<Response> {
  const lists = await Promise.all(PROFILE_KINDS.map((k) => getProfileList(k)));
  const lines = [
    "# LevelsGov",
    "",
    "> U.S. federal pay, headcount, hires, departures and AI exposure for 2M+ federal employees, from OPM's Federal Workforce Data. Like levels.fyi, for the U.S. government.",
    "",
    "Every page below has a Markdown version at its URL plus `.md`; the page URL also answers Markdown to `Accept: text/markdown`. Each job, agency and state page has a CSV at the link on its Markdown.",
    "",
    "## Overviews",
    "",
    `- [AI exposure of federal occupations](${SITE}/ai-exposure.md): every occupation's AI score, the share of its tasks people already use Claude for (Anthropic Economic Index), and robot exposure`,
    ...PROFILE_KINDS.map((k) => `- [${INDEX_COPY[k].title}](${SITE}/${k}.md): ${INDEX_COPY[k].description}`),
    `- [Federal vs private pay, job by job](${SITE}/pay/federal-vs-private.md): each federal job's median pay beside BLS's private-sector median for the matching occupation`,
    ...STORIES.map((s) => `- [${s.title}](${SITE}/stories/${s.slug}.md): ${s.description}`),
    `- [2026 GS pay by grade, step and locality](${SITE}/pay.md): every grade's official pay in all 58 locality areas, beside what people at that grade are actually paid; GS-1 to GS-15 at ${SITE}/pay/gs-1.md to ${SITE}/pay/gs-15.md`,
    `- [2027 GS pay and the federal pay raise](${SITE}/pay/2027.md): ${PAY_2027.description}`,
    "",
    ...PROFILE_KINDS.flatMap((k, i) => [
      `## ${k === "jobs" ? "Jobs" : k === "agencies" ? "Agencies" : "States"}`,
      "",
      ...lists[i].map((item) => `- [${titleCase(item.name)}${k === "jobs" ? ` (${item.code})` : ""}](${SITE}/${k}/${item.slug}.md)`),
      "",
    ]),
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
