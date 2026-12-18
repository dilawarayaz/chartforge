"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { parseData, computeStats, aggregate, fmt, PALETTES, SAMPLES, type Row } from "../lib/chart";

type ChartType = "bar" | "line" | "area" | "pie" | "donut";
const W = 880, H = 460, PAD = { l: 64, r: 24, t: 36, b: 64 };

export default function Home() {
  const [input, setInput] = useState(SAMPLES["Monthly revenue"]);
  const [title, setTitle] = useState("Monthly revenue");
  const [type, setType] = useState<ChartType>("bar");
  const [paletteName, setPaletteName] = useState("Indigo");
  const [sort, setSort] = useState<"none" | "desc" | "asc">("none");
  const [doAggregate, setDoAggregate] = useState(false);
  const [showValues, setShowValues] = useState(true);
  const [dark, setDark] = useState(false);
  const [copied, setCopied] = useState("");
  const svgRef = useRef<SVGSVGElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("chartforge-input");
      if (saved) setInput(saved);
    } catch {}
  }, []);
  useEffect(() => { try { localStorage.setItem("chartforge-input", input); } catch {} }, [input]);

  const parsed = useMemo(() => parseData(input), [input]);
  const rows: Row[] = useMemo(() => {
    let r = doAggregate ? aggregate(parsed.rows) : [...parsed.rows];
    if (sort === "desc") r.sort((a, b) => b.value - a.value);
    if (sort === "asc") r.sort((a, b) => a.value - b.value);
    return r.slice(0, 60);
  }, [parsed, sort, doAggregate]);
  const stats = useMemo(() => computeStats(rows), [rows]);
  const colors = PALETTES[paletteName];
  const color = (i: number) => colors[i % colors.length];

  const maxV = Math.max(0, ...rows.map((r) => r.value));
  const minV = Math.min(0, ...rows.map((r) => r.value));
  const span = maxV - minV || 1;
  const plotW = W - PAD.l - PAD.r, plotH = H - PAD.t - PAD.b;
  const y = (v: number) => PAD.t + plotH - ((v - minV) / span) * plotH;
  const xStep = rows.length ? plotW / rows.length : plotW;
  const xCenter = (i: number) => PAD.l + xStep * i + xStep / 2;
  const ticks = Array.from({ length: 5 }, (_, i) => minV + (span * i) / 4);
  const totalPositive = rows.reduce((a, r) => a + Math.max(0, r.value), 0);

  function pieSlices(inner: number) {
    const cx = W / 2, cy = H / 2 + 10, R = 165;
    let angle = -Math.PI / 2;
    return rows.map((r, i) => {
      const frac = totalPositive ? Math.max(0, r.value) / totalPositive : 0;
      const a0 = angle, a1 = angle + frac * Math.PI * 2; angle = a1;
      const large = a1 - a0 > Math.PI ? 1 : 0;
      const p = (a: number, rad: number) => `${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`;
      const d = inner
        ? `M ${p(a0, R)} A ${R},${R} 0 ${large} 1 ${p(a1, R)} L ${p(a1, inner)} A ${inner},${inner} 0 ${large} 0 ${p(a0, inner)} Z`
        : `M ${cx},${cy} L ${p(a0, R)} A ${R},${R} 0 ${large} 1 ${p(a1, R)} Z`;
      const mid = (a0 + a1) / 2;
      return { d, i, frac, lx: cx + (R + 26) * Math.cos(mid), ly: cy + (R + 26) * Math.sin(mid), anchor: Math.cos(mid) >= 0 ? "start" as const : "end" as const };
    });
  }

  const linePoints = rows.map((r, i) => `${xCenter(i)},${y(r.value)}`).join(" ");
  const areaPath = rows.length ? `M ${xCenter(0)},${y(0)} L ${rows.map((r, i) => `${xCenter(i)},${y(r.value)}`).join(" L ")} L ${xCenter(rows.length - 1)},${y(0)} Z` : "";

  function download(name: string, blob: Blob) {
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
  }
  function exportSvg() {
    if (!svgRef.current) return;
    download("chartforge.svg", new Blob([new XMLSerializer().serializeToString(svgRef.current)], { type: "image/svg+xml" }));
  }
  function exportPng() {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas"); canvas.width = W * 2; canvas.height = H * 2;
      const ctx = canvas.getContext("2d"); if (!ctx) return;
      ctx.fillStyle = dark ? "#0f172a" : "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((b) => b && download("chartforge.png", b), "image/png");
    };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
  }
  async function copySummary() {
    if (!stats) return;
    const text = `${title}\n` + rows.map((r) => `${r.label}: ${fmt(r.value)}`).join("\n") +
      `\nTotal: ${fmt(stats.total)} · Average: ${fmt(stats.average)} · Max: ${stats.max.label} (${fmt(stats.max.value)})`;
    await navigator.clipboard.writeText(text); setCopied("Summary copied ✓"); setTimeout(() => setCopied(""), 2000);
  }
  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return;
    f.text().then((t) => { setInput(t); setTitle(f.name.replace(/\.[^.]+$/, "")); });
  }

  const ink = dark ? "#e2e8f0" : "#1e293b";
  const grid = dark ? "#334155" : "#e2e8f0";
  const btn = "rounded-lg px-3 py-1.5 text-sm font-medium transition";
  const chip = (active: boolean) => `${btn} ${active ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <header className="mb-6 text-center">
        <h1 className="text-4xl font-extrabold tracking-tight">📊 ChartForge</h1>
        <p className="mt-2 text-slate-600">Paste CSV, JSON or plain numbers — get a beautiful chart, instant stats, and PNG/SVG export. Free, no sign-up, your data never leaves your browser.</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
          <div>
            <label className="mb-1 block text-sm font-semibold">Chart title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none" />
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-sm font-semibold">Your data {parsed.format !== "empty" && <span className="font-normal text-slate-500">({parsed.format} detected)</span>}</label>
              <button onClick={() => fileRef.current?.click()} className="text-sm font-medium text-indigo-600 hover:underline">Upload CSV/JSON</button>
              <input ref={fileRef} type="file" accept=".csv,.tsv,.json,.txt" className="hidden" onChange={onFile} />
            </div>
            <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={11} spellCheck={false}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-[13px] focus:border-indigo-500 focus:outline-none"
              placeholder={"Month,Revenue\nJan,12400\nFeb,15800"} />
            {parsed.errors.map((e) => <p key={e} className="mt-1 text-xs text-amber-600">⚠ {e}</p>)}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {Object.keys(SAMPLES).map((s) => (
                <button key={s} className={chip(false)} onClick={() => { setInput(SAMPLES[s]); setTitle(s); }}>{s}</button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold">Chart type</label>
            <div className="flex flex-wrap gap-1.5">
              {(["bar", "line", "area", "pie", "donut"] as ChartType[]).map((t) => (
                <button key={t} className={chip(type === t)} onClick={() => setType(t)}>{t[0].toUpperCase() + t.slice(1)}</button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold">Colour palette</label>
            <div className="flex flex-wrap gap-2">
              {Object.entries(PALETTES).map(([name, cols]) => (
                <button key={name} title={name} onClick={() => setPaletteName(name)}
                  className={`flex overflow-hidden rounded-lg ring-2 ${paletteName === name ? "ring-indigo-600" : "ring-transparent"}`}>
                  {cols.slice(0, 5).map((c) => <span key={c} className="h-6 w-4" style={{ background: c }} />)}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold">Sort</label>
            <div className="flex gap-1.5">
              <button className={chip(sort === "none")} onClick={() => setSort("none")}>Original</button>
              <button className={chip(sort === "desc")} onClick={() => setSort("desc")}>High → Low</button>
              <button className={chip(sort === "asc")} onClick={() => setSort("asc")}>Low → High</button>
            </div>
          </div>
          <div className="space-y-2 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={doAggregate} onChange={(e) => setDoAggregate(e.target.checked)} /> Combine duplicate labels (sum)</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={showValues} onChange={(e) => setShowValues(e.target.checked)} /> Show values on chart</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} /> Dark chart background</label>
          </div>
        </section>

        <section className="space-y-4">
          <div className={`overflow-hidden rounded-2xl shadow-sm ring-1 ring-slate-200 ${dark ? "bg-slate-900" : "bg-white"}`}>
            {rows.length === 0 ? (
              <div className="flex h-[460px] items-center justify-center p-8 text-center text-slate-500">
                Paste some data on the left — for example:<br /><span className="font-mono text-sm">Jan, 12400<br />Feb, 15800</span>
              </div>
            ) : (
              <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={title}>
                <rect width={W} height={H} fill={dark ? "#0f172a" : "#ffffff"} />
                <text x={W / 2} y={24} textAnchor="middle" fontSize={19} fontWeight={700} fill={ink} fontFamily="system-ui, sans-serif">{title}</text>
                {(type === "pie" || type === "donut") ? (
                  <>
                    {pieSlices(type === "donut" ? 95 : 0).map((s) => (
                      <g key={s.i}>
                        <path d={s.d} fill={color(s.i)} stroke={dark ? "#0f172a" : "#fff"} strokeWidth={2} />
                        {s.frac > 0.03 && (
                          <text x={s.lx} y={s.ly} textAnchor={s.anchor} fontSize={13} fill={ink} fontFamily="system-ui, sans-serif">
                            {rows[s.i].label}{showValues ? ` · ${(s.frac * 100).toFixed(1)}%` : ""}
                          </text>
                        )}
                      </g>
                    ))}
                    {type === "donut" && <text x={W / 2} y={H / 2 + 16} textAnchor="middle" fontSize={20} fontWeight={700} fill={ink} fontFamily="system-ui, sans-serif">{fmt(totalPositive)}</text>}
                  </>
                ) : (
                  <>
                    {ticks.map((t) => (
                      <g key={t}>
                        <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke={grid} strokeWidth={1} />
                        <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" fontSize={12} fill={ink} fontFamily="system-ui, sans-serif">{fmt(t)}</text>
                      </g>
                    ))}
                    <line x1={PAD.l} x2={W - PAD.r} y1={y(0)} y2={y(0)} stroke={ink} strokeWidth={1.5} />
                    {type === "bar" && rows.map((r, i) => (
                      <g key={i}>
                        <rect x={PAD.l + xStep * i + xStep * 0.18} width={xStep * 0.64}
                          y={Math.min(y(r.value), y(0))} height={Math.abs(y(r.value) - y(0))} rx={5} fill={color(i)} />
                        {showValues && <text x={xCenter(i)} y={r.value >= 0 ? y(r.value) - 7 : y(r.value) + 16} textAnchor="middle" fontSize={12} fontWeight={600} fill={ink} fontFamily="system-ui, sans-serif">{fmt(r.value)}</text>}
                      </g>
                    ))}
                    {type === "area" && <path d={areaPath} fill={colors[0]} opacity={0.22} />}
                    {(type === "line" || type === "area") && (
                      <>
                        <polyline points={linePoints} fill="none" stroke={colors[0]} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
                        {rows.map((r, i) => (
                          <g key={i}>
                            <circle cx={xCenter(i)} cy={y(r.value)} r={4.5} fill={color(i)} stroke="#fff" strokeWidth={1.5} />
                            {showValues && <text x={xCenter(i)} y={y(r.value) - 11} textAnchor="middle" fontSize={12} fontWeight={600} fill={ink} fontFamily="system-ui, sans-serif">{fmt(r.value)}</text>}
                          </g>
                        ))}
                      </>
                    )}
                    {rows.map((r, i) => (
                      <text key={i} x={xCenter(i)} y={H - PAD.b + 22} textAnchor={rows.length > 10 ? "end" : "middle"}
                        transform={rows.length > 10 ? `rotate(-35 ${xCenter(i)} ${H - PAD.b + 22})` : undefined}
                        fontSize={12.5} fill={ink} fontFamily="system-ui, sans-serif">
                        {r.label.length > 16 ? r.label.slice(0, 15) + "…" : r.label}
                      </text>
                    ))}
                  </>
                )}
              </svg>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button onClick={exportPng} disabled={!rows.length} className={`${btn} bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40`}>⬇ Download PNG</button>
            <button onClick={exportSvg} disabled={!rows.length} className={`${btn} bg-slate-800 text-white hover:bg-slate-900 disabled:opacity-40`}>⬇ Download SVG</button>
            <button onClick={copySummary} disabled={!rows.length} className={`${btn} bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50 disabled:opacity-40`}>Copy summary</button>
            {copied && <span className="text-sm text-emerald-600">{copied}</span>}
          </div>

          {stats && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Total", fmt(stats.total)], ["Average", fmt(stats.average)],
                ["Highest", `${stats.max.label} · ${fmt(stats.max.value)}`],
                ["Lowest", `${stats.min.label} · ${fmt(stats.min.value)}`],
                ["Median", fmt(stats.median)], ["Range", fmt(stats.range)],
                ["Data points", String(stats.count)],
                ["First → Last", stats.growthPct === null ? "—" : `${stats.growthPct >= 0 ? "+" : ""}${stats.growthPct.toFixed(1)}%`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
                  <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{k}</div>
                  <div className="mt-0.5 truncate text-lg font-bold" title={v}>{v}</div>
                </div>
              ))}
            </div>
          )}

          {rows.length > 0 && (
            <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
              <table className="w-full text-sm">
                <thead><tr className="bg-slate-50 text-left text-slate-500"><th className="px-4 py-2 font-medium">Label</th><th className="px-4 py-2 font-medium">Value</th><th className="px-4 py-2 font-medium">Share</th><th className="w-1/3 px-4 py-2" /></tr></thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className="border-t border-slate-100">
                      <td className="px-4 py-2"><span className="mr-2 inline-block h-3 w-3 rounded-sm align-middle" style={{ background: color(i) }} />{r.label}</td>
                      <td className="px-4 py-2 font-semibold">{fmt(r.value)}</td>
                      <td className="px-4 py-2 text-slate-500">{stats && stats.total ? ((r.value / stats.total) * 100).toFixed(1) + "%" : "—"}</td>
                      <td className="px-4 py-2"><div className="h-2 rounded-full" style={{ width: `${maxV ? Math.max(2, (Math.abs(r.value) / Math.max(Math.abs(maxV), Math.abs(minV))) * 100) : 0}%`, background: color(i) }} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-center text-xs text-slate-400">Built with Next.js, TypeScript & Tailwind CSS · 100% client-side — nothing is uploaded.</p>
        </section>
      </div>
    </main>
  );
}
