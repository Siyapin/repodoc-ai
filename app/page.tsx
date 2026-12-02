"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { FolderGit2, Sparkles, Copy, Check, Download, AlertTriangle, CheckCircle2 } from "lucide-react";

interface AnalysisResult {
  repoName: string;
  stars: number;
  score: number;
  summary: string;
  techStack: string[];
  strengths: string[];
  improvements: string[];
  readmeMarkdown: string;
}

export default function Home() {
  const [repoUrl, setRepoUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<AnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<"review" | "readme">("review");
  const [copied, setCopied] = useState(false);

  const analyzeRepo = async (targetUrl?: string) => {
    const urlToUse = targetUrl || repoUrl;
    if (!urlToUse) return;

    setLoading(true);
    setError("");
    setData(null);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repoUrl: urlToUse }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Something went wrong");
      setData(json);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (!data) return;
    navigator.clipboard.writeText(data.readmeMarkdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    if (!data) return;
    const blob = new Blob([data.readmeMarkdown], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "README.md";
    a.click();
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-12">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 text-sm">
            <Sparkles className="w-4 h-4" /> AI Codebase Reviewer & Doc Generator
          </div>
          <h1 className="text-4xl font-bold tracking-tight">RepoDoc AI</h1>
          <p className="text-slate-400 max-w-xl mx-auto">
            Paste any public GitHub repository URL to get an instant architectural review, health score, and production-ready README.md.
          </p>
        </div>

        {/* Input Form */}
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <FolderGit2 className="w-5 h-5 text-slate-500 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-11 pr-4 py-3 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>
            <button
              onClick={() => analyzeRepo()}
              disabled={loading || !repoUrl}
              className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-6 py-3 rounded-lg font-medium text-sm transition cursor-pointer"
            >
              {loading ? "Analyzing Repo..." : "Analyze Repository"}
            </button>
          </div>

          {/* Sample button for recruiters */}
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>No link handy? Try a sample:</span>
            <button
              onClick={() => {
                const sample = "https://github.com/Siyapin/repodoc-ai";
                setRepoUrl(sample);
                analyzeRepo(sample);
              }}
              className="text-indigo-400 hover:underline cursor-pointer"
            >
              https://github.com/Siyapin/repodoc-ai
            </button>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
            {error}
          </div>
        )}

        {/* Results */}
        {data && (
          <div className="space-y-6">
            {/* Top Summary Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col md:flex-row justify-between gap-6 items-start md:items-center">
              <div className="space-y-2">
                <h2 className="text-2xl font-bold">{data.repoName}</h2>
                <p className="text-slate-400 text-sm">{data.summary}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {data.techStack.map((tech) => (
                    <span
                      key={tech}
                      className="px-2.5 py-0.5 text-xs rounded-md bg-slate-800 text-slate-300 border border-slate-700"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>
              <div className="text-center bg-slate-950 border border-slate-800 px-6 py-4 rounded-xl shrink-0">
                <div className="text-3xl font-bold text-indigo-400">{data.score}/100</div>
                <div className="text-xs text-slate-400 uppercase tracking-wider mt-1">Health Score</div>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex border-b border-slate-800 gap-6">
              <button
                onClick={() => setActiveTab("review")}
                className={`pb-3 text-sm font-medium border-b-2 transition cursor-pointer ${
                  activeTab === "review"
                    ? "border-indigo-500 text-indigo-400"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                Codebase Review & Audit
              </button>
              <button
                onClick={() => setActiveTab("readme")}
                className={`pb-3 text-sm font-medium border-b-2 transition cursor-pointer ${
                  activeTab === "readme"
                    ? "border-indigo-500 text-indigo-400"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                Generated README.md
              </button>
            </div>

            {/* Tab 1: Review */}
            {activeTab === "review" && (
              <div className="grid md:grid-cols-2 gap-6">
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
                  <h3 className="font-semibold flex items-center gap-2 text-emerald-400">
                    <CheckCircle2 className="w-5 h-5" /> Key Strengths
                  </h3>
                  <ul className="space-y-2.5 text-sm text-slate-300">
                    {data.strengths.map((item, i) => (
                      <li key={i} className="leading-relaxed">• {item}</li>
                    ))}
                  </ul>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
                  <h3 className="font-semibold flex items-center gap-2 text-amber-400">
                    <AlertTriangle className="w-5 h-5" /> Recommended Improvements
                  </h3>
                  <ul className="space-y-2.5 text-sm text-slate-300">
                    {data.improvements.map((item, i) => (
                      <li key={i} className="leading-relaxed">• {item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Tab 2: README Preview */}
            {activeTab === "readme" && (
              <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                <div className="bg-slate-950 px-4 py-3 border-b border-slate-800 flex justify-between items-center">
                  <span className="text-xs font-mono text-slate-400">README.md</span>
                  <div className="flex gap-2">
                    <button
                      onClick={handleCopy}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 rounded-md cursor-pointer"
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? "Copied" : "Copy Markdown"}
                    </button>
                    <button
                      onClick={handleDownload}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-indigo-600 hover:bg-indigo-500 rounded-md cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Download
                    </button>
                  </div>
                </div>
                <div className="p-6 prose prose-invert max-w-none text-sm">
                  <ReactMarkdown>{data.readmeMarkdown}</ReactMarkdown>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
