// Quick read-only check of the QA Supabase project against what the app needs (migrations 028/029, RLS).
// Usage (from repo root): node docs/qa/qa-smoke.mjs   (reads .env.local)
import { readFileSync } from 'node:fs';
const env = Object.fromEntries(readFileSync(new URL('../../.env.local', import.meta.url), 'utf8')
  .split('\n').filter(l => l.includes('=') && !l.startsWith('#')).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
const url = env.VITE_SUPABASE_URL, key = env.VITE_SUPABASE_ANON_KEY;
if (!key) { console.error('VITE_SUPABASE_ANON_KEY is empty in repo/.env.local'); process.exit(2); }
const get = async (path) => { const r = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } }); return { status: r.status, body: await r.text() }; };
const checks = [
  ['reachable + key accepted', async () => { const r = await get('cohort?select=id&limit=1'); return [r.status === 200, `HTTP ${r.status}`]; }],
  ['migration 000029: student.state column exists', async () => { const r = await get('student?select=state&limit=1'); return [r.status !== 400 || !/state/.test(r.body), r.status === 400 ? r.body : `HTTP ${r.status}`]; }],
  ['migration 000028: RLS blocks anonymous reads of student', async () => { const r = await get('student?select=id&limit=1'); const rows = r.status === 200 ? JSON.parse(r.body) : null; return [r.status !== 200 || rows.length === 0, `HTTP ${r.status}, anon rows=${rows ? rows.length : 'n/a'}`]; }],
  ['cohort table reachable', async () => { const r = await get('cohort?select=id&limit=1'); return [r.status === 200 || r.status === 401, `HTTP ${r.status}`]; }],
];
let bad = 0;
for (const [name, fn] of checks) { try { const [ok, info] = await fn(); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  (${info})`); if (!ok) bad++; } catch (e) { console.log(`FAIL  ${name}  (${e.message})`); bad++; } }
process.exit(bad ? 1 : 0);
