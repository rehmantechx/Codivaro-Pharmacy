# Architecture: Codivaro Pharmacy

Team Codivaro, IntraTech 3.0, Problem No. 6, DRAP 2026 Serialized Pharmacy Expiry and Anti-Counterfeit Dispensing Hub. Members: Abdur Rehman, Fa25-BSCS-201, rehmantechx, and M. Awais, Fa25-BSCS-227, imuha01-tech.

This document describes the architecture as submitted on Day 1, and the backend that is planned for Day 2. Day 1 is frontend, demo data, and a clean API client layer. Day 2 connects the live Neon backend. Nothing in this document claims a live backend on Day 1.

## System overview

Codivaro Pharmacy is a single-pharmacy dispensing hub with two roles, Pharmacist and Medical Auditor, and one shared rule: a pack dispenses only if its serial passes every server check.

```text
Browser (Next.js, React, Tailwind)
  -> Frontend API client, lib/api.ts, with interceptors
  -> Route guards, lib/auth.ts, pharmacist and auditor pages
  -> GS1 parser and validators, lib/gs1.ts
  -> Demo store, lib/store.ts, Day 1 only, browser state

Day 2, live path:
Browser
  -> Next.js Route Handlers, app/api/*, server-side validation
  -> Neon Auth, JWT, role claim
  -> Neon Postgres, Row-Level Security, Postgres functions
  -> Tables: medicines, batches, serials, dispenses, recalls, audit_log
```

The pharmacist counter is the main flow. The auditor view is read-only except for recall. The architecture page at /architecture in the app shows the same stack, endpoints, and security boundaries in the interface.

## Freemium stack

| Layer | Choice | Why it fits | Cost |
| --- | --- | --- | --- |
| Frontend framework | Next.js 16, App Router, TypeScript, React 19 | Server components, route handlers for Day 2 APIs, TypeScript for the GS1 and money rules | Free, open source |
| Styling | Tailwind CSS 4 | Responsive desktop and mobile from one codebase | Free, open source |
| Hosting | Vercel | Next.js native hosting, preview deployments, HTTPS | Free tier |
| Database | Neon Postgres | Postgres functions for atomic FEFO, unique constraints for serials, RLS for roles | Free tier |
| Auth | Neon Auth | Email login, JWT, role claim for pharmacist and auditor | Free tier |
| Barcode rendering | bwip-js | Maintained barcode library, DataMatrix rendering in the browser | Free, open source |
| Source control | GitHub, public repository | Required by the competition, commit history is the proof of work | Free |

No paid service is used on Day 1 or planned for Day 2. No secret is committed. Environment variables are listed in `.env.example` and are placeholders only.

## Data model

### medicines

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid, primary key | Server generated |
| name | text | For example, Panadol Extra 500mg |
| gtin | text, unique | 14-digit GTIN, check digit validated |
| strength | text | For example, 500mg |
| form | text | Tablet, capsule, syrup |
| created_at | timestamptz | Server time |

### batches

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid, primary key | Server generated |
| medicine_id | uuid, references medicines | |
| batch_no | text | Lot number, up to 20 characters, for example PAN-2601 |
| expiry_date | date | Pack expiry, from AI (17) YYMMDD |
| manufacture_date | date | Used to decide Exempt status |
| quantity | integer | Packs received in this batch |
| quantity_remaining | integer | Decremented only by a successful dispense |
| supplier | text | Supplier name |
| status | text | Active, Recalled, Quarantined, Expired |
| exempt | boolean | True when manufacture_date is before 9 October 2026 |
| created_at | timestamptz | Server time |

A batch is Exempt when its manufacture date is before 9 October 2026. Exempt batches remain legal to sell without a serial, and are displayed as Exempt, never as fake.

### serials

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid, primary key | Server generated |
| batch_id | uuid, references batches | |
| gtin | text | Must match the batch medicine GTIN |
| serial | text, unique | GS1 alphanumeric serial, 6 to 20 characters, letters, digits, hyphen, underscore, AI (21). Our own batches use randomised 12-character hex serials |
| status | text | Available, Used, Quarantined |
| dispensed_at | timestamptz, nullable | Set once, on successful dispense |
| dispensed_by | uuid, nullable, references users | Pharmacist who dispensed it |

