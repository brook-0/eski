"use client";

import { useState } from "react";
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Copy,
  Check,
  RotateCcw,
  Info,
  Clock,
} from "lucide-react";
import type { VerificationResult as VResult } from "@/types/verification";

type Props = {
  result: VResult;
  onReset: () => void;
};

function isCompletedStatus(status?: string): boolean {
  if (!status) return false;
  const s = status.toLowerCase().trim();
  return ["completed", "success", "successful", "paid", "settled", "posted"].some((k) => s === k || s.includes(k));
}

function isFailedStatus(status?: string): boolean {
  if (!status) return false;
  const s = status.toLowerCase().trim();
  return ["failed", "reversed", "declined", "cancelled", "canceled", "expired"].some((k) => s === k || s.includes(k));
}

function formatDate(value?: string): string | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

function Row({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="text-right text-sm font-medium text-slate-900 break-words">{value}</dd>
    </div>
  );
}

export function VerificationResult({ result, onReset }: Props) {
  const [copied, setCopied] = useState(false);

  const completed = result.verified && isCompletedStatus(result.transactionStatus);
  const failedTx = isFailedStatus(result.transactionStatus);
  const verifiedReceipt = result.verified && !failedTx;
  const notVerified = !result.verified && result.status === "not_verified";

  const tone = completed
    ? {
        ring: "border-emerald-200 bg-emerald-50/40",
        iconWrap: "bg-emerald-100 text-emerald-700",
        badge: "bg-emerald-100 text-emerald-800",
        badgeText: "Completed",
        Icon: CheckCircle2,
        title: "Verified receipt",
      }
    : verifiedReceipt
      ? {
          ring: "border-emerald-200 bg-white",
          iconWrap: "bg-emerald-100 text-emerald-700",
          badge: "bg-amber-100 text-amber-800",
          badgeText: result.transactionStatus || "Confirmed",
          Icon: CheckCircle2,
          title: "Verified receipt",
        }
      : notVerified
        ? {
            ring: "border-red-200 bg-red-50/30",
            iconWrap: "bg-red-100 text-red-700",
            badge: "bg-red-100 text-red-800",
            badgeText: "Not verified",
            Icon: XCircle,
            title: "Verification unsuccessful",
          }
        : {
            ring: "border-amber-200 bg-amber-50/30",
            iconWrap: "bg-amber-100 text-amber-700",
            badge: "bg-amber-100 text-amber-800",
            badgeText: "Inconclusive",
            Icon: AlertTriangle,
            title: "Could not confirm receipt",
          };

  const showAmount = verifiedReceipt && result.amount;

  const handleCopy = async () => {
    if (!result.reference) return;
    try {
      await navigator.clipboard.writeText(result.reference);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="mt-6 space-y-4">
      <div className={`rounded-2xl border ${tone.ring} p-5 sm:p-6`}>
        <div className="flex items-start gap-4">
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${tone.iconWrap}`}>
            <tone.Icon className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-slate-900">{tone.title}</h3>
              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${tone.badge}`}>
                {tone.badgeText}
              </span>
              {result.previouslyChecked && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  <Clock className="h-3 w-3" />
                  Previously checked
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-600">{result.message}</p>
          </div>
        </div>

        {showAmount && (
          <div className="mt-5 rounded-xl bg-slate-50 px-4 py-4 ring-1 ring-slate-100">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Amount</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
              {result.currency ? `${result.currency} ` : ""}
              {result.amount}
            </p>
          </div>
        )}

        {(result.provider || result.reference || result.sender || result.receiver || result.transactionDate || result.transactionStatus) && (
          <dl className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
            <Row label="Bank / provider" value={result.provider} />
            <Row label="Transaction status" value={result.transactionStatus} />
            <Row label="Sender" value={result.sender} />
            <Row label="Receiver" value={result.receiver} />
            <Row label="Reference" value={result.reference} />
            <Row label="Transaction date" value={result.transactionDate} />
            <Row label="Verification time" value={formatDate(result.verifiedAt)} />
          </dl>
        )}

        {result.previouslyChecked && (
          <div className="mt-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              This receipt has been checked before.
              {typeof result.previousChecks === "number" && result.previousChecks > 0
                ? ` Previous checks: ${result.previousChecks}.`
                : ""}
              {" "}This is informational only and does not automatically indicate fraud or a duplicate payment.
            </p>
          </div>
        )}

        {!verifiedReceipt && !notVerified && (
          <div className="mt-4 flex gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              If you have the full receipt link, try verifying with the link for the most reliable result.
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        {result.reference && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied" : "Copy reference"}
          </button>
        )}
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-emerald-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2"
        >
          <RotateCcw className="h-4 w-4" />
          Verify another transaction
        </button>
      </div>
    </div>
  );
}
