"use client";

import { BarList, type BarListItem } from "@/components/ballmac/bar-list";

// Server pages can't pass BarList a format function, so each kind of value gets its own wrapper.
const count = new Intl.NumberFormat("en-US");
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export function EmployeeBarList({ title, items, limit }: { title: string; items: BarListItem[]; limit: number }): React.JSX.Element {
  return <BarList title={title} items={items} limit={limit} format={(v) => count.format(v)} />;
}

/** Counts in the order given (a ranking already made, such as by share of staff). */
export function RankedCountBarList({ title, items }: { title: string; items: BarListItem[] }): React.JSX.Element {
  return <BarList title={title} items={items} sort={false} format={(v) => count.format(v)} />;
}

export function PayBarList({ title, items }: { title: string; items: BarListItem[] }): React.JSX.Element {
  return <BarList title={title} items={items} sort={false} format={(v) => usd.format(v)} />;
}
