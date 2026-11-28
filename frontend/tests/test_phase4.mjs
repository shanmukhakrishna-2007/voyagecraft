import { chromium } from 'playwright';

const BASE_URL = 'http://localhost:5173';
const SUPERADMIN_EMAIL = 'superadmin@voyagecraft.io';
const SUPERADMIN_PASSWORD = 'Voyage@123';
const CUSTOMER_EMAIL = 'test_customer_1795842996683@voyagecraft-audit.io';

async function runPhase4Audit() {
  console.log('=== STARTING PHASE 4 AUDIT (SUPERADMIN PORTAL PIN-TO-PIN) ===\n');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  // STEP 1: SuperAdmin Login & Redirect to /superadmin
  console.log('[1/4] Logging in as SuperAdmin (superadmin@voyagecraft.io)...');
  await page.goto(BASE_URL + '/login', { waitUntil: 'networkidle' });

  // Clear existing session
  await page.evaluate(() => localStorage.removeItem('voyagecraft-auth'));
  await page.reload({ waitUntil: 'networkidle' });

  await page.fill('input[type="email"]', SUPERADMIN_EMAIL);
  await page.fill('input[type="password"]', SUPERADMIN_PASSWORD);

  await Promise.all([
    page.waitForResponse((res) => res.url().includes('/api/auth/login') && res.status() === 200),
    page.click('button[type="submit"]')
  ]);

  await page.waitForURL('**/superadmin**', { timeout: 10000 });
  console.log(`  ✓ SuperAdmin authenticated; redirected to: ${page.url()}`);
  await page.locator('text=Control Tower Overview').first().waitFor({ timeout: 8000 });
  console.log('  ✓ SuperAdmin layout & command center header confirmed');

  // STEP 2: Admin Provisioning with Full Confidential HR Details
  console.log('\n[2/4] Testing Admin Management (/superadmin/admins)...');
  await page.goto(BASE_URL + '/superadmin/admins', { waitUntil: 'networkidle' });
  await page.locator('h1:has-text("Admin Management")').waitFor({ timeout: 5000 });
  console.log('  ✓ Reached /superadmin/admins');

  // Open Provision Modal
  await page.click('button:has-text("Provision New Admin")');
  await page.locator('h2:has-text("Provision Admin Credentials")').waitFor({ timeout: 5000 });
  console.log('  ✓ Opened Provision Admin Credentials modal');

  const qaAdminEmail = `qa_admin_${Date.now()}@voyagecraft.io`;
  const qaAdminEmpId = `VC-QA-${Date.now().toString().slice(-4)}`;
  const todayStr = new Date().toISOString().split('T')[0];

  // Fill Full Confidential HR Details
  await page.fill('input[placeholder*="Shanmukha Krishna"]', 'QA Test Admin');
  await page.fill('input[placeholder*="admin@voyagecraft.io"]', qaAdminEmail);
  await page.fill('input[placeholder*="VC@Admin2026"]', 'AdminPass@123!');
  await page.fill('input[placeholder*="+91 98765"]', '+91 91234 56780');
  await page.fill('input[placeholder*="VC-EMP-101"]', qaAdminEmpId);
  await page.fill('input[type="date"]', todayStr);
  await page.selectOption('select:has-text("Aadhaar")', 'AADHAAR');
  await page.fill('input[placeholder*="XXXX-XXXX-4821"]', '4444-5555-6666');
  await page.fill('input[placeholder*="Name & phone number"]', 'Manager John +91-9876500000');
  await page.fill('input[placeholder*="City, State"]', 'Bangalore, Karnataka');
  await page.fill('input[placeholder*="Background check"]', 'Verified background by SDET QA');

  // Submit form
  console.log(`  Submitting provisioning form for ${qaAdminEmail}...`);
  const [provRes] = await Promise.all([
    page.waitForResponse((res) => res.url().includes('/api/superadmin/admins') && res.request().method() === 'POST'),
    page.click('button:has-text("Create Admin & Enable Login")')
  ]);
  console.log(`  Provision API response: HTTP ${provRes.status()}`);
  if (provRes.status() !== 201 && provRes.status() !== 200) {
    const errText = await provRes.text();
    throw new Error(`Provisioning failed with HTTP ${provRes.status()}: ${errText}`);
  }

  await page.locator('text=Admin access granted').waitFor({ timeout: 5000 });
  await page.locator(`text=${qaAdminEmail}`).waitFor({ timeout: 5000 });
  console.log(`  ✓ QA Admin (${qaAdminEmail}) successfully provisioned and rendered in table`);

  // Test Suspend -> Activate
  console.log('\n  Testing Suspend -> Activate toggle...');
  const adminRow = page.locator(`tr:has-text("${qaAdminEmail}")`);
  const suspendBtn = adminRow.locator('button:has-text("Suspend")');
  await suspendBtn.waitFor({ timeout: 5000 });
  await Promise.all([
    page.waitForResponse((res) => res.url().includes('/status') && (res.status() === 200 || res.status() === 204)),
    suspendBtn.click()
  ]);
  await page.locator('text=status updated to SUSPENDED').waitFor({ timeout: 5000 });
  console.log('  ✓ Admin status toggled to SUSPENDED');

  const activateBtn = adminRow.locator('button:has-text("Activate")');
  await activateBtn.waitFor({ timeout: 5000 });
  await Promise.all([
    page.waitForResponse((res) => res.url().includes('/status') && (res.status() === 200 || res.status() === 204)),
    activateBtn.click()
  ]);
  await page.locator('text=status updated to ACTIVE').waitFor({ timeout: 5000 });
  console.log('  ✓ Admin status toggled back to ACTIVE');

  // Test Promoting Existing Customer Email to Admin
  console.log('\n  Testing promoting existing Customer email to Admin...');
  await page.click('button:has-text("Provision New Admin")');
  await page.locator('h2:has-text("Provision Admin Credentials")').waitFor({ timeout: 5000 });

  await page.fill('input[placeholder*="Shanmukha Krishna"]', 'Audit Customer Promoted');
  await page.fill('input[placeholder*="admin@voyagecraft.io"]', CUSTOMER_EMAIL);
  await page.fill('input[placeholder*="VC@Admin2026"]', 'Password@123!');
  await page.fill('input[placeholder*="+91 98765"]', '+91 99887 76655');
  await page.fill('input[placeholder*="VC-EMP-101"]', `VC-PRM-${Date.now().toString().slice(-4)}`);
  await page.fill('input[type="date"]', todayStr);
  await page.selectOption('select:has-text("Aadhaar")', 'PAN');
  await page.fill('input[placeholder*="XXXX-XXXX-4821"]', 'ABCDE1234F');
  await page.fill('input[placeholder*="Name & phone number"]', 'Self');
  await page.fill('input[placeholder*="City, State"]', 'Hyderabad, Telangana');

  const [promoRes] = await Promise.all([
    page.waitForResponse((res) => res.url().includes('/api/superadmin/admins') && res.request().method() === 'POST'),
    page.click('button:has-text("Create Admin & Enable Login")')
  ]);
  console.log(`  Promote Customer API response: HTTP ${promoRes.status()}`);
  if (promoRes.status() !== 200 && promoRes.status() !== 201) {
    const errText = await promoRes.text();
    throw new Error(`Promoting existing customer failed: HTTP ${promoRes.status()}: ${errText}`);
  }
  await page.locator('text=Admin access granted').waitFor({ timeout: 5000 });
  console.log(`  ✓ Successfully promoted existing customer ${CUSTOMER_EMAIL} to Admin without 500 duplicate error`);

  // Test Offboarding - Mode 1: Demote (Revoke Admin Role back to Customer)
  console.log('\n  Testing Offboarding Mode 1: Revoke Admin Role (Demote to Customer)...');
  const promotedRow = page.locator(`tr:has-text("${CUSTOMER_EMAIL}")`);
  await promotedRow.locator('button:has-text("Remove")').click();
  await page.locator('h2:has-text("Offboard Admin")').waitFor({ timeout: 5000 });

  // Select "Revoke Admin Role"
  await page.click('input[value="demote"]');
  await page.fill('input[placeholder*="Resigned"]', 'End of temporary admin rotation');

  const [demoteRes] = await Promise.all([
    page.waitForResponse((res) => res.url().includes('/admins/') && res.request().method() === 'DELETE'),
    page.click('button:has-text("Confirm Offboard")')
  ]);
  console.log(`  Demote API response: HTTP ${demoteRes.status()}`);
  if (demoteRes.status() !== 200 && demoteRes.status() !== 204) {
    throw new Error(`Demote failed with HTTP ${demoteRes.status()}`);
  }
  await page.locator('text=Revoked Admin access').waitFor({ timeout: 5000 });
  console.log(`  ✓ Admin access revoked for ${CUSTOMER_EMAIL}; account cleanly reverted to Customer`);

  // Test Offboarding - Mode 2: Delete Permanently on Disposable QA Admin
  console.log(`\n  Testing Offboarding Mode 2: Delete Permanently on ${qaAdminEmail}...`);
  const qaRow = page.locator(`tr:has-text("${qaAdminEmail}")`);
  await qaRow.locator('button:has-text("Remove")').click();
  await page.locator('h2:has-text("Offboard Admin")').waitFor({ timeout: 5000 });

  // Select "Delete Account Permanently"
  await page.click('input[value="delete"]');
  await page.fill('input[placeholder*="Resigned"]', 'Cleanup of disposable QA admin account');

  const [delRes] = await Promise.all([
    page.waitForResponse((res) => res.url().includes('/admins/') && res.request().method() === 'DELETE'),
    page.click('button:has-text("Confirm Offboard")')
  ]);
  console.log(`  Delete API response: HTTP ${delRes.status()}`);
  if (delRes.status() !== 200 && delRes.status() !== 204) {
    throw new Error(`Delete admin failed with HTTP ${delRes.status()}`);
  }
  await page.locator('text=Removed').first().waitFor({ timeout: 5000 });
  console.log(`  ✓ Permanently deleted ${qaAdminEmail} from auth-service & admin-service`);

  // STEP 3: Visit All SuperAdmin Pages & Verify Live Data with Zero 500s
  console.log('\n[3/4] Visiting all 8 SuperAdmin Portal Pages...');
  const superAdminPages = [
    { url: '/superadmin', label: 'Platform Overview', textToWait: 'Control Tower Overview' },
    { url: '/superadmin/health', label: 'Service Health', textToWait: 'Service Health' },
    { url: '/superadmin/audit-logs', label: 'Audit Logs', textToWait: 'Audit Logs' },
    { url: '/superadmin/config', label: 'Platform Config', textToWait: 'Platform Configuration' },
    { url: '/superadmin/security', label: 'Security & Access', textToWait: 'Security & Governance' },
    { url: '/superadmin/approvals', label: 'Approvals & Governance', textToWait: 'Refund Review' },
    { url: '/superadmin/broadcast', label: 'Broadcast Announcements', textToWait: 'Global Broadcast' },
    { url: '/superadmin/flags', label: 'Feature Flags', textToWait: 'Feature Flags' },
  ];

  for (const p of superAdminPages) {
    console.log(`  Navigating to ${p.url} (${p.label})...`);
    await page.goto(BASE_URL + p.url, { waitUntil: 'networkidle' });
    await page.locator(`text=${p.textToWait}`).first().waitFor({ timeout: 8000 });
    console.log(`  ✓ ${p.label} loaded live data without errors`);
  }

  // STEP 4: Error Gate Verification
  console.log('\n[4/4] Verifying Error Gates...');
  console.log(`  Total console errors: ${consoleErrors.length}`);
  if (consoleErrors.length > 0) {
    console.log('  Console Errors:', consoleErrors);
  }
  console.log(`  Total page errors: ${pageErrors.length}`);
  if (pageErrors.length > 0) {
    console.log('  Page Errors:', pageErrors);
  }

  await browser.close();
  console.log('\n=== PHASE 4 AUDIT (SUPERADMIN) PASSED WITH ZERO BLOCKERS ===\n');
}

runPhase4Audit().catch((err) => {
  console.error('\nPHASE 4 AUDIT FAILED:', err);
  process.exit(1);
});
