# Codivaro Pharmacy: DRAP 2026 Serialized Pharmacy Expiry and Anti-Counterfeit Dispensing Hub

## Team

| Member | Roll No. | GitHub | Role in this build |
| --- | --- | --- | --- |
| Abdur Rehman | Fa25-BSCS-201 | rehmantechx | Lead developer, dispensing flow, GS1 parsing, architecture |
| M. Awais | Fa25-BSCS-227 | imuha01-tech | Co-developer, auditor flow, recall and quarantine, UI |

Team name: Codivaro. Competition: IntraTech 3.0, Web Design and Development, Category 10. Problem No. 6, MedTech. Backup problem, not built: Problem No. 8, NEPRA 2026 Net-Billing Solar Usage and Load-Scheduling Portal.

Repository: https://github.com/rehmantechx/Codivaro-Pharmacy (public). Live staging link is added on Day 1 submission after deployment to Vercel.

## Problem statement

Following DRAP S.R.O. 963(I)/2026, dated 9 June 2026 and mandatory from 9 October 2026, pharmaceutical packs in Pakistan require unique 2D barcode serialization to stop counterfeit medicines, enforce recalls, and prevent expired or unauthorized dispensing. The mandate uses the GS1 DataMatrix format, not a plain QR code.

A pharmacist at the counter still has no cheap, pharmacy-side way to check a pack at the moment of dispensing. Consumer verification exists, the Government of Pakistan launched the Mehfooz Dawa consumer app on 26 November 2026, with verification through drugtrace.dra.gov.pk and about 92,000 products listed. Mehfooz Dawa serves the consumer. Codivaro Pharmacy serves the pharmacist at the counter. It is a pharmacy-side dispensing hub, not a consumer scan clone.

## Real-world problem

Counterfeit, spurious, expired, and recalled medicines reach patients when a pack is dispensed without a serial check. A batch-level stock list cannot catch a single counterfeit pack, because the batch looks genuine while one serial inside it is duplicated or forged. A pharmacist also needs to dispense the earliest-expiring eligible stock first, known as FEFO, First-Expired, First-Out, so good stock does not expire on the shelf while newer stock is sold. When a batch is recalled, the pharmacy must quarantine every remaining serial from that batch at once and know which serials were already dispensed.

## What this product does

Codivaro Pharmacy is a dispensing hub for a single pharmacy, demonstrated here with demo data for Al-Shifa Medical Store, Lahore. A pharmacist registers batches with GS1 DataMatrix data, scans or pastes a pack serial at the counter, and the system verifies the pack before dispensing. A medical auditor reviews an immutable audit log, runs recalls, and checks quarantine.

The three demo moments that define the product:

1. A valid pack dispenses, and its serial becomes Used.
2. The same serial scanned again is blocked as DUPLICATE, with the time and details of the first dispense shown.
3. A recalled batch is quarantined in one action, and every remaining serial from that batch is blocked from dispensing.

## User roles and permissions

| Role | Can do | Cannot do |
| --- | --- | --- |
| Pharmacist | Register batches, scan and dispense packs, view stock, expiry risk, and FEFO suggestions, view own dispensing history | Cannot edit or delete audit log entries, cannot run a recall, cannot change a serial after it is Used |
| Medical Auditor | Read the full immutable audit log, run a batch recall, view quarantine list, view expiry risk and dispensing reports | Cannot dispense, cannot register batches, cannot edit or delete audit log entries |

There are no other roles. Role separation is enforced in the frontend route guards on Day 1, and in Neon Auth and Row-Level Security on Day 2. A pharmacist who opens an auditor page sees a blocked message, and an auditor who opens a pharmacist page sees the same.

## Workflows

### 1. Register a batch

A pharmacist enters the medicine, GTIN, batch or lot number, expiry date, quantity, manufacture date, and supplier. The system validates the GTIN check digit and the expiry format before saving. A batch manufactured before 9 October 2026 is marked Exempt, because pre-mandate batches remain legal to sell without a serial. Exempt batches are shown as Exempt, never as fake.

### 2. Scan and dispense a pack

