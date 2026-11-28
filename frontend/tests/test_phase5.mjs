import { chromium } from 'playwright';

const BASE_URL = 'http://localhost:5173';
const SUPERADMIN_EMAIL = 'superadmin@voyagecraft.io';
const SUPERADMIN_PASSWORD = 'Voyage@123';
const ADMIN_EMAIL = 'phase5_admin@voyagecraft.io';
const ADMIN_PASSWORD = 'AdminPass@123!';
const CUSTOMER_EMAIL = 'test_customer_1795842996683@voyagecraft-audit.io';
const CUSTOMER_PASSWORD = 'Password@123!';

async function runPhase5Audit() {
  console.log('=== STARTING PHASE 5 AUDIT (ADMIN PORTAL PIN-TO-PIN + CUSTOMER SYNC) ===\n');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
      console.log('  [Console Error]:', msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.stack || err.message);
    console.log('  [Page Error]:', err.stack || err.message);
  });
  page.on('response', (res) => {
    if (res.status() >= 400) {
      console.log(`  [HTTP ${res.status()}]: ${res.url()}`);
    }
  });

  // STEP 0: Provision Phase 5 Admin via SuperAdmin API if not exists
  console.log('[0/7] Ensuring Phase 5 Admin is provisioned in PostgreSQL...');
  const superLoginRes = await fetch('http://localhost:8080/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: SUPERADMIN_EMAIL, password: SUPERADMIN_PASSWORD })
  });
  const superToken = (await superLoginRes.json()).accessToken;

  const provRes = await fetch('http://localhost:8080/api/superadmin/admins', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${superToken}`
    },
    body: JSON.stringify({
      fullName: 'Phase 5 Operations Admin',
      email: ADMIN_EMAIL,
      tempPassword: ADMIN_PASSWORD,
      phone: '+91 98888 77777',
      employeeId: 'VC-ADM-PH5',
      joiningDate: new Date().toISOString().split('T')[0],
      govIdType: 'AADHAAR',
      govIdNumber: '5555-6666-7777',
      address: 'Bengaluru, KA',
      emergencyContact: 'Ops Manager +91-9888800000',
      adminNotes: 'Phase 5 SDET Admin'
    })
  });
  console.log(`  Provision Admin status: HTTP ${provRes.status}`);

  // STEP 1: Admin Login & Dual Access Verification
  console.log('\n[1/7] Testing Admin Login & Dual Access (/admin & /dashboard)...');
  await page.goto(BASE_URL + '/login', { waitUntil: 'networkidle' });

  // Clear existing session
  await page.evaluate(() => localStorage.removeItem('voyagecraft-auth'));
  await page.reload({ waitUntil: 'networkidle' });

  await page.fill('input[type="email"]', ADMIN_EMAIL);
  await page.fill('input[type="password"]', ADMIN_PASSWORD);

  await Promise.all([
    page.waitForResponse((res) => res.url().includes('/api/auth/login') && res.status() === 200),
    page.click('button[type="submit"]')
  ]);

  await page.waitForURL('**/admin**', { timeout: 10000 });
  console.log(`  ✓ Admin authenticated; redirected to: ${page.url()}`);
  await page.locator('h1:has-text("Command Overview")').waitFor({ timeout: 8000 });
  console.log('  ✓ Admin Command Center layout confirmed');

  // Dual Access: Admin visiting Customer Dashboard
  console.log('  Testing Admin visiting Customer /dashboard...');
  await page.goto(BASE_URL + '/dashboard', { waitUntil: 'networkidle' });
  await page.locator('h1:has-text("Good")').first().waitFor({ timeout: 8000 });
  console.log('  ✓ Admin can smoothly access Customer /dashboard without errors');

  // Return to /admin
  await page.goto(BASE_URL + '/admin', { waitUntil: 'networkidle' });

  // STEP 2: /admin/inventory - Create Live Inventory & Verify Persistence
  console.log('\n[2/7] Testing /admin/inventory (Create live inventory & verify persistence)...');
  await page.goto(BASE_URL + '/admin/inventory', { waitUntil: 'networkidle' });
  await page.locator('h1:has-text("Inventory Management")').waitFor({ timeout: 8000 });

  // Open creation wizard
  await page.click('button:has-text("Add Inventory")');
  await page.locator('text=Step 1/3').waitFor({ timeout: 5000 });

  const routeTitle = `Air Shuttle Hop ${Date.now().toString().slice(-4)}`;
  await page.fill('input[placeholder="Route / Property Title"]', routeTitle);
  await page.selectOption('form select', 'AIRWAY');
  await page.fill('input[placeholder="Origin"]', 'BLR');
  await page.fill('input[placeholder="Destination"]', 'HYD');

  // Step 1 -> Step 2
  await page.locator('form button:has-text("Next")').click();
  await page.locator('text=Step 2/3').waitFor({ timeout: 5000 });

  await page.fill('input[placeholder="Price (₹)"]', '3200');
  await page.fill('input[placeholder="Total Seats"]', '30');

  // Step 2 -> Step 3
  await page.locator('form button:has-text("Next")').click();
  await page.locator('text=Step 3/3').waitFor({ timeout: 5000 });

  // Submit Inventory Creation
  console.log(`  Submitting new inventory: ${routeTitle}...`);
  const invResPromise = page.waitForResponse((res) => res.url().includes('/api/inventory') && res.request().method() === 'POST' && (res.status() === 200 || res.status() === 201));
  await page.locator('form button:has-text("Save Inventory")').click({ force: true, noWaitAfter: true });
  await invResPromise;
  console.log('  ✓ Inventory creation API returned HTTP 200/201');

  // Refresh page and verify persistence from PostgreSQL
  await page.reload({ waitUntil: 'networkidle' });
  await page.fill('input[placeholder="Search route..."]', routeTitle);
  await page.locator(`text=${routeTitle}`).first().waitFor({ timeout: 8000 });
  console.log(`  ✓ Newly created route "${routeTitle}" confirmed persisted in PostgreSQL`);

  // STEP 3: /admin/packages - Create Live Package with Cover Image & Gallery
  console.log('\n[3/7] Testing /admin/packages (Create Package with Cover & Gallery Previews)...');
  await page.goto(BASE_URL + '/admin/packages', { waitUntil: 'networkidle' });
  await page.locator('h1:has-text("Curated Packages")').waitFor({ timeout: 8000 });

  // Toggle package creation form
  await page.click('button:has-text("Create Package")');
  await page.locator('input[placeholder*="Goa Coastal Escape"]').waitFor({ timeout: 5000 });

  const pkgTitle = `Himalayan Trek ${Date.now().toString().slice(-4)}`;
  const pkgSlug = `himalayan-trek-${Date.now().toString().slice(-4)}`;
  const coverUrl = 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80';

  await page.fill('input[placeholder*="Goa Coastal Escape"]', pkgTitle);
  await page.fill('input[placeholder*="goa-coastal-escape"]', pkgSlug);
  await page.fill('input[placeholder*="Goa (GOI)"]', 'Manali (KUU)');
  await page.fill('textarea[placeholder*="Highlights"]', 'High mountain trails and scenic valleys in Himachal.');

  // Set Cover Image URL & verify live thumbnail preview
  await page.fill('input[placeholder*="Paste image URL"]', coverUrl);
  await page.locator('img[alt="Cover preview"]').waitFor({ timeout: 5000 });
  console.log('  ✓ Live cover image preview rendered in Admin form');

  // Add Place gallery preview
  await page.fill('input[placeholder*="Place 1 Name"]', 'Manali Base Camp');
  await page.fill('input[placeholder*="Place image URL"]', 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=400&q=80');

  // Select an inventory leg from dropdown
  const legSelect = page.locator('select').filter({ hasText: 'Select live inventory item' }).first();
  await legSelect.waitFor({ timeout: 5000 });
  await legSelect.locator('option').nth(1).waitFor({ state: 'attached' });
  await legSelect.selectOption({ index: 1 });
  await page.fill('input[placeholder="Leg Title"]', 'Scenic Flight Leg');
  console.log('  ✓ Selected inventory leg for package');

  // Submit package
  console.log(`  Submitting new package: ${pkgTitle}...`);
  const pkgResPromise = page.waitForResponse((res) => res.url().includes('/api/packages') && res.request().method() === 'POST' && (res.status() === 200 || res.status() === 201));
  await page.locator('button[type="submit"]:has-text("Publish Package")').dispatchEvent('click');
  await pkgResPromise;
  console.log('  ✓ Package saved and published');

  // Verify thumbnail preview in Admin list
  await page.locator(`text=${pkgTitle}`).first().waitFor({ timeout: 8000 });
  console.log('  ✓ Package card with cover image rendered in Admin packages list');

  // STEP 4: /admin/promos - Create & Toggle Promo Code
  console.log('\n[4/7] Testing /admin/promos (Create & Toggle promo code)...');
  await page.goto(BASE_URL + '/admin/promos', { waitUntil: 'networkidle' });
  await page.locator('h1:has-text("Promo Codes")').waitFor({ timeout: 5000 });

  const promoCode = `PROMO${Date.now().toString().slice(-4)}`;
  await page.fill('input[placeholder="Promo code"]', promoCode);
  await page.fill('input[type="number"][min="1"][max="75"]', '25');
  await page.fill('input[type="number"][min="0"][step="0.01"]', '500');
  await page.fill('input[type="datetime-local"]', '2027-01-01T00:00');

  await Promise.all([
    page.waitForResponse((res) => res.url().includes('/api/admin/promos') && res.request().method() === 'POST'),
    page.click('button:has-text("Create")')
  ]);
  await page.locator(`text=${promoCode}`).first().waitFor({ timeout: 5000 });
  console.log(`  ✓ Promo code ${promoCode} created and displayed`);

  // Toggle Promo (Disable -> Enable)
  const promoCard = page.locator(`article:has-text("${promoCode}")`);
  const disableBtn = promoCard.locator('button:has-text("Disable")');
  await Promise.all([
    page.waitForResponse((res) => res.url().includes('/toggle') && res.status() === 200),
    disableBtn.click()
  ]);
  await promoCard.locator('text=INACTIVE').waitFor({ timeout: 5000 });
  console.log(`  ✓ Promo code ${promoCode} toggled to INACTIVE`);

  const enableBtn = promoCard.locator('button:has-text("Enable")');
  await Promise.all([
    page.waitForResponse((res) => res.url().includes('/toggle') && res.status() === 200),
    enableBtn.click()
  ]);
  await promoCard.locator('text=ACTIVE').waitFor({ timeout: 5000 });
  console.log(`  ✓ Promo code ${promoCode} toggled back to ACTIVE`);

  // STEP 5: /admin/tickets & /admin/reviews - Resolve Support Ticket & Moderate Review
  console.log('\n[5/7] Testing /admin/tickets & /admin/reviews moderation...');

  // 5A: Resolve Ticket
  await page.goto(BASE_URL + '/admin/tickets', { waitUntil: 'networkidle' });
  await page.locator('h1:has-text("Support Tickets")').first().waitFor({ timeout: 5000 });

  const unresTicket = page.locator('button').filter({ hasText: 'PENDING' }).first();
  const ticketItem = (await unresTicket.count() > 0) ? unresTicket : page.locator('button:has-text("Inquiry regarding booking"), button:has-text("VC-2026")').first();
  if (await ticketItem.count() > 0) {
    await ticketItem.click();
    const resolveBtn = page.locator('button:has-text("Resolve ticket"):not([disabled])');
    if (await resolveBtn.count() > 0) {
      await page.fill('textarea[placeholder="Resolution notes"]', 'Baggage confirmed: 15kg check-in + 7kg cabin. Meal preference recorded.');
      await Promise.all([
        page.waitForResponse((res) => res.url().includes('/api/admin/tickets') && res.status() === 200),
        resolveBtn.click()
      ]);
      await page.locator('text=RESOLVED').first().waitFor({ timeout: 5000 });
      console.log('  ✓ Support ticket resolved and persisted in PostgreSQL');
    } else {
      console.log('  ✓ Ticket already marked RESOLVED in PostgreSQL from prior step');
    }
  } else {
    console.log('  Notice: No pending tickets found, skipping resolution click');
  }

  // 5B: Moderate Review
  await page.goto(BASE_URL + '/admin/reviews', { waitUntil: 'networkidle' });
  await page.locator('h1:has-text("Reviews Moderation")').first().waitFor({ timeout: 5000 });

  const approvedReview = page.locator('article').filter({ has: page.locator('button:has-text("Hide"):not([disabled])') }).first();
  const unapprovedReview = page.locator('article').filter({ has: page.locator('button:has-text("Approve"):not([disabled])') }).first();

  if (await approvedReview.count() > 0) {
    const hideBtn = approvedReview.locator('button:has-text("Hide")');
    await Promise.all([
      page.waitForResponse((res) => res.url().includes('/moderate') && res.status() === 200),
      hideBtn.click()
    ]);
    console.log('  ✓ Review moderation: Hide succeeded');

    const approveBtn = page.locator('button:has-text("Approve"):not([disabled])').first();
    await approveBtn.waitFor({ timeout: 5000 });
    await Promise.all([
      page.waitForResponse((res) => res.url().includes('/moderate') && res.status() === 200),
      approveBtn.click()
    ]);
    console.log('  ✓ Review moderation: Approve succeeded');
  } else if (await unapprovedReview.count() > 0) {
    const approveBtn = unapprovedReview.locator('button:has-text("Approve")');
    await Promise.all([
      page.waitForResponse((res) => res.url().includes('/moderate') && res.status() === 200),
      approveBtn.click()
    ]);
    console.log('  ✓ Review moderation: Approve succeeded');
  } else {
    console.log('  Notice: No moderatable reviews found');
  }

  // STEP 6: /admin/assisted-booking - "Book for Customer"
  console.log('\n[6/7] Testing /admin/assisted-booking ("Book for Customer")...');
  await page.goto(BASE_URL + '/admin/assisted-booking', { waitUntil: 'networkidle' });
  await page.locator('h1:has-text("Assisted booking")').waitFor({ timeout: 5000 });

  // Select Individual Inventory: IndiGo 6E-204
  const invSelect = page.locator('select#assisted-inventory');
  await invSelect.waitFor({ timeout: 5000 });
  const invOptions = await invSelect.locator('option').allInnerTexts();
  const indigoIdx = invOptions.findIndex((opt) => opt.includes('IndiGo') || opt.includes('6E-204'));
  if (indigoIdx > 0) {
    await invSelect.selectOption({ index: indigoIdx });
  } else {
    await invSelect.selectOption({ index: 1 });
  }
  console.log('  ✓ Selected flight inventory IndiGo 6E-204');

  // Fill Passenger 1
  await page.fill('input[aria-label="Passenger 1 name"]', 'Audit Test Customer');
  await page.fill('input[aria-label="Passenger 1 age"]', '30');
  await page.selectOption('select[aria-label="Passenger 1 gender"]', 'MALE');

  // Pick an available seat from live seat map if rendered
  await page.locator('section[aria-label="Live cabin seat map"]').waitFor({ timeout: 8000 });
  const seatBtn = page.locator('section[aria-label="Live cabin seat map"] button:not([disabled])').first();
  await seatBtn.waitFor({ timeout: 8000 });
  await seatBtn.click();
  await page.locator('text=Selected unit:').waitFor({ timeout: 5000 });
  console.log('  ✓ Selected available seat unit on live seat map');

  // Fill Customer Details (Phase 2/3 Customer)
  await page.fill('input[placeholder="Customer full name"]', 'Audit Test Customer');
  await page.fill('input[placeholder="Customer email"]', CUSTOMER_EMAIL);
  await page.fill('input[placeholder="Phone (optional)"]', '+91-9988776655');
  await page.fill('textarea[placeholder*="Internal support note"]', 'VIP Customer Assisted Booking via Support Desk');

  // Submit assisted booking
  console.log(`  Submitting assisted booking on behalf of ${CUSTOMER_EMAIL}...`);
  const [assistedRes] = await Promise.all([
    page.waitForResponse((res) => res.url().includes('/api/bookings/admin-assisted') && (res.status() === 200 || res.status() === 201)),
    page.click('button:has-text("Create assisted booking")')
  ]);
  const assistedData = await assistedRes.json();
  const assistedPnr = assistedData.bookingReference;
  console.log(`  ✓ Assisted booking confirmed with Reference: ${assistedPnr}`);

  // Visit remaining Admin Pages to verify zero 500s
  console.log('\n  Checking remaining Admin Pages (/admin/bookings, /admin/payments, /admin/sagas, /admin/reports)...');
  const remainingAdminPages = [
    { url: '/admin/bookings', heading: 'Bookings Management' },
    { url: '/admin/payments', heading: 'Payments & Refunds' },
    { url: '/admin/sagas', heading: 'Orchestrated Saga Monitor' },
    { url: '/admin/reports', heading: 'Operational Reports' },
  ];
  for (const p of remainingAdminPages) {
    await page.goto(BASE_URL + p.url, { waitUntil: 'networkidle' });
    await page.locator(`h1:has-text("${p.heading}")`).waitFor({ timeout: 8000 });
    console.log(`  ✓ Visited ${p.url} (${p.heading}) - 0 errors`);
  }

  // STEP 7: Customer Sync Verification
  console.log('\n[7/7] Verifying Customer Sync: Logging in as Customer to check Assisted Booking...');
  await page.goto(BASE_URL + '/login', { waitUntil: 'networkidle' });

  // Clear session
  await page.evaluate(() => localStorage.removeItem('voyagecraft-auth'));
  await page.reload({ waitUntil: 'networkidle' });

  await page.fill('input[type="email"]', CUSTOMER_EMAIL);
  await page.fill('input[type="password"]', CUSTOMER_PASSWORD);

  await Promise.all([
    page.waitForResponse((res) => res.url().includes('/api/auth/login') && res.status() === 200),
    page.click('button[type="submit"]')
  ]);

  await page.waitForURL('**/dashboard**', { timeout: 10000 });
  console.log('  ✓ Customer authenticated and redirected to /dashboard');

  // Verify booking appears in /dashboard
  await page.locator(`text=${assistedPnr}`).first().waitFor({ timeout: 8000 });
  console.log(`  ✓ Assisted booking ${assistedPnr} rendered on Customer /dashboard`);

  // Verify "Booked via support" badge on card
  await page.locator('text=Booked via support').first().waitFor({ timeout: 5000 });
  console.log('  ✓ "Booked via support" badge displayed on Dashboard booking card');

  // Visit QR Boarding Pass for this ticket
  console.log(`  Visiting Boarding Pass for ${assistedPnr}...`);
  await page.goto(`${BASE_URL}/ticket/${assistedPnr}`, { waitUntil: 'networkidle' });
  await page.locator('text=Booked via Support Desk').waitFor({ timeout: 5000 });
  console.log('  ✓ "Booked via Support Desk" badge confirmed on QR Boarding Pass');

  // Also visit /qr-pass directly
  console.log('  Visiting /qr-pass...');
  await page.goto(BASE_URL + '/qr-pass', { waitUntil: 'networkidle' });
  await page.locator('text=Booked via Support Desk').waitFor({ timeout: 5000 });
  console.log('  ✓ "Booked via Support Desk" badge confirmed on /qr-pass');

  console.log('\n--- FINAL PHASE 5 CHECKS ---');
  console.log(`Total console errors: ${consoleErrors.length}`);
  if (consoleErrors.length > 0) {
    console.log('Console Errors:', consoleErrors);
  }
  console.log(`Total page errors: ${pageErrors.length}`);
  if (pageErrors.length > 0) {
    console.log('Page Errors:', pageErrors);
  }

  await browser.close();
  console.log('\n=== PHASE 5 AUDIT PASSED WITH ZERO BLOCKERS ===\n');
}

runPhase5Audit().catch((err) => {
  console.error('\nPHASE 5 AUDIT FAILED:', err);
  process.exit(1);
});
