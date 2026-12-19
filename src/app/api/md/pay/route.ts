import { markdownResponse, payIndexMarkdown } from "@/lib/markdown";

/** GET /api/md/pay: the GS pay page's Markdown, also at `/pay.md`. */
export function GET(): Response {
  return markdownResponse(payIndexMarkdown(), "/pay");
}
