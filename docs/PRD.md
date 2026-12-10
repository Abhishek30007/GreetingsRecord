# Product Requirements Document (PRD): AI Greeting Card & Email Service

## 1. Product Overview

**Product Name:** Greetings Studio (Greeting Service Dashboard)  
**Purpose:** A web-based dashboard application that enables users to create personalized, event-specific greeting cards using the **Google Gemini API** and seamlessly import those cards into an email dispatch workflow to send directly to recipients.

### Problem Statement
Creating thoughtful, visually appealing event greetings and delivering them via email typically requires juggling multiple tools—writing copy in one app, designing a card in another, and manually copying or attaching assets in an email client.

### Solution
A unified two-section dashboard:
1. **Greeting Creation Studio:** Users select an event, tone, and custom details, generate a polished greeting card via the Gemini API, customize/preview it, and save it to their card library.
2. **Email Dispatch Section:** Users enter recipient details, **import** any created greeting card from the studio/library, preview the rendered HTML email, and send it directly to the recipient with delivery tracking.

---

## 2. Target Users & Personas

- **Individual Users:** Sending personalized birthday, anniversary, holiday, or thank-you cards to friends and family.
- **Small Teams / HR / Community Managers:** Creating and sending celebration, onboarding, milestone, or appreciation cards to colleagues, clients, or members.

---

## 3. Core User Journey

```text
[1. Open Dashboard]
       │
       ▼
[2. Section 1: Greeting Creation Studio]
   - Select Event (Birthday, Anniversary, Festival, Thank You, Custom)
   - Enter context (Recipient name, tone, key memories/details, visual style)
   - Click "Generate with Gemini" -> Gemini API returns structured greeting copy (+ optional artwork/theme)
   - Edit & customize text, theme colors, layout
   - Save Greeting Card (available immediately to Section 2)
       │
       ▼
[3. Section 2: Email Composer & Dispatch]
   - Enter recipient email address (and optional recipient name, subject line, sender name)
   - Click "Import Greeting Card" -> Pick from created/saved greeting cards
   - Preview the exact email-ready greeting card layout
   - Click "Send Email" -> Backend renders HTML email & dispatches via Email Provider
   - View confirmation & delivery status in Sent History
```

---

## 4. Functional Requirements

### 4.1 Dashboard Navigation & Layout
- **FR-1.1:** Provide a unified dashboard with clear access to two primary functional sections:
  1. **Create Greeting** (Greeting Studio + Saved Cards Library)
  2. **Send Email** (Recipient Form + Greeting Importer + Live Email Preview + Sent History)
- **FR-1.2:** Allow a seamless "Use in Email" / "Send this Greeting" action directly from a newly created card, automatically switching to or populating Section 2, in addition to explicitly importing from Section 2.

### 4.2 Section 1 — Greeting Creation Studio (Gemini API)
- **FR-2.1 Event & Context Inputs:**
  - Event type selector (e.g., Birthday, Anniversary, Wedding, Congratulations, Thank You, Holiday/Festival, Farewell, Custom Event).
  - Recipient/occasion context (recipient name, sender/signature, relationship, tone such as Warm, Humorous, Formal, Poetic, Short & Sweet, and custom prompt instructions).
  - Visual theme preference (color palette / card style preset).
- **FR-2.2 AI Generation via Gemini API:**
  - Generate structured greeting card content (Headline, Salutation, Body Message, Closing/Sign-off, Suggested Email Subject, and Theme/Accent metadata).
  - Optionally generate a custom card banner/illustration via Gemini image generation or match a curated SVG/CSS card template.
  - Support regenerating or refining the message (e.g., "Make it warmer", "Shorter", "More playful").
- **FR-2.3 Live Card Editor & Preview:**
  - Real-time WYSIWYG preview of the greeting card.
  - Manual inline editing of all generated text fields and visual theme overrides.
- **FR-2.4 Save & Manage Greeting Cards:**
  - Save created greeting cards to persistent storage with title, event type, creation timestamp, and rendered metadata.
  - Browse, search/filter, duplicate, edit, or delete saved greeting cards.

### 4.3 Section 2 — Email Composer, Greeting Importer & Dispatch
- **FR-3.1 Recipient & Email Metadata:**
  - Input fields for **To** (required, validated email address), **Recipient Name** (optional), **Subject Line** (auto-populated from imported greeting or manually editable), **From / Reply-To Name**, and optional **Personal Note**.
  - Support single recipient in MVP, with clear validation messages for malformed email addresses.
- **FR-3.2 Greeting Card Importer:**
  - Interactive "Import Greeting" picker inside the Email section listing all created greeting cards (most recent first, filterable by event type).
  - Importing a card binds the greeting card snapshot/reference into the email body and populates a suggested subject line if empty.
  - Live preview of the complete email (showing both the card visual layout and surrounding email text).
- **FR-3.3 Email Delivery:**
  - Send the composed greeting email via backend email transport (API-based transactional email provider or SMTP).
  - Provide immediate UI feedback (sending state, success toast with message ID, or actionable error message on failure).
- **FR-3.4 Delivery Log / History:**
  - Record every send attempt with recipient email (masked or shown per workspace), linked greeting card ID/title, subject, timestamp, and delivery status (`queued`, `sent`, `failed`).
  - Allow retrying failed sends.

---

## 5. Non-Functional Requirements

| Category | Requirement |
| :--- | :--- |
| **Security** | Gemini API key and Email Provider credentials MUST remain strictly server-side (never exposed to browser bundles). Input sanitization required to prevent HTML/XSS injection in rendered emails. |
| **Performance** | Dashboard UI loads in < 2s. Gemini text generation completes in < 5s (with loading skeleton/streaming feedback). Email dispatch API responds in < 2s (async queue optional for bulk). |
| **Email Compatibility** | Generated HTML emails must use email-safe table/inline-CSS markup so cards render cleanly across Gmail, Outlook, and Apple Mail (desktop & mobile). |
| **Reliability** | Idempotency keys on send requests to prevent accidental duplicate emails on double-click or network retry. Graceful error handling when Gemini API rate-limits or email transport fails. |
| **Accessibility** | Keyboard-navigable forms, proper ARIA labels, and sufficient color contrast across dashboard themes and card previews. |

---

## 6. Out of Scope for MVP (Future Roadmap)

- Multi-recipient CSV bulk upload & mail-merge campaigns
- Scheduled future delivery (e.g., auto-send on a birthday date)
- Multi-tenant team accounts & billing/credits
- Email open/click tracking webhooks & analytics charts
- Animated GIF/video greeting cards

---

## 7. Acceptance Criteria (MVP Definition of Done)

1. A user can open the dashboard, fill in event details, and generate a greeting card using the Gemini API.
2. The user can edit and save the generated greeting card.
3. In the Email section, the user can enter a recipient email address, import the saved greeting card, and preview the email.
4. Clicking **Send** delivers an HTML-formatted greeting card email to the target inbox and logs the send status in the dashboard.
5. No API secrets are exposed to the client, and invalid inputs or external API errors display clear recovery messages.
