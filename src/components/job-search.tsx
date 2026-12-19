"use client";

import { useRouter } from "next/navigation";
import { FilterCombobox, type ComboboxOption } from "@/components/filter-combobox";

export function JobSearch({ options }: { options: ComboboxOption[] }): React.JSX.Element {
  const router = useRouter();
  return (
    <div className="mx-auto mt-5 max-w-md">
      <FilterCombobox
        label="Jobs"
        options={options}
        value=""
        onChange={(slug) => router.push(`/jobs/${slug}`)}
        placeholder="Find your job: its pay, grades and agencies"
      />
    </div>
  );
}
