import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { test } from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
registerHooks({ resolve(specifier, context, next) {
  if (context.parentURL?.includes('/node_modules/')) return next(specifier, context);
  if (specifier === 'next/server') return next('next/server.js', context);
  if (specifier.startsWith('@/') || specifier.startsWith('.')) {
    const base = specifier.startsWith('@/') ? resolve(root, 'src', specifier.slice(2)) : resolve(dirname(fileURLToPath(context.parentURL)), specifier);
    for (const file of [base, base + '.js', base + '.ts', resolve(base, 'index.js'), resolve(base, 'index.ts')]) {
      if (existsSync(file) && statSync(file).isFile()) return next(pathToFileURL(file).href, context);
    }
  }
  return next(specifier, context);
} });

process.env.DATABASE_SCHEMA = 'crm_enquiry_test_' + randomUUID().replaceAll('-', '');
process.env.VERCEL = '1';
process.env.CRM_PUBLIC_URL = 'https://crm.test';

const { NextRequest } = await import('next/server.js');
const { getDb } = await import('../src/db/index.ts');
const { crmRequest, crmOptions } = await import('../src/server/crm-api.js');
const { crmCollections } = await import('../src/server/crm-store.js');
const { digest } = await import('../src/server/crm-auth.js');
const { buildSeed } = await import('../src/mock/seed.js');
const { enquiryExample } = await import('../src/lib/website-enquiry.mjs');

