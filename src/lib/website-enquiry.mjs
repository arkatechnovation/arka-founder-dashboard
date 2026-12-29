export const enquiryServices = Object.freeze([
  'SEO, GEO & AEO Services',
  'Full-Stack Web & Next.js 15',
  'Custom CRM & Cloud ERP',
  'Corporate Film Production',
  'Corporate World News & PR',
  'Performance Paid Ads & Media',
  'Technical Support & Retainer',
]);

export const enquiryLimits = Object.freeze({
  name: 120, email: 254, phone: 40, company: 200, message: 5000, pageUrl: 2048, campaign: 200, submissionId: 128, submittedAt: 40,
});

export const enquiryExample = {
  name: 'Rajesh Verma',
  email: 'rajesh@company.com',
  phone: '+919876543210',
  company: 'Precision Engineering Ltd.',
  services: [enquiryServices[0], enquiryServices[2]],
  message: 'We require custom CRM development and SEO services.',
  pageUrl: 'https://example.com/contact',
  campaign: 'spring',
  source: 'website',
  formVersion: 2,
  submissionId: 'example-use-a-new-stable-id-for-each-enquiry',
  _gotcha: '',
};

export const enquiryPhonePattern = '\\+?[0-9\\s().-]+';

export function parseWebsiteEnquiry(body, source) {
  // Reject the trap before values are stored, including for legacy forms.
  if (body._gotcha != null && body._gotcha !== '') return { error: 'This submission could not be accepted.', code: 'SPAM' };
  const { websiteKey: _websiteKey, key: _key, _gotcha: _trap, ...raw } = body;
  if (body.formVersion == null || body.formVersion === 1 || body.formVersion === '1') {
    // Earlier webhook callers may send aliases, extra fields, or a name alone.
    const { formVersion: _legacyVersion, ...legacy } = raw;
    return { payload: {
      ...legacy,
      ...Object.fromEntries(['name', 'full_name', 'email', 'phone', 'mobile', 'company', 'message', 'requirement', 'pageUrl', 'page_url', 'campaign', 'utm_campaign']
        .map((field) => [field, cleanText(body[field], field)]).filter(([field]) => field in body)),
      tags: Array.isArray(body.tags) ? body.tags.filter((tag) => typeof tag === 'string').map((tag) => tag.slice(0, 100)).slice(0, 30) : [],
    } };
  }
  if (body.formVersion !== 2) return { error: 'Unsupported enquiry form version.', code: 'VALIDATION' };

  const fields = Object.keys(enquiryLimits);
  for (const field of fields) {
    if (body[field] != null && (typeof body[field] !== 'string' || body[field].trim().length > enquiryLimits[field])) {
      return { error: `Enter a valid ${field} (up to ${enquiryLimits[field]} characters).`, code: 'VALIDATION' };
    }
  }
  const payload = Object.fromEntries(fields.map((field) => [field, cleanText(body[field], field)]));
  if (!payload.name || !payload.message) return { error: 'Enter your name and project goals.', code: 'VALIDATION' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) return { error: 'Enter a valid work email address.', code: 'VALIDATION' };
  const digits = payload.phone.replace(/\D/g, '');
  if (!new RegExp(`^${enquiryPhonePattern}$`).test(payload.phone) || digits.length < 7 || digits.length > 15) {
    return { error: 'Enter a valid phone or WhatsApp number.', code: 'VALIDATION' };
  }
  if (!Array.isArray(body.services) || !body.services.length || body.services.length > enquiryServices.length ||
      body.services.some((service) => !enquiryServices.includes(service))) {
    return { error: 'Select at least one of the listed capabilities.', code: 'VALIDATION' };
  }
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(payload.submissionId)) {
    return { error: 'A valid submission ID is required.', code: 'VALIDATION' };
  }
  if (payload.pageUrl) {
    try {
      const url = new URL(payload.pageUrl);
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error();
      url.hash = '';
      payload.pageUrl = url.href;
    } catch {
      return { error: 'Enter a valid source page URL.', code: 'VALIDATION' };
    }
  }
  if (payload.submittedAt) {
    const timestamp = Date.parse(payload.submittedAt);
    if (!/^\d{4}-\d{2}-\d{2}T/.test(payload.submittedAt) || !Number.isFinite(timestamp)) {
      return { error: 'Enter a valid submission timestamp.', code: 'VALIDATION' };
    }
    payload.submittedAt = new Date(timestamp).toISOString();
  }
  return { payload: {
    ...payload,
    email: payload.email.toLowerCase(),
    phone: `${payload.phone.startsWith('+') ? '+' : ''}${digits}`,
    services: enquiryServices.filter((service) => body.services.includes(service)),
    source, formVersion: 2,
  } };
}

function cleanText(value, field) {
  const limits = { full_name: 120, mobile: 40, requirement: 5000, page_url: 2048, utm_campaign: 200 };
  return typeof value === 'string' || (typeof value === 'number' && ['phone', 'mobile'].includes(field))
    ? String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, enquiryLimits[field] ?? limits[field])
    : '';
}
