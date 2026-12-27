# Eski

**Verify payments. Instantly.**

Eski is a simple, privacy-conscious website for verifying Ethiopian bank and mobile payment receipts at the source. Users can upload a receipt screenshot, enter a compatible transaction reference, or paste a receipt URL. Only bank-confirmed receipt details are shown as verified.

Eski is not a banking application. It does not handle transfers, account access, or payment processing.

## Features

- **Screenshot verification** with drag-and-drop, mobile gallery selection, preview, format/size validation and privacy notice.
- **Reference & receipt URL verification** with automatic detection and host allow-listing.
- **Bank-confirmed results only** — OCR-extracted screenshot data is never used as proof of payment.
- **Normalized provider output** across 17 Ethiopian banks/wallets plus HuluBeje POS receipts.
- **Asynchronous verification support** (HTTP 202 + status polling) and unique `Idempotency-Key` per attempt.
- **Verification states** for verified receipts, completed/failed bank status, previously checked receipts, unsupported receipts, rate limits, and service errors.
- **Supported Banks** and **How It Works** modals, plus a Privacy page describing data handling.
- **Responsive, accessible interface** built with Next.js App Router, TypeScript, Tailwind CSS and Lucide icons.

## Technology stack

- Next.js 16 (App Router) + React 19
- TypeScript
- Tailwind CSS 4
- Lucide React
- Server-side Route Handlers (`/api/verify`, `/api/verify-image`, `/api/verify-status/[requestId]`)
- Vitest for mocked automated tests

## API integration

Eski uses the [links.et](https://links.et) API on the server:

- `POST https://links.et/api/verify` — receipt URL or compatible reference (`url` / `reference`, `waitMs`)
- `POST https://links.et/api/verify-image` — screenshot (`images: [{ imageBase64 }]`)
- `GET https://links.et/api/verify/:requestId` — status polling for HTTP 202 responses
- Authentication: `x-api-key` header from `LINKS_ET_API_KEY`
- Idempotency: fresh UUID `Idempotency-Key` header per verification attempt

The API key is only read in server-side code (`lib/links-et.ts`) and is never sent to the browser, committed to git, or included in error responses.

## Local setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the environment example and set your key:

   ```bash
   cp .env.example .env.local
   ```

   Then set `LINKS_ET_API_KEY` in `.env.local` to your key from [links.et/dashboard/keys](https://links.et/dashboard/keys).

3. Run the development server:

   ```bash
   npm run dev
   ```

4. Open `http://localhost:3000`.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `LINKS_ET_API_KEY` | Yes | Server-side links.et API key (`vk_live_...`). Never expose publicly. |

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Automated tests mock upstream API responses so they do not consume API credits.

## Deployment

GitHub Pages only hosts static files and cannot run server-side Route Handlers securely, so Eski is designed for a free full-stack host such as **Vercel**:

1. Push the repo to GitHub.
2. Import the repository in Vercel.
3. Add `LINKS_ET_API_KEY` under **Project Settings → Environment Variables** (Production, Preview and Development as needed).
4. Deploy. Frontend and backend run on the same origin, so no CORS or public API URL is needed.

Vercel's Hobby (free) plan supports this Next.js application, with fair-use limits on bandwidth, build minutes, and serverless function execution time. Long-running verification calls use `waitMs: 4000` and status polling to stay well within typical function timeouts. API credits/quotas are governed by your links.et plan.

If you deploy the backend separately, you must proxy `/api/*` to the backend origin from your frontend host so the API key stays server-side. Do not set `NEXT_PUBLIC_*` variables for the key.

## Privacy and data handling

- Uploaded screenshots are not stored in an Eski database.
- Eski does not permanently store receipt details or cache sensitive verification responses.
- Receipt URLs/references and screenshots are sent to links.et to verify with the payment provider. Per links.et's documentation, screenshots submitted to `/api/verify-image` are retained in a private bucket until the account owner requests deletion from their dashboard, then permanently deleted 30 days later. Receipt links or references do not involve screenshot retention. See `/privacy` for full details.

## Known limitations

- Standalone reference-only verification is supported only for compatible providers (Telebirr and M-PESA); other providers require the full receipt URL or a screenshot.
- Screenshot verification depends on the provider's detector and may return an inconclusive result for unclear or unsupported screenshots.
- Bank availability varies by provider; a failed lookup may reflect a temporary bank outage rather than an invalid receipt.
- Server-side request rate limiting is best-effort in-memory per instance. For high-traffic multi-instance deployments, add platform-level rate limiting or a shared store.
- A receipt lookup that succeeds does not automatically mean the transfer completed — the bank-reported transaction status is displayed separately.

## License

MIT
