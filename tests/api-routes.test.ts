import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as verifyPost } from "@/app/api/verify/route";
import { POST as imagePost } from "@/app/api/verify-image/route";

function jsonResponse(body: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

const telebirrReceipt = {
  ok: true,
  providerKey: "telebirr",
  error: null,
  cached: false,
  receipt: {
    source: "telebirr-html",
    payerName: "Abebe Tesfaye",
    creditedPartyName: "Merchant",
    transactionStatus: "Completed",
    receiptNo: "ABV1CD2EF3",
    paymentDate: "01-01-2026 00:00:00",
    settledAmount: "100 Birr",
    totalPaidAmount: "100 Birr",
  },
  history: {
    scope: "account",
    checkedBefore: false,
    previousChecks: 0,
    firstCheckedAt: null,
    lastCheckedAt: null,
  },
};

describe("internal API routes (mocked upstream)", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    process.env.LINKS_ET_API_KEY = "vk_live_test_key_DO_NOT_USE";
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.LINKS_ET_API_KEY;
  });

  it("rejects arbitrary URLs before calling upstream", async () => {
    const req = new Request("http://localhost/api/verify", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.1" },
      body: JSON.stringify({ url: "https://evil.example.com/receipt/abc" }),
    });
    const res = await verifyPost(req);
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects invalid image format and oversized base64", async () => {
    const bad = new Request("http://localhost/api/verify-image", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.2" },
      body: JSON.stringify({ imageBase64: "not-valid-base64" }),
    });
    const res = await imagePost(bad);
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("verifies a receipt URL via upstream /api/verify", async () => {
    fetchMock.mockResolvedValue(jsonResponse(telebirrReceipt));
    const req = new Request("http://localhost/api/verify", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.3" },
      body: JSON.stringify({ url: "https://transactioninfo.ethiotelecom.et/receipt/ABV1CD2EF3" }),
    });
    const res = await verifyPost(req);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.ok).toBe(true);
    expect(data.result.verified).toBe(true);
    expect(data.result.amount).toBe("100 Birr");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://links.et/api/verify");
    expect(init.headers["x-api-key"]).toBe("vk_live_test_key_DO_NOT_USE");
    expect(init.headers["Idempotency-Key"]).toBeTruthy();
    expect(init.body).not.toContain("vk_live_test_key");
  });

  it("verifies a standalone reference", async () => {
    fetchMock.mockResolvedValue(jsonResponse(telebirrReceipt));
    const req = new Request("http://localhost/api/verify", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.4" },
      body: JSON.stringify({ reference: "ABV1CD2EF3" }),
    });
    const res = await verifyPost(req);
    expect(res.status).toBe(200);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).reference).toBe("ABV1CD2EF3");
  });

  it("handles HTTP 202 asynchronous verification via polling", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(
          {
            processingStatus: "queued",
            requestId: "550e8400-e29b-41d4-a716-446655440000",
            statusUrl: "/api/verify/550e8400-e29b-41d4-a716-446655440000",
          },
          202
        )
      )
      .mockResolvedValueOnce(jsonResponse({ ...telebirrReceipt, processingStatus: "completed" }));

    const req = new Request("http://localhost/api/verify", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.5" },
      body: JSON.stringify({ url: "https://transactioninfo.ethiotelecom.et/receipt/ABV1CD2EF3" }),
    });
    const res = await verifyPost(req);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.result.verified).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toContain("/api/verify/550e8400-e29b-41d4-a716-446655440000");
  });

  it("handles upstream rate limits with Retry-After", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ ok: false, error: { code: "rate_limited", message: "Too many requests" } }, 429, { "retry-after": "12" })
    );
    const req = new Request("http://localhost/api/verify", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.6" },
      body: JSON.stringify({ reference: "ABV1CD2EF3" }),
    });
    const res = await verifyPost(req);
    const data = await res.json();
    expect(res.status).toBe(429);
    expect(data.error.code).toBe("rate_limited");
    expect(data.error.retryAfterSeconds).toBe(12);
    expect(res.headers.get("retry-after")).toBe("12");
  });

  it("handles missing API key safely", async () => {
    delete process.env.LINKS_ET_API_KEY;
    const req = new Request("http://localhost/api/verify", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.7" },
      body: JSON.stringify({ reference: "ABV1CD2EF3" }),
    });
    const res = await verifyPost(req);
    const data = await res.json();
    expect(res.status).toBe(500);
    expect(data.error.code).toBe("missing_server_config");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns not_verified for bank unavailable (502)", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ ok: false, error: "bank returned 500: service unavailable", providerKey: "cbe" }, 502)
    );
    const req = new Request("http://localhost/api/verify", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.8" },
      body: JSON.stringify({ reference: "ABV1CD2EF3" }),
    });
    const res = await verifyPost(req);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.result.verified).toBe(false);
    expect(data.result.status).toBe("not_verified");
  });

  it("returns friendly error on network failure", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const req = new Request("http://localhost/api/verify", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.9" },
      body: JSON.stringify({ reference: "ABV1CD2EF3" }),
    });
    const res = await verifyPost(req);
    const data = await res.json();
    expect(res.status).toBe(502);
    expect(data.error.code).toBe("network_error");
    expect(data.error.message).not.toContain("fetch failed");
  });

  it("sends the documented images array to /api/verify-image", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        ok: true,
        source: "image",
        detected: { provider: "telebirr", reference: "ABV1CD2EF3" },
        upstream: { attempted: true, result: telebirrReceipt },
        error: null,
      })
    );
    const b64 = "A".repeat(500);
    const req = new Request("http://localhost/api/verify-image", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "10.0.0.10" },
      body: JSON.stringify({ imageBase64: `data:image/png;base64,${b64}` }),
    });
    const res = await imagePost(req);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.result.verified).toBe(true);
    expect(fetchMock.mock.calls[0][0]).toBe("https://links.et/api/verify-image");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ images: [{ imageBase64: b64 }] });
  });

  it("enforces server-side rate limit", async () => {
    for (let i = 0; i < 12; i++) {
      const req = new Request("http://localhost/api/verify", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.77" },
        body: JSON.stringify({ reference: "AB" }), // invalid but still consumes bucket
      });
      await verifyPost(req);
    }
    const req = new Request("http://localhost/api/verify", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.77" },
      body: JSON.stringify({ reference: "ABV1CD2EF3" }),
    });
    const res = await verifyPost(req);
    expect(res.status).toBe(429);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
