'use client';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import Link from 'next/link';
import { Plus, Copy, KeyRound, Send, Trash2, Globe, Code2, Webhook } from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import { useListQuery, useQuery } from '@/hooks/useQuery';
import { integrationsService, enquiriesService } from '@/services';
import { API_BASE_URL } from '@/lib/config';
import { copyText, fmtDateTime, fmtRelative } from '@/lib/utils';
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Field, Input, Modal, PageHeader, SkeletonList, Tabs, Toggle } from '@/components/ui';
import { EnquiryServices } from '@/components/EnquiryServices';
import { buildEnquiryEmbed, enquiryFormMarkup, initializeEnquiryForm } from '@/lib/website-enquiry-form';
import { enquiryExample } from '@/lib/website-enquiry.mjs';
import { DataTable } from '@/components/DataTable';
import { RequireModule } from '@/components/layout/AppShell';

export default function IntegrationsPage() { return <RequireModule module="integrations"><Integrations /></RequireModule>; }
const webhookUrl = () => `${typeof window !== 'undefined' && API_BASE_URL.startsWith('/') ? window.location.origin : ''}${API_BASE_URL.replace(/\/$/, '')}/public/enquiries`;
function Integrations() {
  const toast = useToast();
  const sites = useQuery(() => integrationsService.websites(), []);
  const [sel, setSel] = useState(null); const [modal, setModal] = useState(null); const [secret, setSecret] = useState(null); const [tab, setTab] = useState('snippet');
  const site = sites.data?.find((w) => w.id === sel) || sites.data?.[0];
  const siteId = site?.id;
  const [existingKey, setExistingKey] = useState(null);
  const generatedKey = secret?.id === site?.id ? secret?.key : undefined;
  const embedKey = generatedKey || (existingKey?.id === site?.id ? existingKey?.key : '') || 'YOUR_WEBSITE_KEY';
  const snippet = tab === 'snippet' ? buildEnquiryEmbed(webhookUrl(), embedKey) : '';
  const subs = useListQuery((p) => integrationsService.submissions({ ...p, websiteId: siteId }), { sort: 'receivedAt', pageSize: 10, filters: { websiteId: siteId }, enabled: Boolean(siteId) });
  useEffect(() => { subs.setFilter('websiteId', siteId || ''); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteId]);
  const copy = async (t) => { (await copyText(t)) ? toast.success('Copied') : toast.error('Copy failed'); };
  const sendTest = async () => { try { const r = await integrationsService.sendTest(site.id); toast.success(r.duplicate ? 'Test enquiry attached to an existing lead (duplicate)' : 'Test enquiry received → new lead in the inbox', { action: { label: 'Open inbox', onClick: () => (window.location.href = '/enquiries') } }); subs.refetch(true); sites.refetch(true); } catch (e) { toast.error(e); } };
  return <div>
    <PageHeader title="Website integrations" subtitle="Connect your websites and form tools. New project inquiries land in the Unassigned inbox." actions={<Button icon={Plus} onClick={() => setModal('create')}>Add website</Button>} />
    {sites.error && !sites.data ? <ErrorState error={sites.error} onRetry={sites.refetch} /> : sites.loading && !sites.data ? <SkeletonList /> : !sites.data?.length ? <EmptyState icon={Globe} title="No websites connected" description="Add your first website to get a website integration key, webhook address and embeddable form." action={<Button icon={Plus} onClick={() => setModal('create')}>Add website</Button>} /> : (
      <div className="grid gap-6 lg:grid-cols-3">
        <Card dense padded={false} title="Websites"><ul className="divide-y divide-slate-100 dark:divide-slate-700">{sites.data.map((w) => <li key={w.id}><button onClick={() => setSel(w.id)} className={`flex w-full items-center gap-3 px-4 py-3 text-left ${siteId === w.id ? 'bg-indigo-50 dark:bg-indigo-950/40' : ''}`}><Globe className="h-5 w-5 text-indigo-500" /><div className="min-w-0 flex-1"><p className="text-sm font-medium">{w.label}</p><p className="truncate text-xs text-slate-500">{w.domain} · {w.submissionsCount} submissions</p></div>{!w.active && <Badge color="rose">off</Badge>}</button></li>)}</ul></Card>
        {site && <div className="space-y-6 lg:col-span-2">
          <Card title={site.label} subtitle={site.domain} actions={<><Button size="sm" variant="secondary" icon={Send} onClick={sendTest}>Send test enquiry</Button><Button size="sm" variant="ghost" icon={Trash2} className="text-rose-600" onClick={() => setModal('delete')} /></>}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Website integration key" hint="Allows public submissions to this website. Shown once when generated."><div className="flex gap-2"><Input value={site.maskedKey} readOnly className="font-mono" /><Button variant="secondary" icon={KeyRound} onClick={() => setModal('regen')}>Regenerate</Button></div></Field>
              <Field label="Webhook address" hint="POST JSON with header X-Website-Key"><div className="flex gap-2"><Input value={webhookUrl()} readOnly className="font-mono text-xs" /><Button variant="secondary" icon={Copy} onClick={() => copy(webhookUrl())} /></div></Field>
              <Field label="Allowed domains" hint="Comma separated. Requests from other origins are rejected by the backend." className="sm:col-span-2"><div className="flex gap-2"><Input defaultValue={site.allowedDomains.join(', ')} key={site.id} onBlur={async (e) => { const allowedDomains = e.target.value.split(',').map((s) => s.trim()).filter(Boolean); if (allowedDomains.join() !== site.allowedDomains.join()) { try { await integrationsService.updateWebsite(site.id, { allowedDomains }); toast.success('Allowed domains saved'); sites.refetch(true); } catch (err) { toast.error(err); } } }} /></div></Field>
              <Toggle label="Accept submissions" description="Turn off to pause this website without deleting it" checked={site.active} onChange={async (v) => { try { await integrationsService.updateWebsite(site.id, { active: v }); sites.refetch(true); } catch (e) { toast.error(e); } }} />
              <p className="text-xs text-slate-500 sm:col-span-2">Last submission: {site.lastSubmissionAt ? fmtRelative(site.lastSubmissionAt) : 'never'} · Spam protection (rate limiting, honeypot, origin checks) is enforced by the backend — see API_CONTRACT.md.</p>
            </div>
          </Card>
          <Card dense padded={false}>
            <Tabs className="px-4" value={tab} onChange={setTab} tabs={[{ key: 'snippet', label: 'Embed form', icon: Code2 }, { key: 'preview', label: 'Live preview' }, { key: 'webhook', label: 'Webhook & tools', icon: Webhook }, { key: 'log', label: 'Submissions log' }]} />
            <div className="p-4 sm:p-5">
              {tab === 'snippet' && <div className="space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-300">Paste this block into an HTML section on your website. Enter your saved website key to generate ready-to-paste code for an existing integration.</p>
                {!generatedKey && <Field label="Existing website key"><Input type="password" autoComplete="off" value={existingKey?.id === site.id ? existingKey.key : ''} onChange={(event) => setExistingKey({ id: site.id, key: event.target.value.trim() })} placeholder="fos_live_…" /></Field>}
                <div className="relative"><pre className="max-h-80 overflow-auto rounded-xl bg-slate-900 p-4 pt-12 text-[11px] leading-relaxed text-slate-100">{snippet}</pre><Button size="sm" variant="secondary" icon={Copy} className="absolute right-3 top-3" onClick={() => copy(snippet)}>Copy</Button></div>
              </div>}
              {tab === 'preview' && <PreviewForm key={site.id} websiteId={site.id} onSent={() => { subs.refetch(true); sites.refetch(true); }} />}
              {tab === 'webhook' && <Instructions url={webhookUrl()} />}
              {tab === 'log' && <DataTable columns={submissionColumns} rows={subs.rows} loading={subs.loading} error={subs.error} onRetry={subs.refetch} page={subs.params.page} pageSize={subs.params.pageSize} total={subs.total} totalPages={subs.data?.totalPages} onPageChange={subs.setPage} emptyTitle="No submissions yet" emptyDescription="Use “Send test enquiry” to simulate one." />}
            </div>
          </Card>
        </div>}
      </div>
    )}
    {modal === 'create' && <WebsiteModal onClose={() => setModal(null)} onCreated={(r) => { setSecret({ id: r.website.id, key: r.secretKey }); setModal('secret'); sites.refetch(true); setSel(r.website.id); }} />}
    <Modal open={modal === 'secret'} onClose={() => setModal(null)} title="Your website key" description="Copy it now — for security it is shown only once." size="sm" footer={<Button onClick={() => setModal(null)}>Done</Button>}><div className="flex gap-2"><Input readOnly value={secret?.key || ''} className="font-mono" /><Button variant="secondary" icon={Copy} onClick={() => copy(secret?.key)} /></div></Modal>
    <ConfirmDialog open={modal === 'regen'} onClose={() => setModal(null)} title="Regenerate key?" message="The current key stops working immediately. Update your website snippet and webhook tools with the new key." confirmLabel="Regenerate" onConfirm={async () => { try { const r = await integrationsService.regenerateKey(site.id); setSecret({ id: site.id, key: r.secretKey }); setModal('secret'); sites.refetch(true); } catch (e) { toast.error(e); } }} />
    <ConfirmDialog open={modal === 'delete'} onClose={() => setModal(null)} title="Remove website?" message="Submissions from this site will be rejected. Existing leads are kept." confirmLabel="Remove" onConfirm={async () => { try { await integrationsService.removeWebsite(site.id); toast.success('Website removed'); setModal(null); setSel(null); sites.refetch(true); } catch (e) { toast.error(e); } }} />
  </div>;
}
function WebsiteModal({ onClose, onCreated }) {
  const toast = useToast(); const [f, setF] = useState({ label: '', domain: '', allowed: '' }); const [busy, setBusy] = useState(false);
  return <Modal open onClose={onClose} title="Add website" size="sm" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!f.label.trim() || !f.domain.trim()} onClick={async () => { setBusy(true); try { const r = await integrationsService.createWebsite({ label: f.label, domain: f.domain, allowedDomains: f.allowed.split(',').map((s) => s.trim()).filter(Boolean) }); toast.success('Website added'); onCreated(r); } catch (e) { toast.error(e); } finally { setBusy(false); } }}>Create & show key</Button></>}><div className="space-y-3"><Field label="Label" required><Input value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} placeholder="e.g. Main website" /></Field><Field label="Domain" required><Input value={f.domain} onChange={(e) => setF({ ...f, domain: e.target.value })} placeholder="www.yourcompany.in" /></Field><Field label="Additional allowed domains" hint="Comma separated (optional)"><Input value={f.allowed} onChange={(e) => setF({ ...f, allowed: e.target.value })} /></Field></div></Modal>;
}
const submissionColumns = [
  { key: 'receivedAt', header: 'Received', render: (entry) => <span className="text-xs">{fmtDateTime(entry.receivedAt)}</span> },
  { key: 'payload', header: 'Submitter', mobile: 'title', render: ({ payload }) => <div className="text-sm">
    <p className="font-medium">{payload?.name || payload?.full_name || '—'}</p>
    <p className="text-xs text-slate-500">{[payload?.phone || payload?.mobile, payload?.email].filter(Boolean).join(' · ')}</p>
    {payload?.company && <p className="text-xs">{payload.company}</p>}
    <EnquiryServices services={payload?.services} />
  </div> },
  { key: 'source', header: 'Source', render: (entry) => <div className="text-xs">
    <p>{entry.websiteLabel}</p>
    <p className="text-slate-500">{entry.source === 'crm_preview' ? 'CRM preview' : entry.source}</p>
    {entry.payload?.pageUrl && <p className="max-w-40 truncate" title={entry.payload.pageUrl}>{entry.payload.pageUrl}</p>}
  </div> },
  { key: 'status', header: 'Result', render: (entry) => <div className="space-y-1">
    <Badge color={entry.status === 'duplicate' ? 'amber' : entry.status === 'accepted' ? 'emerald' : 'rose'}>{entry.status}</Badge>
    {entry.repeatContact && entry.status === 'accepted' && <p className="text-xs text-slate-500">Returning contact</p>}
    {entry.error && <p className="text-xs text-rose-600 dark:text-rose-300">{entry.error.message}</p>}
  </div> },
  { key: 'leadId', header: 'Lead', render: (entry) => entry.leadId ? <Link href={`/leads/${entry.leadId}`} className="text-xs text-indigo-600 hover:underline">Open</Link> : '—' },
];

