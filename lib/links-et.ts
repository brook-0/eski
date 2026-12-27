import "server-only";

import type {
  ApiErrorPayload,
  LinksEtAsyncAccepted,
  LinksEtImageResponse,
  LinksEtVerifyResponse,
} from "@/types/verification";

const BASE_URL = "https://links.et";
const DEFAULT_WAIT_MS = 4000;
const REQUEST_TIMEOUT_MS = 35000;
const POLL_INTERVAL_MS = 2000;
const MAX_POLL_ATTEMPTS = 20; // ~40s total polling

export class LinksEtApiError extends Error {
  status: number;
  code: string;
  retryAfterSeconds?: number;
  details?: unknown;

  constructor(message: string, opts: { status: number; code: string; retryAfterSeconds?: number; details?: unknown }) {
    super(message);
    this.name = "LinksEtApiError";
    this.status = opts.status;
    this.code = opts.code;
    this.retryAfterSeconds = opts.retryAfterSeconds;
    this.details = opts.details;
  }
}

function getApiKey(): string {
  const key = process.env.LINKS_ET_API_KEY;
  if (!key) {
    throw new LinksEtApiError(
      "The verification service is not configured. Please contact support.",
      { status: 500, code: "missing_server_config" }
    );
  }
  return key;
}

function parseRetryAfter(headers: Headers): number | undefined {
  const value = headers.get("retry-after");
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds);
  const date = Date.parse(value);
  if (!Number.isNaN(date)) return Math.max(1, Math.ceil((date - Date.now()) / 1000));
  return undefined;
}

async function readJsonSafe<T>(res: Response): Promise<T | null> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function mapApiError(status: number, body: unknown, headers: Headers): LinksEtApiError {
  const retryAfterSeconds = parseRetryAfter(headers);
  const obj = (body && typeof body === "object" ? body : null) as Record<string, unknown> | null;
  const err = obj?.error;

  // Error object shape: { ok:false, error:{code,message} }
  if (err && typeof err === "object" && !Array.isArray(err)) {
    const e = err as Record<string, unknown>;
    const code = typeof e.code === "string" ? e.code : "upstream_error";
    const message = typeof e.message === "string" ? e.message : "Verification request failed.";
    return new LinksEtApiError(message, { status, code, retryAfterSeconds, details: sanitizeDetails(e) });
  }

  // Failure envelope shape: { ok:false, error: "string", ... }
  if (typeof err === "string") {
    return new LinksEtApiError(err, { status, code: "verification_failed", retryAfterSeconds, details: undefined });
  }

  return new LinksEtApiError("Verification request failed.", {
    status,
    code: status === 429 ? "rate_limited" : "upstream_error",
    retryAfterSeconds,
  });
}

function sanitizeDetails(value: Record<string, unknown>): Record<string, unknown> {
  // Avoid leaking anything unexpected; keep only safe fields.
  const out: Record<string, unknown> = {};
  for (const key of ["code", "message", "used", "cap", "detected", "index"]) {
    if (key in value) out[key] = value[key];
  }
  return out;
}

function isVerificationFailureEnvelope(body: unknown): boolean {
  if (!body || typeof body !== "object" || Array.isArray(body)) return false;
  const obj = body as Record<string, unknown>;
  if (!("ok" in obj)) return false;
  // Provider error envelopes have error as an object with a code/message (e.g. rate_limited).
  // Verification failures have error as a plain string (and may include a receipt or typo).
  const error = obj.error;
  if (error && typeof error === "object" && !Array.isArray(error)) {
    const e = error as Record<string, unknown>;
    if (typeof e.code === "string") return false;
  }
  return true;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = REQUEST_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal, cache: "no-store" });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new LinksEtApiError("The verification service took too long to respond. Please try again.", {
        status: 504,
        code: "timeout",
      });
    }
    throw new LinksEtApiError("Could not reach the verification service. Please check your connection and try again.", {
      status: 502,
      code: "network_error",
    });
  } finally {
    clearTimeout(timer);
  }
}

function authHeaders(idempotencyKey?: string): HeadersInit {
  const headers: Record<string, string> = {
    "x-api-key": getApiKey(),
    "content-type": "application/json",
    accept: "application/json",
  };
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  return headers;
}

export type VerifyInput =
  | { kind: "url"; url: string }
  | { kind: "reference"; reference: string };

export async function submitVerification(
  input: VerifyInput,
  options?: { waitMs?: number; idempotencyKey?: string }
): Promise<{ status: number; body: LinksEtVerifyResponse | LinksEtAsyncAccepted }> {
  const waitMs = options?.waitMs ?? DEFAULT_WAIT_MS;
  const payload: Record<string, unknown> = { waitMs };
  if (input.kind === "url") payload.url = input.url;
  else payload.reference = input.reference;

  const res = await fetchWithTimeout(`${BASE_URL}/api/verify`, {
    method: "POST",
    headers: authHeaders(options?.idempotencyKey),
    body: JSON.stringify(payload),
  });

  const body = await readJsonSafe<LinksEtVerifyResponse | LinksEtAsyncAccepted>(res);
  if (!res.ok && res.status !== 202) {
    // 400/502 may contain useful verification failure bodies (including typo). Return them when they look like verify envelopes.
    if (isVerificationFailureEnvelope(body)) {
      return { status: res.status, body: body as LinksEtVerifyResponse };
    }
    throw mapApiError(res.status, body, res.headers);
  }

  if (!body) {
    throw new LinksEtApiError("The verification service returned an empty response.", {
      status: 502,
      code: "empty_response",
    });
  }
  return { status: res.status, body };
}

