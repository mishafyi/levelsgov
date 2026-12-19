"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { OccupationData } from "@/components/ai-exposure-treemap";
import { titleCase } from "@/lib/format";

type SortKey = "employees" | "exposure" | "claude_usage" | "robot_exposure";

// Employees hides on phones: the default sort already orders the rows by it.
const COLUMNS: { key: SortKey; label: string; className: string }[] = [
  { key: "employees", label: "Employees", className: "hidden sm:table-cell" },
  { key: "exposure", label: "AI score", className: "" },
  { key: "claude_usage", label: "Claude use", className: "" },
  { key: "robot_exposure", label: "Robots", className: "" },
];

const FIRST_ROWS = 100;

function sortedBy(data: OccupationData[], key: SortKey): OccupationData[] {
  return [...data].sort((a, b) => (b[key] ?? -1) - (a[key] ?? -1));
}

export function ExposureTable({ data }: { data: OccupationData[] }): React.JSX.Element {
  const [sortKey, setSortKey] = useState<SortKey>("employees");
  const [showAll, setShowAll] = useState(false);
  const rows = sortedBy(data, sortKey);
  const shown = showAll ? rows : rows.slice(0, FIRST_ROWS);

  return (
    <section className="mx-auto max-w-5xl px-4 py-10">
      <h2 className="text-2xl font-semibold tracking-tight">Every federal occupation, ranked</h2>
      <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
        <strong>AI score</strong>: how much AI can reshape the work, 0 to 10.{" "}
        <strong>Claude use</strong>: the share of the occupation&apos;s tasks that LLMs could speed up and that
        people already use Claude for at work, from Anthropic&apos;s observed exposure.{" "}
        <strong>Robots</strong>: how much of the work robots can already do, 0 to 3, from Anthropic&apos;s robot
        exposure index. Tap a column to sort; an occupation opens its employees.
      </p>
      <Table className="mt-6">
        <TableHeader>
          <TableRow>
            <TableHead>Occupation</TableHead>
            {COLUMNS.map((c) => (
              <TableHead
                key={c.key}
                className={`text-right ${c.className}`}
                aria-sort={sortKey === c.key ? "descending" : "none"}
              >
                <button
                  type="button"
                  onClick={() => setSortKey(c.key)}
                  className="inline-flex items-center gap-1 font-medium hover:text-foreground"
                >
                  {c.label}
                  {sortKey === c.key && <ArrowDown className="size-3" aria-hidden />}
                </button>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {shown.map((d) => (
            <TableRow key={d.series_code}>
              <TableCell className="min-w-[8rem] whitespace-normal sm:min-w-[12rem]">
                <Link
                  href={`/employment?occupational_series_code=${encodeURIComponent(d.series_code)}`}
                  className="font-medium hover:underline"
                >
                  {titleCase(d.title)}
                </Link>
                <div className="text-xs text-muted-foreground">Series {d.series_code}</div>
              </TableCell>
              <TableCell className="hidden text-right tabular-nums sm:table-cell">
                {d.employees.toLocaleString()}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {d.exposure != null ? `${d.exposure}/10` : "—"}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {d.claude_usage != null ? `${Math.round(d.claude_usage * 100)}%` : "—"}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {d.robot_exposure != null ? d.robot_exposure.toFixed(2) : "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!showAll && rows.length > FIRST_ROWS && (
        <Button variant="outline" className="mt-4" onClick={() => setShowAll(true)}>
          Show all {rows.length} occupations
        </Button>
      )}
    </section>
  );
}
