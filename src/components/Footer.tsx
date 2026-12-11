import React from 'react';
import { ExternalLink, PhoneCall } from 'lucide-react';

interface FooterProps {
  onNavigate: (path: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <footer className="border-t border-slate-200 bg-white mt-14">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-base font-extrabold text-slate-950">
              Suraksha AI (സുരക്ഷ AI)
            </p>
            <p className="text-sm text-slate-600">
              Free Malayalam &amp; Manglish scam checker · Phone numbers and UPI IDs are masked automatically.
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <a
              href="tel:1930"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-red-700 hover:underline whitespace-nowrap"
            >
              <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Helpline 1930</span>
            </a>
            <a
              href="https://cybercrime.gov.in"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm font-semibold text-teal-800 hover:underline whitespace-nowrap"
            >
              <span>cybercrime.gov.in</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-slate-600">
          <nav aria-label="Footer scam guides" className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <a
              href="/guide"
              onClick={(e) => handleNav(e, '/guide')}
              className="hover:text-teal-800 hover:underline"
            >
              Safety Guide
            </a>
            <a
              href="/scam/mparivahan-fake-traffic-echallan-apk"
              onClick={(e) => handleNav(e, '/scam/mparivahan-fake-traffic-echallan-apk')}
              className="hover:text-teal-800 hover:underline"
            >
              e-Challan APK
            </a>
            <a
              href="/scam/fake-kseb-electricity-bill-disconnection"
              onClick={(e) => handleNav(e, '/scam/fake-kseb-electricity-bill-disconnection')}
              className="hover:text-teal-800 hover:underline"
            >
              KSEB Threat
            </a>
            <a
              href="/scam/digital-arrest-cbi-trai-video-call-scam"
              onClick={(e) => handleNav(e, '/scam/digital-arrest-cbi-trai-video-call-scam')}
              className="hover:text-teal-800 hover:underline"
            >
              Digital Arrest
            </a>
          </nav>

          <span>Support: jofinantony2004@gmail.com</span>
        </div>
      </div>
    </footer>
  );
};
