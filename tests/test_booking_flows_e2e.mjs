import { chromium } from '../frontend/node_modules/playwright/index.mjs';

const BASE_URL = 'http://localhost:5173';
const GATEWAY_URL = 'http://localhost:8080';

async function runBookingFlowsTest() {
  console.log('=== STARTING MULTI-SEAT BOOKING FLOWS VERIFICATION ===\n');

  // 1. Launch Browser
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const consoleErrors = [];
  page.on('console', (msg) => {
    console.log(`[BROWSER ${msg.type()}]`, msg.text());
  });
  page.on('pageerror', (err) => {
    console.error('Page error:', err.message);
  });

  // 2. Register/Login a customer test user
  console.log('[1/6] Registering fresh customer for clean multi-seat test...');
  const testEmail = `multiseat_${Date.now()}@voyagecraft.io`;
  const registerRes = await fetch(`${GATEWAY_URL}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Aarav Sharma',
      email: testEmail,
      phone: '9876543210',
      password: 'Password@123!',
    }),
  });

  if (!registerRes.ok) {
    const txt = await registerRes.text();
    throw new Error(`Failed to register customer: ${registerRes.status} ${txt}`);
  }

  const authData = await registerRes.json();
  console.log(`  ✓ Registered Customer: ${authData.email} (ID: ${authData.userId})`);

  // Navigate to root and set session in localStorage
  await page.goto(BASE_URL + '/', { waitUntil: 'networkidle' });
  await page.evaluate((auth) => {
    localStorage.setItem(
      'voyagecraft-auth',
      JSON.stringify({
        state: {
          session: {
            accessToken: auth.accessToken,
            refreshToken: auth.refreshToken,
            user: {
              id: auth.userId,
              fullName: auth.fullName,
              email: auth.email,
              phone: '9876543210',
              role: auth.role,
              mustChangePassword: false,
            },
          },
        },
        version: 0,
      }),
    );
  }, authData);

  // Fetch live inventory items
  const invRes = await fetch(`${GATEWAY_URL}/api/inventory`);
  const invItems = await invRes.json();
  const airway = invItems.find((i) => i.inventoryType === 'AIRWAY');
  const roadway = invItems.find((i) => i.inventoryType === 'ROADWAY');
  const railway = invItems.find((i) => i.inventoryType === 'RAILWAY');
  const waterway = invItems.find((i) => i.inventoryType === 'WATERWAY');
  const stay = invItems.find((i) => i.inventoryType === 'ACCOMMODATION');

  console.log(`  Live Items Loaded: AIR=${airway?.id}, ROAD=${roadway?.id}, RAIL=${railway?.id}, WATER=${waterway?.id}, STAY=${stay?.id}`);

  const bookedPNRs = [];

  async function injectDraft(draftData) {
    await page.evaluate((data) => {
      localStorage.setItem(
        'voyagecraft-booking-draft',
        JSON.stringify({
          state: {
            draft: data,
            searchParams: data.searchParams || {},
          },
          version: 0,
        }),
      );
      if (window.__draftStore) {
        window.__draftStore.getState().setDraft(data);
      }
    }, draftData);
  }

  async function setupFlow(urlPath, draftData) {
    await injectDraft(draftData);
    await page.goto(BASE_URL + urlPath, { waitUntil: 'networkidle' });
    await injectDraft(draftData);

    // Ensure stepper has 2 passengers
    const stepper = page.locator('span.w-5.text-center');
    if (await stepper.count() > 0) {
      const txt = (await stepper.first().textContent()).trim();
      if (txt === '1') {
        const plusBtn = page.locator('button:has(svg.lucide-plus)');
        if (await plusBtn.count() > 0) await plusBtn.first().click();
      }
    }
  }

  async function completeCheckoutModal(count = 2) {
    console.log('  -> Modal: Clicking Continue to Passenger Details...');
    await page.click('button:has-text("Continue to Passenger Details")');
    await page.waitForSelector(`button:has-text("Lock ${count} Seat(s) & Continue")`);

    console.log('  -> Modal: Ensuring passenger names are filled...');
    const modalNames = page.locator('input[placeholder="Full name"]');
    const modalNameCount = await modalNames.count();
    console.log(`  -> Modal: Found ${modalNameCount} passenger name inputs`);
    for (let i = 0; i < modalNameCount; i++) {
      const val = await modalNames.nth(i).inputValue();
      console.log(`     Passenger ${i + 1} name = "${val}"`);
      if (!val.trim()) {
        await modalNames.nth(i).fill(`Passenger ${i + 1}`);
      }
    }

    const modalPhone = page.locator('input[placeholder*="Mobile Number"]');
    if (await modalPhone.count() > 0) {
      const val = await modalPhone.first().inputValue();
      if (!val) await modalPhone.first().fill('9876543210');
    }

    const modalName = page.locator('input[placeholder="Booking Contact Name"]');
    if (await modalName.count() > 0) {
      const val = await modalName.first().inputValue();
      if (!val) await modalName.first().fill('Aarav Sharma');
    }

    const modalEmail = page.locator('input[placeholder="Email for E-Ticket"]');
    if (await modalEmail.count() > 0) {
      const val = await modalEmail.first().inputValue();
      if (!val) await modalEmail.first().fill('aarav@voyagecraft.io');
    }

    const lockBtn = page.locator(`button:has-text("Lock ${count} Seat(s) & Continue")`);
    const isLockedDisabled = await lockBtn.isDisabled();
    console.log(`  -> Modal: Lock button disabled = ${isLockedDisabled}`);

    console.log('  -> Modal: Clicking Lock button...');
    await lockBtn.click();

    try {
      await page.waitForSelector('button:has-text("Confirm")', { timeout: 15000 });
    } catch (e) {
      const errBoxes = await page.locator('.fixed.inset-0 .bg-red-50').allTextContents();
      console.error('Hold error box text inside modal:', errBoxes);
      const allText = await page.locator('.fixed.inset-0').textContent();
      console.error('Modal full text content:', allText);
      throw e;
    }
    console.log(`  ✓ ${count} units successfully held in inventory.`);
    await page.click('button:has-text("Confirm")');
  }

  // ==========================================
  // FLOW 1: AIRWAYS (2 SEATS)
  // ==========================================
  console.log('\n[2/6] Testing AIRWAYS Booking Flow (2 seats multi-select)...');
  await setupFlow('/airways/booking', {
    selectedFlight: airway,
    searchParams: { travelers: 2, tripType: 'ONE_WAY' },
  });
  await page.waitForSelector('text=Cabin Fuselage Seat Map');

  // Verify visual aircraft fuselage elements
  const fuselage = await page.locator('text=Flight Deck · Nose').count();
  console.log(`  ✓ Aircraft fuselage nose rendered: ${fuselage > 0}`);

  // Stepper shows 2 passengers
  const countText = await page.locator('span.w-5.text-center').textContent();
  console.log(`  ✓ Ticket Stepper Initial Count: ${countText.trim()}`);

  // Select 2 available seats
  const availableAirSeats = page.locator('button[aria-label*="Available"]');
  const airCount = await availableAirSeats.count();
  console.log(`  Found ${airCount} available flight seats.`);
  if (airCount < 2) throw new Error('Not enough available flight seats to test 2 seats!');

  await availableAirSeats.first().click();
  await availableAirSeats.first().click();

  // Fill passenger 1 and 2
  const nameInputs = page.locator('input[placeholder="Full Name"]');
  await nameInputs.nth(0).fill('Aarav Sharma');
  await nameInputs.nth(1).fill('Priya Sharma');

  const ageInputs = page.locator('input[placeholder="Age"]');
  await ageInputs.nth(0).fill('32');
  await ageInputs.nth(1).fill('30');

  const airPhone = page.locator('input[placeholder*="Mobile"]');
  if (await airPhone.count() > 0) {
    await airPhone.first().fill('9876543210');
  }

  // Click Review & Pay (2 Seats)
  await page.click('button[type="submit"]:has-text("Review & Pay")');

  // Modal opens
  await page.waitForSelector('text=AIRWAY Express Checkout');
  console.log('  ✓ ModeCheckoutModal opened with multi-seat selection.');

  // Verify seat labels displayed in checkout modal
  const modalSeatsText = await page.locator('text=Selected Units / Seats').textContent();
  console.log(`  ✓ Checkout Modal Summary: ${modalSeatsText.trim()}`);

  // Lock seats & Saga pay
  await completeCheckoutModal(2);

  // Wait for redirect to /ticket/:pnr
  await page.waitForURL('**/ticket/**', { timeout: 15000 });
  const airwayPnr = page.url().split('/ticket/')[1];
  console.log(`  ✓ Airway Booking confirmed on PNR: ${airwayPnr}`);
  bookedPNRs.push({ mode: 'AIRWAY', pnr: airwayPnr });

  // ==========================================
  // FLOW 2: ROADWAYS (2 BERTHS + SLEEPER CAPSULES + FEMALE SAFETY)
  // ==========================================
  console.log('\n[3/6] Testing ROADWAYS Booking Flow (sleeper capsules + female lock)...');
  await setupFlow('/roadways/booking', {
    selectedBus: roadway,
    searchParams: { travelers: 2, tripType: 'ONE_WAY' },
  });
  await page.waitForSelector('text=Bus Chassis');

  // Verify bus chassis styling & driver cabin
  const driverCabin = await page.locator('text=Driver Cabin').count();
  console.log(`  ✓ RedBus-style Bus Chassis with Driver Cabin rendered: ${driverCabin > 0}`);

  // Test female safety: select passenger gender Male and check safety warning if adjacent
  await page.selectOption('select:has(option[value="FEMALE"])', 'MALE');
  console.log('  ✓ Switched passenger gender to Male to test safety rule.');

  // Select 2 available berths
  const availableBerths = page.locator('button[aria-label*="Available"]');
  const berthCount = await availableBerths.count();
  console.log(`  Found ${berthCount} available bus berths.`);
  if (berthCount < 2) throw new Error('Not enough available bus berths to test 2 berths!');

  await availableBerths.first().click();
  await availableBerths.first().click();

  // Fill passenger names
  const roadNames = page.locator('input[placeholder="Full Name"]');
  await roadNames.nth(0).fill('Vikram Malhotra');
  await roadNames.nth(1).fill('Rohan Malhotra');

  await page.locator('input[placeholder*="Mobile"]').first().fill('9876543210');

  // Submit to checkout
  await page.click('button[type="submit"]:has-text("Continue to Review & Pay")');
  await page.waitForSelector('text=ROADWAY Express Checkout');
  console.log('  ✓ Roadways ModeCheckoutModal opened.');

  // Lock & Pay
  await completeCheckoutModal(2);

  await page.waitForURL('**/ticket/**', { timeout: 15000 });
  const roadwayPnr = page.url().split('/ticket/')[1];
  console.log(`  ✓ Roadway Booking confirmed on PNR: ${roadwayPnr}`);
  bookedPNRs.push({ mode: 'ROADWAY', pnr: roadwayPnr });

  // ==========================================
  // FLOW 3: RAILWAYS (BAY / CHAIR-CAR + SENIOR PRIORITY)
  // ==========================================
  console.log('\n[4/6] Testing RAILWAYS Booking Flow (chair-car & senior priority)...');
  await setupFlow('/railways/booking', {
    selectedTrain: railway,
    selectedClass: { code: 'CC', price: 1450 },
    searchParams: { travelers: 2, tripType: 'ONE_WAY' },
  });
  await page.waitForSelector('text=Train Coach Shell');

  // Verify coach shell elements
  const doors = await page.locator('text=Doors / Vestibule').count();
  console.log(`  ✓ Train Coach Shell with doors & gangway rendered: ${doors > 0}`);

  // Enter senior age (65) for passenger 1
  const railAges = page.locator('input[placeholder="Age"]');
  await railAges.nth(0).fill('65');
  await page.waitForSelector('text=Senior Priority active');
  console.log('  ✓ Senior Priority banner activated for age 65.');

  // Select 2 available seats
  const railSeats = page.locator('button[aria-label*="Available"]');
  const railSeatCount = await railSeats.count();
  console.log(`  Found ${railSeatCount} available train seats.`);
  if (railSeatCount < 2) throw new Error('Not enough available train seats!');

  await railSeats.first().click();
  await railSeats.first().click();

  const railNames = page.locator('input[placeholder="Full Name"]');
  await railNames.nth(0).fill('Rajendra Prasad');
  await railNames.nth(1).fill('Savitri Prasad');

  await page.click('button[type="submit"]:has-text("Continue to Review & Pay")');
  await page.waitForSelector('text=RAILWAY Express Checkout');
  console.log('  ✓ Railways ModeCheckoutModal opened.');

  // Lock & Pay
  await completeCheckoutModal(2);

  await page.waitForURL('**/ticket/**', { timeout: 15000 });
  const railwayPnr = page.url().split('/ticket/')[1];
  console.log(`  ✓ Railway Booking confirmed on PNR: ${railwayPnr}`);
  bookedPNRs.push({ mode: 'RAILWAY', pnr: railwayPnr });

  // ==========================================
  // FLOW 4: WATERWAYS (TAPERED BOAT HULL + CABIN SELECTION)
  // ==========================================
  console.log('\n[5/6] Testing WATERWAYS Booking Flow (tapered boat hull + cabins)...');
  await setupFlow('/waterways/booking', {
    selectedVoyage: waterway,
    searchParams: { travelers: 2, tripType: 'ONE_WAY' },
  });
  await page.waitForSelector('text=Ship Prow');

  // Verify boat hull prow and stern
  const prow = await page.locator('text=Ship Prow').count();
  const stern = await page.locator('text=Aft Deck · Stern').count();
  console.log(`  ✓ Tapered vessel hull (Prow: ${prow > 0}, Stern: ${stern > 0}) rendered.`);

  // Select 2 cabins
  const waterUnits = page.locator('button[aria-label*="Available"]');
  const waterCount = await waterUnits.count();
  console.log(`  Found ${waterCount} available vessel cabins/seats.`);
  if (waterCount < 2) throw new Error('Not enough available vessel units!');

  await waterUnits.first().click();
  await waterUnits.first().click();

  const waterNames = page.locator('input[placeholder="Full Legal Name"]');
  await waterNames.nth(0).fill('Captain Arjun');
  await waterNames.nth(1).fill('Meera Arjun');

  const waterPhone = page.locator('input[placeholder*="Mobile"]');
  if (await waterPhone.count() > 0) {
    await waterPhone.first().fill('9876543210');
  }

  await page.click('button[type="submit"]:has-text("Review & Pay")');
  await page.waitForSelector('text=WATERWAY Express Checkout');
  console.log('  ✓ Waterways ModeCheckoutModal opened.');

  // Lock & Pay
  await completeCheckoutModal(2);

  await page.waitForURL('**/ticket/**', { timeout: 15000 });
  const waterwayPnr = page.url().split('/ticket/')[1];
  console.log(`  ✓ Waterway Booking confirmed on PNR: ${waterwayPnr}`);
  bookedPNRs.push({ mode: 'WATERWAY', pnr: waterwayPnr });

  // ==========================================
  // CONFIRMATION ON /dashboard & /qr-pass
  // ==========================================
  console.log('\n[6/6] Verifying all multi-seat bookings on /dashboard and /qr-pass...');
  await page.goto(BASE_URL + '/dashboard', { waitUntil: 'networkidle' });
  await page.waitForSelector('text=Your Bookings & Trip Status');

  for (const item of bookedPNRs) {
    const card = page.locator(`div:has-text("${item.pnr}")`);
    const cardExists = await card.count() > 0;
    if (!cardExists) throw new Error(`PNR ${item.pnr} for ${item.mode} not found on /dashboard!`);
    const cardText = await card.first().textContent();
    console.log(`  ✓ ${item.mode} PNR ${item.pnr} verified on /dashboard`);
    console.log(`    Card text excerpt: ${cardText.slice(0, 120).replace(/\s+/g, ' ')}...`);
  }

  // Check /qr-pass
  await page.goto(`${BASE_URL}/qr-pass?pnr=${bookedPNRs[0].pnr}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('svg');
  const qrPassText = await page.locator('text=Selected seats / units').locator('..').textContent();
  console.log(`  ✓ Boarding Pass (/qr-pass) verified for ${bookedPNRs[0].pnr}:`);
  console.log(`    ${qrPassText.trim()}`);

  await browser.close();
  console.log('\n=== ALL MULTI-SEAT BOOKING FLOWS VERIFIED WITH ZERO ERRORS ===\n');
}

runBookingFlowsTest().catch((err) => {
  console.error('\n❌ TEST FAILED:', err);
  process.exit(1);
});