A pharmacist pastes a GS1 string, or types a serial, at the counter. The GS1 parser reads each Application Identifier and shows it separately. The system then checks, in this order: serial format, GTIN check digit, batch exists, GTIN matches the batch, batch recalled or quarantined, batch expired, serial belongs to this batch and GTIN, scanned expiry matches the batch expiry, pack expired on the scanned date, serial already Used, serial quarantined, serial in the registry, stock left, FEFO. Only a pack that passes every check dispenses. A failed check shows the exact reason, not a generic error. A successful dispense records the serial, batch, medicine, pharmacist, and server time in the audit log, and the serial becomes Used. Exempt batches, manufactured before 9 October 2026, still dispense, they are only hard-blocked when expired or recalled.

### 3. FEFO, First-Expired, First-Out

When a pharmacist selects a medicine, the system suggests the earliest-expiring eligible batch first. Expired, recalled, and quarantined batches are never suggested. FEFO is hard-enforced on Day 1: dispensing from a later-expiring batch while an earlier-expiring eligible batch still has stock is blocked with BLOCKED_FEFO, the blocked attempt is written to the audit log, and the pharmacist is told exactly which batch to pull first. Each dispense is one pack, one serial, one GS1 string, a dispense is never split across batches.

### 4. Recall and quarantine

An auditor selects a batch and runs a recall with a reason. Every remaining serial from that batch moves to Quarantined and every remaining pack is quarantined at once, remaining stock goes to 0, dispensing from that batch is blocked, and the recall is written to the audit log. Serials already dispensed from the recalled batch are listed separately for patient trace, with their dispense time and pharmacist.

### 5. Audit

Every dispense, block, recall, quarantine, and batch registration is written to an append-only audit log with a timestamp, actor role, action, serial, batch, and reason. Audit entries cannot be edited or deleted from the interface, and on Day 2 the database will also forbid UPDATE and DELETE on the audit log table.

## Business rules

1. GS1 DataMatrix format only. Application Identifiers are (01) GTIN, 14 digits, (17) expiry, YYMMDD, (10) batch or lot, up to 20 characters, and (21) serial, GS1 alphanumeric, 6 to 20 characters, letters, digits, hyphen, underscore. Our own batches use randomised 12-character hex serials.
2. A GTIN with a wrong check digit is rejected with a specific message. The check digit is calculated with the GS1 algorithm, weights 3 and 1 alternating from the right.
3. A serial is unique across the whole pharmacy. A second dispense of the same serial is blocked as DUPLICATE, and the first dispense is shown.
4. An expired pack is blocked. Expiry is checked on the date of dispensing, using the pack expiry date.
5. A recalled or quarantined batch is blocked for every serial in that batch.
6. FEFO is hard-enforced on Day 1, and enforced again in the database on Day 2. Dispensing from a later-expiring batch while an earlier-expiring eligible batch still has stock is blocked with BLOCKED_FEFO, the blocked attempt is written to the audit log, and the pharmacist is told which batch to pull first. Expired, recalled, and quarantined batches are excluded from FEFO.
7. Batches manufactured before 9 October 2026 are Exempt. They are displayed as Exempt, and dispensing them does not require a serial.
8. The audit log is immutable. No interface action edits or deletes an audit entry.
9. A pharmacist cannot perform auditor actions, and an auditor cannot dispense. Role checks run on the server on Day 2, not only in the interface.
10. No live DRAP connection is claimed. The registry in this build is demo and seeded data, mirroring the DRAP GS1 format. The Government consumer verification service is Mehfooz Dawa, drugtrace.dra.gov.pk, and it is a separate consumer product.

## Demo test credentials

These are demo accounts for judging only. No real patient or pharmacy data is used.

| Role | Demo login | What to try |
| --- | --- | --- |
| Pharmacist | Demo Pharmacist, select Pharmacist on the login page, no password in Day 1 demo | Dispense a valid pack, then scan the same serial again and watch it block as DUPLICATE |
| Medical Auditor | Demo Auditor, select Auditor on the login page, no password in Day 1 demo | Open the audit log, recall batch B-104, watch its serials quarantine |

Demo GS1 strings, paste any of these into the counter to see each rule:

| Pack | GS1 string | Expected result |
| --- | --- | --- |
| Panadol Extra 500mg, valid | (01)89640001234560(17)270630(10)PAN-2601(21)A1B2C3D4E5F6 | Dispenses, serial becomes Used |
| Panadol Extra 500mg, same serial again | (01)89640001234560(17)270630(10)PAN-2601(21)A1B2C3D4E5F6 | Blocked, DUPLICATE |
| Risek 20mg, expired | (01)89640001234584(17)261015(10)RSK-2509(21)E7F8A9B0C1D2 | Blocked, EXPIRED |
| Flagyl 400mg, recalled batch | (01)89640001234591(17)270228(10)FLG-2602(21)F1A2B3C4D5E6 | Blocked, RECALLED |
| Augmentin 625mg, FEFO demo | (01)89640001234577(17)270520(10)AUG-2512(21)B2C3D4E5F6A7 | Dispenses from the earliest-expiry batch first |

