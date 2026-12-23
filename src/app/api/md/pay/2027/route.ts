import { markdownResponse, pay2027Markdown } from "@/lib/markdown";
import { payOrder } from "@/lib/pay-2027";

export const revalidate = 3600;

/** GET /api/md/pay/2027: the 2027 pay page's Markdown, also at `/pay/2027.md`. */
export async function GET(): Promise<Response> {
  return markdownResponse(pay2027Markdown(await payOrder(), new Date()), "/pay/2027");
}
