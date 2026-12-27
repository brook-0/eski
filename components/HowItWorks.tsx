"use client";

import { useEffect } from "react";
import { X, UploadCloud, ShieldCheck, FileCheck2 } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
};

const STEPS = [
  {
    icon: UploadCloud,
    title: "Submit a receipt",
    body: "Upload a screenshot, enter a transaction reference, or paste your receipt link.",
  },
  {
    icon: ShieldCheck,
    title: "We check with the provider",
    body: "Eski checks the receipt directly with the payment provider through our verification partner.",
  },
  {
    icon: FileCheck2,
    title: "View confirmed details",
    body: "See the bank-confirmed amount, status, reference and available transaction details.",
  },
];

export function HowItWorks({ open, onClose }: Props) {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="how-it-works-title">
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
        aria-label="Close how it works"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <h2 id="how-it-works-title" className="text-lg font-semibold text-slate-900">
            How Eski works
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-5 px-6 py-6">
          {STEPS.map((step, i) => (
            <div key={step.title} className="flex gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100">
                <step.icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Step {i + 1}</p>
                <h3 className="mt-0.5 text-sm font-semibold text-slate-900">{step.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{step.body}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