Expiry dates in the strings use YYMMDD. For example 270630 means 30 June 2027.

## Demo data

All medicines, batches, serials, and audit entries in this build are demo data, clearly labelled in the interface. Medicine names are real Pakistani pharmacy names, GTINs are plausible 14-digit GTINs with correct check digits, and the pharmacy is Al-Shifa Medical Store, Lahore. No real patient, prescription, or supplier data is included.

## Technology stack, freemium only

| Layer | Choice | Free tier |
| --- | --- | --- |
| Frontend | Next.js 16, App Router, TypeScript, React 19, Tailwind CSS 4 | Free, open source |
| Hosting | Vercel | Free tier |
| Backend and database, Day 2 | Neon Postgres, Neon Auth, Row-Level Security | Free tier |
| Barcode | bwip-js, a maintained barcode library, for DataMatrix rendering | Free, open source |
| Source control | GitHub, public repository | Free |

No paid service is used. No secret is committed. See `.env.example` for the only environment variables, all placeholders.

## Setup instructions

Requirements: Node.js 20 or newer, npm, Git.

```bash
git clone https://github.com/rehmantechx/Codivaro-Pharmacy.git
cd Codivaro-Pharmacy
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000 in a browser. Select Demo Pharmacist or Demo Auditor on the login page.

Build and type check:

```bash
npm run build
npx tsc --noEmit
```

Environment variables, Day 2 only, leave the placeholders in `.env.local` for Day 1:

```bash
DATABASE_URL=postgresql://user:password@ep-example-123456.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
```

Never commit `.env.local`. It is covered by `.gitignore`.

## Project structure

```text
app/
  page.tsx                 Home and product overview
  login/page.tsx           Demo role selection
  pharmacist/page.tsx      Pharmacist dashboard and dispensing counter
  auditor/page.tsx         Auditor dashboard, audit log, recall, quarantine
  architecture/page.tsx    Visible architecture, stack, and API flow view
  layout.tsx               Shared layout, navigation, role state
lib/
  gs1.ts                   GS1 parser, GTIN check digit, serial validation
  demo-data.ts             Seeded demo batches, serials, medicines, audit entries
  api.ts                   Frontend API client, interceptors, error mapping
  auth.ts                  Demo role state and route guard helpers
  store.ts                 Client-side demo store, dispenses and audit log
ARCHITECTURE.md            Architecture, security boundaries, data model, API plan
```

## Day 1 scope and Day 2 plan

Day 1, this submission: README.md, ARCHITECTURE.md, visible /architecture page, complete responsive desktop and mobile UI, loading, empty, and error states, frontend API middlewares, client-side validation, interceptors, and route guards. Data is demo and seeded, stored in the browser for the demo, and the API client is ready to swap to Neon on Day 2. Day 1 does not claim a live backend.

Day 2: connect Neon Postgres, Neon Auth, and Row-Level Security. Move batch, serial, dispense, recall, and audit log operations to server-side Postgres functions, enforce FEFO and serial uniqueness in the database with transactions and row locks, enforce pharmacist and auditor policies in RLS, forbid UPDATE and DELETE on the audit log, add server-side validation, and deploy live to Vercel. Then submit the Live Website URL and GitHub Repository URL on Google Classroom by 11:45 AM.

## Sources

- DRAP S.R.O. 963(I)/2026, dated 9 June 2026, amending the Drugs (Labelling and Packing) Rules, mandatory from 9 October 2026, GS1 DataMatrix serialization.
- DRAP Track and Trace Guidelines, MIS/GL/T and T/001, effective 28 July 2026.
- Government of Pakistan, Mehfooz Dawa consumer verification app, launched 26 November 2026, drugtrace.dra.gov.pk.
- GS1 Application Identifiers: (01) GTIN, (17) expiry, (10) batch or lot, (21) serial.
- IntraTech 3.0, Web Design and Development, Participant Guidelines, Vibe-Coding Edition 2026, Category Lead Muhammad Uzair.
