<p align="center">
  <img src="docs/banner.svg" alt="LINE Membership & Booth Reservation" width="100%">
</p>

<h1 align="center">LINE Membership &amp; Booth Reservation</h1>

<p align="center">
  <b>マルシェ会員・出店予約システム</b><br>
  A membership card, booth booking and stamp-reward system for marché (market) organisers.<br>
  Vendors use it from LINE; staff run everything from one admin dashboard.
</p>

<p align="center">
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-16.5-000000?logo=nextdotjs&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-19.3-61DAFB?logo=react&logoColor=black">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white">
  <img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?logo=tailwindcss&logoColor=white">
  <img alt="Vitest" src="https://img.shields.io/badge/tests-20_passing-6E9F18?logo=vitest&logoColor=white">
  <img alt="pnpm" src="https://img.shields.io/badge/pnpm-12-F69220?logo=pnpm&logoColor=white">
  <img alt="LINE LIFF ready" src="https://img.shields.io/badge/LINE-LIFF_ready-06C755?logo=line&logoColor=white">
</p>

<p align="center">
  <a href="#-screenshots">Screenshots</a> ·
  <a href="#-features">Features</a> ·
  <a href="#-quick-start">Quick start</a> ·
  <a href="#-membership-rules">Rules</a> ·
  <a href="#-architecture">Architecture</a> ·
  <a href="#-moving-to-production">Production</a> ·
  <a href="#-deployment">Deployment</a>
</p>

---

## 📖 Overview

Many local markets still run membership on **paper stamp cards**: one stamp per market attended, a free booth after 20 stamps, and membership that lapses after a year without attending. This project replaces the paper card with a LINE-based system.

| | Who | Where | What they do |
| --- | --- | --- | --- |
| 📱 | **Vendors** (出店者) | `/liff`, opened from the LINE rich menu | Sign up or link their paper card, show the member card QR, apply for booths, track status and history, read notifications |
| 🗂️ | **Staff** (運営) | `/admin` | Manage members, events and venues, accept applications, confirm payments, check vendors in on the day, issue coupons, export CSV, review the audit log, change rules |

The repository is a **fully working demo**. All data lives in the browser's `localStorage`, so it runs as a static site with no database, server or LINE account. The domain logic is written as pure functions, so the same code moves to a real backend unchanged (see [Moving to production](#-moving-to-production)).

> [!TIP]
> Open the vendor screen and the admin dashboard in **two browser tabs**. Every change in one tab appears in the other at once, which is how vendors and staff would see each other's actions in the real system.

---

## 📸 Screenshots

### Vendor screens (LINE / LIFF)

On a desktop the vendor screens are shown inside a phone frame, with a demo panel on the left for switching between sample LINE accounts.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/liff-member-card.png" alt="Member card with QR code and stamp card"></td>
    <td width="50%"><img src="docs/screenshots/liff-apply.png" alt="Booth application: choose an event date"></td>
  </tr>
  <tr>
    <td align="center"><b>会員証 · Member card</b><br><sub>QR code for check-in, expiry, status and a 20-slot stamp card</sub></td>
    <td align="center"><b>出店申込 · Apply</b><br><sub>Open event dates with deadlines, then booth types and an optional coupon</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/liff-status.png" alt="Application status list"></td>
    <td><img src="docs/screenshots/liff-news.png" alt="LINE notifications"></td>
  </tr>
  <tr>
    <td align="center"><b>申込状況 · Status</b><br><sub>One plain-language status per application, with cancellation</sub></td>
    <td align="center"><b>お知らせ · Notifications</b><br><sub>The messages the Messaging API would push to LINE</sub></td>
  </tr>
</table>

<details>
<summary><b>More vendor screens</b></summary>
<br>

| 出店履歴 · History | Mobile (full screen) |
| --- | --- |
| <img src="docs/screenshots/liff-history.png" alt="Attendance history"> | <img src="docs/screenshots/mobile-liff-card.png" alt="Member card on a phone" width="300"> |

