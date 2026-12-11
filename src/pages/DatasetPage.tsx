import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Download,
  FileJson,
  FileSpreadsheet,
  Lock,
  LogIn,
  LogOut,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { auth, logOut, signInWithGoogle } from '../lib/firebase.ts';
import type { DatasetReportItem } from '../types/scam.ts';

const CATEGORIES = [
  'ALL',
  'Fake Challan / APK',
  'Digital Arrest',
  'KSEB / Utility',
  'UPI Fraud',
  'Job Scam',
  'Courier / KYC',
  'Safe',
];

const LANGUAGES = ['ALL', 'Manglish', 'Malayalam', 'Code-Mixed', 'English'];
const VERDICTS = ['ALL', 'SCAM', 'SUSPICIOUS', 'SAFE'];

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  return `"${str.replace(/"/g, '""')}"`;
}

export const DatasetPage: React.FC = () => {
  const [reports, setReports] = useState<DatasetReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');
  const [language, setLanguage] = useState('ALL');
  const [verdict, setVerdict] = useState('ALL');

  const [user, setUser] = useState<User | null>(null);
  const [showMyScans, setShowMyScans] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Kerala Manglish & Malayalam Scam Dataset – Suraksha AI';
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (!u) setShowMyScans(false);
    });
    return () => unsub();
  }, []);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (showMyScans && user) {
        const token = await user.getIdToken();
        const res = await fetch('/api/my-scans', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load personal scans');
        setReports(data.reports ?? []);
      } else {
        const params = new URLSearchParams();
        if (query.trim()) params.set('q', query.trim());
        if (category !== 'ALL') params.set('category', category);
        if (language !== 'ALL') params.set('language', language);
        if (verdict !== 'ALL') params.set('verdict', verdict);
        const res = await fetch(`/api/dataset?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load dataset');
        setReports(data.reports ?? []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dataset.');
    } finally {
      setLoading(false);
    }
  }, [query, category, language, verdict, showMyScans, user]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(reports, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'suraksha-ai-kerala-scam-dataset.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const headers = [
      'id',
      'verdict',
      'risk_score',
      'category',
      'language_tag',
      'masked_text',
      'red_flags',
      'malayalam_explanation',
      'english_summary',
      'pii_masked_count',
      'source_type',
      'created_at',
    ];
    const rows = reports.map((r) =>
      [
        r.id,
        r.verdict,
        r.riskScore,
        r.category,
        r.languageTag,
        r.maskedText,
        (r.redFlags || []).join('; '),
        r.malayalamExplanation,
        r.englishSummary,
        r.piiMaskedCount,
        r.sourceType,
        r.createdAt,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'suraksha-ai-kerala-scam-dataset.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch {
      setAuthError('Google sign-in was cancelled or blocked by a popup blocker.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header + Export Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-slate-200 pb-6">
        <div className="space-y-2 max-w-3xl">
          <p className="text-sm font-bold text-teal-800 tracking-wide">
            OPEN RESEARCH DATASET · AUTOMATICALLY PII-SCRUBBED
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-950">
            Kerala Manglish &amp; Malayalam Scam Dataset
          </h1>
          <p className="text-base sm:text-lg text-slate-700 leading-relaxed">
            Every submitted message passes through{' '}
            <code className="font-mono-tabular text-sm bg-slate-100 px-1.5 py-0.5 rounded">
              piiMasker
            </code>{' '}
            before storage so Indian phone numbers, UPI IDs, vehicle registrations, and
            consumer IDs are replaced with masked tokens.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportJson}
            disabled={reports.length === 0}
            className="inline-flex items-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:bg-slate-300 text-white text-base font-bold cursor-pointer"
          >
            <FileJson className="w-4 h-4" aria-hidden="true" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={reports.length === 0}
            className="inline-flex items-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl border-2 border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-950 text-base font-bold cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Optional Account Bar for Personal Saved Scans */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Lock className="w-5 h-5 text-teal-800 shrink-0" aria-hidden="true" />
          <p className="text-base text-slate-800">
            {user ? (
              <>
                Signed in as <strong>{user.email}</strong>
              </>
            ) : (
              'Browsing public anonymized dataset (optional Google Sign-In available to view your own saved scans).'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user ? (
            <>
              <button
                type="button"
                onClick={() => setShowMyScans((v) => !v)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold cursor-pointer ${
                  showMyScans
                    ? 'bg-teal-700 text-white'
                    : 'border border-slate-300 bg-slate-50 text-slate-900 hover:bg-slate-100'
                }`}
              >
                {showMyScans ? 'Showing My Scans (Switch to Public)' : 'View My Saved Scans'}
              </button>
              <button
                type="button"
                onClick={() => logOut()}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-sm font-bold text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-sm font-bold text-slate-900 cursor-pointer"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Sign in with Google</span>
            </button>
          )}
        </div>
      </div>

      {authError && (
        <p className="text-sm font-semibold text-red-700">{authError}</p>
      )}

      {/* Filters (hidden when viewing personal scans) */}
      {!showMyScans && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
          <div className="relative">
            <Search
              className="w-5 h-5 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Manglish keywords (e.g. 'kseb', 'apk', 'chetta', 'digital arrest')..."
              className="w-full min-h-[50px] pl-12 pr-4 rounded-xl border border-slate-300 focus:border-teal-700 focus:outline-none text-base text-slate-950 bg-slate-50/60"
            />
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-slate-700 mr-1">Category:</span>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    category === cat
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-slate-700">Language:</span>
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`min-h-[38px] px-3 py-1 rounded-lg text-sm font-semibold cursor-pointer ${
                      language === lang
                        ? 'bg-slate-950 text-white'
                        : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-slate-700">Verdict:</span>
                {VERDICTS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVerdict(v)}
                    className={`min-h-[38px] px-3 py-1 rounded-lg text-sm font-semibold cursor-pointer ${
                      verdict === v
                        ? 'bg-slate-950 text-white'
                        : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Results Count */}
      <div className="flex items-center justify-between text-base text-slate-700 font-semibold">
        <span className="tabular-nums">
          {loading ? 'Loading records...' : `${reports.length} anonymized record(s) found`}
        </span>
        <span className="inline-flex items-center gap-1.5 text-sm text-teal-800">
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          <span>PII Masked</span>
        </span>
      </div>

      {/* Dataset List */}
      {error ? (
        <div className="rounded-2xl border border-red-300 bg-red-50 p-6 text-base font-semibold text-red-900">
          {error}
        </div>
      ) : loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-base text-slate-600">
          Loading Kerala scam dataset...
        </div>
      ) : reports.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-2">
          <p className="text-lg font-bold text-slate-900">No matching records found</p>
          <p className="text-base text-slate-600">
            Try clearing your filters or scanning a new message on the home page.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map((item) => {
            const verdictColor =
              item.verdict === 'SCAM'
                ? 'text-red-700'
                : item.verdict === 'SUSPICIOUS'
                  ? 'text-amber-700'
                  : 'text-emerald-700';

            return (
              <article
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-slate-600">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`font-extrabold ${verdictColor}`}>
                      {item.verdict}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums font-bold text-slate-900">
                      Risk {item.riskScore}/100
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.languageTag}</span>
                  </div>
                  <span className="font-mono-tabular text-xs text-slate-500">
                    #{item.id} · {new Date(item.createdAt).toLocaleDateString()}
                  </span>
                </div>

                <p className="text-base sm:text-lg text-slate-950 font-medium bg-slate-50 border border-slate-200 rounded-xl p-4 break-words">
                  {item.maskedText}
                </p>

                <p className="text-base text-slate-800 leading-relaxed">
                  {item.malayalamExplanation}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
