function quoteCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export function serializeCapabilitiesToCSV(rows: any[]): string {
  const headers = ["id", "name", "status", "description", "useCaseName", "followsName"];
  const lines: string[] = [headers.map(quoteCell).join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.id ?? "",
        r.name ?? "",
        r.status ?? "",
        r.description ?? "",
        r.useCase?.name ?? "",
        r.follows?.name ?? "",
      ]
        .map(quoteCell)
        .join(","),
    );
  }
  return lines.join("\r\n");
}

export function parseCSV(text: string): Record<string, string>[] {
  // Parse the full text character-by-character so that newlines inside quoted
  // fields (e.g. multi-line descriptions) are treated as part of the value,
  // not as row separators.
  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const records: string[][] = [];
  let fields: string[] = [];
  let current = "";
  let inQuote = false;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (inQuote) {
      if (ch === '"' && normalized[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuote = false;
      } else {
        current += ch; // newlines inside quotes become part of the value
      }
    } else {
      if (ch === '"') {
        inQuote = true;
      } else if (ch === ",") {
        fields.push(current);
        current = "";
      } else if (ch === "\n") {
        fields.push(current);
        current = "";
        records.push(fields);
        fields = [];
      } else {
        current += ch;
      }
    }
  }
  // Flush final field/record
  fields.push(current);
  if (fields.length > 1 || fields[0] !== "") records.push(fields);

  if (records.length < 2) return [];

  const headers = records[0];
  const result: Record<string, string>[] = [];
  for (let i = 1; i < records.length; i++) {
    const values = records[i];
    if (values.length === 1 && values[0] === "") continue; // skip blank trailing rows
    const row: Record<string, string> = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = values[j] ?? "";
    }
    result.push(row);
  }
  return result;
}

export function triggerCSVDownload(csvText: string, filename: string): void {
  const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