The unique constraint on `serial` is the duplicate block. A second dispense of the same serial fails at the database, not only in the interface.

### dispenses

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid, primary key | Server generated |
| serial_id | uuid, references serials | |
| batch_id | uuid, references batches | |
| medicine_id | uuid, references medicines | |
| pharmacist_id | uuid, references users | |
| dispensed_at | timestamptz | Server time, never client time |
| patient_ref | text, nullable | Counter reference only, no patient name in Day 1 demo |

### recalls

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid, primary key | Server generated |
| batch_id | uuid, references batches | |
| reason | text | Auditor reason, required |
| recalled_by | uuid, references users | Auditor only |
| recalled_at | timestamptz | Server time |
| serials_quarantined | integer | Count of serials moved to Quarantined by this recall, plus packs quarantined from remaining stock, which also sets quantity_remaining to 0 |

### audit_log

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid, primary key | Server generated |
| actor_id | uuid, references users | Who acted, or demo role on Day 1 |
| actor_role | text | Pharmacist or Medical Auditor |
| action | text | BATCH_REGISTERED, DISPENSED, RECALL_RUN, BLOCKED_DUPLICATE, BLOCKED_EXPIRED, BLOCKED_EXPIRY_MISMATCH, BLOCKED_FEFO, BLOCKED_FORMAT, BLOCKED_GTIN, BLOCKED_MISMATCH, BLOCKED_OUT_OF_STOCK, BLOCKED_RECALLED, BLOCKED_UNKNOWN |
| serial | text, nullable | Serial involved, if any |
| batch_no | text, nullable | Batch involved, if any |
| reason | text | Exact reason, for example DUPLICATE, EXPIRED, RECALLED |
| created_at | timestamptz | Server time |

The audit log is append-only. Day 2 enforces this in the database: no UPDATE and no DELETE granted to any role, and no interface action edits or deletes an entry.

## API endpoints

Day 1 endpoints are implemented by the frontend API client, `lib/api.ts`, against the demo store. Day 2 moves the same endpoints to Next.js Route Handlers backed by Neon Postgres functions. The method, path, and purpose do not change between Day 1 and Day 2.

| Method and path | Purpose | Auth | Server rules, Day 2 |
| --- | --- | --- | --- |
| GET /api/medicines | List medicines with GTIN and stock | Pharmacist, Auditor | RLS, both roles read |
| POST /api/batches | Register a batch | Pharmacist only | Validate GTIN check digit, expiry format, manufacture date, set Exempt flag, write audit log |
| GET /api/batches | List batches with expiry risk | Pharmacist, Auditor | RLS, both roles read, expiry risk computed server-side |
| GET /api/batches?medicine_id=...&fefo=true | FEFO suggestion for a medicine | Pharmacist only | Earliest-expiry eligible batch first, exclude Expired, Recalled, Quarantined |
| POST /api/dispense | Dispense one pack by GS1 string or serial | Pharmacist only | Parse GS1 server-side, validate GTIN, check batch, recalled, duplicate, expired, FEFO block, serial-batch and GTIN match, scanned expiry match, and stock, in one Postgres transaction, lock the serial row, mark Used, decrement batch, write audit log, reject with a specific reason on any failure |
| GET /api/serials/:serial | Verify one serial | Pharmacist, Auditor | Return status Available, Used, Quarantined, plus batch and first dispense details if Used |
| POST /api/recall | Recall a batch | Auditor only | Quarantine every remaining serial and every remaining pack in the batch in one transaction, set quantity_remaining to 0, list already-dispensed serials for trace, write audit log |
| GET /api/quarantine | List quarantined serials and batches | Auditor only | RLS, auditor only |
| GET /api/audit-log | List audit entries, newest first | Auditor only, Pharmacist sees own dispenses only | RLS, auditor reads all, pharmacist reads own actions only, no UPDATE, no DELETE |
| GET /api/expiry-risk | Expiring in 30, 60, 90 days | Pharmacist, Auditor | Computed server-side from batch expiry and remaining quantity |

Every POST endpoint validates its input on the server on Day 2, even if the frontend already validated it. Client-side validation is a user experience aid, never a security boundary.

## API flow, dispense

