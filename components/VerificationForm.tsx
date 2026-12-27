"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, AlertCircle, Lock } from "lucide-react";
import { ScreenshotUpload } from "./ScreenshotUpload";
import { LoadingState } from "./LoadingState";
import { VerificationResult } from "./VerificationResult";
import { isLikelyUrl, validateReceiptUrl, validateReference } from "@/lib/validation";
import type { ApiErrorPayload, VerificationResult as VResult } from "@/types/verification";

type Tab = "screenshot" | "reference";

const LOADING_MESSAGES = [
  "Connecting to verification service...",
  "Checking transaction...",
  "Retrieving bank receipt...",
  "Confirming transaction details...",
];

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      // Strip data URL prefix; backend also strips defensively.
      const base64 = result.includes(",") ? result.slice(result.indexOf(",") + 1) : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("Could not read the selected file."));
    reader.readAsDataURL(file);
  });
}

export function VerificationForm() {
  const [activeTab, setActiveTab] = useState<Tab>("screenshot");
  const [file, setFile] = useState<File | null>(null);
  const [referenceInput, setReferenceInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingIndex, setLoadingIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!loading) return;
    const interval = setInterval(() => {
      setLoadingIndex((i) => (i + 1) % LOADING_MESSAGES.length);
    }, 2600);
    return () => clearInterval(interval);
  }, [loading]);

  // Stop pending requests when the user leaves the page.
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const switchTab = (tab: Tab) => {
    if (submittingRef.current) return;
    setActiveTab(tab);
    setError(null);
    setResult(null);
  };

  const reset = useCallback(() => {
    if (submittingRef.current) return;
    setFile(null);
    setReferenceInput("");
    setError(null);
    setResult(null);
    setLoading(false);
  }, []);

  const handleErrorPayload = (data: ApiErrorPayload | null, fallback: string) => {
    const code = data?.error?.code;
    const msg = data?.error?.message;
    if (code === "rate_limited" || code === "quota_exceeded" || code === "image_cap_reached" || code === "ocr_daily_cap_reached") {
      setError(msg || "Too many verification attempts. Please wait before trying again.");
    } else if (code === "missing_server_config" || code === "invalid_key" || code === "revoked_key" || code === "missing_key") {
      setError("The verification service is temporarily unavailable. Please try again later.");
    } else if (code === "invalid_request" || code === "invalid_json" || code === "invalid_request_id") {
      setError(msg || "Please check your input and try again.");
    } else if (code === "not_an_image" || code === "image_too_large") {
      setError(msg || "Please upload a valid screenshot.");
    } else if (code === "banned_ip") {
      setError("Verification is temporarily unavailable from this network.");
    } else if (code === "network_error" || code === "timeout" || code === "poll_timeout") {
      setError(msg || "Could not reach the verification service. Please try again.");
    } else if (msg) {
      setError(msg);
    } else {
      setError(fallback);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setError(null);
    setResult(null);

    let endpoint = "";
    let body: Record<string, unknown> = {};

    if (activeTab === "screenshot") {
      if (!file) {
        setError("Please select a receipt screenshot first.");
        return;
      }
      try {
        const imageBase64 = await readFileAsBase64(file);
        endpoint = "/api/verify-image";
        body = { imageBase64 };
      } catch {
        setError("Could not read the selected image. Please try another file.");
        return;
      }
    } else {
      const value = referenceInput.trim();
      if (!value) {
        setError("Enter a transaction reference or paste your receipt URL.");
        return;
      }
      if (isLikelyUrl(value)) {
        const v = validateReceiptUrl(value);
        if (!v.ok) {
          setError(v.message);
          return;
        }
        endpoint = "/api/verify";
        body = { url: v.url };
      } else {
        const v = validateReference(value);
        if (!v.ok) {
          setError(v.message);
          return;
        }
        endpoint = "/api/verify";
        body = { reference: v.reference };
      }
    }

    submittingRef.current = true;
    setLoading(true);
    setLoadingIndex(0);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
        cache: "no-store",
      });

      let data: Record<string, unknown> | null = null;
      try {
        data = (await res.json()) as Record<string, unknown>;
      } catch {
        data = null;
      }

      if (!res.ok || data?.ok === false) {
        handleErrorPayload(data as unknown as ApiErrorPayload | null, "Unable to verify this transaction. Please try again.");
        return;
      }

      if (data && typeof data.result === "object" && data.result !== null) {
        setResult(data.result as VResult);
      } else {
        setError("We received an unexpected response. Please try again.");
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError("Network error. Please check your connection and try again.");
    } finally {
      submittingRef.current = false;
      abortRef.current = null;
      setLoading(false);
    }
  };

  const canSubmit = loading
    ? false
    : activeTab === "screenshot"
      ? Boolean(file)
      : referenceInput.trim().length > 0;

  return (
    <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-[0_8px_40px_-16px_rgba(15,23,42,0.12)]">
      {/* Tabs */}
      <div className="flex border-b border-slate-200 p-1.5 sm:p-2" role="tablist" aria-label="Verification method">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "screenshot"}
          disabled={loading}
          onClick={() => switchTab("screenshot")}
          className={`flex-1 rounded-xl px-4 py-3 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 disabled:opacity-60 ${
            activeTab === "screenshot"
              ? "bg-emerald-700 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          Upload Screenshot
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "reference"}
          disabled={loading}
          onClick={() => switchTab("reference")}
          className={`flex-1 rounded-xl px-4 py-3 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 disabled:opacity-60 ${
            activeTab === "reference"
              ? "bg-emerald-700 text-white shadow-sm"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          Enter Reference
        </button>
      </div>

      <form onSubmit={submit} className="p-5 sm:p-7" noValidate>
        {activeTab === "screenshot" ? (
          <ScreenshotUpload file={file} onFileChange={setFile} disabled={loading} />
        ) : (
          <div className="space-y-3">
            <label htmlFor="eski-reference" className="block text-sm font-semibold text-slate-900">
              Transaction reference or receipt link
            </label>
            <input
              id="eski-reference"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={referenceInput}
              disabled={loading}
              onChange={(e) => {
                setReferenceInput(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Enter reference number or paste receipt URL"
              className="block w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:bg-slate-50 disabled:text-slate-500"
              aria-describedby="reference-help"
            />
            <p id="reference-help" className="text-xs leading-relaxed text-slate-500">
              Standalone reference numbers are only supported for compatible providers such as Telebirr and M-PESA.
              For other banks, upload a screenshot or paste the full receipt link.
            </p>
          </div>
        )}

        {error && (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={!canSubmit}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
        >
          {loading ? "Verifying..." : "Verify Transaction"}
          {!loading && <ArrowRight className="h-4 w-4" />}
        </button>

        <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Lock className="h-3.5 w-3.5 text-emerald-700" />
          <span>Receipts are checked at the source &middot; No account login required</span>
        </div>
      </form>

      {loading && <div className="px-5 pb-5 sm:px-7 sm:pb-7"><LoadingState message={LOADING_MESSAGES[loadingIndex]} /></div>}
      {result && !loading && (
        <div className="px-5 pb-5 sm:px-7 sm:pb-7">
          <VerificationResult result={result} onReset={reset} />
        </div>
      )}
    </div>
  );
}
