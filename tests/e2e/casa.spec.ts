import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

async function expectAccessible(page: import('@playwright/test').Page) {
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
}

async function screenshot(page: import('@playwright/test').Page, name: string) {
  await expect(page).toHaveScreenshot(`${test.info().project.name}-${name}.png`, {
    animations: 'disabled',
    caret: 'hide'
  });
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    class FakeSpeechRecognition {
      continuous = true;
      interimResults = true;
      lang = 'en-GB';
      onresult: ((event: unknown) => void) | null = null;
      onerror: ((event: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {}
      stop() {
        this.onend?.();
      }
      abort() {
        this.onend?.();
      }
    }
    Object.defineProperty(window, 'SpeechRecognition', {
      value: FakeSpeechRecognition,
      configurable: true
    });
  });
});

test('core Casa flow is responsive, accessible and visually stable', async ({ page }) => {
  const project = test.info().project.name;
  const email = `${project}-${Date.now()}@example.com`;

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Casa' })).toBeVisible();
  await expectAccessible(page);
  await screenshot(page, 'login');

  await page.getByRole('button', { name: 'New to Casa?' }).click();
  await page.getByPlaceholder('Your name').fill('Quentin');
  await page.getByPlaceholder('Email').fill(email);
  await page.getByPlaceholder('Password').fill('playwright-password-123');
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByRole('heading', { name: 'Make it yours.' })).toBeVisible();
  await expectAccessible(page);
  await page.getByLabel('Household').fill('Home');
  await page.getByLabel('Your name').fill('Quentin');
  await page.getByRole('button', { name: 'Create household' }).click();

  await expect(page.getByText(/Good (morning|afternoon|evening)\./)).toBeVisible();
  await expectAccessible(page);
  await screenshot(page, 'home');

  await page.getByRole('button', { name: 'Calendar' }).click();
  await expect(page.getByRole('main').getByText('Calendar', { exact: true })).toBeVisible();
  await expectAccessible(page);
  await screenshot(page, 'calendar');

  await page.getByRole('button', { name: 'Add event' }).click();
  await expect(page.getByRole('dialog', { name: 'New event' })).toBeVisible();
  await expectAccessible(page);
  await screenshot(page, 'event-sheet');
  await page.getByPlaceholder('What is happening?').fill('Dentist');
  await page.getByRole('button', { name: 'Quentin' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Dentist')).toBeVisible();

  const bar = page.getByLabel('Casa Bar');
  await expect(bar).toBeVisible();
  await screenshot(page, 'casa-bar-idle');
  await page.getByLabel('Tell Casa what to do').focus();
  await screenshot(page, 'casa-bar-active');
  await page.getByRole('button', { name: 'Start voice input' }).click();
  await expect(page.getByPlaceholder('Listening…')).toBeVisible();
  await screenshot(page, 'casa-bar-listening');
});

test('household knowledge finds records and surfaces recorded deadlines', async ({ page }) => {
  const email = `knowledge-${test.info().project.name}-${Date.now()}@example.com`;
  await page.goto('/');
  await page.getByRole('button', { name: 'New to Casa?' }).click();
  await page.getByPlaceholder('Your name').fill('Test owner');
  await page.getByPlaceholder('Email').fill(email);
  await page.getByPlaceholder('Password').fill('playwright-password-123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByLabel('Household').fill('Knowledge home');
  await page.getByLabel('Your name').fill('Test owner');
  await page.getByRole('button', { name: 'Create household' }).click();
  await expect(page.getByText(/Good (morning|afternoon|evening)\./)).toBeVisible();
  const created = await page.request.post('/api/documents', {
    data: { title: 'Travel passport', documentType: 'Passport', expiryDate: '2020-01-01' }
  });
  expect(created.status()).toBe(201);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Needs attention' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Review Travel passport' })).toBeVisible();
  await page.getByRole('button', { name: 'Find information' }).click();
  await page.getByLabel('Search household').fill('passport');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Open Documents: Travel passport' })).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Open Documents: Travel passport' }).click();
  await expect(page.getByRole('heading', { name: 'Documents', exact: true })).toBeVisible();
  await expect(page.getByText('Travel passport', { exact: true })).toBeVisible();
});

