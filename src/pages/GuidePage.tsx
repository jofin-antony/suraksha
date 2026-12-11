import React, { useEffect } from 'react';
import { ExternalLink, PhoneCall, ShieldCheck } from 'lucide-react';

interface GuidePageProps {
  onNavigate: (path: string) => void;
}

export const GuidePage: React.FC<GuidePageProps> = ({ onNavigate }) => {
  useEffect(() => {
    document.title = 'Kerala Senior Cyber Safety Guide & 1930 Helpline – Suraksha AI';
  }, []);
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <header className="space-y-3 border-b border-slate-200 pb-6">
        <p className="text-sm font-bold text-teal-800 tracking-wide">
          KERALA SENIOR CYBER SAFETY HANDBOOK
        </p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-950">
          The Golden Rule: Never Panic, Never Pay on a Call
        </h1>
        <p className="text-xl font-semibold text-teal-900">
          പേടിക്കരുത്, തിടുക്കപ്പെട്ട് പണം അയക്കരുത് — സംശയം തോന്നിയാൽ ഉടൻ 1930-ൽ വിളിക്കുക.
        </p>
      </header>

      {/* Emergency Helplines */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 space-y-2">
          <p className="text-sm font-bold text-red-800">NATIONAL CYBER HELPLINE</p>
          <p className="text-3xl font-extrabold text-red-950 tabular-nums">1930</p>
          <p className="text-base text-slate-800">
            Call within the first hour (Golden Hour) to freeze fraudulent bank transfers.
          </p>
          <a
            href="tel:1930"
            className="inline-flex items-center gap-2 mt-2 min-h-[44px] px-4 py-2 rounded-xl bg-red-700 text-white text-sm font-bold"
          >
            <PhoneCall className="w-4 h-4" aria-hidden="true" />
            <span>Dial 1930</span>
          </a>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
          <p className="text-sm font-bold text-teal-800">KSEB OFFICIAL HELPLINE</p>
          <p className="text-3xl font-extrabold text-slate-950 tabular-nums">1912</p>
          <p className="text-base text-slate-700">
            Verify any electricity disconnection SMS only via 1912 or wss.kseb.in.
          </p>
          <a
            href="tel:1912"
            className="inline-flex items-center gap-2 mt-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-slate-900 text-sm font-bold"
          >
            <PhoneCall className="w-4 h-4" aria-hidden="true" />
            <span>Dial 1912</span>
          </a>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
          <p className="text-sm font-bold text-slate-700">OFFICIAL CYBER PORTAL</p>
          <p className="text-xl font-extrabold text-slate-950">cybercrime.gov.in</p>
          <p className="text-base text-slate-700">
            File an official cyber fraud complaint online with screenshots and transaction IDs.
          </p>
          <a
            href="https://cybercrime.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 mt-2 min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-slate-900 text-sm font-bold"
          >
            <span>Open Portal</span>
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* 4 Core Rules */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
        <h2 className="text-2xl font-extrabold text-slate-950">
          4 Things Real Officers &amp; Banks NEVER Do
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <h3 className="text-lg font-bold text-slate-950">
              01. No &ldquo;Digital Arrest&rdquo; on Video Call
            </h3>
            <p className="text-base text-slate-700 leading-relaxed">
              Police, CBI, Customs, or TRAI never arrest anyone over WhatsApp or Skype,
              and never ask you to transfer money for &ldquo;verification&rdquo;.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-bold text-slate-950">
              02. Never Install .APK Files from WhatsApp
            </h3>
            <p className="text-base text-slate-700 leading-relaxed">
              Traffic police (MVD), banks, and courier companies never send Android
              <code className="mx-1 font-mono-tabular text-sm bg-slate-100 px-1 rounded">.apk</code>
              files to install.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-bold text-slate-950">
              03. Never Enter UPI PIN to Receive Money
            </h3>
            <p className="text-base text-slate-700 leading-relaxed">
              Entering your UPI PIN or scanning a QR code always sends money OUT of your
              bank account.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-bold text-slate-950">
              04. Never Install AnyDesk / TeamViewer for Support
            </h3>
            <p className="text-base text-slate-700 leading-relaxed">
              Screen-sharing apps let scammers see your banking passwords and OTPs live.
            </p>
          </div>
        </div>
      </section>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 min-h-[52px] px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-lg font-bold cursor-pointer"
        >
          <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          <span>Check a Suspicious Message Now</span>
        </button>
      </div>
    </div>
  );
};
