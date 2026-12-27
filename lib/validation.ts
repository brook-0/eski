const SUPPORTED_HOSTS = new Set([
  "transactioninfo.ethiotelecom.et",
  "apps.cbe.com.et",
  "mb.cbe.com.et",
  "mbreciept.cbe.com.et",
  "cbepay1.cbe.com.et",
  "cbepay2.cbe.com.et",
  "cs.bankofabyssinia.com",
  "share.zemenbank.com",
  "awashpay.awashbank.com",
  "receipts.dashenbanksc.com",
  "receipt.dashensuperapp.com",
  "api.dashensuperapp.com",
  "m-pesabusiness.safaricom.et",
  "receipt.ebirr.com",
  "receipt.amharabank.com.et",
  "transaction.amharabank.com.et",
  "abaymobile.com.et",
  "transactioninfo.berhanonline.et",
  "obinfo.oromiabank.com",
  "receipt.ahadubank.com",
  "receipts.siinqeebank.com",
  "receipt.zamzambank.com.et",
  "et.hulubeje.com",
]);

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB raw file limit for upload UX (base64 expands ~33%)
export const MAX_IMAGE_BASE64_LENGTH = 5 * 1024 * 1024; // API limit: 5MB base64 per image
export const ACCEPTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/jpg", "image/webp"]);

export function isLikelyUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}

export function normalizeReferenceInput(value: string): string {
  return value.trim();
}

export function validateReceiptUrl(value: string): { ok: true; url: string } | { ok: false; message: string } {
  const trimmed = value.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, message: "Enter a valid receipt URL." };
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    return { ok: false, message: "Receipt URLs must start with http:// or https://." };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!SUPPORTED_HOSTS.has(hostname)) {
    return { ok: false, message: "This link is not from a supported bank receipt host. Please use a supported receipt link or upload a screenshot." };
  }

  return { ok: true, url: parsed.toString() };
}

export function validateReference(value: string): { ok: true; reference: string } | { ok: false; message: string } {
  const ref = value.trim();
  if (!ref) return { ok: false, message: "Enter a transaction reference or receipt link." };
  if (ref.length < 5) return { ok: false, message: "That reference looks too short. Please check and try again." };
  if (ref.length > 128) return { ok: false, message: "That reference is too long. Please check and try again." };
  // Allow common reference characters (alphanumerics, dash, underscore, slash, dot)
  if (!/^[A-Za-z0-9\-_/\.]+$/.test(ref)) {
    return { ok: false, message: "The reference contains unsupported characters. Use the reference number exactly as shown on the receipt." };
  }
  return { ok: true, reference: ref };
}

export function validateImageFile(file: { type: string; size: number; name?: string }): { ok: true } | { ok: false; message: string } {
  if (!ACCEPTED_IMAGE_TYPES.has(file.type.toLowerCase())) {
    return { ok: false, message: "Unsupported image format. Please upload a JPG, PNG, or WebP screenshot." };
  }
  if (file.size <= 0) {
    return { ok: false, message: "The selected file is empty." };
  }
  // Base64 inflates by ~4/3; keep raw under ~3.75MB to stay within 5MB base64 API limit.
  const maxRawBytes = Math.floor(MAX_IMAGE_BASE64_LENGTH * 3 / 4) - 64;
  if (file.size > maxRawBytes) {
    return { ok: false, message: "This image is too large. Please use an image under 3.5 MB." };
  }
  return { ok: true };
}

export function validateImageBase64(base64: string): { ok: true } | { ok: false; message: string } {
  if (!base64 || typeof base64 !== "string") {
    return { ok: false, message: "A screenshot image is required." };
  }
  // rough check for base64 payload
  const cleaned = base64.includes(",") ? base64.split(",").pop() || "" : base64;
  if (cleaned.length < 100) {
    return { ok: false, message: "The image data looks invalid. Please try uploading the screenshot again." };
  }
  if (cleaned.length > MAX_IMAGE_BASE64_LENGTH) {
    return { ok: false, message: "The image is too large. Please use a smaller screenshot (under 3.5 MB)." };
  }
  if (!/^[A-Za-z0-9+/=\r\n]+$/.test(cleaned)) {
    return { ok: false, message: "The image data is not valid base64." };
  }
  return { ok: true };
}

export function stripDataUrlPrefix(input: string): string {
  const trimmed = input.trim();
  const idx = trimmed.indexOf(",");
  if (trimmed.startsWith("data:") && idx !== -1) {
    return trimmed.slice(idx + 1);
  }
  return trimmed;
}
