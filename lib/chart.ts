export type Row = { label: string; value: number };
export type Parsed = { rows: Row[]; errors: string[]; format: string };

function num(s: string): number | null {
  const cleaned = s.trim().replace(/[$€£¥,]/g, "").replace(/%$/, "");
  if (cleaned === "") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** Split one CSV line respecting double quotes. */
export function splitCsvLine(line: string, delim: string): string[] {
  const out: string[] = []; let cur = ""; let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQ) {
      if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
      else cur += c;
    } else if (c === '"') inQ = true;
    else if (c === delim) { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

export function parseData(input: string): Parsed {
  const text = input.trim();
  if (!text) return { rows: [], errors: [], format: "empty" };
  // JSON: array of objects, array of [label,value], or object map
  if (text.startsWith("[") || text.startsWith("{")) {
    try {
      const data = JSON.parse(text);
      const rows: Row[] = [];
      if (Array.isArray(data)) {
        for (const item of data) {
          if (Array.isArray(item) && item.length >= 2) {
            const v = typeof item[1] === "number" ? item[1] : num(String(item[1]));
            if (v !== null) rows.push({ label: String(item[0]), value: v });
          } else if (item && typeof item === "object") {
            const entries = Object.entries(item as Record<string, unknown>);
            const labelEntry = entries.find(([, v]) => typeof v === "string") ?? entries[0];
            const valueEntry = entries.find(([k, v]) => k !== labelEntry?.[0] && (typeof v === "number" || num(String(v)) !== null));
            if (labelEntry && valueEntry) {
              const v = typeof valueEntry[1] === "number" ? valueEntry[1] : num(String(valueEntry[1]));
              if (v !== null) rows.push({ label: String(labelEntry[1]), value: v });
            }
          } else if (typeof item === "number") rows.push({ label: `#${rows.length + 1}`, value: item });
        }
      } else if (data && typeof data === "object") {
        for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
          const n = typeof v === "number" ? v : num(String(v));
          if (n !== null) rows.push({ label: k, value: n });
        }
      }
      return rows.length
        ? { rows, errors: [], format: "JSON" }
        : { rows: [], errors: ["JSON parsed, but no label + number pairs were found."], format: "JSON" };
    } catch {
      return { rows: [], errors: ["That looks like JSON but could not be parsed — check brackets and commas."], format: "JSON" };
    }
  }
  // CSV / TSV / semicolon / "Label: 42" lines
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const delim = lines[0]?.includes("\t") ? "\t" : lines[0]?.includes(";") ? ";" : ",";
  const rows: Row[] = []; const errors: string[] = [];
  lines.forEach((line, idx) => {
    let label = ""; let value: number | null = null;
    const colon = line.match(/^(.*?):\s*(-?[\d,]*\.?\d+%?)$/);
    if (colon && !colon[1].includes(",")) { label = colon[1].trim(); value = num(colon[2]); }
    else if (line.includes(delim) && delim !== "," || line.includes(",")) {
      const parts = splitCsvLine(line, delim);
      // value = last numeric cell, label = first non-numeric cell
      for (let i = parts.length - 1; i >= 0; i--) { const n = num(parts[i]); if (n !== null) { value = n; break; } }
      label = parts.find((p) => num(p) === null && p !== "") ?? parts[0] ?? "";
    }
    if (value === null) {
      const m = line.match(/^(.*?)[\s:=\-]+(-?[\d,]*\.?\d+%?)$/);
      if (m) { label = m[1].trim(); value = num(m[2]); }
    }
    if (value === null) {
      // header row is fine to skip silently
      if (idx === 0 && /[a-zA-Z]/.test(line)) return;
      errors.push(`Line ${idx + 1}: could not find a number in “${line.slice(0, 40)}”`);
      return;
    }
    rows.push({ label: label || `#${rows.length + 1}`, value });
  });
  return { rows, errors, format: delim === "\t" ? "TSV" : delim === ";" ? "CSV (;)" : "CSV / text" };
}

export type Stats = { count: number; total: number; average: number; median: number; min: Row; max: Row; range: number; growthPct: number | null };
export function computeStats(rows: Row[]): Stats | null {
  if (!rows.length) return null;
  const values = rows.map((r) => r.value);
  const total = values.reduce((a, b) => a + b, 0);
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  const min = rows.reduce((a, b) => (b.value < a.value ? b : a));
  const max = rows.reduce((a, b) => (b.value > a.value ? b : a));
  const first = rows[0].value, last = rows[rows.length - 1].value;
  return {
    count: rows.length, total, average: total / rows.length, median, min, max,
    range: max.value - min.value,
    growthPct: rows.length > 1 && first !== 0 ? ((last - first) / Math.abs(first)) * 100 : null,
  };
}

export function aggregate(rows: Row[]): Row[] {
  const map = new Map<string, number>();
  for (const r of rows) map.set(r.label, (map.get(r.label) ?? 0) + r.value);
  return [...map.entries()].map(([label, value]) => ({ label, value }));
}

export function fmt(n: number): string {
  if (Math.abs(n) >= 1_000_000) return (n / 1_000_000).toFixed(2).replace(/\.?0+$/, "") + "M";
  if (Math.abs(n) >= 10_000) return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "k";
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export const PALETTES: Record<string, string[]> = {
  Indigo: ["#4f46e5", "#06b6d4", "#f59e0b", "#ec4899", "#22c55e", "#8b5cf6", "#ef4444", "#14b8a6", "#f97316", "#64748b"],
  Sunset: ["#f97316", "#ef4444", "#ec4899", "#f59e0b", "#a855f7", "#fb7185", "#fbbf24", "#e11d48", "#c026d3", "#78716c"],
  Ocean: ["#0284c7", "#06b6d4", "#14b8a6", "#2563eb", "#22c55e", "#0ea5e9", "#2dd4bf", "#38bdf8", "#6366f1", "#64748b"],
  Forest: ["#16a34a", "#65a30d", "#0d9488", "#ca8a04", "#15803d", "#84cc16", "#059669", "#a16207", "#4d7c0f", "#57534e"],
};

export const SAMPLES: Record<string, string> = {
  "Monthly revenue": "Month,Revenue\nJan,12400\nFeb,15800\nMar,14200\nApr,18900\nMay,22400\nJun,26100\nJul,23800\nAug,29500",
  "Website traffic": "Source,Visitors\nOrganic Search,4820\nDirect,2310\nSocial Media,1965\nReferral,840\nEmail,615\nPaid Ads,1275",
  "JSON example": '[\n  {"city": "Karachi", "sales": 920},\n  {"city": "Lahore", "sales": 780},\n  {"city": "Islamabad", "sales": 640},\n  {"city": "Multan", "sales": 310},\n  {"city": "Faisalabad", "sales": 420}\n]',
  "Plain text": "Rent: 45000\nGroceries: 32000\nTransport: 12500\nUtilities: 9800\nDining out: 7600\nSubscriptions: 2400",
};
