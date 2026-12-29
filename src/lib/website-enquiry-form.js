import { enquiryLimits, enquiryServices } from './website-enquiry.mjs';

const field = (name, label, placeholder, type, autocomplete, required = true) => `
  <label class="fos-field"><span>${label}${required ? ' *' : ''}</span>
    <input name="${name}" type="${type}" autocomplete="${autocomplete}" placeholder="${placeholder}" maxlength="${enquiryLimits[name]}" ${required ? 'required' : ''}>
  </label>`;

export const enquiryFormMarkup = `
<style>
  .fos-enquiry { container-type: inline-size; max-width: 582px; margin-inline: auto; color-scheme: light; }
  .fos-enquiry, .fos-enquiry * { box-sizing: border-box; }
  .fos-enquiry [hidden] { display: none !important; }
  .fos-enquiry .fos-card { background: #fff; color: #000; border: 1px solid #0000001a; border-radius: 24px; padding: 40px; box-shadow: 0 13px 24px -13px #0005, 0 4px 8px #00000008; font: 14px/1.4 Arial, sans-serif; text-align: left; }
  .fos-enquiry .fos-eyebrow { display: block; margin: 0; color: #bc5c20; font: 600 12px/1.2 ui-monospace, monospace; letter-spacing: .09em; }
  .fos-enquiry .fos-title { margin: 2px 0 24px; font: 700 30px/1.14 Arial, sans-serif; letter-spacing: -.045em; color: #000; }
  .fos-enquiry .fos-form { display: grid; gap: 24px; margin: 0; }
  .fos-enquiry .fos-capabilities { min-width: 0; padding: 0; margin: 0; border: 0; }
  .fos-enquiry .fos-capabilities legend, .fos-enquiry .fos-field > span { display: block; margin: 0 0 6px; padding: 0; color: #27272a; font: 500 12px/1.3 Arial,sans-serif; }
  .fos-enquiry .fos-capabilities legend { margin-bottom: 10px; }
  .fos-enquiry .fos-chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .fos-enquiry button { appearance: none; display: inline-flex; align-items: center; justify-content: center; font: inherit; text-transform: none; letter-spacing: normal; cursor: pointer; margin: 0; }
  .fos-enquiry .fos-chip { max-width: 100%; padding: 6px 14px; border: 1px solid #00000009; border-radius: 999px; background: #f3f3f3; color: #3f3f46; text-align: left; transition: background-color .16s, color .16s; }
  .fos-enquiry .fos-chip:hover { background: #e4e4e7; }
  .fos-enquiry .fos-chip[aria-pressed="true"] { background: #000; border-color: #000; color: #fff; font-weight: 600; box-shadow: 0 3px 6px #0003; }
  .fos-enquiry .fos-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  .fos-enquiry .fos-field { display: block; min-width: 0; margin: 0; }
  .fos-enquiry .fos-field input, .fos-enquiry .fos-field textarea { appearance: none; display: block; width: 100%; margin: 0; padding: 10px 16px; background: #fafafa; color: #000; border: 1px solid #00000026; border-radius: 12px; box-shadow: none; font: 14px/1.4 Arial,sans-serif; transition: border-color .16s; }
  .fos-enquiry .fos-field input::placeholder, .fos-enquiry .fos-field textarea::placeholder { color: #71717a; opacity: 1; }
  .fos-enquiry .fos-field input:focus, .fos-enquiry .fos-field textarea:focus { border-color: #000; outline: 1px solid #000; }
  .fos-enquiry .fos-field textarea { resize: vertical; min-height: 96px; }
  .fos-enquiry .fos-submit { width: 100%; gap: 8px; margin-top: 8px; padding: 14px; border: 0; border-radius: 999px; background: #000; color: #fff; font-weight: 600; box-shadow: 0 9px 17px -7px #0006; transition: background-color .16s; }
  .fos-enquiry .fos-submit:hover { background: #27272a; }
  .fos-enquiry .fos-submit:disabled { opacity: .65; cursor: wait; }
  .fos-enquiry button:focus-visible { outline: 2px solid #9a4517; outline-offset: 3px; }
  .fos-enquiry .fos-trap { position: absolute; inset-inline-start: -10000px; inline-size: 1px; block-size: 1px; overflow: hidden; }
  .fos-enquiry .fos-error { margin: 0; padding: 12px 14px; border: 1px solid #fecaca; border-radius: 12px; background: #fef2f2; color: #991b1b; }
  .fos-enquiry .fos-success { padding: 56px 0; text-align: center; }
  .fos-enquiry .fos-success svg { padding: 14px; border: 1px solid #a7f3d0; border-radius: 50%; background: #ecfdf5; color: #047857; }
  .fos-enquiry .fos-success h4 { margin: 12px 0 6px; color: #000; font: 700 24px/1.2 Arial,sans-serif; }
  .fos-enquiry .fos-success p { margin: 0 auto; max-width: 30ch; color: #52525b; }
  .fos-enquiry .fos-spinner { width: 14px; height: 14px; flex: 0 0 14px; border: 2px solid #ffffff60; border-top-color: #fff; border-radius: 50%; animation: fos-enquiry-spin .7s linear infinite; }
  @keyframes fos-enquiry-spin { to { transform: rotate(1turn); } }
  @container (max-width: 479px) {
    .fos-enquiry .fos-card { padding: 28px; }
    .fos-enquiry .fos-title { font-size: 24px; }
    .fos-enquiry .fos-grid { grid-template-columns: minmax(0, 1fr); }
  }
  @container (max-width: 300px) { .fos-enquiry .fos-card { padding-inline: 20px; } }
  @media (prefers-reduced-motion: reduce) { .fos-enquiry * { animation: none !important; transition: none !important; } }
</style>
<div class="fos-card">
  <p class="fos-eyebrow">PROJECT REQUEST / SUPPORT</p>
  <h3 class="fos-title">Tell us what you are building.</h3>
  <form class="fos-form" aria-label="Project inquiry">
    <fieldset class="fos-capabilities">
      <legend>Select Capabilities Needed *</legend>
      <div class="fos-chips">
        ${enquiryServices.map((service, index) => `<button class="fos-chip" type="button" aria-pressed="${index === 0}">${service.replaceAll('&', '&amp;')}</button>`).join('')}
      </div>
    </fieldset>
    <div class="fos-grid">
      ${field('name', 'Your Name', 'Rajesh Verma', 'text', 'name')}
      ${field('email', 'Work Email', 'rajesh@company.com', 'email', 'email')}
    </div>
    <div class="fos-grid">
      ${field('phone', 'Phone / WhatsApp', '+91 98xxxxxxxx', 'tel', 'tel')}
      ${field('company', 'Company Name', 'Precision Engineering Ltd.', 'text', 'organization', false)}
    </div>
    <label class="fos-field"><span>Project Goals / Scope *</span>
      <textarea name="message" rows="4" maxlength="${enquiryLimits.message}" required placeholder="Briefly describe your current challenge, target timeline, or what you want to achieve..."></textarea>
    </label>
    <div class="fos-trap" aria-hidden="true" inert><input type="text" name="_gotcha" autocomplete="off" tabindex="-1"></div>
    <p class="fos-error" role="alert" hidden></p>
    <button type="submit" class="fos-submit">
      <span class="fos-spinner" hidden></span>
      <span class="fos-submit-text">Submit Project Inquiry</span>
      <svg class="fos-send" aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M22 2 2 10.3l8.1 3.6 3.6 8.1L22 2Z"/></svg>
    </button>
  </form>
  <div class="fos-success" tabindex="-1" hidden>
    <svg aria-hidden="true" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="m8 12 3 3 5-6"/></svg>
    <h4>Inquiry Submitted</h4>
    <p>Thank you. Our team has received your project inquiry and will be in touch.</p>
  </div>
</div>`;

