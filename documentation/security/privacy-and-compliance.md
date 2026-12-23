# Privacy and data protection (Kenya Data Protection Act, 2019)

> Engineering preparation only. This is **not legal advice**, and nothing here implies ODPC registration, approval or certification. The client must have it reviewed by a qualified Kenyan data-protection practitioner.

## Implemented
- **Lawful basis and consent:** enquiries require explicit consent to be contacted, and that consent is stored. Marketing is a separate opt-in that is off by default. WhatsApp messaging requires a separate opt-in with a timestamp. Terms and privacy versions are recorded at registration.
- **Data minimisation:** discovery needs no account. Public views (`contracts`) exclude contact details, scores and internal notes. Payment phone numbers are masked in customer views.
- **Access and portability:** customers can see their profile, enquiries (with the customer-visible timeline), viewings, payments and notifications in their account.
- **Rectification:** profile editing is available.
- **Erasure:** customers can request deletion in-app (web and mobile). The request is audited and shown to admins. Erasure itself is processed manually for now.
- **Security of processing:** see `security.md`.
- **Draft policies:** `/privacy` and `/terms` are drafts, clearly marked as pending legal review, with `[CLIENT TO CONFIRM]` placeholders.

## Required from the client
1. ODPC registration as data controller and/or processor, if applicable thresholds are met.
2. A Data Protection Officer contact, and a legal entity name and address for the policies.
3. Confirmation of retention periods (proposals in `../database/collections.md`).
4. A Data Protection Impact Assessment for payment and CRM processing.
5. Data-processing agreements and cross-border transfer assessments for: Google Firebase (US/EU regions), Meta WhatsApp, the email provider, Expo push, and the hosting provider.
6. A breach notification procedure (72 hours to ODPC under s.43).

## Third-party processors (when enabled)
| Processor | Data | Purpose |
|---|---|---|
| Google Firebase (Auth, Firestore, Storage) | Account, listings, CRM, media | Core platform |
| Safaricom (Daraja) | Phone number, amount | M-Pesa payments |
| Meta (WhatsApp Cloud API) | Phone number, templated message | Notifications (opt-in) |
| Resend (proposed) | Email, message | Transactional email |
| Expo (push service) → FCM / APNs | Push token, message | Mobile notifications |
