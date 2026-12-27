"use client";

import Link from "next/link";
import { EskiLogo } from "./EskiLogo";

type Props = {
  onOpenBanks: () => void;
  onOpenHow: () => void;
};

export function Navbar({ onOpenBanks, onOpenHow }: Props) {
  return (
    <header className="w-full border-b border-slate-200/70 bg-white/90 backdrop-blur-sm">
      <div className="mx-auto flex h-18 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700" aria-label="Eski home">
          <EskiLogo size={38} />
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Primary">
          <button
            type="button"
            onClick={onOpenBanks}
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            Supported Banks
          </button>
          <button
            type="button"
            onClick={onOpenHow}
            className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            How It Works
          </button>
        </nav>
      </div>
    </header>
  );
}
