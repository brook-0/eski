"use client";

import { useEffect } from "react";
import { X, ExternalLink } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
};

type Provider = {
  name: string;
  modes: string;
};

// Sourced from https://links.et/docs/providers
const PROVIDERS: Provider[] = [
  { name: "Commercial Bank of Ethiopia (CBE)", modes: "Receipt link, screenshot" },
  { name: "Telebirr", modes: "Receipt link, reference, screenshot" },
  { name: "CBE Birr", modes: "Receipt link, screenshot" },
  { name: "Bank of Abyssinia", modes: "Receipt link, screenshot" },
  { name: "Awash Bank", modes: "Receipt link, screenshot" },
  { name: "Dashen Bank / Dashen Super App", modes: "Receipt link, screenshot" },
  { name: "M-PESA", modes: "Receipt link, reference, screenshot" },
  { name: "Zemen Bank", modes: "Receipt link, screenshot" },
  { name: "Amhara Bank", modes: "Receipt link, screenshot" },
  { name: "Abay Bank", modes: "Receipt link, screenshot" },
  { name: "Berhan Bank", modes: "Receipt link, screenshot" },
  { name: "Oromia Bank", modes: "Receipt link, screenshot" },
  { name: "Ahadu Bank", modes: "Receipt link, screenshot" },
  { name: "Siinqee Bank", modes: "Receipt link, screenshot" },
  { name: "ZamZam Bank", modes: "Receipt link, screenshot" },
  { name: "COOPay Ebirr", modes: "Receipt link, screenshot" },
  { name: "Kaafi Ebirr", modes: "Receipt link, screenshot" },
  { name: "HuluBeje (point of sale)", modes: "Receipt link, screenshot" },
];

export function SupportedBanks({ open, onClose }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="supported-banks-title">
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
        aria-label="Close supported banks"
        onClick={onClose}
      />
      <div className="relative z-10 flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div>
            <h2 id="supported-banks-title" className="text-lg font-semibold text-slate-900">
              Supported banks and wallets
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Verification methods depend on the provider and the receipt format.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-4">
          <ul className="divide-y divide-slate-100">
            {PROVIDERS.map((p) => (
              <li key={p.name} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm font-medium text-slate-900">{p.name}</span>
                <span className="text-xs text-slate-500">{p.modes}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
            Reference-only verification is available for compatible providers. Other providers require the full receipt URL or a screenshot.
            Provider availability is supplied by our verification partner and may change.
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-6 py-4 text-xs text-slate-500">
          <span>Verification powered by links.et</span>
          <a
            href="https://links.et/docs/providers"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline"
          >
            Provider list <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>
    </div>
  );
}
