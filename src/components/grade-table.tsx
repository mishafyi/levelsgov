import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatPay } from "@/lib/format";
import { locality } from "@/lib/grade-text";
import { GRADES } from "@/lib/gs-pay";

/** Every GS grade's pay range, step 1 to step 10, linked to the grade's page. */
export function GradeTable(): React.JSX.Element {
  const rest = locality("RUS");
  const dc = locality("DCB");
  return (
    <Table className="mt-2">
      <TableHeader>
        <TableRow>
          <TableHead>Grade</TableHead>
          <TableHead className="text-right">Rest of U.S.</TableHead>
          <TableHead className="text-right">Washington, DC</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {GRADES.map((g) => (
          <TableRow key={g}>
            <TableCell>
              <Link href={`/pay/gs-${g}`} className="font-medium hover:underline">
                GS-{g}
              </Link>
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {formatPay(rest.rates[g][0])}–{formatPay(rest.rates[g][9])}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {formatPay(dc.rates[g][0])}–{formatPay(dc.rates[g][9])}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
