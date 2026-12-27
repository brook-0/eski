import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { verifyWithPolling, toApiErrorPayload } from "@/lib/links-et";
import { normalizeVerifyResponse } from "@/lib/receipt-normalizer";
import { isLikelyUrl, validateReceiptUrl, validateReference } from "@/lib/validation";
import crypto from "crypto";

export const runtime = "nodejs";

type Body = {
  url?: string;
  reference?: string;
  value?: string;
};

export async function POST(request: Request) {
  const ip = getClientIp(request.headers);
  const rate = checkRateLimit(`verify:${ip}`, { windowMs: 60_000, max: 12 });
  if (!rate.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "rate_limited",
          message: `Too many verification attempts. Please wait ${rate.retryAfterSeconds} seconds and try again.`,
          retryAfterSeconds: rate.retryAfterSeconds,
        },
      },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "invalid_json", message: "Invalid request body." } },
      { status: 400 }
    );
  }

  const rawUrl = typeof body.url === "string" ? body.url.trim() : "";
  const rawReference = typeof body.reference === "string" ? body.reference.trim() : "";
  const rawValue = typeof body.value === "string" ? body.value.trim() : "";

  // Determine what the user provided.
  let input: { kind: "url"; url: string } | { kind: "reference"; reference: string } | null = null;

  if (rawUrl) {
    const v = validateReceiptUrl(rawUrl);
    if (!v.ok) return NextResponse.json({ ok: false, error: { code: "invalid_request", message: v.message } }, { status: 400 });
    input = { kind: "url", url: v.url };
  } else if (rawReference) {
    // If someone puts a URL in the reference field, handle it.
    if (isLikelyUrl(rawReference)) {
      const v = validateReceiptUrl(rawReference);
      if (!v.ok) return NextResponse.json({ ok: false, error: { code: "invalid_request", message: v.message } }, { status: 400 });
      input = { kind: "url", url: v.url };
    } else {
      const v = validateReference(rawReference);
      if (!v.ok) return NextResponse.json({ ok: false, error: { code: "invalid_request", message: v.message } }, { status: 400 });
      input = { kind: "reference", reference: v.reference };
    }
  } else if (rawValue) {
    if (isLikelyUrl(rawValue)) {
      const v = validateReceiptUrl(rawValue);
      if (!v.ok) return NextResponse.json({ ok: false, error: { code: "invalid_request", message: v.message } }, { status: 400 });
      input = { kind: "url", url: v.url };
    } else {
      const v = validateReference(rawValue);
      if (!v.ok) return NextResponse.json({ ok: false, error: { code: "invalid_request", message: v.message } }, { status: 400 });
      input = { kind: "reference", reference: v.reference };
    }
  }

  if (!input) {
    return NextResponse.json(
      { ok: false, error: { code: "invalid_request", message: "Provide a receipt URL or transaction reference." } },
      { status: 400 }
    );
  }

  try {
    const idempotencyKey = crypto.randomUUID();
    const response = await verifyWithPolling(input, { idempotencyKey });

    // If the upstream returned ok:false in the envelope (verification failed), normalize it.
    const result = normalizeVerifyResponse(response);

    // For hard upstream failures that came back as non-2xx mapped into an envelope by our client,
    // we still return 200 from our API with a normalized "not verified" result so the UI can render it.
    // But if the envelope itself was an explicit transport/config error thrown as LinksEtApiError, we catch below.
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    // Map known safe errors
    const mapped = toApiErrorPayload(err);
    const headers = mapped.payload.error.retryAfterSeconds
      ? { "Retry-After": String(mapped.payload.error.retryAfterSeconds) }
      : undefined;
    return NextResponse.json(mapped.payload, { status: mapped.status, headers });
  }
}
