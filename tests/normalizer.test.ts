import { describe, expect, it } from "vitest";
import { normalizeImageResponse, normalizeVerifyResponse } from "@/lib/receipt-normalizer";
import type { LinksEtImageResponse, LinksEtVerifyResponse } from "@/types/verification";

const telebirrSuccess: LinksEtVerifyResponse = {
  ok: true,
  providerKey: "telebirr",
  resolvedUrl: "https://transactioninfo.ethiotelecom.et/receipt/ABV1CD2EF3",
  httpStatus: 200,
  fetchedAt: "2026-01-01T00:00:00.000Z",
  error: null,
  cached: false,
  receipt: {
    source: "telebirr-html",
    payerName: "Test Sender",
    creditedPartyName: "Test Receiver",
    transactionStatus: "Completed",
    receiptNo: "ABV1CD2EF3",
    paymentDate: "01-01-2026 00:00:00",
    settledAmount: "100 Birr",
    totalPaidAmount: "102 Birr",
  },
  history: {
    scope: "account",
    checkedBefore: false,
    previousChecks: 0,
    firstCheckedAt: null,
    lastCheckedAt: null,
  },
};

describe("normalizeVerifyResponse", () => {
  it("normalizes a telebirr bank-confirmed receipt", () => {
    const r = normalizeVerifyResponse(telebirrSuccess);
    expect(r.verified).toBe(true);
    expect(r.provider).toBe("Telebirr");
    expect(r.providerKey).toBe("telebirr");
    expect(r.reference).toBe("ABV1CD2EF3");
    expect(r.amount).toBe("102 Birr");
    expect(r.currency).toBe("ETB");
    expect(r.sender).toBe("Test Sender");
    expect(r.receiver).toBe("Test Receiver");
    expect(r.transactionStatus).toBe("Completed");
    expect(r.previouslyChecked).toBe(false);
  });

  it("normalizes CBE JSON numeric amounts", () => {
    const res = normalizeVerifyResponse({
      ok: true,
      providerKey: "cbe",
      error: null,
      receipt: {
        source: "mb-json",
        payerName: "Abebe",
        receiverName: "Selam",
        reference: "FT00000001",
        transferredAmount: 260,
        totalAmount: 260.61,
        currency: "ETB",
        status: "COMPLETED",
        paymentDate: "2026-01-01T00:00:00Z",
      },
      history: {
        scope: "account",
        checkedBefore: true,
        previousChecks: 2,
        firstCheckedAt: "2026-01-01T00:00:00Z",
        lastCheckedAt: "2026-01-03T00:00:00Z",
      },
    } as LinksEtVerifyResponse);
    expect(res.verified).toBe(true);
    expect(res.provider).toBe("Commercial Bank of Ethiopia");
    expect(res.amount).toBe("260.61");
    expect(res.previouslyChecked).toBe(true);
    expect(res.previousChecks).toBe(2);
  });

  it("marks failed bank status as not verified", () => {
    const res = normalizeVerifyResponse({
      ok: true,
      providerKey: "cbe",
      error: null,
      receipt: {
        source: "mb-json",
        status: "FAILED",
        reference: "FT00000002",
        totalAmount: 100,
        currency: "ETB",
      },
    } as LinksEtVerifyResponse);
    expect(res.verified).toBe(false);
    expect(res.status).toBe("not_verified");
    expect(res.transactionStatus).toBe("FAILED");
  });

  it("does not treat a failed verification as verified", () => {
    const res = normalizeVerifyResponse({
      ok: false,
      error: "telebirr has no receipt under this number",
      providerKey: "telebirr",
    } as LinksEtVerifyResponse);
    expect(res.verified).toBe(false);
    expect(res.status).toBe("not_verified");
    expect(res.message).toContain("couldn't find");
  });

  it("handles typo correction using bank-confirmed suggestion", () => {
    const res = normalizeVerifyResponse({
      ok: false,
      error: "telebirr has no receipt under this number. Did you mean ABV0CD2EF3?",
      providerKey: "telebirr",
      typo: {
        reference: "ABVOCD2EF3",
        suggestion: "ABV0CD2EF3",
        message: "The 4th character of a telebirr number is always a digit.",
        verification: telebirrSuccess,
      },
    } as LinksEtVerifyResponse);
    expect(res.verified).toBe(true);
    expect(res.reference).toBe("ABV1CD2EF3");
    expect(res.message).toContain("typo");
  });
});

describe("normalizeImageResponse", () => {
  it("only trusts upstream.result.receipt and never OCR detection", () => {
    const res = normalizeImageResponse({
      ok: true,
      source: "image",
      detected: {
        provider: "telebirr",
        reference: "ABV1CD2EF3",
        confidence: 0.99,
        printedTime: "2026/01/01 09:30:00",
      },
      upstream: {
        attempted: true,
        url: "https://transactioninfo.ethiotelecom.et/receipt/ABV1CD2EF3",
        result: telebirrSuccess,
      },
      error: null,
    } as LinksEtImageResponse);
    expect(res.verified).toBe(true);
    expect(res.amount).toBe("102 Birr");
    expect(res.sender).toBe("Test Sender");
  });

  it("does not display OCR output when upstream did not confirm", () => {
    const res = normalizeImageResponse({
      ok: true,
      source: "image",
      detected: {
        provider: "telebirr",
        reference: "ABV1CD2EF3",
        confidence: 0.99,
      },
      upstream: {
        attempted: false,
        reason: "provider_needs_full_url",
        provider: "cbe",
      },
      error: null,
    } as LinksEtImageResponse);
    expect(res.verified).toBe(false);
    expect(res.status).toBe("inconclusive");
    expect(res.amount).toBeUndefined();
    expect(res.sender).toBeUndefined();
  });

  it("treats BOA QR payload as inconclusive (not bank-fetched)", () => {
    const res = normalizeImageResponse({
      ok: true,
      source: "image",
      upstream: {
        attempted: false,
        reason: "qr_receipt",
        provider: "boa",
        receipt: {
          source: "boa-qr",
          transactionReference: "FT00000003",
          totalAmount: 100,
          currency: "ETB",
        },
      },
      error: null,
    } as LinksEtImageResponse);
    expect(res.verified).toBe(false);
    expect(res.status).toBe("inconclusive");
    expect(res.amount).toBeUndefined();
    expect(res.sender).toBeUndefined();
  });
});
