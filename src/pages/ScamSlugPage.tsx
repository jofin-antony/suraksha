import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  PhoneCall,
  SearchCheck,
  ShieldAlert,
} from 'lucide-react';
import { INITIAL_TRENDING_SCAMS } from '../data/trendingScams.ts';
import type { TrendingScamItem } from '../types/scam.ts';

interface ScamSlugPageProps {
  slug: string;
  onNavigate: (path: string) => void;
  onTestSample: (sampleMessage: string) => void;
}

export const ScamSlugPage: React.FC<ScamSlugPageProps> = ({
  slug,
  onNavigate,
  onTestSample,
}) => {
  const fallback = INITIAL_TRENDING_SCAMS.find((s) => s.slug === slug);
  const [scam, setScam] = useState<TrendingScamItem | null>(
    fallback
      ? {
          id: 0,
          ...fallback,
          updatedAt: new Date().toISOString(),
        }
      : null,
  );
  const [allScams, setAllScams] = useState<TrendingScamItem[]>([]);

  useEffect(() => {
    fetch(`/api/trending/${encodeURIComponent(slug)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.scam) setScam(data.scam);
      })
      .catch(() => {
        // Keep static seed fallback
      });

    fetch('/api/trending')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.scams) setAllScams(data.scams);
      })
      .catch(() => {});
  }, [slug]);

  useEffect(() => {
    if (scam) {
      document.title = `${scam.titleEn} | ${scam.titleMl} – Suraksha AI`;
    }
  }, [scam]);

  if (!scam) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-3xl font-extrabold text-slate-950">
          Scam Advisory Not Found
        </h1>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="min-h-[48px] px-6 py-3 rounded-xl bg-teal-700 text-white font-bold cursor-pointer"
        >
          Back to Scanner
        </button>
      </div>
    );
  }

  return (
    <article className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <a
        href="/"
        onClick={(e) => {
          e.preventDefault();
          onNavigate('/');
        }}
        className="inline-flex items-center gap-2 text-base font-bold text-teal-800 hover:underline"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to Scam Scanner</span>
      </a>

      {/* Header */}
      <header className="space-y-4 border-b border-slate-200 pb-6">
        <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-600">
          <span className="text-red-700">{scam.severity} ALERT</span>
          <span aria-hidden="true">·</span>
          <span>{scam.category}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{scam.reportCount} Kerala reports</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-950 leading-tight">
          {scam.titleEn}
        </h1>
        <p className="text-xl sm:text-2xl font-bold text-teal-900 leading-snug">
          {scam.titleMl}
        </p>
      </header>

      {/* Summaries */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-lg font-extrabold text-slate-950">
            മലയാളം മുന്നറിയിപ്പ് (Malayalam Summary)
          </h2>
          <p className="text-lg text-slate-900 leading-relaxed">{scam.summaryMl}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-lg font-extrabold text-slate-950">
            How This Scam Works (English)
          </h2>
          <p className="text-base sm:text-lg text-slate-800 leading-relaxed">
            {scam.summaryEn}
          </p>
        </div>
      </section>

      {/* Sample Message + One-Tap Test */}
      <section className="bg-red-50 border border-red-200 rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2.5 text-red-900 font-extrabold text-lg">
          <ShieldAlert className="w-6 h-6 text-red-700 shrink-0" aria-hidden="true" />
          <span>Real Masked Scam Example (ഇത്തരം സന്ദേശങ്ങൾ സൂക്ഷിക്കുക)</span>
        </div>
        <p className="bg-white border border-red-200 rounded-xl p-4 text-base sm:text-lg text-slate-950 font-medium break-words">
          {scam.sampleMessage}
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onTestSample(scam.sampleMessage)}
            className="inline-flex items-center gap-2 min-h-[50px] px-5 py-3 rounded-xl bg-slate-950 hover:bg-slate-800 text-white text-base font-bold cursor-pointer"
          >
            <SearchCheck className="w-5 h-5" aria-hidden="true" />
            <span>Test This Pattern in Scanner</span>
          </button>
          <a
            href="tel:1930"
            className="inline-flex items-center gap-2 min-h-[50px] px-5 py-3 rounded-xl bg-red-700 hover:bg-red-800 text-white text-base font-bold"
          >
            <PhoneCall className="w-5 h-5" aria-hidden="true" />
            <span>Call 1930 Helpline</span>
          </a>
        </div>
      </section>

      {/* Safety Steps */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
        <h2 className="text-2xl font-extrabold text-slate-950">
          സുരക്ഷിതരായിരിക്കാൻ ചെയ്യേണ്ടത് (Safety Checklist)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <ul className="space-y-3">
            {scam.safetyStepsMl.map((step, i) => (
              <li key={i} className="flex items-start gap-3 text-lg text-slate-900">
                <CheckCircle2
                  className="w-6 h-6 text-teal-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{step}</span>
              </li>
            ))}
          </ul>
          <ul className="space-y-3">
            {scam.safetyStepsEn.map((step, i) => (
              <li key={i} className="flex items-start gap-3 text-base text-slate-800">
                <CheckCircle2
                  className="w-5 h-5 text-teal-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{step}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* FAQ Section */}
      {scam.faqItems.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-2xl font-extrabold text-slate-950">
            Frequently Asked Questions
          </h2>
          <div className="space-y-4">
            {scam.faqItems.map((faq, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2"
              >
                <h3 className="text-lg font-bold text-slate-950">{faq.question}</h3>
                <p className="text-base text-slate-700 leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Other Advisories */}
      {allScams.length > 1 && (
        <section className="pt-6 border-t border-slate-200 space-y-4">
          <h2 className="text-xl font-extrabold text-slate-950">
            More Kerala Scam Advisories
          </h2>
          <div className="flex flex-wrap gap-3">
            {allScams
              .filter((s) => s.slug !== scam.slug)
              .map((other) => (
                <a
                  key={other.slug}
                  href={`/scam/${other.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/scam/${other.slug}`);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-teal-50 text-base font-semibold text-slate-900 flex items-center"
                >
                  {other.category}: {other.titleEn}
                </a>
              ))}
          </div>
        </section>
      )}
    </article>
  );
};
