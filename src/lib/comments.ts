/**
 * PocketBase-backed post comments, through the official SDK.
 *
 * Reads are anonymous: the collection's list/view rules expose only `approved = true` records, so moderation is
 * enforced by the API, not the app. Writes go through the server (the collection has no public create rule):
 * `createComment` signs in as the PB superuser and inserts with `approved: false`, and a human approves in the PB
 * admin UI, where the draft-review queue lives.
 */
import type PocketBase from "pocketbase";
import { PocketBaseConfigError, cachedFetch, pbClient } from "@/lib/pb";

const COMMENTS_REVALIDATE_SECONDS = 300;
const WRITE_TIMEOUT_MS = 15_000;

export interface CommentItem {
  id: string;
  author: string;
  body: string;
  created_at: string;
}

interface PbCommentRecord {
  id: string;
  author: string;
  body: string;
  created_at: string;
}

/** Approved comments for a post, oldest first. */
export async function getApprovedComments(slug: string, limit: number): Promise<CommentItem[]> {
  const pb = pbClient();
  const list = await pb.collection("comments").getList<PbCommentRecord>(1, limit, {
    filter: pb.filter("post_slug = {:slug}", { slug }),
    sort: "created_at",
    fields: "id,author,body,created_at",
    fetch: cachedFetch(COMMENTS_REVALIDATE_SECONDS, ["comments"]),
  });
  return list.items.map((r) => ({ id: r.id, author: r.author, body: r.body, created_at: r.created_at.replace(" ", "T") }));
}

// One signed-in client per server process; the SDK refreshes its token before it expires.
let writer: PocketBase | null = null;

async function superuser(): Promise<PocketBase> {
  if (writer?.authStore.isValid) return writer;
  const email = process.env.POCKETBASE_ADMIN_EMAIL;
  const password = process.env.POCKETBASE_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new PocketBaseConfigError("POCKETBASE_ADMIN_EMAIL / POCKETBASE_ADMIN_PASSWORD not set");
  }
  const pb = pbClient();
  await pb.collection("_superusers").authWithPassword(email, password, {
    autoRefreshThreshold: 30 * 60,
    signal: AbortSignal.timeout(WRITE_TIMEOUT_MS),
  });
  writer = pb;
  return pb;
}

export interface CreateCommentInput {
  post_slug: string;
  author: string;
  body: string;
}

/** Insert a comment as unapproved (moderation first). */
export async function createComment(input: CreateCommentInput): Promise<void> {
  const pb = await superuser();
  await pb.collection("comments").create(
    { post_slug: input.post_slug, author: input.author, body: input.body, approved: false, created_at: new Date().toISOString() },
    { signal: AbortSignal.timeout(WRITE_TIMEOUT_MS) }
  );
}
