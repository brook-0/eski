"use client";

import { useState } from "react";
import { ShieldCheck, LockKeyhole, CircleCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { VerificationForm } from "@/components/VerificationForm";
import { SupportedBanks } from "@/components/SupportedBanks";
import { HowItWorks } from "@/components/HowItWorks";
import { Footer } from "@/components/Footer";

export default function Home() {
  const [banksOpen, setBanksOpen] = useState(false);
  const [howOpen, setHowOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Navbar onOpenBanks={() => setBanksOpen(true)} onOpenHow={() => setHowOpen(true)} />

      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-b from-slate-50/80 to-white">
          <div className="mx-auto max-w-5xl px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-16">
            <div className="text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/70 px-3.5 py-1 text-xs font-medium text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verify payments. Instantly.
              </div>
              <h1 className="mt-6 text-3xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
                Verify a transaction
              </h1>
              <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Verify Ethiopian bank and mobile payment receipts using a screenshot, transaction reference or receipt link.
              </p>
            </div>

            <div className="mt-9 flex justify-center sm:mt-11">
              <VerificationForm />
            </div>

            <div className="mx-auto mt-8 grid max-w-2xl grid-cols-1 gap-3 text-center sm:grid-cols-3 sm:text-left">
              <div className="flex items-center justify-center gap-2 text-xs text-slate-500 sm:justify-start">
                <CircleCheck className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>Bank-confirmed receipt data</span>
              </div>
              <div className="flex items-center justify-center gap-2 text-xs text-slate-500 sm:justify-start">
                <LockKeyhole className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>No account access required</span>
              </div>
              <div className="flex items-center justify-center gap-2 text-xs text-slate-500 sm:justify-start">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" />
                <span>Privacy-conscious verification</span>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="text-center">
            <h2 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              How it works
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Three simple steps to check a payment receipt.
            </p>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              { n: "01", title: "Submit receipt", text: "Upload a screenshot or enter a transaction reference or receipt link." },
              { n: "02", title: "Provider check", text: "Eski checks the receipt with the payment provider through our verification partner." },
              { n: "03", title: "Confirmed details", text: "Review the confirmed amount, provider, status, reference and available details." },
            ].map((s) => (
              <div key={s.n} className="rounded-2xl border border-slate-200 bg-white p-5">
                <span className="text-xs font-semibold tracking-wider text-emerald-700">{s.n}</span>
                <h3 className="mt-2 text-sm font-semibold text-slate-900">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{s.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setBanksOpen(true)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              See supported banks
            </button>
            <a
              href="/privacy"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
            >
              Privacy &amp; data handling
            </a>
          </div>
        </section>
      </main>

      <Footer onOpenBanks={() => setBanksOpen(true)} onOpenHow={() => setHowOpen(true)} />

      <SupportedBanks open={banksOpen} onClose={() => setBanksOpen(false)} />
      <HowItWorks open={howOpen} onClose={() => setHowOpen(false)} />
    </div>
  );
}
