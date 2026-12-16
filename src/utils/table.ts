import { NS } from "@ns";
import asciiTable from "@/vendor/ascii-table3";

type TableRow = Record<string, unknown>;
type TableOptions = { title?: string; terminal?: boolean; transpose?: boolean };

const formatCell = (v: unknown) => (v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v));

const isObj = (v: unknown): v is TableRow => v !== null && typeof v === "object" && !Array.isArray(v);

export default function table(
  ns: NS,
  data: TableRow[] | Record<string, TableRow> | TableRow,
  options?: string | TableOptions,
  terminalArg = true,
) {
  const {
    title,
    terminal = terminalArg,
    transpose,
  }: TableOptions = typeof options === "string" || !options ? { title: options } : options;

  const isNestedMap = isObj(data) && Object.values(data).length > 0 && Object.values(data).every(isObj);
  const isSingle = isObj(data) && !isNestedMap;

  const rows = (
    Array.isArray(data)
      ? data
      : isNestedMap
      ? Object.entries(data).map(([key, val]) => ({ key, ...(val as object) }))
      : isSingle
      ? [data]
      : []
  ).filter(isObj);

  const headers = [...new Set(rows.flatMap(Object.keys))];
  if (!rows.length || !headers.length) {
    const msg = title ? `[${title}] (no data)` : "(no data)";
    return terminal ? ns.tprint(msg) : ns.print(msg);
  }

  const shouldTranspose = transpose ?? isSingle;
  const cols = shouldTranspose ? (rows.length === 1 ? [] : ["Key", ...rows.map((_, i) => `#${i + 1}`)]) : headers;
  const matrix = shouldTranspose
    ? headers.map((h) => [h, ...rows.map((r) => formatCell(r[h]))])
    : rows.map((r) => headers.map((h) => formatCell(r[h])));

  const tbl = new asciiTable.AsciiTable3(title).addRowMatrix(matrix);
  if (cols.length) {
    tbl.setHeading(...cols);
  }

  matrix[0].forEach((_, i) => tbl.setAlign(i + 1, asciiTable.AlignmentEnum.LEFT));

  const out = tbl.toString();
  terminal ? ns.tprint("\n" + out) : ns.print(out);
}
