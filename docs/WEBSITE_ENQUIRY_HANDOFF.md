# Arka Technovation website enquiry integration

The website contact form sends to its existing `POST /api/form-submit`. Integrate CRM forwarding in that route so the visitor submits once. The standalone Dashboard embed sends directly to the CRM. Use the server integration here for the Arka contact form, where both email and CRM delivery are required.

## Website environment

```dotenv
FOUNDER_CRM_ENQUIRY_URL=https://arkatechnovation.in/api/v1/public/enquiries
FOUNDER_CRM_WEBSITE_KEY=<active website integration key from Founder Dashboard>
```

Set both values in the website backend environment. Use the key for the Arka website integration. Keep the server-forwarding key out of browser configuration and application logs.

## Request and response

POST JSON to the configured URL with `Content-Type: application/json` and `X-Website-Key: <configured key>`. This example uses all available fields.

```json
{
  "name": "Rajesh Verma",
  "email": "rajesh@company.com",
  "phone": "+919876543210",
  "company": "Precision Engineering Ltd.",
  "services": ["SEO, GEO & AEO Services", "Custom CRM & Cloud ERP"],
  "message": "We require custom CRM development and SEO services.",
  "pageUrl": "https://arkatechnovation.in/contact?utm_campaign=spring",
  "campaign": "spring",
  "source": "website",
  "formVersion": 2,
  "submissionId": "8e29caa2-1ae1-498f-a931-a04c1b277ccd",
  "submittedAt": "2026-12-29T10:30:00.000Z",
  "_gotcha": ""
}
```

Use the unchanged contact form's seven service labels. Version 2 requires name, work email, phone, message, at least one valid service and a stable submission ID. Company, page URL, campaign and the website-server timestamp are optional. The CRM always stamps its own receipt time. Forward the original website receipt time when available, and use it in the email. Read `utm_campaign` from the validated contact page URL if the website does not already capture it. The website should reject the honeypot before creating either delivery job. Forward an empty `_gotcha` when the trap was empty.

A successful HTTP response contains `{"data":{"received":true,"enquiryId":"…","duplicate":false}}`. A replay of the same canonical payload and ID returns the original acknowledgement with `replayed: true`. A new request from an existing contact still gets its own enquiry record. `duplicate: true` means that a matching project is already in the unassigned queue and this enquiry was attached to it. `409` with `IDEMPOTENCY_CONFLICT` means the same ID was reused for changed data. Other `409` responses can indicate concurrent workspace updates and can be retried.

## Server forwarding example

Invoke this helper from the website's existing delivery worker or equivalent durable job processor. Pass the saved payload on every attempt.

```ts
async function forwardEnquiryToFounderCrm(payload: Record<string, unknown>) {
  const endpoint = process.env.FOUNDER_CRM_ENQUIRY_URL;
  const key = process.env.FOUNDER_CRM_WEBSITE_KEY;
  if (!endpoint || !key) throw new Error('Founder CRM configuration is missing');

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Website-Key': key,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(12_000),
  });
  const result = await response.json().catch(() => null);
  if (response.ok && result?.data?.received === true) {
    return { delivered: true, enquiryId: result.data.enquiryId };
  }

  const code = result?.error?.code;
  const retryable = response.status >= 500 || response.ok || [408, 429].includes(response.status) ||
    (response.status === 409 && code !== 'IDEMPOTENCY_CONFLICT');
  return { delivered: false, status: response.status, code, retryable,
    retryAfter: response.headers.get('retry-after') };
}
```

Persist independent email and CRM outcomes. Use capped backoff for transient failures and timeouts. Surface configuration, validation and idempotency conflicts for operator review. Redact personal information and keys in operational logs. Avoid repeating an already confirmed email or CRM delivery.

## Codex prompt for the website repository

> Implement dual enquiry delivery in the Arka Technovation website repository. Start by finding the live `/api/form-submit` route and tracing its contact form validation, mail transport, configured recipients, template, and persistence or job queue. Limit the change to genuine contact-form submissions. Preserve the current contact page design, provider, SMTP settings, recipients, template and behavior for other form types.
>
> After validating a contact submission, durably save one enquiry envelope and two independent delivery jobs using the existing persistence and job facilities. The envelope must include the original validated fields, a server timestamp and a stable submission ID. Reuse the website's existing request idempotency mechanism if available. Otherwise, add a stable request ID to retries in the existing frontend submission handler without changing the interface or adding a second frontend request. Generate a new ID for a separate visitor submission. Enforce uniqueness and claim jobs atomically so concurrent handlers cannot send the same job. Keep the submitted envelope stable across retries.
>
> Call the current email function for the email job. Preserve its recipients and formatting. Extend the template only for missing enquiry information, including selected services, company, phone, project scope, page URL, campaign and timestamp. Escape user content using the existing mail rendering conventions.
>
> Add a CRM job using the environment variables, exact version 2 payload, response contract and helper above. Schedule both jobs independently so either can succeed if the other fails. Use explicit pending, delivered, retryable and operator-review states with capped retries. A completed CRM job may be retried safely with the original ID. Use the existing mail provider's idempotency or delivery reconciliation when available. With plain SMTP, a connection failure after acceptance can be ambiguous. Record that state and reconcile before resending to avoid duplicate email. Preserve the visitor route's response contract and report only what has been durably accepted or confirmed.
>
> Verify against a captured test mailbox and an isolated CRM integration. Cover normal delivery, concurrent retries, one channel failing while the other succeeds, timeout after CRM persistence, ambiguous mail acceptance, honeypot handling, and unchanged email settings. Confirm that one submission yields one email and one CRM enquiry. Report anything that cannot be tested. Make no deployment changes.
