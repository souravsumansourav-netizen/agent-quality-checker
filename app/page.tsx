"use client";

import { useState, useCallback, useRef } from "react";
import { SAMPLE_BROKEN_MANIFEST } from "@/lib/sampleManifest";

// ─── Types ──────────────────────────────────────────────────────────────────
type StatusType = "pass" | "fail" | "warning" | "na";

interface CheckResult {
  criterion: string;
  status: StatusType;
  finding: string;
  fix: string;
  severity?: "Critical" | "High" | "Medium" | "Low";
}

// ─── Status badge component ──────────────────────────────────────────────────
function StatusBadge({ status }: { status: StatusType }) {
  const config: Record<StatusType, { label: string; cls: string; dot: string }> =
    {
      pass: {
        label: "Pass",
        cls: "bg-emerald-50 text-emerald-700 ring-emerald-200",
        dot: "bg-emerald-500",
      },
      fail: {
        label: "Fail",
        cls: "bg-red-50 text-red-700 ring-red-200",
        dot: "bg-red-500",
      },
      warning: {
        label: "Warning",
        cls: "bg-yellow-50 text-yellow-700 ring-yellow-200",
        dot: "bg-yellow-500",
      },
      na: {
        label: "N/A",
        cls: "bg-slate-50 text-slate-500 ring-slate-200",
        dot: "bg-slate-400",
      },
    };

  const { label, cls, dot } = config[status] ?? config.na;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${cls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

// ─── Severity badge component ────────────────────────────────────────────────
function SeverityBadge({ severity }: { severity?: "Critical" | "High" | "Medium" | "Low" }) {
  if (!severity) return <span className="text-slate-400">—</span>;

  const config: Record<NonNullable<typeof severity>, { label: string; cls: string; dot: string }> = {
    Critical: {
      label: "Critical",
      cls: "bg-red-100 text-red-800 ring-red-300",
      dot: "bg-red-600",
    },
    High: {
      label: "High",
      cls: "bg-orange-50 text-orange-700 ring-orange-200",
      dot: "bg-orange-500",
    },
    Medium: {
      label: "Medium",
      cls: "bg-yellow-50 text-yellow-700 ring-yellow-200",
      dot: "bg-yellow-500",
    },
    Low: {
      label: "Low",
      cls: "bg-slate-50 text-slate-600 ring-slate-200",
      dot: "bg-slate-400",
    },
  };

  const { label, cls, dot } = config[severity];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[0.65rem] uppercase font-bold tracking-wider ring-1 ${cls}`}
    >
      <span className={`h-1 w-1 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

// ─── Summary bar ─────────────────────────────────────────────────────────────
function SummaryBar({ results }: { results: CheckResult[] }) {
  const [isBreakdownOpen, setIsBreakdownOpen] = useState(false);

  const passed = results.filter((r) => r.status === "pass").length;
  const naCount = results.filter((r) => r.status === "na").length;
  
  const totalScorable = results.length - naCount;

  // Weighted Scoring Logic
  let totalPossiblePoints = 0;
  let earnedPoints = 0;

  const severityPoints: Record<string, number> = {
    Critical: 10,
    High: 5,
    Medium: 3,
    Low: 1,
  };

  results.forEach(r => {
    // Base rule weight based on severity. Default to 1 if missing.
    const currentWeight = r.severity ? (severityPoints[r.severity] ?? 1) : 1;
    totalPossiblePoints += currentWeight;
    
    // Earned points based on status
    if (r.status === "pass" || r.status === "na") {
      earnedPoints += currentWeight;
    } else if (r.status === "warning") {
      earnedPoints += currentWeight * 0.5;
    }
    // "fail" inherently adds 0 to earnedPoints
  });

  const pct = totalPossiblePoints > 0 ? Math.round((earnedPoints / totalPossiblePoints) * 100) : 0;

  // Color logic
  let scoreColorCls = "";
  if (pct <= 50) {
    scoreColorCls = "text-red-500";
  } else if (pct <= 74) {
    scoreColorCls = "text-orange-500";
  } else if (pct <= 89) {
    scoreColorCls = "text-lime-500";
  } else {
    scoreColorCls = "text-emerald-500";
  }

  // Calculate breakdown stats for table
  const breakdownStats = ["Critical", "High", "Medium", "Low"].map((sev) => {
    const sevResults = results.filter(r => (r.severity ?? "Low") === sev);
    const passCount = sevResults.filter((r) => r.status === "pass").length;
    const failCount = sevResults.filter((r) => r.status === "fail").length;
    const warnCount = sevResults.filter((r) => r.status === "warning").length;
    const naCnt = sevResults.filter((r) => r.status === "na").length;
    const totalCount = sevResults.length;
    
    const weight = severityPoints[sev] ?? 1;
    const ptsPossible = totalCount * weight;
    const ptsEarned = (passCount * weight) + (naCnt * weight) + (warnCount * weight * 0.5);

    return { severity: sev, totalCount, passCount, failCount, warnCount, naCnt, ptsEarned, ptsPossible };
  });

  const totals = breakdownStats.reduce((acc, row) => ({
    totalCount: acc.totalCount + row.totalCount,
    passCount: acc.passCount + row.passCount,
    failCount: acc.failCount + row.failCount,
    warnCount: acc.warnCount + row.warnCount,
    naCnt: acc.naCnt + row.naCnt,
    ptsEarned: acc.ptsEarned + row.ptsEarned,
    ptsPossible: acc.ptsPossible + row.ptsPossible,
  }), { totalCount: 0, passCount: 0, failCount: 0, warnCount: 0, naCnt: 0, ptsEarned: 0, ptsPossible: 0 });

  return (
    <div className="rounded-2xl border border-slate-200/60 bg-white p-8 shadow-xl shadow-slate-200/40 ring-1 ring-slate-100 flex flex-col items-center justify-center text-center relative overflow-hidden">
       <div className="absolute inset-0 bg-gradient-to-b from-slate-50/50 to-transparent pointer-events-none"></div>
       <div className="flex items-baseline relative">
         <span className={`text-6xl font-black tracking-tight ${scoreColorCls}`}>{pct}</span>
         <span className="text-2xl font-bold text-slate-300 ml-1">/100</span>
       </div>
       
       <div className="group relative mt-1 mb-4 flex cursor-help items-center justify-center gap-1.5">
         <h2 className="text-sm font-bold text-slate-700">Quality Score</h2>
         <svg className="h-4 w-4 text-slate-400 hover:text-slate-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
         </svg>
         
         {/* Tooltip */}
         <div className="absolute bottom-full left-1/2 z-10 hidden w-72 -translate-x-1/2 flex-col items-center pb-2 group-hover:flex">
           <div className="rounded-lg bg-slate-800 px-4 py-3 text-left text-[11px] leading-relaxed text-slate-200 shadow-xl ring-1 ring-white/10">
             <p className="font-semibold text-white mb-2">Score = earned points &divide; total possible points &times; 100.</p>
             <ul className="mb-2 space-y-1">
               <li><span className="font-medium text-slate-300">Critical rules</span> = 10pts</li>
               <li><span className="font-medium text-slate-300">High</span> = 5pts</li>
               <li><span className="font-medium text-slate-300">Medium</span> = 3pts</li>
               <li><span className="font-medium text-slate-300">Low</span> = 1pt</li>
             </ul>
             <p><span className="font-medium text-slate-300">Pass</span> = full points, <span className="font-medium text-slate-300">Warning</span> = half points, <span className="font-medium text-slate-300">N/A</span> = full points, <span className="font-medium text-slate-300">Fail</span> = 0 points.</p>
           </div>
           <div className="h-2 w-2 -mt-1 rotate-45 bg-slate-800 ring-1 ring-white/10 border-t-0 border-l-0"></div>
         </div>
       </div>
       
       <p className="text-xs text-slate-500 font-medium">
         <span className="font-bold text-slate-700">{passed}</span> of <span className="font-bold text-slate-700">{totalScorable}</span> applicable checks passed
         {naCount > 0 && <span className="ml-1 font-normal opacity-80">({naCount} marked N/A)</span>}
       </p>
       
       <button
         onClick={() => setIsBreakdownOpen(!isBreakdownOpen)}
         className="mt-3 text-xs font-semibold text-blue-600 hover:text-blue-800 transition-colors"
       >
         How is this calculated?
       </button>
       
       {isBreakdownOpen && (
         <div className="mt-5 w-full overflow-hidden rounded-lg border border-slate-200">
           
           <div className="p-3 bg-slate-50/80 border-b border-slate-200 text-xs text-slate-600 text-left">
             <span className="font-semibold text-slate-700">Calculation Summary:</span> You earned <strong className="text-blue-700">{totals.ptsEarned}</strong> raw points out of a mathematical maximum of <strong className="text-slate-800">{totals.ptsPossible}</strong> possible points. This translates to a normalized score of <strong className="text-emerald-600">{pct}%</strong>.
           </div>

           <div className="overflow-x-auto">
             <table className="w-full text-left text-xs text-slate-600">
               <thead className="bg-slate-50 border-b border-slate-200">
                 <tr>
                   <th className="px-3 py-2.5 font-semibold text-slate-700">Severity</th>
                   <th className="px-2 py-2.5 font-semibold text-slate-700 text-center">Total Rules</th>
                   <th className="px-2 py-2.5 font-semibold text-slate-700 text-center">Passed</th>
                   <th className="px-2 py-2.5 font-semibold text-slate-700 text-center">Failed</th>
                   <th className="px-2 py-2.5 font-semibold text-slate-700 text-center">Warning</th>
                   <th className="px-2 py-2.5 font-semibold text-slate-700 text-center">N/A</th>
                   <th className="px-2 py-2.5 font-semibold text-blue-700 text-right bg-blue-50/50">Pts Earned</th>
                   <th className="px-3 py-2.5 font-semibold text-slate-700 text-right">Pts Possible</th>
                 </tr>
               </thead>
               <tbody className="divide-y divide-slate-100">
                 {breakdownStats.map((row) => (
                   <tr key={row.severity} className="hover:bg-slate-50/50 transition-colors">
                     <td className="px-3 py-2 font-medium text-slate-800">{row.severity}</td>
                     <td className="px-2 py-2 text-center">{row.totalCount}</td>
                     <td className="px-2 py-2 text-center">{row.passCount}</td>
                     <td className="px-2 py-2 text-center">{row.failCount}</td>
                     <td className="px-2 py-2 text-center">{row.warnCount}</td>
                     <td className="px-2 py-2 text-center">{row.naCnt}</td>
                     <td className="px-2 py-2 text-right font-medium text-blue-700 bg-blue-50/30">{row.ptsEarned}</td>
                     <td className="px-3 py-2 text-right text-slate-500">{row.ptsPossible}</td>
                   </tr>
                 ))}
               </tbody>
               <tfoot className="bg-slate-50 border-t border-slate-200 font-bold text-slate-800">
                 <tr>
                   <td className="px-3 py-2.5">Total</td>
                   <td className="px-2 py-2.5 text-center">{totals.totalCount}</td>
                   <td className="px-2 py-2.5 text-center">{totals.passCount}</td>
                   <td className="px-2 py-2.5 text-center">{totals.failCount}</td>
                   <td className="px-2 py-2.5 text-center">{totals.warnCount}</td>
                   <td className="px-2 py-2.5 text-center">{totals.naCnt}</td>
                   <td className="px-2 py-2.5 text-right text-blue-800 bg-blue-50/50">{totals.ptsEarned}</td>
                   <td className="px-3 py-2.5 text-right">{totals.ptsPossible}</td>
                 </tr>
               </tfoot>
             </table>
           </div>
         </div>
       )}
    </div>
  );
}

// ─── Results table ────────────────────────────────────────────────────────────
function ResultsTable({ results }: { results: CheckResult[] }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[800px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50">
              <th className="py-3 pl-4 pr-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                #
              </th>
              <th className="py-3 px-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                Criterion
              </th>
              <th className="py-3 px-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                Status
              </th>
              <th className="py-3 px-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-500">
                Severity
              </th>
              <th className="py-3 px-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                Finding
              </th>
              <th className="py-3 pl-3 pr-4 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                Fix Recommendation
              </th>
            </tr>
          </thead>
          <tbody>
            {results.map((row, idx) => (
              <tr
                key={idx}
                className={`row-fade-in border-b border-slate-50 transition-colors hover:bg-slate-50/70 ${
                  row.status === "fail"
                    ? "bg-red-50/30"
                    : row.status === "warning"
                      ? "bg-amber-50/30"
                      : ""
                }`}
                style={{ animationDelay: `${idx * 30}ms` }}
              >
                <td className="py-3.5 pl-4 pr-2 text-xs font-mono text-slate-400">
                  {String(idx + 1).padStart(2, "0")}
                </td>
                <td className="py-3.5 px-3 font-medium text-slate-800">
                  {row.criterion}
                </td>
                <td className="py-3.5 px-3">
                  <StatusBadge
                    status={(row.status as StatusType) ?? "na"}
                  />
                </td>
                <td className="py-3.5 px-3 text-center">
                  {(row.status === "fail" || row.status === "warning") ? (
                    <SeverityBadge severity={row.severity} />
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </td>
                <td className="py-3.5 px-3 text-slate-600 max-w-[240px]">
                  <p className="line-clamp-3 text-xs leading-relaxed">
                    {row.finding}
                  </p>
                </td>
                <td className="py-3.5 pl-3 pr-4 text-slate-500 max-w-[240px]">
                  {row.status === "pass" || row.status === "na" ? (
                    <span className="text-xs text-slate-400">—</span>
                  ) : (
                    <p className="text-xs leading-relaxed text-slate-600">
                      {row.fix}
                    </p>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Spinner ──────────────────────────────────────────────────────────────────
function Spinner() {
  return (
    <svg
      className="spinner h-4 w-4"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function HomePage() {
  const [manifest, setManifest] = useState("");
  const [results, setResults] = useState<CheckResult[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [fixing, setFixing] = useState(false);
  const [agentType, setAgentType] = useState("Declarative Agent");
  const [submissionType, setSubmissionType] = useState("First Submission");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const loadSample = useCallback(() => {
    setManifest(SAMPLE_BROKEN_MANIFEST);
    setResults(null);
    setError(null);
  }, []);

  const runCheck = useCallback(async () => {
    if (!manifest.trim()) return;
    setLoading(true);
    setError(null);
    setResults(null);

    try {
      const res = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ manifest, agentType, submissionType }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "An unknown error occurred.");
        return;
      }

      let sortedResults: CheckResult[] = data.results ?? [];
      const severityRank: Record<string, number> = {
        Critical: 1,
        High: 2,
        Medium: 3,
        Low: 4,
      };

      sortedResults = sortedResults.sort((a, b) => {
        const rankA = a.severity ? (severityRank[a.severity] ?? 99) : 99;
        const rankB = b.severity ? (severityRank[b.severity] ?? 99) : 99;
        return rankA - rankB;
      });

      setResults(sortedResults);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to connect to the server."
      );
    } finally {
      setLoading(false);
    }
  }, [manifest]);

  const autoFixManifest = useCallback(async () => {
    if (!manifest.trim() || !results) return;
    setFixing(true);
    setError(null);

    const failed = results.filter(
      (r) => r.status === "fail" || r.status === "warning"
    );

    if (failed.length === 0) {
        setFixing(false);
        return;
    }

    try {
      const res = await fetch("/api/fix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ manifest, checkResults: failed }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "An unknown error occurred while fixing.");
        return;
      }

      // Update textarea with the newly formatted JSON
      setManifest(data.fixedManifest ?? manifest);
      
      // Let the user re-run the check themselves as requested
      setResults(null); 
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to connect to the fix server."
      );
    } finally {
      setFixing(false);
    }
  }, [manifest, results]);

  const exportFixPlan = useCallback(() => {
    if (!results) return;
    const failed = results.filter(
      (r) => r.status === "fail" || r.status === "warning"
    );
    if (failed.length === 0) {
      setCopied(true);
      navigator.clipboard.writeText(
        "✅ All checks passed! No fixes needed."
      );
      setTimeout(() => setCopied(false), 2000);
      return;
    }

    const icon = (s: StatusType) => (s === "fail" ? "❌" : "⚠️");
    const md = [
      "# Agent Quality Checker — Fix Plan",
      "",
      `Generated: ${new Date().toLocaleString()}`,
      "",
      "## Items to Fix",
      "",
      ...failed.map(
        (r) =>
          `- [ ] ${icon(r.status)} **${r.criterion}**\n  - Finding: ${r.finding}\n  - Fix: ${r.fix}`
      ),
    ].join("\n");

    navigator.clipboard.writeText(md).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  }, [results]);

  const hasResults = results !== null && results.length > 0;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* ── Top Nav ───────────────────────────────────────────────────── */}
      <header className="border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-screen-xl items-center gap-3 px-6 py-4">
          {/* M365 icon mark */}
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600">
            <svg
              className="h-5 w-5 text-white"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
          <div>
            <h1 className="text-base font-bold leading-none text-slate-900">
              M365 Copilot Agent Quality Checker
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Pre-submission validator grounded on Microsoft's official guidelines
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
              22 Checks
            </span>
            <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700 ring-1 ring-violet-200">
              Gemini Powered
            </span>
          </div>
        </div>
      </header>

      {/* ── Main layout ──────────────────────────────────────────────── */}
      <main className="mx-auto max-w-screen-xl px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(420px,480px)_1fr] gap-6">
          {/* ── LEFT: Manifest input ───────────────────────────────── */}
          <div className="flex flex-col gap-4">
            
            {/* Configuration Options */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="agentType" className="mb-1 block text-xs font-semibold text-slate-700">
                    Agent Type
                  </label>
                  <select
                    id="agentType"
                    value={agentType}
                    onChange={(e) => setAgentType(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-sans text-slate-800 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10"
                  >
                    <option value="Declarative Agent">Declarative Agent</option>
                    <option value="API Plugin">API Plugin</option>
                    <option value="Message Extension">Message Extension</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="submissionType" className="mb-1 block text-xs font-semibold text-slate-700">
                    Submission Type
                  </label>
                  <select
                    id="submissionType"
                    value={submissionType}
                    onChange={(e) => setSubmissionType(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-sans text-slate-800 transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/10"
                  >
                    <option value="First Submission">First Submission</option>
                    <option value="Resubmission after Rejection">Resubmission after Rejection</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Card */}
            <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="text-sm font-semibold text-slate-800">
                  Paste Agent Manifest JSON
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Paste your declarative agent manifest to run quality analysis.
                </p>
              </div>
              <div className="p-4">
                <textarea
                  ref={textareaRef}
                  id="manifest-input"
                  value={manifest}
                  onChange={(e) => setManifest(e.target.value)}
                  placeholder={`{\n  "$schema": "https://...",\n  "manifest_version": "1.13",\n  "name": "My Copilot Agent",\n  ...\n}`}
                  rows={22}
                  spellCheck={false}
                  className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 placeholder-slate-300 transition focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {/* Character count */}
              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-2">
                <span className="text-xs text-slate-400">
                  {manifest.length.toLocaleString()} chars
                </span>
                {manifest.length > 0 && (
                  <button
                    onClick={() => {
                      setManifest("");
                      setResults(null);
                      setError(null);
                    }}
                    className="text-xs text-slate-400 transition hover:text-slate-600"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* Action buttons */}
            <button
              id="run-quality-check"
              onClick={runCheck}
              disabled={loading || fixing || !manifest.trim()}
              className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading && <Spinner />}
              {loading ? "Analyzing manifest…" : "Run Quality Check"}
            </button>

            <button
              id="load-sample-manifest"
              onClick={loadSample}
              disabled={loading || fixing}
              className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 active:scale-95 disabled:opacity-50"
            >
              <svg
                className="h-4 w-4 text-slate-500"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              Load Sample Broken Manifest
            </button>

            {/* Info card about errors */}
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-xs font-semibold text-amber-800">
                Sample manifest has 6 intentional errors:
              </p>
              <ul className="mt-2 space-y-1 text-xs text-amber-700">
                <li>· Manifest version 1.0 (should be 1.13+)</li>
                <li>· Only 2 conversation starters (needs 3–6)</li>
                <li>· Duplicate samplePrompts across actions</li>
                <li>· isConsequential: false on delete action</li>
                <li>· Description.full has no M365/Copilot mention</li>
                <li>· description.short contains banned word &quot;ignore&quot;</li>
              </ul>
            </div>
          </div>

          {/* ── RIGHT: Results scorecard ──────────────────────────── */}
          <div className="flex flex-col gap-4">
            {/* Empty state */}
            {!hasResults && !loading && !error && (
              <div className="flex h-full min-h-[400px] items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white">
                <div className="text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100">
                    <svg
                      className="h-7 w-7 text-slate-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
                      />
                    </svg>
                  </div>
                  <p className="text-sm font-medium text-slate-600">
                    Results will appear here
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Paste a manifest and click{" "}
                    <span className="font-medium">Run Quality Check</span>
                  </p>
                </div>
              </div>
            )}

            {/* Loading skeleton */}
            {loading && (
              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-6">
                  <div className="h-8 w-8 rounded-full bg-slate-200 animate-pulse" />
                  <div className="flex-1">
                    <div className="h-4 w-32 rounded bg-slate-200 animate-pulse mb-2" />
                    <div className="h-3 w-48 rounded bg-slate-100 animate-pulse" />
                  </div>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 animate-pulse mb-6" />
                <div className="space-y-3">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="flex gap-3 items-center">
                      <div className="h-3 w-4 rounded bg-slate-100 animate-pulse" />
                      <div
                        className="h-3 rounded bg-slate-200 animate-pulse"
                        style={{ width: `${40 + Math.random() * 30}%` }}
                      />
                      <div className="h-5 w-14 rounded-full bg-slate-100 animate-pulse ml-auto" />
                    </div>
                  ))}
                </div>
                <p className="mt-6 text-center text-xs text-slate-500">
                  Gemini is analyzing your manifest against 22 rules…
                </p>
              </div>
            )}

            {/* Error */}
            {error && !loading && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-5">
                <div className="flex items-start gap-3">
                  <svg
                    className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-500"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 9v3m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
                    />
                  </svg>
                  <div>
                    <p className="text-sm font-semibold text-red-800">
                      Error running quality check
                    </p>
                    <p className="mt-1 text-xs text-red-700">{error}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Results */}
            {hasResults && !loading && (
              <>
                {results!.some(r => r.severity === "Critical" && r.status === "fail") && (() => {
                  const criticalCount = results!.filter(r => r.severity === "Critical" && r.status === "fail").length;
                  return (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-4 mb-2 shadow-sm flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-100 text-red-600">
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
                        </svg>
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-red-800">Critical Issues Detected</h3>
                        <p className="text-xs text-red-700 mt-0.5">
                          {criticalCount} critical issue{criticalCount !== 1 ? 's' : ''} must be fixed before submission.
                        </p>
                      </div>
                    </div>
                  );
                })()}
                <SummaryBar results={results!} />
                <ResultsTable results={results!} />

          {/* Export & Fix Buttons */}
          <div className="flex gap-3 mt-2">
            <button
                  id="export-fix-plan"
                  onClick={exportFixPlan}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 active:scale-95"
                >
                  {copied ? (
                    <>
                      <svg className="h-4 w-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      <span className="text-emerald-700">Copied to clipboard!</span>
                    </>
                  ) : (
                    <>
                      <svg className="h-4 w-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                      </svg>
                      Export Fix Plan
                    </>
                  )}
                </button>

                {results.some(r => r.status === "fail" || r.status === "warning") && (
                  <button
                    id="auto-fix-manifest"
                    onClick={autoFixManifest}
                    disabled={fixing}
                    className="flex flex-1 items-center justify-center gap-2 rounded-lg border-2 border-green-600 bg-transparent px-4 py-2.5 text-sm font-bold text-green-700 transition hover:bg-green-50 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {fixing ? (
                      <>
                        <Spinner />
                        <span>Fixing...</span>
                      </>
                    ) : (
                      <>
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
                        </svg>
                        <span>Auto-Fix Manifest</span>
                      </>
                    )}
                  </button>
                )}
              </div>
              </>
            )}
          </div>
        </div>
      </main>

      {/* ── Footer ───────────────────────────────────────────────────── */}
      <footer className="mt-auto border-t border-slate-200 bg-white px-6 py-4">
        <p className="text-center text-xs text-slate-400">
          Agent Quality Checker · Powered by Gemini · Microsoft 365 Copilot
          Extensibility
        </p>
      </footer>
    </div>
  );
}