</details>

### Admin dashboard

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/admin-dashboard.png" alt="Admin dashboard"></td>
    <td width="50%"><img src="docs/screenshots/admin-applications.png" alt="Applications management"></td>
  </tr>
  <tr>
    <td align="center"><b>ダッシュボード · Dashboard</b><br><sub>Pending work, today's check-ins, upcoming dates, expiring members</sub></td>
    <td align="center"><b>出店申込 · Applications</b><br><sub>Accept, waitlist or reject; confirm payments; export CSV</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/admin-checkin.png" alt="Day-of check-in"></td>
    <td><img src="docs/screenshots/admin-member-detail.png" alt="Member detail"></td>
  </tr>
  <tr>
    <td align="center"><b>当日受付 · Check-in</b><br><sub>Mark vendors attended or absent; stamps and expiry update automatically</sub></td>
    <td align="center"><b>会員詳細 · Member detail</b><br><sub>Stamp ledger, coupons, expiry override, history and profile</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/admin-members.png" alt="Member list"></td>
    <td><img src="docs/screenshots/admin-events.png" alt="Events and venues"></td>
  </tr>
  <tr>
    <td align="center"><b>会員 · Members</b><br><sub>Search by number, name, kana, shop or phone; filter by status</sub></td>
    <td align="center"><b>イベント・会場 · Events &amp; venues</b><br><sub>Multi-day events, booth types with fees and capacity</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/admin-coupons.png" alt="Free-entry coupons"></td>
    <td><img src="docs/screenshots/admin-settings.png" alt="Rule settings"></td>
  </tr>
  <tr>
    <td align="center"><b>無料出店券 · Coupons</b><br><sub>Issued, reserved, used and voided coupons</sub></td>
    <td align="center"><b>ルール設定 · Rule settings</b><br><sub>Every open policy question is a setting, plus a demo clock</sub></td>
  </tr>
</table>

<details>
<summary><b>Audit log and mobile admin</b></summary>
<br>

| 操作履歴 · Audit log | Mobile dashboard | Mobile check-in |
| --- | --- | --- |
| <img src="docs/screenshots/admin-logs.png" alt="Audit log"> | <img src="docs/screenshots/mobile-admin-dashboard.png" alt="Admin dashboard on a phone" width="260"> | <img src="docs/screenshots/mobile-admin-checkin.png" alt="Check-in on a phone" width="260"> |

On phones the admin uses a bottom tab bar for the four screens staff use most at the venue, and a drawer for the rest.

</details>

### The reward flow, end to end

Hanako starts with **19 stamps**. A staff member marks her as attended at today's market:

| 1. Check-in (admin) | 2. Member card (vendor) | 3. LINE notifications (vendor) |
| --- | --- | --- |
| <img src="docs/screenshots/admin-checkin-attended.png" alt="Hanako marked as attended"> | <img src="docs/screenshots/liff-reward.png" alt="Stamp card reset and coupon received"> | <img src="docs/screenshots/liff-reward-news.png" alt="Reward and attendance notifications"> |
| Attendance is recorded | The 20th stamp issues a free-entry coupon, the balance goes back to 0, and the expiry moves to one year after today | Two messages arrive: the stamp/expiry update and the coupon |

---

## ✨ Features

### For vendors (LINE)

- **Sign-up or paper-card linking.** New vendors register from LINE. Existing paper-card members link their LINE account with their member number and phone number, keeping their stamps and history.
- **Digital member card.** Shop name, member number, status, expiry date and a **QR code** shown at the check-in desk.
- **Stamp card.** A 20-slot card with progress toward the next free booth.
- **Booth applications.** Pick an event date, choose booth types and quantities (with remaining slots, or 満枠・キャンセル待ち when full), and optionally apply a **free-entry coupon**.
- **Status tracking.** Every application shows one plain-language status: 受付確認中 → ご入金待ち → 出店確定 → 出店済み.
- **History and notifications.** Past attendance, and an inbox of the messages that LINE would deliver, with an unread badge.