export async function getVerificationStatus(
  requestId: string
): Promise<{ status: number; body: LinksEtVerifyResponse | LinksEtAsyncAccepted }> {
  const res = await fetchWithTimeout(`${BASE_URL}/api/verify/${encodeURIComponent(requestId)}`, {
    method: "GET",
    headers: { "x-api-key": getApiKey(), accept: "application/json" },
  });

  const body = await readJsonSafe<LinksEtVerifyResponse | LinksEtAsyncAccepted>(res);
  if (!res.ok && res.status !== 202) {
    if (isVerificationFailureEnvelope(body)) {
      return { status: res.status, body: body as LinksEtVerifyResponse };
    }
    throw mapApiError(res.status, body, res.headers);
  }
  if (!body) {
    throw new LinksEtApiError("The verification service returned an empty response.", { status: 502, code: "empty_response" });
  }
  return { status: res.status, body };
}

export async function pollVerification(requestId: string): Promise<LinksEtVerifyResponse> {
  for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
    const { status, body } = await getVerificationStatus(requestId);
    if (status === 202) {
      await sleep(POLL_INTERVAL_MS);
      continue;
    }
    return body as LinksEtVerifyResponse;
  }
  throw new LinksEtApiError(
    "Verification is taking longer than expected. Please try again in a moment.",
    { status: 504, code: "poll_timeout" }
  );
}

export async function verifyImage(
  imageBase64: string,
  options?: { idempotencyKey?: string }
): Promise<LinksEtImageResponse> {
  const res = await fetchWithTimeout(`${BASE_URL}/api/verify-image`, {
    method: "POST",
    headers: authHeaders(options?.idempotencyKey),
    body: JSON.stringify({ images: [{ imageBase64 }] }),
  }, 60000); // image verification can take longer

  const body = await readJsonSafe<LinksEtImageResponse>(res);
  if (!res.ok) {
    throw mapApiError(res.status, body, res.headers);
  }
  if (!body) {
    throw new LinksEtApiError("The verification service returned an empty response.", { status: 502, code: "empty_response" });
  }
  return body;
}

export async function verifyWithPolling(
  input: VerifyInput,
  options?: { idempotencyKey?: string }
): Promise<LinksEtVerifyResponse> {
  const { status, body } = await submitVerification(input, {
    waitMs: DEFAULT_WAIT_MS,
    idempotencyKey: options?.idempotencyKey,
  });

  if (status === 202) {
    const accepted = body as LinksEtAsyncAccepted;
    if (!accepted.requestId) {
      throw new LinksEtApiError("Verification started but no request ID was returned.", {
        status: 502,
        code: "missing_request_id",
      });
    }
    return await pollVerification(accepted.requestId);
  }

  return body as LinksEtVerifyResponse;
}

export function toApiErrorPayload(err: unknown): { status: number; payload: ApiErrorPayload } {
  if (err instanceof LinksEtApiError) {
    return {
      status: err.status,
      payload: {
        ok: false,
        error: {
          code: err.code,
          message: friendlyErrorMessage(err),
          retryAfterSeconds: err.retryAfterSeconds,
        },
      },
    };
  }

  return {
    status: 500,
    payload: { ok: false, error: { code: "internal_error", message: "Something went wrong while verifying. Please try again." } },
  };
}

export function friendlyErrorMessage(err: LinksEtApiError): string {
  switch (err.code) {
    case "missing_server_config":
      return "Verification service is not configured right now. Please try again later.";
    case "missing_key":
    case "invalid_key":
    case "revoked_key":
      return "Verification service configuration error. Please contact support.";
    case "banned_ip":
      return "Verification is temporarily unavailable from this network. Please try again later.";
    case "rate_limited":
      return err.retryAfterSeconds
        ? `Too many verification attempts. Please wait ${err.retryAfterSeconds} seconds and try again.`
        : "Too many verification attempts. Please wait a moment and try again.";
    case "quota_exceeded":
      return "The verification service has reached its usage limit. Please try again later.";
    case "image_cap_reached":
      return "Screenshot verification limit has been reached for this period. Please try again later.";
    case "ocr_daily_cap_reached":
      return "Screenshot verification is temporarily busy. Please try again later.";
    case "not_an_image":
      return "The uploaded file is not a supported image. Please upload a JPG, PNG, or WebP screenshot.";
    case "image_too_large":
      return "The screenshot is too large. Please upload a smaller image.";
    case "invalid_json":
    case "invalid_request":
      return "The verification request was invalid. Please check your input and try again.";
    case "invalid_request_id":
    case "not_found":
      return "We couldn't find that verification request. Please try again.";
    case "timeout":
    case "poll_timeout":
      return "Verification is taking longer than expected. Please try again.";
    case "network_error":
      return "We couldn't reach the verification service. Please try again.";
    case "detection_failed":
      return "We couldn't read the screenshot. Please try a clearer image or enter the reference manually.";
    case "ai_not_configured":
      return "Screenshot verification is not available right now. Please try using a reference or receipt link.";
    case "verification_failed":
      // Use the upstream message when it's safe/helpful
      return err.message || "Unable to verify this transaction.";
    default:
      // Avoid leaking internals; for upstream_error use generic.
      if (err.status >= 500) return "The verification service is temporarily unavailable. Please try again later.";
      return err.message || "Unable to verify this transaction.";
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
