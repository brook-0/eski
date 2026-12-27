import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { verifyImage, toApiErrorPayload } from "@/lib/links-et";
import { normalizeImageResponse } from "@/lib/receipt-normalizer";
import { stripDataUrlPrefix, validateImageBase64 } from "@/lib/validation";
import crypto from "crypto";

export const runtime = "nodejs";
export const maxDuration = 60;

type Body = {
  imageBase64?: string;
  image?: string;
};

export async function POST(request: Request) {
  const ip = getClientIp(request.headers);
  const rate = checkRateLimit(`verify-image:${ip}`, { windowMs: 60_000, max: 6 });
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

  const raw = typeof body.imageBase64 === "string" ? body.imageBase64 : typeof body.image === "string" ? body.image : "";
  const base64 = stripDataUrlPrefix(raw);
  const validation = validateImageBase64(base64);
  if (!validation.ok) {
    return NextResponse.json({ ok: false, error: { code: "invalid_request", message: validation.message } }, { status: 400 });
  }

  try {
    const idempotencyKey = crypto.randomUUID();
    const response = await verifyImage(base64, { idempotencyKey });
    const result = normalizeImageResponse(response);
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    const mapped = toApiErrorPayload(err);
    const headers = mapped.payload.error.retryAfterSeconds
      ? { "Retry-After": String(mapped.payload.error.retryAfterSeconds) }
      : undefined;
    return NextResponse.json(mapped.payload, { status: mapped.status, headers });
  }
}
