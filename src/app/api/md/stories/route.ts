import { markdownResponse, storiesIndexMarkdown } from "@/lib/markdown";

/** GET /api/md/stories: the stories index as Markdown, also at `/stories.md`. */
export function GET(): Response {
  return markdownResponse(storiesIndexMarkdown(), "/stories");
}