### For staff (admin)

- **Dashboard.** Pending applications, unpaid accepted applications, unconfirmed join fees, today's check-ins, upcoming dates with waitlists, and members about to expire (with a one-click LINE reminder).
- **Applications.** Accept, waitlist, reject or cancel; record payments; see booth usage against capacity for each date and booth type.
- **Day-of check-in.** Look up a vendor by member number (QR scan in production) and mark them attended or absent.
- **Members.** Search by member number, name, kana, shop name or phone and filter by status; edit profiles; confirm join fees; handle re-joining after expiry; correct stamps manually; override expiry; issue manual coupons.
- **Events and venues.** Multi-day events, multiple booth types per event with fee and capacity, application deadlines, publish or unpublish.
- **Coupons.** Every coupon with its state: issued, reserved on an application, used or void.
- **CSV export.** Members, applications, stamp history, coupons and the audit log, encoded with a BOM so Excel opens the Japanese text correctly.
- **Audit log.** Every change records who did what, to which record, and when.
- **Rule settings.** The policy questions the client still has to decide are switches, not code changes.

### Under the hood

- **Pure domain functions.** Every change is `(db, args, ctx) => db`. Input is never mutated, each action writes an audit entry and queues LINE notifications, and validation errors are thrown as `DomainError` and shown as toasts.
- **Append-only stamp ledger.** The balance is the sum of the ledger entries. Corrections and undone attendance add reversing entries, so the history is never rewritten.
- **Seed built from real actions.** The demo data is created by replaying the real actions with a moved clock, so every stamp, expiry and coupon in the seed obeys the rules. Dates are relative to today, so the demo always looks current.
- **Japan time everywhere.** Date logic uses JST whatever the machine's time zone, and adding months clamps to the end of the month (2028-02-29 + 12 months = 2029-02-28).
- **Tab sync.** The store uses `useSyncExternalStore` and the `storage` event, so open tabs stay in sync without a server.

---

## 🚀 Quick start

**Requirements:** Node.js 20 or later, and pnpm.

```bash
git clone git@github.com:aoi1026/line-membership-booth-reservation.git
cd line-membership-booth-reservation
pnpm install
pnpm dev
```

Then open:

| URL | Screen |
| --- | --- |
| http://localhost:3000 | Demo home, with guided scenarios |
| http://localhost:3000/liff | Vendor screens (LINE) |
| http://localhost:3000/admin | Admin dashboard |

### Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Start the dev server |
| `pnpm build` | Production build |
| `pnpm start` | Serve the production build |
| `pnpm test` | Run the membership-rule tests (Vitest) |
| `pnpm typecheck` | Type-check with `tsc --noEmit` |
| `pnpm lint` | Lint with ESLint (`eslint-config-next`) |
| `pnpm release` | Build and restart the PM2 process (server deployment) |

Before pushing, run everything:

```bash
pnpm test && pnpm typecheck && pnpm lint && pnpm build
```

> [!NOTE]
> Set `NEXT_DIST_DIR` to build into a different folder, for example `NEXT_DIST_DIR=.next-test pnpm build`. Local checks then never touch the build the server is running.

---

## 🧪 Try the demo

The seed includes sample LINE accounts, each set up to show a different case. Switch between them with the demo panel on the vendor screen.

