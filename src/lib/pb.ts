/**
 * PocketBase reads for the research posts (`/insights`), through the official SDK. The collection's list/view rules
 * expose only `status = "published"` records, so these reads are anonymous.
 *
 * Caching: the SDK's `fetch` option hands Next's `fetch` the `insights` tag, which the worker's post-insert
 * revalidate call invalidates, so publishes appear without a rebuild.
 */
import PocketBase, { ClientResponseError } from "pocketbase";

export interface PostListItem {
  slug: string;
  title: string;
  description: string | null;
  byline: string | null;
  published_at: string | null;
}

export interface PostDetail extends PostListItem {
  markdown: string;
}

interface PbPostRecord {
  slug: string;
  title: string;
  description: string;
  byline: string;
  published_at: string;
  markdown?: string;
}

const REVALIDATE_SECONDS = 86400;

/** A PocketBase setting the server needs is missing from the environment. */
export class PocketBaseConfigError extends Error {}

export function pbBase(): string {
  const url = process.env.POCKETBASE_URL;
  if (!url) {
    throw new PocketBaseConfigError("POCKETBASE_URL is not set");
  }
  return url.replace(/\/+$/, "");
}

/** A client for server-side reads: no auto-cancellation, since parallel renders send identical requests. */
export function pbClient(): PocketBase {
  const pb = new PocketBase(pbBase());
  pb.autoCancellation(false);
  return pb;
}

/** The SDK's `fetch` option: Next's fetch, cached for `revalidate` seconds under `tags`. */
export function cachedFetch(revalidate: number, tags: string[]): (url: RequestInfo | URL, config?: RequestInit) => Promise<Response> {
  return (url, config) => fetch(url, { ...config, next: { revalidate, tags } });
}

/** PB returns "" for empty text/date fields; normalize to null. Dates come as "2026-07-05 07:42:40.925Z": the space
 *  becomes a T so `new Date()` parses them the same everywhere. */
function orNull(value: string): string | null {
  return value === "" ? null : value;
}

function isoOrNull(value: string): string | null {
  return value === "" ? null : value.replace(" ", "T");
}

function toListItem(r: PbPostRecord): PostListItem {
  return {
    slug: r.slug,
    title: r.title,
    description: orNull(r.description),
    byline: orNull(r.byline),
    published_at: isoOrNull(r.published_at),
  };
}

/** Published posts, newest first (list page, sitemap, RSS). */
export async function getPublishedPosts(limit: number): Promise<PostListItem[]> {
  const list = await pbClient()
    .collection("posts")
    .getList<PbPostRecord>(1, limit, {
      filter: 'status = "published"',
      sort: "-published_at",
      fields: "slug,title,description,byline,published_at",
      fetch: cachedFetch(REVALIDATE_SECONDS, ["insights"]),
    });
  return list.items.map(toListItem);
}

/** A single published post with its markdown, or null. */
export async function getPublishedPost(slug: string): Promise<PostDetail | null> {
  const pb = pbClient();
  try {
    const record = await pb
      .collection("posts")
      .getFirstListItem<PbPostRecord>(pb.filter('slug = {:slug} && status = "published"', { slug }), {
        fetch: cachedFetch(REVALIDATE_SECONDS, ["insights"]),
      });
    return typeof record.markdown === "string" ? { ...toListItem(record), markdown: record.markdown } : null;
  } catch (err) {
    if (err instanceof ClientResponseError && err.status === 404) return null;
    throw err;
  }
}
