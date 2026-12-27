import { describe, expect, it } from "vitest";
import {
  isLikelyUrl,
  stripDataUrlPrefix,
  validateImageBase64,
  validateImageFile,
  validateReceiptUrl,
  validateReference,
} from "@/lib/validation";

describe("receipt URL validation", () => {
  it("accepts documented provider hosts", () => {
    const r = validateReceiptUrl("https://transactioninfo.ethiotelecom.et/receipt/ABV1CD2EF3");
    expect(r.ok).toBe(true);
  });

  it("rejects arbitrary hosts to prevent SSRF", () => {
    const r = validateReceiptUrl("https://evil.example.com/receipt/abc");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain("supported bank");
  });

  it("rejects invalid URLs", () => {
    expect(validateReceiptUrl("not a url").ok).toBe(false);
    expect(validateReceiptUrl("ftp://transactioninfo.ethiotelecom.et/receipt/1").ok).toBe(false);
  });
});

describe("reference validation", () => {
  it("detects URLs", () => {
    expect(isLikelyUrl("https://apps.cbe.com.et/?id=ABC12345678")).toBe(true);
    expect(isLikelyUrl("ABV1CD2EF3")).toBe(false);
  });

  it("accepts valid reference numbers", () => {
    expect(validateReference("ABV1CD2EF3").ok).toBe(true);
    expect(validateReference("UAB1CD2EF3").ok).toBe(true);
  });

  it("rejects too-short or malformed references", () => {
    expect(validateReference("").ok).toBe(false);
    expect(validateReference("AB").ok).toBe(false);
    expect(validateReference("bad ref!@#").ok).toBe(false);
  });
});

describe("image validation", () => {
  it("accepts JPG/PNG/WebP under limit", () => {
    expect(validateImageFile({ type: "image/jpeg", size: 1024 }).ok).toBe(true);
    expect(validateImageFile({ type: "image/png", size: 1024 }).ok).toBe(true);
    expect(validateImageFile({ type: "image/webp", size: 1024 }).ok).toBe(true);
  });

  it("rejects unsupported formats", () => {
    expect(validateImageFile({ type: "application/pdf", size: 1024 }).ok).toBe(false);
    expect(validateImageFile({ type: "image/gif", size: 1024 }).ok).toBe(false);
  });

  it("rejects oversized images", () => {
    expect(validateImageFile({ type: "image/png", size: 10 * 1024 * 1024 }).ok).toBe(false);
  });

  it("strips data URL prefix and validates base64", () => {
    const b64 = "A".repeat(200);
    expect(stripDataUrlPrefix(`data:image/png;base64,${b64}`)).toBe(b64);
    expect(validateImageBase64(b64).ok).toBe(true);
    expect(validateImageBase64("A".repeat(6 * 1024 * 1024)).ok).toBe(false);
  });
});
