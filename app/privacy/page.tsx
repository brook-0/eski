import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { EskiLogo } from "@/components/EskiLogo";

export const metadata: Metadata = {
  title: "Privacy | Eski",
  description: "How Eski handles receipt screenshots, references and verification data.",
};

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="border-b border-slate-200/70">
        <div className="mx-auto flex h-18 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="Eski home" className="rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700">
            <EskiLogo size={36} />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-1 text-xs font-medium text-emerald-800">
          <ShieldCheck className="h-3.5 w-3.5" />
          Privacy &amp; data handling
        </div>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-slate-900">
          Privacy at Eski
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Receipts contain personal and financial information. Eski is designed to verify receipts without storing them.
        </p>

        <div className="mt-10 space-y-8 text-sm leading-relaxed text-slate-700">
          <section>
            <h2 className="text-base font-semibold text-slate-900">What information is submitted</h2>
            <p className="mt-2">
              Depending on the verification method you choose, Eski sends one of the following to our verification provider:
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li><strong>Receipt URL or transaction reference:</strong> sent to the verification provider to look up the receipt at the issuing bank or wallet.</li>
              <li><strong>Receipt screenshot:</strong> the image file you select is sent to the verification provider so it can identify the receipt and check it with the bank.</li>
            </ul>
            <p className="mt-3">
              We do not ask for your bank login, password, PIN, or account credentials.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-slate-900">Why it is submitted</h2>
            <p className="mt-2">
              The information is used solely to retrieve and confirm the transaction receipt from the payment provider so you can view the bank-confirmed details.
              Information extracted from a screenshot is never treated as proof of payment; only a bank-confirmed receipt is displayed as verified.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-slate-900">What Eski stores</h2>
            <p className="mt-2">
              Eski does not keep a database of uploaded screenshots, receipt URLs, references or verification results.
              We do not permanently store receipt details, and we avoid caching sensitive verification responses.
              Limited, non-receipt operational logs (such as error codes and request timestamps) may be produced by the hosting platform, without API keys or full transaction details.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-slate-900">How the external verification provider processes data</h2>
            <p className="mt-2">
              Verification is provided by <a href="https://links.et" target="_blank" rel="noopener noreferrer" className="font-medium text-emerald-700 underline underline-offset-2">links.et</a>.
              The provider fetches the receipt from the payment provider over its Ethiopia-egress link, parses it, and returns the confirmed receipt data to Eski.
            </p>
            <p className="mt-3">
              <strong>Screenshot retention:</strong> According to the provider&apos;s documentation, screenshots submitted to <code>/api/verify-image</code> are kept in a private bucket until the account owner requests deletion from their dashboard. Deleted screenshots are permanently removed 30 days later, along with a backup copy. The provider states that screenshots are never served publicly and are readable only by the account owner and provider staff. Screenshots are retained so reads can be audited and the reader improved. If you prefer that no screenshot is retained, use a receipt link or reference instead.
            </p>
            <p className="mt-3">
              The provider states that receipts are immutable once issued and caches verified receipts. Check the provider&apos;s current documentation for its latest retention and privacy terms:
              {" "}<a href="https://links.et/docs/verify-image" target="_blank" rel="noopener noreferrer" className="font-medium text-emerald-700 underline underline-offset-2">verify-image documentation</a>.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-slate-900">Access control and limits</h2>
            <p className="mt-2">
              The API key is kept strictly on the server and is never exposed to browsers. Request sizes and verification attempts are rate-limited to reduce abuse.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-slate-900">Not an official bank application</h2>
            <p className="mt-2">
              Eski is an independent receipt verification tool. It is not affiliated with, endorsed by, or operated by any Ethiopian bank or payment provider.
              Eski does not process payments, move money, or provide banking services. Always confirm important transactions through your bank&apos;s official channels.
            </p>
          </section>
        </div>

        <div className="mt-10 border-t border-slate-100 pt-6 text-xs text-slate-500">
          Last updated: December 2026
        </div>
      </main>
    </div>
  );
}