// Self-contained because the embed serializes this same initializer.
export function initializeEnquiryForm(root, { endpoint, key, submit, pageUrl, source = 'website', onSent }) {
  const form = root.querySelector('form');
  const error = root.querySelector('.fos-error');
  const success = root.querySelector('.fos-success');
  const button = root.querySelector('.fos-submit');
  const buttonText = root.querySelector('.fos-submit-text');
  const sendIcon = root.querySelector('.fos-send');
  const spinner = root.querySelector('.fos-spinner');
  const chips = Array.from(root.querySelectorAll('.fos-chip'));
  const lifetime = new AbortController();
  let busy = false;
  let previous = '';
  let submissionId;
  let location = window.location;
  if (location.protocol === 'about:') {
    try { location = window.parent.location; } catch { /* a standalone embed uses its own URL */ }
  }
  const params = new URLSearchParams(location.search);
  const service = params.get('service')?.trim().toLowerCase();
  const matched = service && chips.find((chip) => chip.textContent.toLowerCase().includes(service));
  if (matched) chips.forEach((chip) => chip.setAttribute('aria-pressed', String(chip === matched)));
  chips.forEach((chip) => chip.addEventListener('click', () => {
    chip.setAttribute('aria-pressed', String(chip.getAttribute('aria-pressed') === 'false'));
    error.hidden = true;
  }, { signal: lifetime.signal }));

  function showError(message) {
    error.hidden = false;
    error.textContent = message;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    error.hidden = true;
    const fields = new FormData(form);
    const payload = Object.fromEntries(Array.from(fields, ([name, value]) => [name, name === '_gotcha' ? value : value.trim()]));
    payload.services = chips.filter((chip) => chip.getAttribute('aria-pressed') === 'true').map((chip) => chip.textContent);
    if (!payload.services.length) {
      showError('Select at least one capability.');
      chips[0].focus();
      return;
    }
    if (!payload.name || !payload.message) {
      showError('Enter your name and project goals.');
      form.elements.namedItem(!payload.name ? 'name' : 'message').focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
      showError('Enter a valid work email address.');
      form.elements.namedItem('email').focus();
      return;
    }
    const digitCount = payload.phone.replace(/\D/g, '').length;
    if (!/^\+?[0-9\s().-]+$/.test(payload.phone) || digitCount < 7 || digitCount > 15) {
      showError('Enter a valid phone or WhatsApp number.');
      form.elements.namedItem('phone').focus();
      return;
    }
    payload.pageUrl = pageUrl || location.href;
    payload.campaign = params.get('utm_campaign') || '';
    payload.source = source;
    payload.formVersion = 2;
    const current = JSON.stringify(payload);
    if (current !== previous) {
      submissionId = Array.from(window.crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
      previous = current;
    }
    payload.submissionId = submissionId;
    busy = true;
    button.disabled = true;
    spinner.hidden = false;
    sendIcon.hidden = true;
    buttonText.textContent = 'Transmitting Proposal Request...';
    form.setAttribute('aria-busy', 'true');
    const request = new AbortController();
    const abort = () => request.abort();
    lifetime.signal.addEventListener('abort', abort, { once: true });
    const timeout = setTimeout(abort, 12000);
    let accepted = false;
    try {
      if (submit) {
        const result = await submit(payload, request.signal);
        accepted = result?.received === true;
      } else {
        const response = await fetch(endpoint, {
          method: 'POST',
          credentials: 'omit',
          headers: { 'Content-Type': 'application/json', 'X-Website-Key': key },
          body: JSON.stringify(payload),
          signal: request.signal,
        });
        const result = await response.json().catch(() => ({}));
        accepted = response.ok && result.data?.received === true;
        if (!accepted) showError(result.error?.message || 'We could not submit your inquiry. Please try again.');
      }
    } catch (failure) {
      if (!lifetime.signal.aborted) showError(request.signal.aborted ? 'The request timed out. Please try again.'
        : typeof failure.status === 'number' && failure.status > 0 ? failure.message
          : 'We could not connect. Check your connection and try again.');
    } finally {
      clearTimeout(timeout);
      lifetime.signal.removeEventListener('abort', abort);
      busy = false;
      button.disabled = false;
      spinner.hidden = true;
      sendIcon.hidden = false;
      buttonText.textContent = 'Submit Project Inquiry';
      form.removeAttribute('aria-busy');
    }
    if (lifetime.signal.aborted) return;
    if (accepted) {
      form.reset();
      form.hidden = true;
      success.hidden = false;
      success.focus();
      onSent?.();
    } else if (error.hidden) {
      showError('We could not confirm your inquiry. Please try again.');
    }
  }, { signal: lifetime.signal });

  return () => lifetime.abort();
}

export function buildEnquiryEmbed(endpoint, key) {
  const config = JSON.stringify({ endpoint, key }).replaceAll('<', '\\u003c');
  return `<!-- Founder Dashboard enquiry form -->
<div class="fos-enquiry">
${enquiryFormMarkup}
<script>
(${initializeEnquiryForm.toString()})(document.currentScript.parentElement, ${config});
</script>
</div>`;
}
