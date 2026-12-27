import { afterEach, describe, expect, it, vi } from "vitest";
import { LinksEtApiError, friendlyErrorMessage, toApiErrorPayload } from "@/lib/links-et";
import { checkRateLimit } from "@/lib/rate-limit";

describe("error handling", () => {
  it("maps rate limits with friendly wait message", () => {
    const err = new LinksEtApiError("Rate limit exceeded", {
      status: 429,
      code: "rate_limited",
      retryAfterSeconds: 42,
    });
    const { status, payload } = toApiErrorPayload(err);
    expect(status).toBe(429);
    expect(payload.error.code).toBe("rate_limited");
    expect(payload.error.message).toContain("42 seconds");
  });

  it("never leaks API keys or raw credentials in messages", () => {
    const err = new LinksEtApiError("invalid_key vk_live_secret123", {
      status: 401,
      code: "invalid_key",
    });
    const { payload } = toApiErrorPayload(err);
    expect(payload.error.message).not.toContain("vk_live_");
  });

  it("handles all documented error codes without exposing internals", () => {
    const codes = [
      "invalid_json", "invalid_request", "not_an_image", "image_too_large",
      "invalid_request_id", "not_found", "missing_key", "invalid_key",
      "revoked_key", "banned_ip", "rate_limited", "quota_exceeded",
      "image_cap_reached", "ocr_daily_cap_reached", "detection_failed",
    ];
    for (const code of codes) {
      const err = new LinksEtApiError("sensitive detail: vk_live_abc", { status: 400, code });
      expect(friendlyErrorMessage(err)).not.toContain("vk_live_");
    }
  });
});

describe("rate limiting", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("blocks after max requests in window", () => {
    const key = `test-${Math.random()}`;
    for (let i = 0; i < 3; i++) {
      expect(checkRateLimit(key, { windowMs: 60_000, max: 3 }).ok).toBe(true);
    }
    const blocked = checkRateLimit(key, { windowMs: 60_000, max: 3 });
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});