| LINE account | Member | What it shows |
| --- | --- | --- |
| はなこ🌸 | 山田 花子 · 花子の手しごと | 19 stamps; one more attendance issues a coupon |
| Kenichi Sato | 佐藤 健一 · 雑貨のさとう | A regular active member |
| みさき | 鈴木 美咲 · 古着屋ミサキ | An application that uses a free-entry coupon |
| たかはし木工 | 高橋 誠 · たかはし木工 | Membership expiring soon |
| ゆみ | 田中 由美 · ゆみのパン | Expired membership; must re-join before applying |
| しょう | 伊藤 翔 · SHO COFFEE | New member whose join fee is not confirmed yet |
| 新しいLINEユーザー | — | New sign-up, or linking the paper-card member 渡辺 さくら (**TMC-00006** / **090-7777-8888**) |

**Scenario 1: reach 20 stamps at check-in**
1. On the vendor screen (はなこ), the stamp card shows 19.
2. In the admin dashboard, open **当日受付** and mark 山田 花子 as **出店済み** for today's 駅前朝市マルシェ.
3. Back on the vendor screen, a free-entry coupon has arrived and the expiry has moved one year forward.

**Scenario 2: from application to confirmed booth**
1. On the vendor screen, go to **申込む** and apply for 年末マルシェ (you can add a coupon).
2. In **出店申込** on the admin side, accept it and confirm payment.
3. The vendor's **申込状況** and **お知らせ** update straight away.

**Scenario 3: sign-up and paper-card migration**
1. Switch the vendor screen to **新しいLINEユーザー**.
2. Register as a new member, or link the paper card TMC-00006 / 090-7777-8888.
3. Switch to ゆみ for an expired member, or たかはし木工 for one about to expire.

Use **ルール設定 → デモ用の日付** to move the demo clock forward and watch members expire. **デモデータを初期化** on the home page resets everything.

---

## 📏 Membership rules

```mermaid
flowchart LR
    A[Vendor applies] --> B{Staff accepts?}
    B -- waitlist / reject --> X[No stamp]
    B -- accept --> C[Payment confirmed<br/>or coupon applied]
    C --> D{Attended on the day?}
    D -- absent --> X
    D -- attended --> E[+1 stamp<br/>one per event]
    E --> F[Expiry = attendance date + 12 months]
    E --> G{Balance ≥ 20?}
    G -- yes --> H[Issue free-entry coupon<br/>deduct 20 stamps]
    H --> I[LINE notification]
    F --> I
```

- **Stamps and expiry come from attendance, not from applying.** Expiry is the last attended date (or the join date) plus 12 months. Staff can override it, but an override can only move it later, so a later attendance still counts.
- **One stamp per event**, however many booths. A setting switches this to one stamp per event date for multi-day events.
- **The stamp ledger is append-only.** Manual corrections and undone attendance add reversing entries.
- **At 20 stamps a free-entry coupon is issued automatically**, and 20 stamps are deducted.
- **A coupon makes one booth free.** It is reserved when attached to an application, marked used on attendance, and returned to the member if the application is cancelled.
- **Expired members cannot apply.** Re-joining starts a new membership period and needs the join fee again.

### Configurable policies

These are the questions the client has not decided yet, so each is a setting in **ルール設定**:

| Setting | Options | Default |
| --- | --- | --- |
| `stampUnit` | One stamp per event, or per event date | Per event |
| `resetStampsOnReward` | Deduct 20 when a coupon is issued, or keep counting | Deduct |
| `stampOnFreeEntry` | Does attending with a coupon earn a stamp? | No |
| `resetStampsOnRejoin` | Does re-joining after expiry clear stamps? | Yes |
| `stampsForReward` | Stamps needed for a coupon | 20 |
| `validityMonths` | Months of validity after the last attendance | 12 |
| `expiryNoticeDays` | Days before expiry to flag a member | 30 |
| `joinFee` | Join fee (yen) | 1,000 |

Changes apply from the next action onward and are recorded in the audit log.

---

## 🏗️ Architecture

