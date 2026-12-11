import React from 'react';
import { PhoneCall, ShieldCheck } from 'lucide-react';

export type AppRoute =
  | { name: 'home' }
  | { name: 'dataset' }
  | { name: 'guide' }
  | { name: 'scam'; slug: string };

interface HeaderProps {
  currentRoute: AppRoute;
  onNavigate: (path: string) => void;
}

export const Header: React.FC<HeaderProps> = ({ currentRoute, onNavigate }) => {
  const linkClass = (active: boolean) =>
    `text-[16px] font-semibold transition-colors whitespace-nowrap shrink-0 py-2 border-b-2 ${
      active
        ? 'text-teal-800 border-teal-700'
        : 'text-slate-700 border-transparent hover:text-slate-950 hover:border-slate-300'
    }`;

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-30 bg-[#FAFAF8]/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => handleLinkClick(e, '/')}
          className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-slate-950 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700 rounded"
        >
          <ShieldCheck className="w-6 h-6 text-teal-700 shrink-0" aria-hidden="true" />
          <span>Suraksha AI</span>
        </a>

        {/* Zone 2: Concise Single-Line Navigation Links */}
        <nav
          aria-label="Main navigation"
          className="hidden md:flex items-center gap-7"
        >
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            className={linkClass(currentRoute.name === 'home')}
          >
            Scanner
          </a>
          <a
            href="/scam/digital-arrest-cbi-trai-video-call-scam"
            onClick={(e) =>
              handleLinkClick(e, '/scam/digital-arrest-cbi-trai-video-call-scam')
            }
            className={linkClass(currentRoute.name === 'scam')}
          >
            Scam Alerts
          </a>
          <a
            href="/guide"
            onClick={(e) => handleLinkClick(e, '/guide')}
            className={linkClass(currentRoute.name === 'guide')}
          >
            Safety Guide
          </a>
        </nav>

        {/* Zone 3: Single Primary Emergency Action */}
        <div className="flex items-center shrink-0">
          <a
            href="tel:1930"
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-red-700 hover:bg-red-800 text-white text-[15px] font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
          >
            <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Call 1930</span>
          </a>
        </div>
      </div>

      {/* Compact Mobile Navigation Row (single-line scrollable tabs) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden border-t border-slate-200/80 px-4 flex items-center gap-5 overflow-x-auto bg-white"
      >
        <a
          href="/"
          onClick={(e) => handleLinkClick(e, '/')}
          className={linkClass(currentRoute.name === 'home')}
        >
          Scanner
        </a>
        <a
          href="/scam/digital-arrest-cbi-trai-video-call-scam"
          onClick={(e) =>
            handleLinkClick(e, '/scam/digital-arrest-cbi-trai-video-call-scam')
          }
          className={linkClass(currentRoute.name === 'scam')}
        >
          Scam Alerts
        </a>
        <a
          href="/guide"
          onClick={(e) => handleLinkClick(e, '/guide')}
          className={linkClass(currentRoute.name === 'guide')}
        >
          Safety Guide
        </a>
      </nav>
    </header>
  );
};
