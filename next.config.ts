import type { NextConfig } from "next";

// Each page's Markdown at its URL plus `.md`, per page family (never a catch-all), before the page routes so
// `/jobs/[slug]` doesn't take `x.md` as a slug; the page URL answers the same Markdown to `Accept: text/markdown`.
const MARKDOWN_REWRITES = [
  { source: "/:kind(jobs|agencies|states)/:slug([^/.]+)\\.md", destination: "/api/md/:kind/:slug" },
  { source: "/:kind(jobs|agencies|states)\\.md", destination: "/api/md/:kind" },
  { source: "/ai-exposure\\.md", destination: "/api/md/ai-exposure" },
  { source: "/pay\\.md", destination: "/api/md/pay" },
  { source: "/pay/:grade(gs-\\d{1,2})\\.md", destination: "/api/md/pay/:grade" },
  { source: "/pay/2027\\.md", destination: "/api/md/pay/2027" },
  { source: "/pay/federal-vs-private\\.md", destination: "/api/md/pay/federal-vs-private" },
  { source: "/stories/:slug([^/.]+)\\.md", destination: "/api/md/stories/:slug" },
  { source: "/stories\\.md", destination: "/api/md/stories" },
];
const ACCEPTS_MARKDOWN = { type: "header" as const, key: "accept", value: "(.*)text/markdown(.*)" };

const nextConfig: NextConfig = {
  output: "standalone",
  async rewrites() {
    return {
      beforeFiles: [
        ...MARKDOWN_REWRITES,
        ...MARKDOWN_REWRITES.map((r) => ({
          source: r.source.slice(0, -"\\.md".length),
          destination: r.destination,
          has: [ACCEPTS_MARKDOWN],
        })),
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "levelsgov.fyi" }],
        destination: "https://levelsgov.com/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
