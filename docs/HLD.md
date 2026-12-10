# High-Level Design (HLD): AI Greeting Card & Email Service

## 1. System Context & Component Overview

The system follows a **three-tier web architecture** (Client Dashboard → Backend Application API → External AI & Email Services + Persistence), ensuring all API keys (`GEMINI_API_KEY`, Email Provider key/SMTP password) stay strictly on the server.

```mermaid
flowchart LR
    User["User (Browser)"] -->|"HTTPS"| Dashboard["Web Dashboard UI\n(Section 1: Greeting Studio\nSection 2: Email Dispatch)"]
    Dashboard -->|"REST / JSON"| API["Backend API Gateway\n(Validation, Auth, Orchestration)"]

    subgraph CoreServices["Backend Core Modules"]
        GreetingSvc["Greeting Studio Service\n(Prompt Builder & Parser)"]
        CardRepo["Greeting Card Store\n(CRUD & Search)"]
        EmailSvc["Email Dispatch Service\n(HTML Renderer & Sender)"]
    end

    API --> GreetingSvc
    API --> CardRepo
    API --> EmailSvc

    GreetingSvc -->|"Structured Output / Image Gen"| Gemini["Google Gemini API"]
    CardRepo -->|"Read / Write"| DB[("Database\n(PostgreSQL / SQLite)")]
    EmailSvc -->|"Read Card"| CardRepo
    EmailSvc -->|"Send HTML Email"| Mailer["Transactional Email Provider\n(Resend / SendGrid / SMTP)"]
    EmailSvc -->|"Log Delivery"| DB
    Mailer -->|"Deliver"| Inbox["Recipient Email Inbox"]
```

---

## 2. Subsystems & Responsibilities

### 2.1 Web Dashboard (Frontend)
- **Section 1 — Greeting Creation Studio:**
  - Event/tone/prompt form, Gemini generation trigger, live card canvas preview, inline text/style editing, and Save action.
  - Card Library drawer/grid showing created cards with quick preview, edit, delete, and **"Import into Email"** shortcut.
- **Section 2 — Email Dispatch Workspace:**
  - Recipient form (`toEmail`, `recipientName`, `subject`, `senderName`, `personalNote`).
  - **Greeting Importer:** Modal/selector querying saved cards, binding the selected card to the email draft, and displaying a live email-safe preview.
  - **Send & History:** Trigger send with idempotency protection and view sent/failed delivery logs.

### 2.2 Backend API & Orchestration Layer
- Request validation (schema validation for prompts, card payloads, and RFC-compliant email addresses).
- Rate limiting on AI generation and email send endpoints to prevent abuse or accidental spam.
- Centralizes error translation (converting upstream Gemini/Email errors into safe, user-friendly HTTP status codes).

### 2.3 Gemini AI Integration Module
- Constructs deterministic system instructions + user event context.
- Uses **Structured Output (JSON Schema)** from the Gemini API so the UI receives predictable card fields (`headline`, `salutation`, `message`, `signOff`, `suggestedSubject`, `themeSuggestion`, `imagePrompt`) rather than unstructured markdown.
- Optionally invokes Gemini image generation (e.g., Imagen / Gemini image model) to produce a bespoke header illustration stored as a hosted asset or inline-safe image URL.

### 2.4 Email Rendering & Dispatch Module
- **Template Compiler:** Converts the imported `GreetingCard` JSON + optional personal note into an **email-compatible HTML document** (table-based layout, inline CSS, plain-text fallback) plus a plain-text `text/plain` alternative.
- **Transport Adapter:** Abstracts the email provider behind a clean interface (`sendEmail(payload)`), allowing swapping between Resend, SendGrid, AWS SES, or standard Nodemailer SMTP without touching business logic.

### 2.5 Persistence Layer
- Stores created `GreetingCard` records, `EmailDelivery` audit logs, and optional `Asset` references so cards created in Section 1 persist across sessions and can be imported anytime in Section 2.

