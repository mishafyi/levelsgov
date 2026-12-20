import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { STORIES } from "@/lib/stories";

export const metadata: Metadata = {
  title: "Federal workforce data stories",
  description: "What OPM's numbers say about federal hiring, departures, layoffs and pay, rewritten each time OPM publishes new data.",
  alternates: { canonical: "/stories", types: { "text/markdown": "/stories.md" } },
};

const MORE = [
  { href: "/pay/federal-vs-private", title: "Federal vs private pay, job by job", description: "Each federal job's median pay beside the private sector's, from BLS." },
  { href: "/ai-exposure", title: "AI exposure of every federal job", description: "How much of each occupation's work AI could do, with Anthropic's Economic Index." },
];

export default function StoriesPage(): React.JSX.Element {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Federal workforce data stories</h1>
      <p className="mt-3 max-w-3xl text-muted-foreground">
        What OPM&apos;s numbers say about federal hiring, departures, layoffs and pay. Each story is rewritten from the
        data when OPM publishes a new month.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {[...STORIES.map((s) => ({ href: `/stories/${s.slug}`, title: s.title, description: s.description })), ...MORE].map((s) => (
          <Link key={s.href} href={s.href} className="block rounded-xl transition-colors hover:bg-accent/50">
            <Card className="h-full">
              <CardHeader>
                <CardTitle className="text-lg">{s.title}</CardTitle>
                <CardDescription>{s.description}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