```mermaid
flowchart TB
    subgraph UI["Next.js App Router (client components)"]
        L["/liff<br/>Vendor screens"]
        AD["/admin<br/>Admin dashboard"]
        H["/<br/>Demo home"]
    end
    subgraph Store["lib/store.tsx"]
        S["useDB() / useRun(actor)<br/>useSyncExternalStore"]
        LS[("localStorage<br/>tmc-demo-db-v1")]
    end
    subgraph Domain["domain/ (pure TypeScript)"]
        ACT["actions.ts<br/>(db, args, ctx) => db"]
        RUL["rules.ts<br/>expiry · status · stamps · capacity"]
        SEED["seed.ts"]
        CSV["csv.ts"]
    end
    L & AD & H --> S
    S --> ACT
    ACT --> RUL
    S <--> LS
    LS -. storage event .-> S
    SEED --> ACT
    AD --> CSV
```

### Data model

```mermaid
erDiagram
    MEMBER ||--o{ APPLICATION : submits
    MEMBER ||--o{ STAMP_ENTRY : earns
    MEMBER ||--o{ COUPON : holds
    MEMBER ||--o{ LINE_NOTIFICATION : receives
    VENUE ||--o{ MARKET_EVENT : hosts
    MARKET_EVENT ||--|{ EVENT_DATE : "runs on"
    MARKET_EVENT ||--|{ BOOTH_TYPE : offers
    APPLICATION }o--|| EVENT_DATE : "for"
    APPLICATION ||--|{ APPLICATION_ITEM : contains
    APPLICATION_ITEM }o--|| BOOTH_TYPE : books
    APPLICATION |o--o| COUPON : uses
    STAMP_ENTRY }o--o| APPLICATION : "from"
```

The audit log, settings and sequence counters sit alongside these in a single `DB` object. See [`src/domain/types.ts`](src/domain/types.ts).

### Project structure

```text
src/
├── app/
│   ├── page.tsx               Demo home with guided scenarios
│   ├── layout.tsx             Root layout (lang="ja"), metadata, viewport
│   ├── providers.tsx          DB store, toasts, confirm dialog
│   ├── liff/                  Vendor screens (LINE)
│   │   ├── page.tsx           Phone frame, tabs, demo account switcher
│   │   ├── onboarding.tsx     New sign-up / paper-card linking
│   │   ├── member-card.tsx    Member card, QR, stamp card, coupons
│   │   ├── apply.tsx          Two-step booth application
│   │   └── lists.tsx          Status, history, notifications
│   └── admin/                 Admin dashboard
│       ├── layout.tsx         Sidebar (PC) / top bar, drawer, bottom tabs (phone)
│       ├── page.tsx           Dashboard
│       ├── applications/      Applications and payments
│       ├── checkin/           Day-of check-in and attendance
│       ├── members/           Member list and detail ([id])
│       ├── events/            Events, dates, booth types, venues
│       ├── coupons/           Free-entry coupons
│       ├── logs/              Audit log
│       └── settings/          Rule settings and demo clock
├── components/                UI kit: Button, Card, Modal, Table, badges, toast
├── domain/
│   ├── types.ts               Data model
│   ├── rules.ts               Derived values: expiry, status, balance, capacity
│   ├── actions.ts             Every data change, with audit and notifications
│   ├── dates.ts               JST-safe date helpers and formatting
│   ├── seed.ts                Demo data built by replaying actions
│   ├── csv.ts                 CSV exports with BOM
│   └── rules.test.ts          Membership-rule tests
└── lib/
    └── store.tsx              localStorage store with tab sync
deploy/nginx.conf              nginx site config
ecosystem.config.cjs           PM2 process definition
```

### Tech stack

