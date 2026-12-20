"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

const links = [
  { href: "/jobs", label: "Jobs" },
  { href: "/pay", label: "Pay" },
  { href: "/stories", label: "Stories" },
  { href: "/agencies", label: "Agencies" },
  { href: "/states", label: "States" },
  { href: "/employment", label: "Employment" },
  { href: "/accessions", label: "New Hires" },
  { href: "/separations", label: "Departures" },
  { href: "/org-chart", label: "Org Chart" },
  { href: "/ai-exposure", label: "AI Exposure" },
  { href: "/insights", label: "Research" },
];

export function Nav() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="text-lg font-bold tracking-tight text-foreground"
        >
          🏛️ LevelsGov
        </Link>

        {/* Desktop nav */}
        <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
          {links.map((link) => {
            const isActive = pathname === link.href || pathname.startsWith(link.href + "/");
            return (
              <Button
                key={link.href}
                variant="ghost"
                asChild
                className={isActive ? "bg-accent text-accent-foreground" : ""}
              >
                <Link href={link.href} {...(isActive ? { "aria-current": "page" as const } : {})}>
                  {link.label}
                </Link>
              </Button>
            );
          })}
        </nav>

        {/* Mobile hamburger */}
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </Button>

        {/* Mobile sheet */}
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="w-64">
            <SheetHeader>
              <SheetTitle>
                <Link
                  href="/"
                  onClick={() => setMobileOpen(false)}
                  className="text-lg font-bold tracking-tight"
                >
                  LevelsGov
                </Link>
              </SheetTitle>
            </SheetHeader>
            <nav aria-label="Main navigation" className="flex flex-col gap-1 px-4">
              {links.map((link) => {
                const isActive = pathname === link.href || pathname.startsWith(link.href + "/");
                return (
                  <Button
                    key={link.href}
                    variant="ghost"
                    asChild
                    className={`justify-start ${isActive ? "bg-accent text-accent-foreground" : ""}`}
                    onClick={() => setMobileOpen(false)}
                  >
                    <Link href={link.href} {...(isActive ? { "aria-current": "page" as const } : {})}>
                      {link.label}
                    </Link>
                  </Button>
                );
              })}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
