// Comprehensive verification: backend /config endpoints, seeded data,
// end-to-end complaint creation (form contract), and the BFF session-restore
// (refresh-logout) fix. Run with: node verify-f2b.mjs
const API = 'http://localhost:4000/api/v1';
const BFF = 'http://localhost:3000';
const EMAIL = 'support@demo.local';
const PW = 'Demo@12345';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('  PASS', m); } else { fail++; console.log('  FAIL', m); } };

async function waitHealth() {
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(`${API}/health`); if (r.ok) return true; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}

async function main() {
  console.log('Waiting for backend…');
  if (!await waitHealth()) { console.log('BACKEND NEVER CAME UP'); process.exit(1); }
  console.log('Backend healthy.\n');

  // --- Backend direct: login ---
  console.log('[1] Backend login (support@demo.local)');
  const login = await fetch(`${API}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PW }),
  });
  const loginJson = await login.json();
  ok(login.status === 200, `login 200 (got ${login.status})`);
  const token = loginJson?.data?.accessToken;
  ok(!!token, 'access token returned');
  ok(loginJson?.data?.mustResetPwd === false, 'mustResetPwd=false (demo user can log in directly)');
  const H = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  // --- /config/* reference endpoints ---
  console.log('\n[2] NEW /config reference endpoints');
  const cfg = {};
  for (const [path, key] of [
    ['branches', 'branches'], ['service-categories', 'serviceCategories'],
    ['complaint-types', 'complaintTypes'], ['product-models', 'productModels'], ['sla-policies', 'slaPolicies'],
  ]) {
    const r = await fetch(`${API}/config/${path}`, { headers: H });
    const j = await r.json();
    const arr = j?.data?.[key];
    cfg[key] = arr;
    ok(r.status === 200 && Array.isArray(arr), `/config/${path} 200 + array (${r.status}, n=${arr?.length ?? 'n/a'})`);
  }
  ok((cfg.branches?.length ?? 0) >= 2, `branches has >=2 rows (${cfg.branches?.length})`);
  ok(cfg.branches?.[0]?.name && cfg.branches?.[0]?.id, 'branch rows carry id+name');

  // --- seeded data visible ---
  console.log('\n[3] Seeded data via list endpoints');
  const complaintsRes = await fetch(`${API}/complaints?pageSize=50`, { headers: H });
  const complaintsJson = await complaintsRes.json();
  const complaintRows = complaintsJson?.data ?? [];
  const cTotal = complaintsJson?.meta?.pagination?.total ?? complaintsJson?.meta?.total;
  ok(complaintsRes.status === 200, `GET /complaints 200 (${complaintsRes.status})`);
  ok(cTotal >= 12, `complaints total >=12 (got ${cTotal})`);
  const breached = complaintRows.filter((c) => c.slaBreached).length;
  ok(breached >= 1, `at least 1 SLA-breached complaint present (${breached})`);
  const custRes = await fetch(`${API}/customers?pageSize=50`, { headers: H });
  const custJson = await custRes.json();
  const custTotal = custJson?.meta?.pagination?.total ?? custJson?.meta?.total;
  ok(custRes.status === 200 && custTotal >= 8, `GET /customers 200 + >=8 (${custRes.status}, total ${custTotal})`);

  // --- END TO END: create a complaint (the "form" contract) ---
  console.log('\n[4] End-to-end complaint creation (proves the create form works)');
  const anyCustomer = custJson.data[0];
  const anyBranch = cfg.branches[0];
  const createRes = await fetch(`${API}/complaints`, {
    method: 'POST', headers: H,
    body: JSON.stringify({
      customerId: anyCustomer.id, branchId: anyBranch.id, priority: 'MEDIUM',
      defectReported: 'Verification probe — created by automated form-contract test.',
      source: 'STAFF',
    }),
  });
  const createJson = await createRes.json();
  ok(createRes.status === 201, `POST /complaints 201 (got ${createRes.status})`);
  ok(!!createJson?.data?.complaintNo, `new complaint got a generated no (${createJson?.data?.complaintNo})`);
  ok(createJson?.data?.id, 'new complaint has id');

  // --- BFF session-restore (refresh-logout) fix ---
  console.log('\n[5] BFF session restore + rotation (refresh-logout fix)');
  let bffUp = true;
  try { await fetch(`${BFF}/login`); } catch { bffUp = false; }
  if (!bffUp) { console.log('  (frontend dev server not reachable on :3000 — skipping BFF checks)'); }
  else {
    const bffLogin = await fetch(`${BFF}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: EMAIL, password: PW }),
    });
    ok(bffLogin.status === 200, `BFF /api/auth/login 200 (${bffLogin.status})`);
    let cookie = (bffLogin.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
    ok(/soms_session=/.test(cookie), 'BFF set soms_session cookie on login');

    // Sequential restore 3× — each rotation must keep the user logged in (the
    // path a browser now follows after single-flight: exactly one call/refresh).
    let allOk = true;
    for (let i = 1; i <= 3; i++) {
      const r = await fetch(`${BFF}/api/auth/session`, { headers: { Cookie: cookie } });
      if (r.status !== 200) { allOk = false; console.log(`    restore #${i} -> ${r.status}`); }
      const sc = (r.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).filter((c) => c.startsWith('soms_session='));
      if (sc.length) cookie = sc.join('; '); // adopt rotated cookie
    }
    ok(allOk, 'three sequential session restores all 200 (rotation works across refreshes)');
  }

  console.log(`\n==== ${pass} passed, ${fail} failed ====`);
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error('ERROR', e); process.exit(1); });