---

## 3. Key End-to-End Flows

### 3.1 Flow A: Create & Save Greeting Card (Section 1)

```mermaid
sequenceDiagram
    actor U as User
    participant UI as Dashboard (Section 1)
    participant API as Backend API
    participant G as Gemini API
    participant DB as Database

    U->>UI: Select event, tone, recipient name & prompt details
    U->>UI: Click "Generate Greeting"
    UI->>API: POST /api/greetings/generate
    API->>G: generateContent(systemPrompt + JSON Schema)
    G-->>API: Structured JSON (headline, body, signOff, subject, palette)
    API-->>UI: 200 OK (draft card payload)
    U->>UI: Customize text / theme in Live Preview
    U->>UI: Click "Save Greeting Card"
    UI->>API: POST /api/greetings
    API->>DB: Insert GreetingCard record
    DB-->>API: Saved card (id, createdAt)
    API-->>UI: 201 Created (saved card)
```

### 3.2 Flow B: Import Greeting & Send Email (Section 2)

```mermaid
sequenceDiagram
    actor U as User
    participant UI as Dashboard (Section 2)
    participant API as Backend API
    participant DB as Database
    participant Mail as Email Provider

    U->>UI: Enter recipient email, name & subject
    U->>UI: Click "Import Greeting" & choose saved card
    UI->>API: GET /api/greetings (or select cached card)
    API->>DB: Query saved GreetingCards
    DB-->>API: Card list
    UI->>API: POST /api/emails/preview (cardId + personalNote)
    API-->>UI: Rendered HTML + plain-text preview
    U->>UI: Click "Send Email" (with idempotencyKey)
    UI->>API: POST /api/emails/send
    API->>DB: Check idempotencyKey & fetch GreetingCard
    API->>API: Render safe HTML & plain-text email
    API->>Mail: Send email payload
    Mail-->>API: Provider Message ID / Accepted
    API->>DB: Record EmailDelivery (status: sent, providerId)
    API-->>UI: 200 OK (delivery receipt)
```

---

## 4. Conceptual Data Model

```mermaid
erDiagram
    GREETING_CARD {
        string id PK
        string title
        string eventType
        string tone
        string headline
        string salutation
        string bodyMessage
        string signOff
        string suggestedSubject
        string themePreset
        string accentColor
        string imageUrl
        string promptInput
        datetime createdAt
        datetime updatedAt
    }

    EMAIL_DELIVERY {
        string id PK
        string greetingCardId FK
        string idempotencyKey UK
        string recipientEmail
        string recipientName
        string senderName
        string subject
        string personalNote
        string renderedHtmlSnapshot
        string status
        string providerMessageId
        string errorMessage
        datetime sentAt
        datetime createdAt
    }

    GREETING_CARD ||--o{ EMAIL_DELIVERY : "imported into"
```

*Design note:* Storing `renderedHtmlSnapshot` (or card snapshot fields) on `EMAIL_DELIVERY` ensures an immutable audit record of exactly what was sent even if the user later edits or deletes the source `GreetingCard`.

---

## 5. Security, Reliability & Error Handling

1. **Secret Isolation:** `GEMINI_API_KEY` and `EMAIL_PROVIDER_API_KEY` are loaded via server environment variables only.
2. **HTML / Prompt Safety:** All user-edited and AI-generated strings interpolated into HTML emails must be HTML-escaped before wrapping in the email template to prevent XSS/HTML injection.
3. **Email Deliverability:** Configure SPF, DKIM, and DMARC records on the sending domain (or use a verified sandbox sender during local development).
4. **Idempotency & Retries:** Every send request carries a client-generated `idempotencyKey` (UUID) so retries or accidental double-clicks never send duplicate emails.
5. **Graceful Degradation:**
   - Gemini `429` / timeout → return structured retry-after guidance while allowing manual card creation fallback.
   - Email transport failure → persist `status = "failed"` with `errorMessage` and surface a one-click Retry action.
