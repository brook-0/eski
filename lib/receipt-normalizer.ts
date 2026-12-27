import type {
  LinksEtFailureEnvelope,
  LinksEtImageResponse,
  LinksEtSuccessEnvelope,
  LinksEtVerifyResponse,
  ReceiptHistory,
  VerificationResult,
} from "@/types/verification";

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function str(value: unknown): string | undefined {
  if (typeof value === "string") {
    const t = value.trim();
    return t ? t : undefined;
  }
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return undefined;
}

function money(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    // Format nicely but don't fake precision; keep as-is when integer-like.
    return value.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
  if (typeof value === "string") {
    const t = value.trim();
    return t || undefined;
  }
  return undefined;
}

function pickFirst(...values: unknown[]): string | undefined {
  for (const v of values) {
    const s = str(v);
    if (s) return s;
  }
  return undefined;
}

function pickMoney(...values: unknown[]): string | undefined {
  for (const v of values) {
    const m = money(v);
    if (m) return m;
  }
  return undefined;
}

function normalizeDate(value: unknown): string | undefined {
  const s = str(value);
  if (!s) return undefined;
  // Keep original if parsing fails; many bank formats are locale-specific.
  const d = new Date(s);
  if (!Number.isNaN(d.getTime()) && /\d{4}/.test(s)) {
    // Only format ISO-like / clearly parseable dates; otherwise preserve original.
    if (/T\d{2}:\d{2}/.test(s) || /^\d{4}-\d{2}-\d{2}/.test(s)) {
      return d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
    }
  }
  return s;
}

function mapProviderName(providerKey?: string, source?: string): string {
  const key = (providerKey || "").toLowerCase();
  const src = (source || "").toLowerCase();
  const map: Record<string, string> = {
    telebirr: "Telebirr",
    cbe: "Commercial Bank of Ethiopia",
    cbebirr: "CBE Birr",
    zemen: "Zemen Bank",
    boa: "Bank of Abyssinia",
    awashbank: "Awash Bank",
    dashen: "Dashen Bank",
    hulubeje: "HuluBeje",
    coopay: "COOPay Ebirr",
    kaafi: "Kaafi Ebirr",
    mpesa: "M-PESA",
    amharabank: "Amhara Bank",
    abaybank: "Abay Bank",
    berhanbank: "Berhan Bank",
    oromiabank: "Oromia Bank",
    ahadubank: "Ahadu Bank",
    siinqeebank: "Siinqee Bank",
    zamzambank: "ZamZam Bank",
  };
  if (key && map[key]) return map[key];
  if (src.includes("telebirr")) return "Telebirr";
  if (src === "cbebirr-pdf") return "CBE Birr";
  if (src.startsWith("cbe-") || src === "mb-json") return "Commercial Bank of Ethiopia";
  if (src.startsWith("zemen")) return "Zemen Bank";
  if (src.startsWith("boa")) return "Bank of Abyssinia";
  if (src.startsWith("awash")) return "Awash Bank";
  if (src.startsWith("dashen")) return "Dashen Bank";
  if (src.startsWith("mpesa")) return "M-PESA";
  if (src === "ebirr-html") return "Ebirr";
  if (src.startsWith("amhara")) return "Amhara Bank";
  if (src.startsWith("abay")) return "Abay Bank";
  if (src.startsWith("berhan")) return "Berhan Bank";
  if (src.startsWith("oromia")) return "Oromia Bank";
  if (src.startsWith("ahadu")) return "Ahadu Bank";
  if (src.startsWith("siinqee")) return "Siinqee Bank";
  if (src.startsWith("zamzam")) return "ZamZam Bank";
  if (src.startsWith("hulubeje")) return "HuluBeje";
  return providerKey || "Payment provider";
}

function inferCurrency(source: string, receipt: Record<string, unknown>): string | undefined {
  const explicit = pickFirst(receipt.currency);
  if (explicit) return explicit.toUpperCase();
  // Heuristic: most providers are ETB.
  const amountFields = [receipt.totalPaidAmount, receipt.totalAmount, receipt.settledAmount, receipt.amount, receipt.transferredAmount];
  for (const v of amountFields) {
    if (typeof v === "string") {
      if (/birr|etb/i.test(v)) return "ETB";
      if (/usd/i.test(v)) return "USD";
    }
  }
  // Default ETB for known Ethiopian providers when not stated.
  if (source) return "ETB";
  return undefined;
}