function PreviewForm({ websiteId, onSent }) {
  const container = useRef(null);
  const refresh = useEffectEvent(onSent);
  useEffect(() => {
    const root = container.current;
    root.innerHTML = enquiryFormMarkup;
    return initializeEnquiryForm(root, {
      source: 'crm_preview',
      submit: (payload, signal) => enquiriesService.submitPreview(websiteId, payload, signal),
      onSent: () => refresh(),
    });
  }, [websiteId]);

  return <>
    <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">Use test details. Submissions are marked as CRM previews in the <Link href="/enquiries" className="text-indigo-600 underline dark:text-indigo-400">Unassigned inbox</Link>.</p>
    <div ref={container} className="fos-enquiry" />
  </>;
}
function Instructions({ url }) {
  const [t, setT] = useState('server');
  const body = { server: `POST ${url}
Content-Type: application/json
X-Website-Key: <website integration key>

${JSON.stringify(enquiryExample, null, 2)}

Forward from your existing form backend alongside its email delivery. Save the submission ID with the enquiry and reuse the same payload and ID on retry. A successful CRM response has data.received set to true. See docs/WEBSITE_ENQUIRY_HANDOFF.md.`, html: `POST ${url}\nHeaders: Content-Type: application/json, X-Website-Key: <your key>\nUse the Embed form tab for a standalone form. Existing integrations can still send name, phone, email, message, pageUrl, campaign and tags without a form version. For a version 2 payload, select Existing website backend.`, wordpress: `WPForms / Contact Form 7 / Gravity Forms / Elementor:\n1. Install a "Webhooks" add-on for your form plugin.\n2. Request URL: ${url}\n3. Method: POST · Format: JSON\n4. Headers: X-Website-Key = <your key>\n5. Map fields: name, phone, email, message. Add pageUrl = {page_url} and campaign = {utm_campaign} if available.`, typeform: `Typeform: Connect → Webhooks → Add webhook → URL ${url}?key=<your key>.\nGoogle Forms: use Apps Script onFormSubmit to POST JSON to ${url} with header X-Website-Key, or connect via Zapier/Make "Webhooks → POST".\nField names other than name/phone/email/message are accepted; the backend maps common aliases (full_name, mobile, requirement).`, meta: `Meta (Facebook/Instagram) Lead Ads:\nUse Zapier/Make/Pabbly: Trigger "New Lead" → Action "Webhooks POST" → URL ${url} · Header X-Website-Key: <your key> → map full_name→name, phone_number→phone, email→email, and set campaign to the ad campaign name.` };
  return <div><Tabs className="mb-3" value={t} onChange={setT} tabs={[{ key: 'server', label: 'Existing website backend' }, { key: 'html', label: 'Custom HTML / any site' }, { key: 'wordpress', label: 'WordPress forms' }, { key: 'typeform', label: 'Typeform / Google Forms' }, { key: 'meta', label: 'Meta lead ads' }]} /><pre className="whitespace-pre-wrap rounded-xl bg-slate-900 p-4 text-xs leading-relaxed text-slate-100">{body[t]}</pre><p className="mt-3 text-xs text-slate-500">Version 2 retries reuse the original enquiry. Matching projects already in the Unassigned inbox attach to the current lead. Legacy forms keep contact-based matching and their configured assignment rules.</p></div>;
}
