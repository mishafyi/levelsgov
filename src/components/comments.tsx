"use client";

import { useActionState } from "react";
import type { CommentItem } from "@/lib/comments";
import { postComment } from "@/app/(site)/insights/[slug]/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface CommentsProps {
  slug: string;
  initial: CommentItem[];
}

function formatCommentDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function Comments({ slug, initial }: CommentsProps): React.JSX.Element {
  const [state, formAction, sending] = useActionState(postComment.bind(null, slug), { status: "idle", error: null });
  return (
    <section className="mt-12 border-t border-border pt-8" aria-label="Comments">
      <h2 className="text-lg font-semibold tracking-tight">
        Comments{initial.length > 0 ? ` (${initial.length})` : ""}
      </h2>

      {initial.length > 0 && (
        <ul className="mt-6 flex flex-col gap-5">
          {initial.map((c) => (
            <li key={c.id} className="rounded-lg border border-border p-4">
              <p className="text-sm font-medium">
                {c.author}
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  {formatCommentDate(c.created_at)}
                </span>
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground/90">
                {c.body}
              </p>
            </li>
          ))}
        </ul>
      )}

      {state.status === "pending" ? (
        <p className="mt-6 rounded-md border border-border bg-accent/40 px-4 py-3 text-sm">
          Thanks — your comment is awaiting moderation.
        </p>
      ) : (
        <form action={formAction} className="mt-6 flex flex-col gap-3">
          <Input
            name="author"
            placeholder="Your name"
            maxLength={80}
            required
            aria-label="Your name"
          />
          {/* Honeypot: hidden from humans, tempting to bots */}
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            className="hidden"
            aria-hidden="true"
          />
          <textarea
            name="body"
            placeholder="Add a comment — it will appear after moderation"
            maxLength={2000}
            minLength={3}
            required
            rows={4}
            aria-label="Your comment"
            className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none transition-[color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
          {state.status === "error" && state.error && <p className="text-sm text-destructive">{state.error}</p>}
          <div>
            <Button type="submit" disabled={sending}>
              {sending ? "Posting…" : "Post comment"}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
