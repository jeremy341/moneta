type Cell = string | number | boolean | null | undefined;

/** Text that a spreadsheet would run as a formula gets a leading quote mark. */
function cell(value: Cell) {
  if (value === null || value === undefined) return "";
  const text = typeof value === "string" && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function csvResponse(name: string, header: string[], rows: Cell[][]) {
  const body = [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${name}"`,
    },
  });
}
