export type VerificationInputKind = "url" | "reference" | "image";

export interface VerifyRequestBody {
  url?: string;
  reference?: string;
  waitMs?: number;
}

export interface VerifyImageRequestBody {
  imageBase64: string;
}

export interface ReceiptHistory {
  scope: "account";
  checkedBefore: boolean;
  previousChecks: number;
  firstCheckedAt: string | null;
  lastCheckedAt: string | null;
}

export interface ReceiverCheck {
  match: boolean | null;
  account: "match" | "mismatch" | "not_shown" | "not_sent";
  name: "match" | "mismatch" | "not_shown" | "not_sent";
  receiver: {
    name: string | null;
    account: string | null;
  };
}

export interface AmountCheck {
  match: boolean | null;
  result: "exact" | "over" | "under" | null;
  expected: number;
  paid: number | null;
  difference: number | null;
}

export interface LinksEtErrorObject {
  code?: string;
  message?: string;
  [key: string]: unknown;
}

export interface LinksEtSuccessEnvelope {
  ok: true;
  providerKey: string;
  resolvedUrl?: string;
  httpStatus?: number;
  fetchedAt?: string;
  rawHtmlLength?: number;
  error: null;
  cached?: boolean;
  cachedFailure?: boolean;
  receipt?: Record<string, unknown>;
  history?: ReceiptHistory;
  receiverCheck?: ReceiverCheck;
  amountCheck?: AmountCheck;
  processingStatus?: "completed" | "queued";
  requestId?: string;
  statusUrl?: string;
  eventsUrl?: string;
}

export interface LinksEtFailureEnvelope {
  ok: false;
  providerKey?: string;
  resolvedUrl?: string;
  httpStatus?: number;
  fetchedAt?: string;
  rawHtmlLength?: number;
  error: string | LinksEtErrorObject | null;
  cached?: boolean;
  cachedFailure?: boolean;
  receipt?: Record<string, unknown> | null;
  history?: ReceiptHistory;
  processingStatus?: "completed" | "failed" | "queued";
  requestId?: string;
  statusUrl?: string;
  eventsUrl?: string;
  typo?: {
    reference: string;
    suggestion: string | null;
    message: string;
    verification: LinksEtSuccessEnvelope | LinksEtFailureEnvelope | null;
  };
}

export type LinksEtVerifyResponse = LinksEtSuccessEnvelope | LinksEtFailureEnvelope;

export interface LinksEtAsyncAccepted {
  processingStatus: "queued";
  requestId: string;
  statusUrl: string;
  eventsUrl?: string;
}

export interface LinksEtImageDetected {
  provider?: string;
  reference?: string | null;
  url?: string | null;
  confidence?: number;
  printedTime?: string | null;
  tokens?: Array<{ label: string; value: string }>;
}

export interface LinksEtImageUpstream {
  attempted: boolean;
  reason?: string;
  provider?: string;
  url?: string;
  via?: "qr" | "printed" | "reference";
  correctedFrom?: string;
  receipt?: Record<string, unknown>;
  error?: string;
  result?: LinksEtVerifyResponse & { quotaExceeded?: boolean };
}

export interface LinksEtImageResponse {
  ok?: boolean;
  source?: "image";
  fetchedAt?: string;
  detected?: LinksEtImageDetected;
  upstream?: LinksEtImageUpstream;
  receiverCheck?: ReceiverCheck;
  amountCheck?: AmountCheck;
  error?: string | LinksEtErrorObject | null;
}

export interface VerificationResult {
  verified: boolean;
  status: "verified" | "not_verified" | "pending" | "inconclusive";
  message: string;
  provider: string;
  providerKey?: string;
  reference?: string;
  amount?: string;
  currency?: string;
  sender?: string;
  receiver?: string;
  transactionDate?: string;
  transactionStatus?: string;
  previouslyChecked?: boolean;
  previousChecks?: number;
  firstCheckedAt?: string | null;
  lastCheckedAt?: string | null;
  verifiedAt?: string;
  receiptSource?: string;
  cached?: boolean;
  raw?: {
    receipt?: Record<string, unknown> | null;
  };
}

export interface ApiErrorPayload {
  ok: false;
  error: {
    code: string;
    message: string;
    retryAfterSeconds?: number;
  };
}

export interface ApiSuccessPayload {
  ok: true;
  result: VerificationResult;
}

export type ApiVerifyResponse = ApiSuccessPayload | ApiErrorPayload | { ok: true; pending: true; requestId: string; message: string };
