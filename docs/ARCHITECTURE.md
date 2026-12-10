# System Architecture Blueprint: AI Greeting Card & Email Service

## 1. Recommended Technology Stack

To keep development fast, type-safe, and easy to deploy either locally or in the cloud, the recommended stack is a **unified TypeScript full-stack architecture**:

| Layer | Recommended Choice | Rationale | Alternatives |
| :--- | :--- | :--- | :--- |
| **Frontend & BFF** | **Next.js (App Router) + React + TypeScript + Tailwind CSS** | Single repo, built-in server routes (`app/api/*`) keep API keys off the client, fast interactive dashboard UI. | React (Vite) + Express/FastAPI |
| **AI SDK** | **Official Google Gen AI SDK (`@google/genai`)** | First-class TypeScript support for Gemini models, structured JSON schema outputs, and image generation. | `google-genai` (Python) |
| **Email Rendering** | **React Email (`@react-email/components`)** or custom table-HTML builder | Generates cross-client, inline-CSS HTML emails (Gmail, Outlook, Apple Mail) from React components + plain-text fallback. | MJML / Handlebars |
| **Email Transport** | **Resend** (dev/prod API) behind a `MailerAdapter` interface | Simple REST API, React Email native support, reliable deliverability. Easily swappable with Nodemailer SMTP or AWS SES. | Nodemailer (SMTP), SendGrid, AWS SES |
| **Database & ORM** | **SQLite + Prisma** (local MVP) → **PostgreSQL + Prisma** (production) | Zero-setup local file database during development; single connection-string switch to PostgreSQL for cloud deployment. | Drizzle ORM + Postgres |
| **Validation** | **Zod** | Shared runtime request/response validation between Frontend forms, API routes, and Gemini JSON schema parsing. | TypeBox / Pydantic |

---

## 2. Logical Architecture

```mermaid
flowchart TB
    subgraph Client["Browser Client (Next.js Dashboard)"]
        Nav["Dashboard Shell\n(Section Tabs + State)"]
        S1["Section 1: Greeting Studio\n- Event & Tone Form\n- Gemini Generator\n- Live Card Canvas\n- Saved Cards Library"]
        S2["Section 2: Email Dispatch\n- Recipient & Subject Form\n- Greeting Importer Modal\n- Rendered Email Preview\n- Delivery History Table"]
        Nav --> S1
        Nav --> S2
        S1 -.->|"Quick action: Send via Email"| S2
    end

    subgraph Server["Server Runtime (Next.js API Routes / Services)"]
        Ctrl["API Route Handlers\n(Zod Validation + Rate Limit)"]
        GenSvc["services/gemini.ts\nPrompt Builder + Schema Enforcement"]
        CardSvc["services/greetings.ts\nCard CRUD + Search"]
        TplSvc["services/emailTemplate.ts\nSanitization + HTML/Text Compiler"]
        MailSvc["services/mailer.ts\nProvider Adapter + Idempotency"]
        Ctrl --> GenSvc
        Ctrl --> CardSvc
        Ctrl --> TplSvc
        Ctrl --> MailSvc
    end

    subgraph External["External Services & Storage"]
        GeminiAPI["Google Gemini API"]
        EmailAPI["Email Provider (Resend / SMTP)"]
        Database[("SQLite / PostgreSQL\nvia Prisma")]
    end

    S1 -->|"POST /api/greetings/generate\nPOST /api/greetings"| Ctrl
    S2 -->|"GET /api/greetings\nPOST /api/emails/preview\nPOST /api/emails/send"| Ctrl

    GenSvc --> GeminiAPI
    CardSvc --> Database
    MailSvc --> EmailAPI
    MailSvc --> Database
```

---

## 3. Proposed Repository Structure

```text
greetingsproject/
├── docs/
│   ├── PRD.md
│   ├── HLD.md
│   └── ARCHITECTURE.md
├── prisma/
│   └── schema.prisma              # GreetingCard & EmailDelivery models
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx               # Main 2-section Dashboard
│   │   └── api/
│   │       ├── greetings/
│   │       │   ├── route.ts       # GET (list cards), POST (save card)
│   │       │   ├── [id]/route.ts  # GET, PATCH, DELETE single card
│   │       │   └── generate/route.ts  # POST (Gemini AI generation)
│   │       └── emails/
│   │           ├── preview/route.ts   # POST (render HTML + text preview)
│   │           ├── send/route.ts      # POST (idempotent send & log)
│   │           └── history/route.ts   # GET (sent/failed delivery logs)
│   ├── components/
│   │   ├── dashboard/
│   │   │   ├── DashboardTabs.tsx
│   │   │   ├── GreetingStudio.tsx     # Section 1 workspace
│   │   │   ├── CardPreviewCanvas.tsx  # Live visual greeting card
│   │   │   ├── SavedCardsGrid.tsx     # Saved greeting cards list
│   │   │   ├── EmailComposer.tsx      # Section 2 workspace
│   │   │   ├── GreetingImporterModal.tsx  # Import saved card into email
│   │   │   └── DeliveryHistory.tsx    # Sent email audit table
│   │   └── emails/
│   │       └── GreetingEmailTemplate.tsx  # Email-safe HTML layout
│   ├── lib/
│   │   ├── prisma.ts              # Singleton Prisma client
│   │   ├── schemas.ts             # Zod schemas shared by UI & API
│   │   └── sanitize.ts            # HTML escaping & URL validation
│   └── services/
│       ├── gemini.ts              # @google/genai client & structured prompt
│       ├── greetings.ts           # Card persistence logic
│       ├── emailTemplate.ts       # React Email -> HTML & plain text
│       └── mailer.ts              # Resend / SMTP transport abstraction
├── .env.example                   # GEMINI_API_KEY, EMAIL_API_KEY, DATABASE_URL
├── package.json
└── tsconfig.json
```

