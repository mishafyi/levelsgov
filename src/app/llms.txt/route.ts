import { SITE } from "@/lib/markdown";
import { INDEX_COPY } from "@/lib/profile-text";
import { PROFILE_KINDS, getProfileList } from "@/lib/profiles";
import { titleCase } from "@/lib/format";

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
