"use server";

import { headers } from "next/headers";
import { ClientResponseError } from "pocketbase";
import { RateLimiterMemory, RateLimiterRes } from "rate-limiter-flexible";
import { createComment } from "@/lib/comments";
import { getPublishedPost } from "@/lib/pb";

export interface CommentState {
  status: "idle" | "pending" | "error";
  error: string | null;
}

const MAX_AUTHOR = 80;
const MAX_BODY = 2000;
const MIN_BODY = 3;

// 5 comments per IP per 10 minutes, counted in this server process.
const limiter = new RateLimiterMemory({ points: 5, duration: 10 * 60 });

function failed(error: string): CommentState {
  return { status: "error", error };
}

/** Saves a comment for moderation. Bound to the post's slug; the form supplies author, body and the honeypot. */
export async function postComment(slug: string, _previous: CommentState, form: FormData): Promise<CommentState> {
  // Honeypot filled in: answer as if saved, so bots learn nothing.
  if (form.get("website")) return { status: "pending", error: null };
  const author = String(form.get("author") ?? "").trim();
  const body = String(form.get("body") ?? "").trim();
  if (author.length < 1 || author.length > MAX_AUTHOR) return failed(`Name must be 1-${MAX_AUTHOR} characters`);
  if (body.length < MIN_BODY || body.length > MAX_BODY) return failed(`Comment must be ${MIN_BODY}-${MAX_BODY} characters`);

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  try {
    await limiter.consume(ip);
  } catch (rejected) {
    if (rejected instanceof RateLimiterRes) return failed("Too many comments — try again later");
    throw rejected;
  }

  if (!(await getPublishedPost(slug))) return failed("Post not found");
  try {
    await createComment({ post_slug: slug, author, body });
  } catch (err) {
    if (!(err instanceof ClientResponseError)) throw err;
    console.error("PocketBase comment insert failed", { slug, status: err.status, url: err.url, response: err.response });
    return failed("Your comment couldn't be saved. Please try again later.");
  }
  return { status: "pending", error: null };
}
