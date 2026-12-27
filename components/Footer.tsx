"use client";

import { EskiLogo } from "./EskiLogo";

type Props = {
  onOpenBanks: () => void;
  onOpenHow: () => void;
};

export function Footer({ onOpenBanks, onOpenHow }: Props) {
  return (
    <footer className="mt-auto border-t border-slate-200/80 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div>
          <EskiLogo size={28} />
          <p className="mt-2 text-xs text-slate-500">Verify payments. Instantly.</p>
        </div>
        <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600" aria-label="Footer">
          <button type="button" onClick={onOpenBanks} className="hover:text-slate-900 hover:underline">Supported Banks</button>
          <button type="button" onClick={onOpenHow} className="hover:text-slate-900 hover:underline">How It Works</button>
          <a href="/privacy" className="hover:text-slate-900 hover:underline">Privacy</a>
          <a href="https://links.et" target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-slate-600">
            Verification powered by links.et
          </a>
        </nav>
      </div>
      <div className="border-t border-slate-100 px-4 py-3 text-center text-[11px] text-slate-400">
        Eski is an independent receipt verification tool and is not an official bank application.
      </div>
    </footer>
  );
}
