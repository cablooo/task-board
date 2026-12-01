import { RotateCcw } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { resetDemoData } from '../api/demo';

export function Logo() {
  return (
    <Link to="/" className="group inline-flex items-center gap-2" aria-label="Tack home">
      <svg viewBox="0 0 32 32" className="size-9 transition group-hover:-rotate-12" aria-hidden>
        <rect x="2" y="2" width="28" height="28" rx="7" fill="#ffe14d" stroke="#121418" strokeWidth="2.5" />
        <circle cx="16" cy="13" r="5" fill="#ff7a6b" stroke="#121418" strokeWidth="2.5" />
        <path d="M16 18v8" stroke="#121418" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <span className="font-display text-2xl font-extrabold tracking-tight">tack</span>
    </Link>
  );
}

export function Layout() {
  return (
    <div className="flex h-dvh flex-col">
      {__DEMO__ && (
        <div className="flex items-center justify-center gap-3 border-b-2 border-ink bg-lilac px-4 py-1.5 font-mono text-xs">
          Live demo — changes are saved in your browser.
          <button onClick={resetDemoData} className="inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline">
            <RotateCcw className="size-3" /> Reset
          </button>
        </div>
      )}
      <Outlet />
    </div>
  );
}