function extractStatus(source: string, receipt: Record<string, unknown>): string | undefined {
  const r = receipt;
  const nestedTx = asRecord(r.transaction);
  return pickFirst(
    r.transactionStatus,
    r.status,
    r.upstreamStatus,
    nestedTx?.status,
    nestedTx?.transactionStatus
  );
}

function isCompletedStatus(status: string | undefined): boolean {
  if (!status) return false;
  const s = status.toLowerCase().trim();
  return ["completed", "success", "successful", "paid", "settled", "posted"].some((k) => s === k || s.includes(k));
}

function isFailedStatus(status: string | undefined): boolean {
  if (!status) return false;
  const s = status.toLowerCase().trim();
  return ["failed", "reversed", "declined", "cancelled", "canceled", "expired"].some((k) => s === k || s.includes(k));
}

function normalizeReceiptFields(
  providerKey: string | undefined,
  receipt: Record<string, unknown>,
  history?: ReceiptHistory
): VerificationResult {
  const source = str(receipt.source) || "";
  const provider = mapProviderName(providerKey, source);
  const txStatus = extractStatus(source, receipt);
  const nestedTx = asRecord(receipt.transaction);
  const nestedCustomer = asRecord(receipt.customer);

  let reference: string | undefined;
  let amount: string | undefined;
  let sender: string | undefined;
  let receiver: string | undefined;
  let transactionDate: string | undefined;

  switch (source) {
    case "telebirr-html":
      reference = pickFirst(receipt.receiptNo);
      amount = pickMoney(receipt.totalPaidAmount, receipt.settledAmount);
      sender = pickFirst(receipt.payerName);
      receiver = pickFirst(receipt.creditedPartyName);
      transactionDate = normalizeDate(pickFirst(receipt.paymentDate));
      break;
    case "cbe-pdf":
      reference = pickFirst(receipt.reference);
      amount = pickMoney(receipt.totalAmount, receipt.transferredAmount);
      sender = pickFirst(receipt.payerName);
      receiver = pickFirst(receipt.receiverName);
      transactionDate = normalizeDate(pickFirst(receipt.paymentDate));
      break;
    case "mb-json":
      reference = pickFirst(receipt.reference, receipt.vatReceiptNo);
      amount = pickMoney(receipt.totalAmount, receipt.transferredAmount, receipt.creditAmount);
      sender = pickFirst(receipt.payerName);
      receiver = pickFirst(receipt.receiverName);
      transactionDate = normalizeDate(pickFirst(receipt.paymentDate));
      break;
    case "cbebirr-pdf":
      reference = pickFirst(receipt.reference, receipt.receiptNo, receipt.transactionId);
      amount = pickMoney(receipt.totalAmount, receipt.totalPaidAmount, receipt.transferredAmount, receipt.amount);
      sender = pickFirst(receipt.payerName, receipt.senderName, receipt.customerName);
      receiver = pickFirst(receipt.receiverName, receipt.creditedPartyName, receipt.beneficiaryName);
      transactionDate = normalizeDate(pickFirst(receipt.paymentDate, receipt.transactionDate, receipt.date));
      break;
    case "boa-json":
      reference = pickFirst(receipt.transactionReference, receipt.paymentReference);
      amount = pickMoney(receipt.totalAmount, receipt.transferredAmount);
      sender = pickFirst(receipt.payerName, receipt.senderName);
      receiver = pickFirst(receipt.receiverName);
      transactionDate = normalizeDate(pickFirst(receipt.transactionDate));
      break;
    case "zemen-pdf":
      reference = pickFirst(receipt.reference, receipt.paymentOrderNumber, receipt.invoiceNo);
      amount = pickMoney(receipt.totalAmountPaid, receipt.settledAmount);
      sender = pickFirst(receipt.payerName);
      receiver = pickFirst(receipt.recipientName);
      transactionDate = normalizeDate(pickFirst(receipt.date));
      break;
    case "awash-html":
      reference = pickFirst(nestedTx?.transactionId, receipt.transactionId);
      amount = pickMoney(nestedTx?.amount, receipt.amount);
      sender = pickFirst(nestedTx?.senderName, nestedCustomer?.customerName, receipt.senderName);
      receiver = pickFirst(nestedTx?.beneficiaryName, receipt.beneficiaryName);
      transactionDate = normalizeDate(pickFirst(nestedTx?.transactionTime, receipt.transactionTime));
      break;
    case "dashen-pdf":
    case "dashen-html":
      reference = pickFirst(receipt.reference, receipt.transactionId, receipt.receiptNo);
      amount = pickMoney(receipt.totalAmount, receipt.amount, receipt.transferredAmount, receipt.settledAmount);
      sender = pickFirst(receipt.payerName, receipt.senderName, receipt.customerName);
      receiver = pickFirst(receipt.receiverName, receipt.beneficiaryName, receipt.creditedPartyName);
      transactionDate = normalizeDate(pickFirst(receipt.transactionDate, receipt.paymentDate, receipt.date));
      break;
    case "mpesa-pdf":
      reference = pickFirst(receipt.transactionId, receipt.receiptNumber);
      amount = pickMoney(receipt.total, receipt.settledAmount);
      sender = pickFirst(receipt.payerName);
      receiver = pickFirst(receipt.receiverName);
      transactionDate = normalizeDate(pickFirst(receipt.transactionDate));
      break;
    case "ebirr-html":
      reference = pickFirst(receipt.transactionId, receipt.reference, receipt.receiptNo);
      amount = pickMoney(receipt.totalAmount, receipt.amount, receipt.transferredAmount);
      sender = pickFirst(receipt.payerName, receipt.senderName, receipt.customerName);
      receiver = pickFirst(receipt.receiverName, receipt.beneficiaryName, receipt.creditedPartyName);
      transactionDate = normalizeDate(pickFirst(receipt.transactionDate, receipt.paymentDate, receipt.date));
      break;
    case "amhara-json":
    case "zamzam-json":
      reference = pickFirst(receipt.reference, receipt.transactionId, receipt.receiptNo);
      amount = pickMoney(receipt.totalAmount, receipt.amount, receipt.transferredAmount, receipt.settledAmount);
      sender = pickFirst(receipt.payerName, receipt.senderName, receipt.customerName);
      receiver = pickFirst(receipt.receiverName, receipt.beneficiaryName, receipt.creditedPartyName);
      transactionDate = normalizeDate(pickFirst(receipt.transactionDate, receipt.paymentDate, receipt.date));
      break;
    case "abay-html":
    case "berhan-pdf":
    case "oromia-pdf":
    case "ahadu-pdf":
    case "siinqee-pdf":
    case "hulubeje-dxxrdv":
    case "boa-qr":
      reference = pickFirst(receipt.reference, receipt.transactionReference, receipt.transactionId, receipt.receiptNo);
      amount = pickMoney(receipt.totalAmount, receipt.amount, receipt.transferredAmount, receipt.settledAmount, receipt.totalPaidAmount);
      sender = pickFirst(receipt.payerName, receipt.senderName, receipt.customerName);
      receiver = pickFirst(receipt.receiverName, receipt.beneficiaryName, receipt.creditedPartyName, receipt.recipientName);
      transactionDate = normalizeDate(pickFirst(receipt.transactionDate, receipt.paymentDate, receipt.date));
      break;
    default:
      // Generic fallback for unknown/new sources.
      reference = pickFirst(receipt.reference, receipt.transactionReference, receipt.transactionId, receipt.receiptNo, receipt.paymentReference);
      amount = pickMoney(receipt.totalAmount, receipt.totalPaidAmount, receipt.amount, receipt.transferredAmount, receipt.settledAmount, receipt.total);
      sender = pickFirst(receipt.payerName, receipt.senderName, receipt.customerName, nestedCustomer?.customerName);
      receiver = pickFirst(receipt.receiverName, receipt.beneficiaryName, receipt.creditedPartyName, receipt.recipientName);
      transactionDate = normalizeDate(pickFirst(receipt.transactionDate, receipt.paymentDate, receipt.date, nestedTx?.transactionTime));
      break;
  }

  // Generic fallback fill-ins (in case source-specific missed a field).
  reference = reference || pickFirst(receipt.reference, receipt.transactionReference, receipt.transactionId, receipt.receiptNo, receipt.paymentReference);
  amount = amount || pickMoney(receipt.totalAmount, receipt.totalPaidAmount, receipt.amount, receipt.transferredAmount, receipt.settledAmount, receipt.total);
  sender = sender || pickFirst(receipt.payerName, receipt.senderName, receipt.customerName);
  receiver = receiver || pickFirst(receipt.receiverName, receipt.beneficiaryName, receipt.creditedPartyName, receipt.recipientName);
  transactionDate = transactionDate || normalizeDate(pickFirst(receipt.transactionDate, receipt.paymentDate, receipt.date));

  const currency = inferCurrency(source, receipt);
  const completed = isCompletedStatus(txStatus);
  const failed = isFailedStatus(txStatus);

  const status: VerificationResult["status"] = failed ? "not_verified" : "verified";
  const message = failed
    ? "The bank confirms this receipt, but the transaction status is not completed."
    : completed
      ? "Receipt confirmed by the bank."
      : "Receipt confirmed by the bank. Check the transaction status shown below.";

  return {
    verified: !failed,
    status,
    message,
    provider,
    providerKey,
    reference,
    amount,
    currency,
    sender,
    receiver,
    transactionDate,
    transactionStatus: txStatus || (completed ? "Completed" : undefined),
    previouslyChecked: history?.checkedBefore,
    previousChecks: history?.previousChecks,
    firstCheckedAt: history?.firstCheckedAt ?? undefined,
    lastCheckedAt: history?.lastCheckedAt ?? undefined,
    verifiedAt: new Date().toISOString(),
    receiptSource: source || undefined,
    raw: { receipt },
  };
}