test('household planner shares tasks, shopping and plans', async ({ page }) => {
  const email = 'planner-' + test.info().project.name + '-' + Date.now() + '@example.com';
  await page.goto('/');
  await page.getByRole('button', { name: 'New to Casa?' }).click();
  await page.getByPlaceholder('Your name').fill('Test owner');
  await page.getByPlaceholder('Email').fill(email);
  await page.getByPlaceholder('Password').fill('playwright-password-123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByLabel('Household').fill('Planner home');
  await page.getByLabel('Your name').fill('Test owner');
  await page.getByRole('button', { name: 'Create household' }).click();
  await expect(page.getByRole('heading', { name: 'Household planner' })).toBeVisible();
  await page.getByLabel('Quick task', { exact: true }).fill('Book boiler service');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Complete Book boiler service' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Complete Book boiler service' })).toBeVisible();
  await page.getByRole('button', { name: 'Complete Book boiler service' }).click();
  await page.getByLabel('Show', { exact: true }).selectOption('done');
  await expect(page.getByRole('button', { name: 'Reopen Book boiler service' })).toBeVisible();
  await page.getByRole('button', { name: 'Reopen Book boiler service' }).click();
  await page.getByLabel('Show', { exact: true }).selectOption('open');
  await expect(page.getByRole('button', { name: 'Complete Book boiler service' })).toBeVisible();
  await page.getByRole('button', { name: 'Shopping', exact: true }).click();
  await page.getByLabel('Quick shopping item', { exact: true }).fill('Oat milk');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Complete Oat milk' })).toBeVisible();
  await page.getByRole('button', { name: 'Plans', exact: true }).click();
  await page.getByRole('button', { name: 'New plan', exact: true }).click();
  await page.getByLabel('Name', { exact: true }).fill('Family trip');
  await page.getByRole('button', { name: 'Save record', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Family trip', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Add linked task' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Pack passports');
  await page.getByRole('button', { name: 'Save item', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Complete Pack passports' })).toBeVisible();
  await expectAccessible(page);
});

test('private attachment can be uploaded and reviewed', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'New to Casa?' }).click();
  await page.getByPlaceholder('Your name').fill('Test owner');
  await page
    .getByPlaceholder('Email')
    .fill('vault-' + test.info().project.name + '-' + Date.now() + '@example.com');
  await page.getByPlaceholder('Password').fill('playwright-password-123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByLabel('Household').fill('Vault home');
  await page.getByLabel('Your name').fill('Test owner');
  await page.getByRole('button', { name: 'Create household' }).click();
  await expect(page.getByRole('heading', { name: 'Household planner' })).toBeVisible();
  const created = await page.request.post('/api/documents', {
    data: { title: 'Test document', documentType: 'Other' }
  });
  expect(created.status()).toBe(201);
  await page.getByRole('button', { name: 'Documents', exact: true }).click();
  await page.getByRole('button', { name: /Test document/ }).click();
  await page
    .getByLabel('Choose a file')
    .setInputFiles({
      name: 'sample.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Reviewed household text')
    });
  await page.getByRole('button', { name: 'Attach file' }).click();
  await expect(page.getByRole('link', { name: 'Download file' })).toBeVisible();
  await page.getByRole('button', { name: 'Review text' }).click();
  await expect(page.getByLabel('Text preview (first 1,800 characters)')).toHaveValue(
    'Reviewed household text'
  );
  await page.getByRole('button', { name: 'Use reviewed text as notes' }).click();
  await expect(page.getByLabel('Notes', { exact: true })).toHaveValue(
    'Reviewed from sample.txt:\nReviewed household text'
  );
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('No expiry · File attached')).toBeVisible();
});
