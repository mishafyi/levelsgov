import Papa from "papaparse";
import { getProfile, isProfileKind, type Breakdown } from "@/lib/profiles";

function rows(section: string, items: Breakdown[]): (string | number)[][] {
  return items.map((b) => [section, b.code, b.name, b.employees, b.medianPay ?? ""]);
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ kind: string; code: string }> }
): Promise<Response> {
  const { kind, code } = await params;
  if (!isProfileKind(kind)) return new Response("Not found", { status: 404 });
  const p = await getProfile(kind, code);
  if (!p) return new Response("Not found", { status: 404 });
  const csv = Papa.unparse({
    fields: ["section", "code", "name", "employees", "median_pay"],
    data: [
      ["total", p.code, p.name, p.employees, p.medianPay ?? ""],
      ...rows("gs_grade", p.byGrade),
      ...rows("occupation", p.topJobs),
      ...rows("agency", p.topAgencies),
      ...rows("state", p.topStates),
    ],
  });
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="levelsgov-${kind}-${p.slug}.csv"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
