import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getVerificationStatus, toApiErrorPayload } from "@/lib/links-et";
import { normalizeVerifyResponse } from "@/lib/receipt-normalizer";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ requestId: string }> }
) {
  const ip = getClientIp(request.headers);
  const rate = checkRateLimit(`verify-status:${ip}`, { windowMs: 60_000, max: 60 });
  if (!rate.ok) {
    return NextResponse.json(
      { ok: false, error: { code: "rate_limited", message: "Too many requests. Please wait a moment.", retryAfterSeconds: rate.retryAfterSeconds } },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const { requestId } = await context.params;
  if (!requestId || !/^[a-zA-Z0-9\-]+$/.test(requestId)) {
    return NextResponse.json(
      { ok: false, error: { code: "invalid_request", message: "Invalid request ID." } },
      { status: 400 }
    );
  }

  try {
    const { status, body } = await getVerificationStatus(requestId);
    if (status === 202) {
      return NextResponse.json({
        ok: true,
        pending: true,
        requestId,
        message: "Verification is still processing.",
      });
    }
    const result = normalizeVerifyResponse(body as Parameters<typeof normalizeVerifyResponse>[0]);
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    const mapped = toApiErrorPayload(err);
    const headers = mapped.payload.error.retryAfterSeconds
      ? { "Retry-After": String(mapped.payload.error.retryAfterSeconds) }
      : undefined;
    return NextResponse.json(mapped.payload, { status: mapped.status, headers });
  }
}
