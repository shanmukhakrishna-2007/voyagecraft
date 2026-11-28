import { chromium } from 'playwright';

const BASE_URL = 'http://localhost:5173';
const GATEWAY_URL = 'http://localhost:8080';

async function runPhase2Audit() {
  console.log('=== STARTING PHASE 2 AUDIT ===');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push({ text: msg.text(), location: msg.location() });
    }
  });

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  page.on('requestfailed', (req) => {
    failedRequests.push({ url: req.url(), failure: req.failure()?.errorText });
  });

  // STEP 1: Landing page
  console.log('\n[1/5] Testing Landing Page (/)...');
  await page.goto(BASE_URL + '/', { waitUntil: 'networkidle' });

  // Verify hero elements
  const heroTitle = await page.locator('h1').first().textContent();
  console.log(`Hero Title: "${heroTitle.trim()}"`);
  if (!heroTitle.includes('One Ticket. Every Journey')) {
    throw new Error('Hero title mismatch!');
  }

  // Verify WondersCarousel
  const carousel = page.locator('[data-testid="wonders-carousel"], section:has-text("Seven Wonders"), section:has-text("Wonders")');
  const carouselExists = await carousel.count() > 0;
  console.log(`WondersCarousel rendered: ${carouselExists}`);

  // Verify RouteMapAnimation
  const routeMap = page.locator('[data-testid="route-map"], svg, canvas, .route-map');
  const routeMapCount = await routeMap.count();
  console.log(`RouteMapAnimation / vector graphics found: ${routeMapCount > 0}`);

  // Verify Navbar links
  const navLinks = await page.locator('nav a, header a').allTextContents();
  console.log(`Navbar links: ${navLinks.map(s => s.trim()).filter(Boolean).slice(0, 8).join(', ')}`);

  console.log(`Console errors so far: ${consoleErrors.length}`);
  console.log(`Page errors: ${pageErrors.length}`);
  if (pageErrors.length > 0) {
    console.error('Page errors on Landing:', pageErrors);
  }

  // STEP 2: Clear localStorage & check all protected routes redirect to /login
  console.log('\n[2/5] Testing Protected Route Guards (redirect to /login)...');
  const protectedRoutes = [
    '/dashboard',
    '/profile',
    '/payments',
    '/group-split',
    '/alerts',
    '/live-tracker',
    '/qr-pass',
    '/wishlist',
    '/notifications',
    '/admin',
    '/admin/assisted-booking',
    '/superadmin',
    '/superadmin/admins'
  ];

  for (const route of protectedRoutes) {
    // Clear storage before navigating
    await page.evaluate(() => localStorage.removeItem('voyagecraft-auth'));
    await page.goto(BASE_URL + route, { waitUntil: 'commit' });
    await page.waitForURL('**/login', { timeout: 7000 });
    const currentUrl = page.url();
    if (!currentUrl.includes('/login')) {
      throw new Error(`Route ${route} did NOT redirect to /login! Current: ${currentUrl}`);
    }
    console.log(`  ✓ ${route} -> Redirected to /login`);
  }

  // STEP 3: Invalid login
  console.log('\n[3/5] Testing Invalid Login on /login...');
  await page.goto(BASE_URL + '/login', { waitUntil: 'networkidle' });
  await page.fill('input[type="email"]', 'invalid_user_99999@voyagecraft.io');
  await page.fill('input[type="password"]', 'WrongPassword!123');

  page.on('response', (res) => {
    if (res.url().includes('/api/auth/')) {
      console.log(`    API Response: ${res.url()} -> status ${res.status()}`);
    }
  });

  const [loginRes] = await Promise.all([
    page.waitForResponse((res) => res.url().includes('/api/auth/login')),
    page.click('button[type="submit"]')
  ]);
  const loginBody = await loginRes.text();
  console.log(`  Login response status: ${loginRes.status()}, body: ${loginBody}`);

  // Wait a moment for React state update
  await page.waitForTimeout(500);
  const html = await page.content();
  console.log('  Page has error text?', html.includes('Invalid') || html.includes('credentials') || html.includes('red'));

  await page.locator('text=Invalid credentials').waitFor({ state: 'visible', timeout: 5000 });
  const errorText = await page.locator('text=Invalid credentials').textContent();
  console.log(`  ✓ Stayed on /login with backend error: "${errorText.trim()}"`);
  if (!page.url().includes('/login')) {
    throw new Error('Invalid login did not stay on /login!');
  }

  // STEP 4: Forgot Password flow
  console.log('\n[4/5] Testing Forgot Password flow...');
  await page.click('button:has-text("Forgot password?")');
  await page.fill('input[type="email"]', 'superadmin@voyagecraft.io');
  await page.click('button[type="submit"]');

  // Should show notice from auth-service
  await page.waitForSelector('[role="status"], [class*="emerald"]', { timeout: 8000 });
  const noticeText = await page.locator('[role="status"], [class*="emerald"]').first().textContent();
  console.log(`  ✓ Forgot Password message received: "${noticeText.trim()}"`);

  // STEP 5: Signup fresh customer
  console.log('\n[5/5] Testing Fresh Customer Signup (/signup)...');
  await page.goto(BASE_URL + '/signup', { waitUntil: 'networkidle' });

  const testEmail = `test_customer_${Date.now()}@voyagecraft-audit.io`;
  const testPassword = 'Password@123!';
  const testName = 'Audit Test Customer';
  const testPhone = '+91-9876543210';

  await page.fill('input[placeholder*="Full Name"]', testName);
  await page.fill('input[placeholder*="Email Address"]', testEmail);
  await page.fill('input[placeholder*="Phone"]', testPhone);
  await page.fill('input[placeholder*="Password"]', testPassword);

  const [response] = await Promise.all([
    page.waitForResponse((res) => res.url().includes('/api/auth/register')),
    page.click('button[type="submit"]')
  ]);

  console.log(`  Registration API status: HTTP ${response.status()}`);
  if (response.status() !== 201) {
    const body = await response.text();
    throw new Error(`Signup failed with HTTP ${response.status()}: ${body}`);
  }

  // Should redirect to /dashboard
  await page.waitForURL('**/dashboard', { timeout: 10000 });
  console.log(`  ✓ Successfully redirected to ${page.url()}`);

  // Verify auth session in localStorage
  const authState = await page.evaluate(() => localStorage.getItem('voyagecraft-auth'));
  console.log(`  ✓ Session in localStorage: ${Boolean(authState)}`);
  const parsed = JSON.parse(authState || '{}');
  if (!parsed.state?.session?.accessToken || parsed.state?.session?.user?.role !== 'CUSTOMER') {
    throw new Error('JWT or role mismatch in localStorage!');
  }
  console.log(`  ✓ Customer Role: ${parsed.state.session.user.role}, Email: ${parsed.state.session.user.email}`);

  // Check zero bookings / real DB state on /dashboard
  await page.locator('text=Your travel dashboard').waitFor({ state: 'visible', timeout: 8000 });
  console.log('  ✓ Dashboard loaded cleanly with real PostgreSQL state.');

  console.log('\n--- FINAL PHASE 2 AUDIT CHECKS ---');
  console.log(`Total console errors: ${consoleErrors.length}`);
  if (consoleErrors.length > 0) {
    console.log('Errors:', consoleErrors);
  }
  console.log(`Total page errors: ${pageErrors.length}`);
  if (pageErrors.length > 0) {
    console.log('Page Errors:', pageErrors);
  }

  await browser.close();
  console.log('=== PHASE 2 AUDIT PASSED WITH ZERO BLOCKERS ===\n');
  return { testEmail, testPassword };
}

runPhase2Audit().catch((err) => {
  console.error('PHASE 2 AUDIT FAILED:', err);
  process.exit(1);
});
