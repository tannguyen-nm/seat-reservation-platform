# Seat Reservation Platform

Public seat reservation platform. 3 seats, authenticated users, Stripe Checkout payment flow.
Stack: **Next.js 16** · **PostgreSQL + Prisma 7** · **NextAuth.js v5** · **Stripe** · **TypeScript**

## Architecture

Clean Architecture (4 layers) + Outbox pattern for reliable event delivery + `SELECT FOR UPDATE NOWAIT` for concurrent booking prevention.

```
Presentation (Next.js)  →  Application (Use Cases)  →  Domain (Pure TS)
                                                      ↑
                        Infrastructure (Prisma · Auth · MockPayment)
```

## Quick Start

### Prerequisites

- Node.js 20+
- PostgreSQL (local or [Supabase](https://supabase.com) free tier)

### Setup

```bash
npm install
cp .env.example .env
# Edit .env — set DATABASE_URL and AUTH_SECRET

npx prisma migrate dev --name init
npm run db:seed
npm run dev
```

Open http://localhost:3000

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `AUTH_SECRET` | Yes | JWT secret — `openssl rand -base64 32` |
| `NEXTAUTH_URL` | Yes | App URL (default `http://localhost:3000`) |
| `STRIPE_SECRET_KEY` | Yes | Stripe secret key (`sk_...`) |
| `STRIPE_WEBHOOK_SECRET` | Yes | Stripe webhook signing secret (`whsec_...`) |
| `CRON_SECRET` | No | Protects `GET /api/outbox/process`; required in prod for Vercel Cron auth |

## Test Cards

| Card Number | Result |
|---|---|
| `4242 4242 4242 4242` | Always succeeds |
| `4000 0000 0000 0002` | Always declined |
| Any other | 80% success / 20% decline |

## User Flow

1. Register or login (`/auth/register`)
2. Select an available seat (green card)
3. Seat held for **10 minutes** — go to payment
4. Redirected to Stripe Checkout → pay with a test card
5. Success: seat reserved (red) + confirmation
6. Failure/cancel: seat released, try another

## API Routes

| Method | Route | Auth | Description |
|---|---|---|---|
| GET | `/api/seats` | No | List all seats with derived status |
| POST | `/api/seats/[id]/hold` | Yes | Hold seat for 10 min (transactional) |
| POST | `/api/checkout` | Yes | Create a Stripe Checkout session for a held reservation |
| POST | `/api/webhook/stripe` | Stripe signature | Confirms reservation on `checkout.session.completed` |
| POST | `/api/payment/process` | Yes | Mock-payment path (`MockPaymentService`); not used by the current UI, kept for offline/deterministic testing |
| GET | `/api/outbox/process` | Internal | Drain pending outbox events |
| POST | `/api/auth/register` | No | Create account |
| GET | `/api/health` | No | Health check |

## Key Design Decisions

| Decision | Choice | Why |
|---|---|---|
| Race conditions | `SELECT FOR UPDATE NOWAIT` | Instant 409 on concurrent hold — no queuing |
| Event reliability | Outbox pattern | Atomic reservation + event write; at-least-once delivery |
| Seat status | Derived from reservations | Single source of truth; no dual-write risk |
| Auth | NextAuth JWT, 90-day | Zero external config; `maxAge: 90 * 24 * 60 * 60` |
| Payment | Stripe Checkout, with `MockPaymentService` kept for offline testing | Real payment flow; mock path available for deterministic failure testing without hitting Stripe |

## Testing

```bash
npm test            # run once
npm run test:watch  # watch mode
npm run test:coverage
npm run precheck    # typecheck + lint + test + build
```

## Production Next Steps

- Add `pg_cron` or BullMQ for scheduled expiry at `expiresAt`
- Supabase Realtime for live seat status without page refresh
- `tokenVersion` on User model for JWT invalidation

## Further Reading

- [DEPLOYMENT.md](./DEPLOYMENT.md) — deploy to Vercel
- [docs/structure.md](./docs/structure.md) — codebase layout
- [docs/guideline.md](./docs/guideline.md) — dev guidelines