---

## 4. API Contracts

### 4.1 Generate Greeting Card (`POST /api/greetings/generate`)
- **Request:**
  ```json
  {
    "eventType": "Birthday",
    "recipientName": "Aarav",
    "senderName": "Priya",
    "tone": "Warm & Joyful",
    "details": "Turning 30, loves hiking and filter coffee",
    "themePreset": "sunset-gold"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "title": "Aarav's 30th Birthday Card",
    "eventType": "Birthday",
    "headline": "Cheers to 30 Years of Adventure!",
    "salutation": "Dear Aarav,",
    "bodyMessage": "Wishing you a milestone birthday filled with mountain trails, sunrise views, and the best filter coffee...",
    "signOff": "Warmly, Priya",
    "suggestedSubject": "Happy 30th Birthday, Aarav!",
    "themePreset": "sunset-gold",
    "accentColor": "#D97706"
  }
  ```

### 4.2 Save Greeting Card (`POST /api/greetings`) & List Cards (`GET /api/greetings`)
- `POST /api/greetings`: Validates edited card fields with Zod and inserts a `GreetingCard` row (`201 Created`).
- `GET /api/greetings?eventType=Birthday&q=Aarav`: Returns saved cards sorted by `updatedAt DESC` for both the Studio Library (Section 1) and the Greeting Importer (Section 2).

### 4.3 Preview Email (`POST /api/emails/preview`)
- **Request:** `{ "greetingCardId": "card_123", "personalNote": "Hope to catch up this weekend!" }`
- **Response (`200 OK`):** `{ "html": "<!DOCTYPE html>...", "text": "..." }`

### 4.4 Send Email (`POST /api/emails/send`)
- **Request:**
  ```json
  {
    "greetingCardId": "card_123",
    "idempotencyKey": "550e8400-e29b-41d4-a716-446655440000",
    "recipientEmail": "aarav@example.com",
    "recipientName": "Aarav",
    "senderName": "Priya",
    "subject": "Happy 30th Birthday, Aarav!",
    "personalNote": "Hope to catch up this weekend!"
  }
  ```
- **Behavior:**
  1. Checks `EMAIL_DELIVERY` for existing `idempotencyKey` (returns existing record if already processed).
  2. Loads `GreetingCard` by `greetingCardId` (`404` if missing).
  3. Escapes all fields and compiles HTML + plain-text email.
  4. Dispatches via `MailerAdapter.send(...)`.
  5. Persists `EMAIL_DELIVERY` with `status: "sent"` (or `"failed"` + `errorMessage`) and `renderedHtmlSnapshot`.
- **Response (`200 OK`):** `{ "deliveryId": "del_456", "status": "sent", "providerMessageId": "re_789", "sentAt": "2026-12-10T05:30:00Z" }`

---

## 5. Gemini API Integration Design

- **Model Selection:** Use a fast, capable Gemini 4 model (`gemini-4-hydrogen` or `gemini-3.5-flash-lite`) via the Interactions API (`ai.interactions.create`) for near-instant structured greeting text generation, configured via `GEMINI_MODEL` environment variable so models can be upgraded without code changes.
- **Structured Output (`responseMimeType: "application/json"` + `responseSchema`):** Enforces exact JSON keys (`headline`, `salutation`, `bodyMessage`, `signOff`, `suggestedSubject`, `accentColor`), eliminating brittle regex parsing.
- **Optional Image Generation:** If the user enables "AI Card Artwork", invoke Gemini image generation asynchronously or on-demand, store the resulting image in local `/public/generated/` (dev) or object storage (S3/R2/GCS in prod), and embed an HTTPS image URL in the email template (avoiding raw `data:image/...` base64 strings in HTML emails, which Gmail strips).

---

## 6. Email HTML Compatibility Strategy

Email clients strip `<script>`, external stylesheets, and many modern CSS features (`grid`, `flexbox` gaps). Therefore:
1. `GreetingEmailTemplate.tsx` uses **table-based layout** (`max-width: 600px`) and **inline styles**.
2. Theme presets (`sunset-gold`, `botanical-green`, `midnight-navy`, `festive-crimson`, `minimal-ivory`) map to tested high-contrast hex palettes safe in both light and dark mail-client modes.
3. Every email includes a clean `text/plain` version generated from the same card content for accessibility and spam-score health.

---

## 7. Environment Configuration & Deployment

### Required Environment Variables (`.env`)
```env
GEMINI_API_KEY="your-google-gemini-api-key"
GEMINI_MODEL="gemini-4-hydrogen"

# Email Provider (e.g., Resend or SMTP)
EMAIL_PROVIDER="resend"
EMAIL_API_KEY="re_xxxxxxxxx"
EMAIL_FROM="Greetings Studio <greetings@yourdomain.com>"

# Database
DATABASE_URL="file:./dev.db"
```

### Deployment Topology
- **Local Development:** `npm run dev` + SQLite (`file:./dev.db`).
- **Production:** Deploy Next.js app to Vercel / Cloud Run / Docker container, swap `DATABASE_URL` to managed PostgreSQL (Supabase/Neon/Cloud SQL), and verify custom sending domain DNS (SPF/DKIM) in Resend/SES.