test('website enquiry intake, replay and CRM workflows on PostgreSQL', async () => {
  const db = getDb();
  const state = buildSeed();
  const owner = state.users.find((user) => user.role === 'owner');
  const employee = state.users.find((user) => user.role === 'employee');
  const site = state.websites[0];
  const crmOrigin = 'https://crm.test';
  const siteOrigin = 'https://website.test';
  site.allowedDomains = ['website.test'];
  const token = randomBytes(32).toString('hex');
  const credential = randomUUID();
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
  state.passwords[owner.id] = credential;
  state.workspaceConfig[owner.companyId].settings.assignment = { mode: 'round_robin', userIds: [employee.id], cursor: 0 };
  const intakePath = '/public/enquiries';

  async function request(path, { body, key, origin, auth = false, method = body ? 'POST' : 'GET', expected = 200 } = {}) {
    const url = new URL('/api/v1' + path, crmOrigin);
    const headers = {};
    if (body) headers['content-type'] = 'application/json';
    if (origin) headers.origin = origin;
    if (key) headers['x-website-key'] = key;
    if (auth) headers.cookie = '__Host-founder_web_session=' + token;
    const req = new NextRequest(url, { method, headers, body: body && JSON.stringify(body) });
    const params = Promise.resolve({ path: url.pathname.slice(8).split('/').map(decodeURIComponent) });
    const res = await (method === 'OPTIONS' ? crmOptions : crmRequest)(req, { params });
    const json = res.status === 204 ? null : await res.json();
    assert.equal(res.status, expected, method + ' ' + path + ' ' + JSON.stringify(json?.error || ''));
    if (origin === siteOrigin) assert.equal(res.headers.get('access-control-allow-origin'), origin);
    return json?.data ?? json?.error;
  }

  const submit = (body, options = {}) => request(intakePath, { body, key: site.secret, origin: siteOrigin, ...options });
  const authenticated = (path, options = {}) => request(path, { auth: true, origin: crmOrigin, ...options });
  const payload = {
    ...enquiryExample, submissionId: randomUUID(), name: 'Website Enquiry QA',
    email: ' WEBSITE-QA@example.test ', phone: '+91 (700) 123-4119',
    pageUrl: siteOrigin + '/contact?utm_campaign=crm-qa', campaign: 'crm-qa',
    submittedAt: new Date().toISOString(),
  };

  try {
    const { sessions, workspaces } = await crmCollections();
    await workspaces.insertOne({ _id: owner.companyId, state, revision: 0 });
    await sessions.insertOne({ _id: digest(token), mode: 'web', userId: owner.id, companyId: owner.companyId,
      credential: digest(credential), expiresAt, absoluteExpiresAt: expiresAt });

    await request(intakePath, { method: 'OPTIONS', origin: siteOrigin, expected: 204 });
    await submit(payload, { key: 'invalid', expected: 401 });
    await submit(payload, { origin: 'https://blocked.test', expected: 403 });
    for (const override of [
      { services: [] }, { services: ['Other'] }, { phone: 'abc' }, { email: 'broken' },
      { name: ' ' }, { message: ' ' }, { submissionId: '' }, { _gotcha: 'bot' },
    ]) await submit({ ...payload, ...override }, { expected: 422 });

    const [first, second] = await Promise.all([submit(payload), submit(payload)]);
    assert.equal(first.enquiryId, second.enquiryId);
    assert.equal([first, second].filter((result) => result.replayed).length, 1);
    assert.equal((await submit({ ...payload, services: [...payload.services].reverse() })).replayed, true);
    assert.equal((await submit({ ...payload, message: 'Changed on replay' }, { expected: 409 })).code, 'IDEMPOTENCY_CONFLICT');

    const saved = await authenticated('/enquiries/' + first.enquiryId);
    assert.equal(saved.email, 'website-qa@example.test');
    assert.equal(saved.phone, '+917001234119');
    assert.equal(saved.company, payload.company);
    assert.deepEqual(saved.services, payload.services);
    assert.equal(saved.campaign, payload.campaign);
    assert.equal(saved.pageUrl, payload.pageUrl);
    assert.equal(saved.submittedAt, payload.submittedAt);
    assert.ok(Date.parse(saved.receivedAt) >= Date.parse(payload.submittedAt));
    assert.equal(saved.lead.assigneeId, null);
    assert.equal(saved.website.secret, undefined);
    assert.equal((await authenticated('/enquiries?assigned=false&q=Website%20Enquiry%20QA')).total, 1);

    const repeat = await submit({ ...payload, submissionId: randomUUID() });
    assert.equal(repeat.duplicate, true);
    assert.notEqual(repeat.enquiryId, first.enquiryId);
    const newProject = await submit({ ...payload, submissionId: randomUUID(), message: 'A separate project scope' });
    assert.equal(newProject.duplicate, false);
    assert.equal((await authenticated('/enquiries?assigned=false&q=Website%20Enquiry%20QA')).total, 3);

    const preview = { ...payload, source: 'crm_preview', previewWebsiteId: site.id };
    await request(intakePath, { body: preview, origin: crmOrigin, expected: 401 });
    const testEntry = await authenticated(intakePath, { body: preview });
    assert.notEqual(testEntry.enquiryId, first.enquiryId);
    assert.equal((await authenticated('/enquiries/' + testEntry.enquiryId)).source, 'crm_preview');
    assert.equal((await authenticated(intakePath, { body: preview })).replayed, true);

    const log = await authenticated('/integrations/submissions?websiteId=' + site.id + '&pageSize=100');
    assert.equal(log.items.filter((entry) => entry.enquiryId === first.enquiryId).length, 1);
    assert.ok(log.items.some((entry) => entry.status === 'duplicate' && entry.enquiryId === repeat.enquiryId));
    assert.ok(log.items.some((entry) => entry.status === 'rejected' && entry.error.code === 'SPAM' && !entry.payload));
    assert.ok(log.items.some((entry) => entry.source === 'crm_preview'));

    const legacy = await request(intakePath + '?key=' + encodeURIComponent(site.secret), {
      body: { full_name: 'Legacy Enquiry QA', mobile: '7001234120', requirement: 'Legacy scope' },
    });
    const legacyEnquiry = await authenticated('/enquiries/' + legacy.enquiryId);
    assert.equal(legacyEnquiry.lead.assigneeId, employee.id);
    assert.equal(legacyEnquiry.message, 'Legacy scope');
    assert.equal((await submit({ name: 'Legacy repeat', phone: '7001234120' })).duplicate, true);
    const legacyKey = await request(intakePath, { body: { name: 'Legacy body key', websiteKey: site.secret } });
    assert.equal((await authenticated('/enquiries/' + legacyKey.enquiryId)).raw.websiteKey, undefined);

    const leadPath = '/leads/' + saved.lead.id;
    await authenticated('/enquiries/bulk-assign', { body: { ids: [first.enquiryId, repeat.enquiryId], assigneeId: employee.id } });
    const afterAssign = await submit({ ...payload, submissionId: randomUUID() });
    assert.equal(afterAssign.duplicate, false);
    await authenticated(leadPath, { method: 'PATCH', body: { notes: 'Updated in CRM' } });
    const followedUp = await authenticated(leadPath + '/follow-ups', { body: { date: expiresAt.toISOString(), note: 'QA follow-up' } });
    assert.equal(followedUp.assigneeId, employee.id);
    assert.equal(followedUp.followUps.at(-1).note, 'QA follow-up');
    const conversion = await authenticated(leadPath + '/won', { body: {} });
    assert.equal(conversion.client.company, payload.company);
    const original = conversion.lead.enquiries.find((entry) => entry.id === first.enquiryId);
    assert.deepEqual(original.services, payload.services);
    assert.equal(original.message, payload.message);
    const client = await authenticated('/clients/' + conversion.client.id);
    assert.ok(client.timeline.some((entry) => entry.id === first.enquiryId));

    const retryPayload = { ...payload, submissionId: randomUUID(), message: 'Retry after a database failure' };
    const query = db.query;
    db.query = async function (sql, ...args) {
      if (sql.startsWith('UPDATE ') && sql.includes('crm_workspaces')) {
        throw Object.assign(new Error('QA workspace write failure'), { code: 'QA_WRITE_FAILURE' });
      }
      return query.call(this, sql, ...args);
    };
    try {
      assert.equal((await submit(retryPayload, { expected: 503 })).code, 'UNAVAILABLE');
    } finally {
      db.query = query;
    }
    const recovered = await submit(retryPayload);
    assert.equal(recovered.replayed, undefined);
    assert.equal((await submit(retryPayload)).enquiryId, recovered.enquiryId);

    await authenticated('/integrations/websites/' + site.id, { method: 'PATCH', body: { active: false } });
    await submit(payload, { expected: 401 });
    await authenticated(intakePath, { body: { ...preview, submissionId: randomUUID() } });
  } finally {
    await db.pool.query('DROP SCHEMA IF EXISTS "' + process.env.DATABASE_SCHEMA + '" CASCADE');
    await db.pool.end();
  }
});