export function normalizeVerifyResponse(response: LinksEtVerifyResponse): VerificationResult {
  // Handle typo case: if top-level failed but typo.verification is a successful bank-confirmed receipt,
  // we can surface the verified receipt but make clear it was found via corrected reference.
  if (!response.ok) {
    const failure = response as LinksEtFailureEnvelope;
    const typoVerification = failure.typo?.verification;
    if (typoVerification && typoVerification.ok && typoVerification.receipt) {
      const normalized = normalizeReceiptFields(
        typoVerification.providerKey,
        typoVerification.receipt,
        typoVerification.history
      );
      return {
        ...normalized,
        message:
          failure.typo?.suggestion
            ? `Receipt confirmed by the bank for ${failure.typo.suggestion}. The reference you entered appears to have a typo.`
            : "Receipt confirmed by the bank (corrected reference).",
      };
    }

    const msg = typeof failure.error === "string"
      ? failure.error
      : (failure.error && typeof failure.error === "object" && "message" in failure.error && typeof failure.error.message === "string")
        ? failure.error.message
        : "Unable to verify this transaction.";

    return {
      verified: false,
      status: "not_verified",
      message: friendlyFailureMessage(msg, failure),
      provider: mapProviderName(failure.providerKey),
      providerKey: failure.providerKey,
      previouslyChecked: failure.history?.checkedBefore,
      previousChecks: failure.history?.previousChecks,
      verifiedAt: new Date().toISOString(),
      raw: { receipt: failure.receipt ?? null },
    };
  }

  const success = response as LinksEtSuccessEnvelope;
  if (!success.receipt) {
    return {
      verified: false,
      status: "inconclusive",
      message: "The verification completed but no bank receipt details were returned.",
      provider: mapProviderName(success.providerKey),
      providerKey: success.providerKey,
      verifiedAt: new Date().toISOString(),
      raw: { receipt: null },
    };
  }

  const normalized = normalizeReceiptFields(success.providerKey, success.receipt, success.history);
  // Mark cached failures? (shouldn't appear as ok) 
  return {
    ...normalized,
    cached: success.cached,
  };
}