| Layer | Choice |
| --- | --- |
| Framework | [Next.js 16](https://nextjs.org) (App Router, Turbopack, Cache Components) |
| UI | React 19, Tailwind CSS 4, [lucide-react](https://lucide.dev) icons, [qrcode.react](https://github.com/zpao/qrcode.react) |
| Language | TypeScript 5 (strict) |
| Tests | [Vitest](https://vitest.dev) |
| Lint | ESLint 10 with `eslint-config-next` |
| Runtime | Node.js, PM2 behind nginx |

---

## ✅ Testing

[`src/domain/rules.test.ts`](src/domain/rules.test.ts) runs the business rules against the real actions:

```text
✓ dates           clamps to the end of the month
✓ expiry          runs one year from joining when the member has not attended yet
✓ expiry          is extended from the actual attendance date, not the application date
✓ expiry          expires after a year without attending; an expired member cannot apply
✓ expiry          flags members within the notice window as expiring
✓ expiry          re-joining starts a new period, needs the fee again and resets stamps
✓ expiry          a manual override only extends the expiry
✓ stamps          are given for attendance, not for applying
✓ stamps          one stamp per event even with several booths
✓ stamps          one stamp for a 2-day event attended on both days
✓ stamps          one stamp per date when the setting says so
✓ stamps          are taken back when attendance is undone (unless another day still counts)
✓ stamps          cannot be recorded before the event date
✓ coupon          is issued at 20 stamps and the balance goes back to 0
✓ coupon          keeps counting up when the balance is not reset, one coupon per 20
✓ coupon          makes one booth free, is used on attendance, earns no stamp by default
✓ coupon          goes back to the member when the application is cancelled
✓ applications    reject a second application for the same date
✓ applications    every change leaves an audit log entry
✓ seed            builds consistent data

Test Files  1 passed (1)
     Tests  20 passed (20)
```

---

## 🔌 Moving to production

The functions in `src/domain/` stay as they are. Only the edges change:

| Area | Demo | Production |
| --- | --- | --- |
| **Data** | `lib/store.tsx` over `localStorage` | API routes over Postgres (e.g. Supabase), with each action in one transaction |
| **Vendor login** | Demo account switcher | Run `/liff` inside LIFF; send `liff.getIDToken()` to the server and verify it there |
| **Notifications** | `db.notifications` inbox | Send each entry through the LINE Messaging API push endpoint |
| **Check-in** | Type the member number | Scan the member card QR with the phone camera |
| **Admin login** | Open access | Staff accounts with roles |
| **Data migration** | Seeded paper-card members | CSV import of existing paper-card members |

```mermaid
sequenceDiagram
    participant V as Vendor (LINE app)
    participant LIFF as /liff (LIFF)
    participant API as API route
    participant DB as Postgres
    participant MSG as Messaging API
    V->>LIFF: Open from rich menu
    LIFF->>API: Action + ID token
    API->>API: Verify token, resolve member
    API->>DB: BEGIN; action(db, args, ctx); COMMIT
    API->>MSG: Push queued notifications
    MSG-->>V: Message in LINE talk
```

---

## 🌐 Deployment

The demo runs under **PM2** on `127.0.0.1:3310` ([`ecosystem.config.cjs`](ecosystem.config.cjs)), and **nginx** proxies the public domain to it ([`deploy/nginx.conf`](deploy/nginx.conf)). Replace `example.com` in that file with your own domain.

```bash
# First time: install the nginx site and TLS certificate
sudo cp deploy/nginx.conf /etc/nginx/sites-available/tmc-demo
sudo ln -s /etc/nginx/sites-available/tmc-demo /etc/nginx/sites-enabled/tmc-demo
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d example.com --redirect

# Start the app
pnpm install && pnpm build
pm2 start ecosystem.config.cjs

# After each change
pnpm run release      # rebuild and restart the PM2 process
pm2 logs tmc-demo
```

Next.js build assets under `/_next/static/` are content-hashed, so nginx serves them with a one-year immutable cache header.

Because the demo keeps all data in the browser, it can also be deployed to any static or serverless host that runs Next.js, such as Vercel.

---

## 🔒 Privacy

The demo stores data only in the visitor's own browser. Nothing is sent to a server or to LINE, and search engines are asked not to index the site (`robots: { index: false }`).
