# Greetings Studio — AI Greeting Card & Email Service

A two-section full-stack dashboard built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Prisma (SQLite)**, and the **Google Gemini API** (`@google/genai`).

## Workflow

1. **Section 1 — Create Greeting Card (Gemini Studio):**
   - Pick an event/occasion, tone, recipient/sender names, theme palette, and custom prompt details.
   - Generate structured greeting card copy using the Gemini Interactions API (`gemini-4-hydrogen` by default).
   - Fine-tune any field in the live card editor and save cards to your persistent library.
2. **Section 2 — Import Greeting & Send Email:**
   - Enter the recipient email address, name, subject, and optional personal note.
   - Import any saved greeting card created in Section 1.
   - Preview the exact email-safe HTML (and plain-text) output, then dispatch it to the recipient with delivery history tracking.

## Documentation

- [Product Requirements Document (PRD)](docs/PRD.md)
- [High-Level Design (HLD)](docs/HLD.md)
- [System Architecture Blueprint](docs/ARCHITECTURE.md)

## Quick Start

1. Configure environment variables in `.env` (copied from `.env.example`):
   ```env
   GEMINI_API_KEY="your-google-gemini-api-key"
   GEMINI_MODEL="gemini-4-hydrogen"

   # "preview" (local safe mode), "resend", or "smtp"
   EMAIL_PROVIDER="preview"
   EMAIL_FROM="Greetings Studio <greetings@example.com>"
   DATABASE_URL="file:./dev.db"
   ```
2. Install dependencies & push the database schema:
   ```bash
   npm install
   npx prisma generate
   npx prisma db push
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000`.

## Email Delivery Modes

- **`EMAIL_PROVIDER="preview"` (default):** Compiles full HTML & plain-text emails and records deliveries as `preview_sent` in the local database without sending external mail.
- **`EMAIL_PROVIDER="resend"`:** Sends live emails via the Resend API (`RESEND_API_KEY` required).
- **`EMAIL_PROVIDER="smtp"`:** Sends live emails via Nodemailer SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` required).