export function normalizeImageResponse(response: LinksEtImageResponse): VerificationResult {
  const upstream = response.upstream;

  if (!upstream) {
    return {
      verified: false,
      status: "inconclusive",
      message: "We could not read a verifiable receipt from this screenshot.",
      provider: "Unknown",
      verifiedAt: new Date().toISOString(),
    };
  }

  // BOA QR case: receipt extracted from QR, not bank-fetched. Spec requires bank-confirmed info only.
  if (!upstream.attempted && upstream.reason === "qr_receipt") {
    return {
      verified: false,
      status: "inconclusive",
      message:
        "A receipt was read from the QR code, but it was not confirmed directly with the bank. Treat this as unverified and confirm using the official receipt link when possible.",
      provider: mapProviderName(upstream.provider),
      providerKey: upstream.provider,
      verifiedAt: new Date().toISOString(),
    };
  }

  if (!upstream.attempted) {
    const reason = upstream.reason;
    const message = (() => {
      switch (reason) {
        case "unsupported_provider":
          return "We couldn't recognize a supported receipt in this screenshot. Try a clearer screenshot or enter the receipt link/reference.";
        case "no_reference":
          return "We couldn't read a transaction reference from this screenshot. Try a clearer image or enter the reference manually.";
        case "provider_needs_full_url":
          return "We detected the receipt, but this provider requires the full receipt link for confirmation. Please paste the receipt URL instead.";
        case "verifier_threw":
          return "We couldn't confirm this screenshot right now. Please try again or use the receipt link/reference.";
        default:
          return "We couldn't confirm this screenshot. Please try a clearer image or use the receipt link/reference.";
      }
    })();
    return {
      verified: false,
      status: "inconclusive",
      message,
      provider: mapProviderName(upstream.provider, undefined),
      providerKey: upstream.provider,
      verifiedAt: new Date().toISOString(),
    };
  }

  const result = upstream.result;
  if (!result) {
    return {
      verified: false,
      status: "inconclusive",
      message: "The screenshot was read, but no bank confirmation result was returned. Please try again.",
      provider: mapProviderName(upstream.provider),
      providerKey: upstream.provider,
      verifiedAt: new Date().toISOString(),
    };
  }

  if (result.ok && result.receipt) {
    const normalized = normalizeReceiptFields(result.providerKey || upstream.provider, result.receipt, result.history);
    return {
      ...normalized,
      cached: result.cached,
      message: isFailedStatus(normalized.transactionStatus)
        ? "The bank confirms this receipt, but the transaction status is not completed."
        : isCompletedStatus(normalized.transactionStatus)
          ? "Receipt confirmed by the bank."
          : "Receipt confirmed by the bank. Check the transaction status shown below.",
    };
  }

  // Upstream attempted but not ok.
  const failure = result as LinksEtFailureEnvelope;
  // Typo correction case
  if (failure.typo?.verification && failure.typo.verification.ok && failure.typo.verification.receipt) {
    const normalized = normalizeReceiptFields(
      failure.typo.verification.providerKey || upstream.provider,
      failure.typo.verification.receipt,
      failure.typo.verification.history
    );
    return {
      ...normalized,
      message: failure.typo.suggestion
        ? `Receipt confirmed by the bank for ${failure.typo.suggestion}. The reference on the screenshot appears to have a typo.`
        : "Receipt confirmed by the bank (corrected reference).",
    };
  }

  const errObj = (failure.error && typeof failure.error === "object") ? (failure.error as Record<string, unknown>) : null;
  const errMsg = typeof failure.error === "string"
    ? failure.error
    : (errObj && typeof errObj.message === "string")
      ? errObj.message
      : "Unable to verify this transaction.";

  return {
    verified: false,
    status: "not_verified",
    message: friendlyFailureMessage(errMsg, failure),
    provider: mapProviderName(failure.providerKey || upstream.provider),
    providerKey: failure.providerKey || upstream.provider,
    reference: str(asRecord(failure.receipt ?? undefined)?.reference) || failure.typo?.reference,
    previouslyChecked: failure.history?.checkedBefore,
    previousChecks: failure.history?.previousChecks,
    verifiedAt: new Date().toISOString(),
    raw: { receipt: (failure.receipt as Record<string, unknown> | null) ?? null },
  };
}

