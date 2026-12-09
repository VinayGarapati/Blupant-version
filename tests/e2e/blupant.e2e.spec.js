import { expect, test } from '@playwright/test';

async function loginViaOtp(page, phone) {
  await page.goto('/login');
  await page.getByLabel(/mobile number/i).fill(phone);
  await page.getByRole('button', { name: /send otp/i }).click();
  await expect(page).toHaveURL(/\/verify-otp/);
  const autofill = page.getByRole('button', { name: /autofill/i });
  await expect(autofill).toBeVisible();
  await autofill.click();
  await page.getByRole('button', { name: /^verify$/i }).click();
}

test.describe('Blupant End-to-End Journeys (20 Flows)', () => {
  test('Journeys 1 & 5: New Customer OTP registration and Pending partner access restrictions', async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();

    // Journey 1: New Customer OTP registration
    await page.goto('/language');
    await page.getByRole('button', { name: /continue/i }).click();
    await page.getByLabel(/mobile number/i).fill('9876543210');
    await page.getByRole('button', { name: /send otp/i }).click();
    await expect(page).toHaveURL(/\/verify-otp/);
    await page.getByRole('button', { name: /autofill/i }).click();
    await page.getByRole('button', { name: /^verify$/i }).click();
    await expect(page).toHaveURL(/\/create-account/);
    await page.getByLabel(/full name/i).fill('E2E New Customer');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /continue/i }).click();
    await expect(page).toHaveURL(/\/customer/);
    await expect(page.getByText('Hello, E2E New Customer')).toBeVisible();

    // Journey 5: Pending partner access restrictions
    const pendingCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const pendingPage = await pendingCtx.newPage();
    await loginViaOtp(pendingPage, '9000000006');
    await expect(pendingPage).toHaveURL(/\/partner-status/);
    await expect(pendingPage.getByText(/operational access restricted/i)).toBeVisible();

    await ctx.close();
    await pendingCtx.close();
  });

  test('Journeys 2-4, 6-17 & 19: Multi-context Customer, Provider & Vendor end-to-end booking and equipment lifecycle', async ({
    browser,
  }) => {
    const customerCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const providerCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const vendorCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });

    const customerPage = await customerCtx.newPage();
    const providerPage = await providerCtx.newPage();
    const vendorPage = await vendorCtx.newPage();

    // Journeys 2, 3, 4: Customer, Provider, Vendor logins
    await loginViaOtp(customerPage, '9000000001');
    await expect(customerPage).toHaveURL(/\/customer/);
    await expect(customerPage.getByText('Hello, Priya Sharma')).toBeVisible();

    await loginViaOtp(providerPage, '9000000002');
    await expect(providerPage).toHaveURL(/\/provider/);
    await expect(providerPage.getByText('Arjun Kumar')).toBeVisible();

    await loginViaOtp(vendorPage, '9000000005');
    await expect(vendorPage).toHaveURL(/\/vendor/);
    await expect(vendorPage.getByText('CarePoint Equipment')).toBeVisible();

    // Journeys 6 & 19: Customer booking + equipment + failed payment retry
    await customerPage.getByRole('link', { name: /book assistance/i }).click();
    await expect(customerPage).toHaveURL(/\/customer\/choose-service/);
    await customerPage.getByRole('button', { name: /continue/i }).click();
    await expect(customerPage).toHaveURL(/\/customer\/service-details\/HOSPITAL_APPOINTMENT/);
    await customerPage.getByRole('button', { name: /continue to preferences/i }).click();
    await expect(customerPage).toHaveURL(/\/customer\/preferences/);
    await customerPage.getByRole('button', { name: /continue to optional equipment/i }).click();
    await expect(customerPage).toHaveURL(/\/equipment/);

    await customerPage.locator('button[aria-label^="Add "]').first().click();
    await customerPage.getByRole('button', { name: /^continue$/i }).click();
    await expect(customerPage).toHaveURL(/\/summary/);
    await customerPage.getByRole('button', { name: /proceed to pay/i }).click();
    await expect(customerPage).toHaveURL(/\/payment/);

    await customerPage.getByRole('button', { name: /simulate failure/i }).click();
    await expect(customerPage.getByText(/payment state:/i)).toBeVisible();

    await customerPage.getByRole('button', { name: /demo success/i }).click();
    await expect(customerPage).toHaveURL(/\/finding/);
    const bookingId = customerPage.url().split('/bookings/')[1].split('/')[0];

    // Staff dispatches provider requests using an isolated context
    const staffReqCtx = await browser.newContext();
    const staffLoginResp = await staffReqCtx.request.post('/api/v1/auth/staff-login', {
      data: { phone: '9000000099', password: 'BlupantApprover#2026' },
    });
    const staffToken = (await staffLoginResp.json()).data.accessToken;
    await staffReqCtx.request.post('/api/v1/demo/actions', {
      headers: { Authorization: `Bearer ${staffToken}` },
      data: { action: 'TRIGGER_PROVIDER_REQUESTS', payload: { bookingId } },
    });
    await staffReqCtx.close();

    // Journey 7: Provider accepts booking
    await providerPage.goto('/provider/requests');
    await expect(providerPage.getByRole('button', { name: /accept job/i }).first()).toBeVisible();
    await providerPage.getByRole('button', { name: /accept job/i }).first().click();
    await expect(providerPage).toHaveURL(new RegExp(`/provider/jobs/${bookingId}/navigate`));

    // Customer sees Provider Assigned + Start OTP
    await expect(customerPage).toHaveURL(new RegExp(`/customer/bookings/${bookingId}/assigned`), { timeout: 15000 });
    await customerPage.getByRole('button', { name: /view otp screen/i }).click();
    await expect(customerPage).toHaveURL(new RegExp(`/customer/bookings/${bookingId}/start-otp`));
    const otpText = (await customerPage.locator('.tracking-\\[0\\.3em\\]').textContent())?.trim();
    expect(otpText).toMatch(/^\d{4}$/);

    // Journey 8: Provider arrives and verifies Start OTP
    await providerPage.getByRole('button', { name: /i've arrived/i }).click();
    await expect(providerPage).toHaveURL(new RegExp(`/provider/jobs/${bookingId}/start-otp`));
    const pInputs = providerPage.locator('input[inputmode="numeric"]');
    for (let i = 0; i < 4; i++) {
      await pInputs.nth(i).fill(otpText[i]);
    }
    await providerPage.getByRole('button', { name: /verify & start service/i }).click();
    await expect(providerPage).toHaveURL(new RegExp(`/provider/jobs/${bookingId}/task`));

    // Journey 9: Provider completes job
    await providerPage.getByRole('button', { name: /proceed to complete job/i }).click();
    await expect(providerPage).toHaveURL(new RegExp(`/provider/jobs/${bookingId}/complete`));
    await providerPage.getByRole('button', { name: /mark job complete/i }).click();
    await expect(providerPage.getByText(/awaiting customer confirmation/i).first()).toBeVisible();

    // Journeys 10 & 11: Customer confirms completion, submits review, views invoice
    await customerPage.goto(`/customer/bookings/${bookingId}/confirm-completion`);
    await customerPage.getByRole('button', { name: /confirm service completion/i }).click();
    await expect(customerPage).toHaveURL(new RegExp(`/customer/bookings/${bookingId}/review`));
    await customerPage.getByRole('button', { name: /submit review/i }).click();
    await expect(customerPage).toHaveURL(new RegExp(`/customer/bookings/${bookingId}/invoice`));
    await expect(customerPage.getByRole('button', { name: /download pdf invoice/i })).toBeVisible();

    // Persistence check after full browser page reload
    await customerPage.reload();
    await expect(customerPage.getByRole('button', { name: /download pdf invoice/i })).toBeVisible();

    // Journey 12: Provider earnings
    await providerPage.goto('/provider/earnings');
    await expect(providerPage.getByText(/job ledger/i)).toBeVisible();

    // Journeys 13-17: Vendor accepts order, delivers, collects, and reports damage
    await vendorPage.goto('/vendor/orders');
    await vendorPage.getByRole('button', { name: /^accept$/i }).first().click();
    await expect(vendorPage).toHaveURL(/\/deliver/);
    await vendorPage.getByRole('button', { name: /start dispatch/i }).click();
    await vendorPage.getByRole('button', { name: /mark arrived/i }).click();

    await vendorPage.goto('/vendor/orders');
    await vendorPage.getByRole('button', { name: /collect item \(v5\)/i }).first().click();
    await expect(vendorPage).toHaveURL(/\/collect/);
    await vendorPage.getByRole('button', { name: /start collection trip/i }).click();
    await vendorPage.getByRole('button', { name: /report damaged/i }).click();
    await vendorPage.getByLabel(/damage description/i).fill('E2E Wheel brake latch broken');
    await vendorPage.getByRole('button', { name: /submit damage report/i }).click();
    await expect(vendorPage.getByText(/damage report under review/i).first()).toBeVisible();

    await vendorCtx.close();
    await providerCtx.close();
    await customerCtx.close();
  });

  test('Journeys 18 & 20: No-provider-found automatic refund & CRM ticket status synchronization', async ({
    browser,
  }) => {
    const custCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const staffCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await custCtx.newPage();
    const staffPage = await staffCtx.newPage();

    await loginViaOtp(page, '9000000001');
    await expect(page).toHaveURL(/\/customer/);

    // Journey 18: Book & Pay -> trigger NO_PROVIDER_FOUND -> confirm refund initiated state
    await page.getByRole('link', { name: /book assistance/i }).click();
    await page.getByRole('button', { name: /continue/i }).click();
    await page.getByRole('button', { name: /continue to preferences/i }).click();
    await page.getByRole('button', { name: /continue to optional equipment/i }).click();
    await page.getByRole('button', { name: /skip/i }).click();
    await page.getByRole('button', { name: /proceed to pay/i }).click();
    await page.getByRole('button', { name: /demo success/i }).click();
    await expect(page).toHaveURL(/\/finding/);
    const bookingId = page.url().split('/bookings/')[1].split('/')[0];

    // Journey 20: Customer creates support ticket, Staff updates it in Demo CRM, Customer sees RESOLVED
    await page.goto('/support');
    await page.getByRole('button', { name: /raise a query/i }).click();
    await page.getByLabel(/subject/i).fill('E2E CRM Sync Test');
    await page.getByLabel(/description/i).fill('Testing real-time CRM ticket status sync');
    await page.getByRole('button', { name: /submit ticket/i }).click();
    await expect(page.getByText('E2E CRM Sync Test')).toBeVisible();

    await staffPage.goto('/staff-login');
    await staffPage.getByRole('button', { name: /sign in to demo crm/i }).click();
    await expect(staffPage).toHaveURL(/\/demo-crm/);
    await staffPage.getByRole('button', { name: /resolve ticket/i }).first().click();

    await staffPage.goto('/demo-control');
    await staffPage.locator('select').first().selectOption(bookingId);
    await staffPage.getByRole('button', { name: /trigger no provider found/i }).click();

    await page.goto(`/customer/bookings/${bookingId}/finding`);
    await expect(page.getByText(/no provider found nearby/i)).toBeVisible();
    await expect(page.getByText(/refund status: refunded/i)).toBeVisible();

    await page.goto('/support');
    await expect(page.getByText('RESOLVED').first()).toBeVisible();

    await custCtx.close();
    await staffCtx.close();
  });
});