```text
Pharmacist pastes GS1 string at the counter
  -> lib/gs1.ts parses (01), (17), (10), (21), validates format and GTIN check digit
  -> lib/api.ts sends POST /api/dispense with the parsed fields, request interceptor adds auth
  -> Day 2 Route Handler validates the payload again, checks the role claim
  -> Postgres function dispense_pack, in one transaction:
       1. Lock the serial row, SELECT ... FOR UPDATE
       2. Reject if serial not found, format wrong, or GTIN mismatch
       3. Reject if batch is Recalled or Quarantined
       4. Reject if serial status is Used, reason DUPLICATE, return first dispense
       5. Reject if pack expiry is before today, reason EXPIRED
       6. Reject if the scanned serial belongs to a different batch or GTIN, reason SERIAL_BATCH_MISMATCH
       7. Reject if the scanned (17) expiry does not match batch.expiry_date, reason EXPIRY_MISMATCH
       8. Reject if batch quantity_remaining is 0, reason OUT_OF_STOCK
       9. Reject if an earlier-expiring eligible batch of the same medicine has stock, reason BLOCKED_FEFO, return the batch to pull first
       10. Mark serial Used, set dispensed_at and dispensed_by
       11. Decrement batch quantity_remaining
       12. Insert dispense row and audit_log row
     Commit, or roll back everything on any failure
  -> Response interceptor maps the result to a success or a specific block
  -> Counter shows DISPENSED, or BLOCKED with the exact reason
```

The same transaction pattern applies to recall: quarantine every remaining serial, insert the recall row, and write the audit log, all in one transaction.

## Security boundaries

### Environment isolation

- Secrets live only in `.env.local`, which is never committed. `.gitignore` covers `.env*` and explicitly allows only `.env.example`.
- `.env.example` contains placeholder values only, no real keys.
- The frontend uses no database keys at all. DATABASE_URL lives only in server-side Route Handlers on Day 2, and is never sent to the browser.

### Auth guards

- Day 1: demo role selection on /login. The role is stored in browser state, and route guards in `lib/auth.ts` block pharmacist pages for an auditor and auditor pages for a pharmacist, with a clear blocked message and a link back.
- Day 2: Neon Auth with email login. The JWT carries a role claim, pharmacist or auditor. Route Handlers check the claim on every request. The frontend guard is kept as a second layer, never as the only layer.

### Database access rules, Row-Level Security, Day 2

| Table | Pharmacist | Medical Auditor |
| --- | --- | --- |
| medicines | SELECT | SELECT |
| batches | SELECT, INSERT | SELECT |
| serials | SELECT, UPDATE only through the dispense function | SELECT |
| dispenses | INSERT only through the dispense function, SELECT own | SELECT |
| recalls | No access | SELECT, INSERT |
| audit_log | SELECT own actions | SELECT all, no UPDATE, no DELETE for any role |

Policies are enforced in Postgres RLS, with the authenticated user id from the JWT role claim checked inside every function. A Postgres function that uses `SECURITY DEFINER` must still check the authenticated user id and the role claim inside the function, and `EXECUTE` must be revoked from `anon` and `public` where it is not needed. RLS protects tables, not functions, and a function without an internal auth check is a security hole.

### Input validation

- GS1 parsing and GTIN check digit validation run in `lib/gs1.ts` on the frontend and again on the server on Day 2.
- Batch registration validates medicine, GTIN, batch number length, expiry date, and quantity before saving.
- Recall requires a reason. A recall with an empty reason is rejected.
- All money and quantity values are integers. No floating point arithmetic is used for stock counts.
- Error responses never leak database details, stack traces, or keys. They return a short code and a human-readable reason.

### Audit and tamper resistance

- Audit entries are written by the server, with server time, never client time.
- A dispense that fails still writes a BLOCKED audit entry with the exact reason.
- After a sign-off or recall, editing the underlying batch does not rewrite history. A change creates a new audit entry, it does not edit an old one.

## Frontend API middlewares, Day 1