function friendlyFailureMessage(msg: string, failure: LinksEtFailureEnvelope): string {
  const lower = msg.toLowerCase();
  if (lower.includes("no receipt") || lower.includes("not found") || lower.includes("could not find")) {
    return "We couldn't find a matching receipt for this transaction. Please check the reference or link and try again.";
  }
  if (lower.includes("mistyped") || lower.includes("did you mean") || failure.typo) {
    return failure.typo?.message || "The reference number looks mistyped. Please check it and try again.";
  }
  if (lower.includes("bank marks this transfer failed") || lower.includes("transfer failed")) {
    return "The bank receipt was found, but the bank marks this transfer as failed.";
  }
  if (lower.includes("timed out") || lower.includes("timeout") || lower.includes("gave up waiting")) {
    return "The bank's receipt service is taking too long to respond. Please try again in a moment.";
  }
  if (lower.includes("unsupported") || lower.includes("not resolve to a supported provider")) {
    return "This receipt format or provider is not currently supported. Please check the supported banks list.";
  }
  if (lower.includes("busy") || lower.includes("slot")) {
    return "The bank's receipt service is busy right now. Please try again in a moment.";
  }
  // Default: keep it safe but somewhat helpful.
  return "Unable to verify this transaction. Please confirm the details and try again.";
}
