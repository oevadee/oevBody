import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function signIn(page: Page, password = 'correct horse') {
  await page.goto('/');
  await page.getByLabel('Email').fill('adi@example.com');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

test.beforeEach(async ({ request }) => void (await request.get('http://127.0.0.1:54998/reset')));

test('a wrong password lets nobody in', async ({ page }) => {
  await signIn(page, 'wrong password');
  await expect(page.getByRole('alert').filter({ hasText: /./ })).toBeVisible();
  await expect(page.getByRole('navigation')).toHaveCount(0);
});

test('a food of the catalogue is logged, and still there after a reload', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: /^.*Breakfast/ }).click();
  await page.getByRole('button', { name: 'Search food' }).click();
  await expect(page).toHaveURL(/\/foods\?meal=breakfast/);
  await page.getByLabel('Search foods').fill('twarog');
  await page.getByRole('main').getByRole('listitem').first().getByRole('link').click();
  await expect(page).toHaveURL(/\/foods\/.+\?meal=breakfast/);
  await page.getByRole('button', { name: 'Add to breakfast' }).click();
  await expect(page).toHaveURL('/');
  const breakfast = page.getByRole('button', { name: /Breakfast/ });
  await expect(breakfast).toContainText('kcal');
  await page.reload();
  await expect(breakfast).toContainText('kcal');
});

test('an own food is added, opened by its address, and deleted', async ({ page }) => {
  await signIn(page);
  await page.getByRole('link', { name: 'Foods' }).click();
  await page.getByRole('button', { name: 'New food' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Zupa babci');
  for (const label of [/kcal/i, /protein/i, /carbs/i, /fat/i]) await dialog.getByLabel(label).fill('10');
  await dialog.getByRole('button', { name: /^(Add|Save)/ }).click();
  await expect(page.getByRole('heading', { name: 'Zupa babci' })).toBeVisible();
  await page.reload(); // Its key has a colon, which the address writes as %3A.
  await expect(page.getByRole('heading', { name: 'Zupa babci' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete food' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete food' }).click();
  await expect(page).toHaveURL('/foods');
});

test('a workout is started, a set logged, and deleted', async ({ page }) => {
  await signIn(page);
  await page.getByRole('link', { name: 'Train' }).click();
  await page.getByRole('button', { name: /^Start/ }).click();
  await page.getByLabel('Another exercise').fill('Squat');
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await page.getByLabel('Reps of Squat').fill('5');
  await page.getByLabel('Weight of Squat in kg').fill('80');
  await page.getByRole('button', { name: 'Log set of Squat' }).click();
  await expect(page.getByText('1 set · 400 kg')).toBeVisible();
  await page.getByRole('button', { name: 'Delete workout' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete workout' }).click();
  await expect(page).toHaveURL('/train');
  await expect(page.getByText('No workouts yet')).toBeVisible();
});

test('the days have an address, and going back works', async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Today', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Previous day' }).click();
  await expect(page.getByRole('heading', { name: 'Yesterday' })).toBeVisible();
  await expect(page).toHaveURL(/date=/);
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Today', level: 1 })).toBeVisible();
});

test('every page opens by its address, is accessible, and breaks nothing', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  await signIn(page);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  for (const path of ['/', '/foods', '/recipe', '/photo', '/train', '/train/coach', '/settings']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => `${path} ${id}: ${nodes[0]?.html}`)).toEqual([]);
  }
  expect(problems).toEqual([]);
});

test('an unknown address says so', async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const response = await page.goto('/nothing-here');
  expect(response?.status()).toBe(404);
  await expect(page.getByText('This page does not exist')).toBeVisible();
});

test('somebody who was signed in to the old website still is', async ({ page, request }) => {
  const session = await (await request.post('http://127.0.0.1:54998/auth/v1/token', { data: {} })).json();
  await page.addInitScript((value) => localStorage.setItem('oevbody-web.session', value), JSON.stringify(session));
  await page.goto('/settings');
  await expect(page.getByText('adi@example.com')).toBeVisible();
});
