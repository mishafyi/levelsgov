"use client";

import { useState } from "react";
import Link from "next/link";
import { FilterCombobox } from "@/components/filter-combobox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatPay } from "@/lib/format";
import { GRADES, GS, hourly } from "@/lib/gs-pay";

const STEPS = Array.from({ length: 10 }, (_, i) => String(i + 1));
const LOCALITY_OPTIONS = GS.localities.map((l) => ({ value: l.code, label: l.name }));

/** Pay for a grade, step and area at the current rates; `period` names the year they're shown for. */
export function GsCalculator({ period }: { period: string }): React.JSX.Element {
  const [locality, setLocality] = useState("RUS");
  const [grade, setGrade] = useState("12");
  const [step, setStep] = useState("1");
  const area = GS.localities.find((l) => l.code === locality) ?? GS.localities[0];
  const annual = area.rates[grade][Number(step) - 1];
  const base = GS.base[grade][Number(step) - 1];

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="grid content-start gap-3">
        <label className="grid gap-1.5 text-sm font-medium">
          Locality pay area
          {/* The combobox toggles off when its value is picked again; keep the area instead. */}
          <FilterCombobox label="Areas" options={LOCALITY_OPTIONS} value={locality} onChange={(v) => v && setLocality(v)} placeholder="Pick an area" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1.5 text-sm font-medium">
            Grade
            <Select value={grade} onValueChange={setGrade}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GRADES.map((g) => (
                  <SelectItem key={g} value={g}>
                    GS-{g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Step
            <Select value={step} onValueChange={setStep}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STEPS.map((s) => (
                  <SelectItem key={s} value={s}>
                    Step {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        </div>
      </div>
      <Card className="gap-2">
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">
            GS-{grade}, step {step}, {area.name}, {period}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-1">
          <div className="text-4xl font-bold tabular-nums">{formatPay(annual)}</div>
          <div className="text-sm text-muted-foreground tabular-nums">
            {formatPay(Math.round(annual / 26))} every two weeks · ${hourly(annual).toFixed(2)} an hour
          </div>
          <div className="text-sm text-muted-foreground tabular-nums">
            Base {formatPay(base)} plus {area.localityPct}% locality pay
          </div>
          <Link href={`/pay/gs-${grade}`} className="mt-2 text-sm underline">
            GS-{grade} pay in every area, and what people at GS-{grade} are paid
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