- `lib/api.ts`: a small API client with request and response interceptors. The request interceptor adds the demo role header and a request id. The response interceptor maps success and failure to a single result shape, `{ ok, data, error }`, so every page handles errors the same way.
- `lib/gs1.ts`: GS1 parser, GTIN check digit, expiry parsing, serial format validation, and specific error messages for each failure.
- `lib/auth.ts`: demo role state, role selection, sign out, and route guard helpers, `requirePharmacist` and `requireAuditor`.
- `lib/store.ts`: the Day 1 demo store. Seeded batches, serials, medicines, dispenses, and audit entries, with dispense, recall, and quarantine operations that mirror the Day 2 Postgres functions, including the duplicate, expired, and recalled blocks. On Day 2 this file is replaced by calls to the Route Handlers, and the page code does not change its shape.

## Loading, empty, and error states

Every data screen in the app has three states. Loading shows a skeleton and a loading message while the demo store or API client resolves. Empty shows a clear empty message with the next action, for example no batches registered yet, or no quarantined serials. Error shows the exact reason from the API client, with a retry action, and never a blank page.

## Deployment

- Day 1 staging: Vercel, free tier, from the public GitHub repository, `main` branch.
- Day 2 live: same Vercel project, with the Neon DATABASE_URL set in the Vercel dashboard, never in the repository.
- The repository is public, with README.md, ARCHITECTURE.md, setup instructions, demo test credentials, and `.env.example`.

## Day 2 enforcement, in the database, not only in the interface

Day 1 enforces these rules in `lib/store.ts` so judges can test them today.
Day 2 enforces the same rules again in Postgres, because a frontend check
alone never protects a live database:

- FEFO: the dispense function finds the earliest-expiring eligible batch
  for the medicine. If the scanned batch is not that batch, it returns
  BLOCKED_FEFO, logs the blocked attempt, and names the batch to pull first.
- Serial spoofing: the function looks up the serial, then checks
  `serial.batch_no = batch_no AND serial.gtin = gtin`. A mismatch is
  BLOCKED, nothing is marked Used, no stock moves.
- Expiry: the function checks the scanned (17) date against
  `batch.expiry_date`. A reprinted label with a fake future date fails.
  Expiry is evaluated in Asia/Karachi (UTC+5).
- Stock: `CHECK (quantity_remaining >= 0)` on batches, and the dispense
  runs inside `SELECT ... FOR UPDATE` row locks on the serial and batch
  rows, so two counters cannot dispense the same serial or drive stock
  below zero.
- Registration: one transaction inserts the batch and generates its
  serial codes. A duplicate batch number fails on the unique constraint.
- Audit: `audit_log` has no UPDATE and no DELETE for any role, enforced
  by a trigger as well as RLS. `audit_log.actor_id` references the users
  table, and `dispenses.pharmacist_id` records who dispensed.
- Exempt batches (manufactured before 9 October 2026) stay legal and
  dispensable, but they are still hard-blocked when expired or recalled.

## Live health, GET /api/health

Day 1 returns honest demo status: `livePostgres: false`, row counts from
the seeded demo data, and `rls: not-connected-day1`. Day 2 wires the same
endpoint to live Neon Postgres: real latency, RLS and immutability trigger
status, and live row counts, shown on the /architecture page next to the
API flow. Nothing on Day 1 claims a live backend.

## Day 2 checklist

1. Create the Neon project, run the table and RLS migrations, and seed the same demo medicines and batches.
2. Implement the Route Handlers in `app/api/*` for the endpoints listed above.
3. Move dispense, FEFO, recall, and quarantine into Postgres functions with transactions and row locks.
4. Replace `lib/store.ts` calls with `lib/api.ts` calls to the live handlers, keeping the page code unchanged in shape.
5. Enforce RLS policies, forbid UPDATE and DELETE on `audit_log`, and test both roles side by side, including a blocked cross-role request.
6. Deploy to Vercel, verify the live site, and submit the Live Website URL and GitHub Repository URL on Google Classroom by 11:45 AM.

## Sources

- DRAP S.R.O. 963(I)/2026, dated 9 June 2026, mandatory from 9 October 2026, GS1 DataMatrix serialization.
- GS1 Application Identifiers: (01) GTIN, (17) expiry, (10) batch or lot, (21) serial.
- Government of Pakistan, Mehfooz Dawa consumer verification app, launched 26 November 2026, drugtrace.dra.gov.pk.
- IntraTech 3.0, Web Design and Development, Participant Guidelines, Vibe-Coding Edition 2026.
