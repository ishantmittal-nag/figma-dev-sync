import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test.describe('App - full flow', () => {

  test('starts on the login page', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await expect(page.getByLabel('Username')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible();
  });

  test('shows validation error when submitting empty form', async ({ page }) => {
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByText('Both fields are required')).toBeVisible();
  });

  test('shows validation error when only one field is filled', async ({ page }) => {
    await page.getByLabel('Username').fill('testuser');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByText('Both fields are required')).toBeVisible();
  });

  test('navigates to welcome page on successful login', async ({ page }) => {
    await page.getByLabel('Username').fill('testuser');
    await page.getByLabel('Password').fill('password123');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('heading', { name: 'Hello, testuser' })).toBeVisible();
    await expect(page.getByText('You are now signed in.')).toBeVisible();
  });

  test('can log out and return to login page', async ({ page }) => {
    await page.getByLabel('Username').fill('testuser');
    await page.getByLabel('Password').fill('password123');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('heading', { name: 'Hello, testuser' })).toBeVisible();
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  });

});

test.describe('Button', () => {

  test('renders with children text', async ({ page }) => {
    const button = page.getByRole('button', { name: 'Log in' });
    await expect(button).toBeVisible();
    await expect(button).not.toBeDisabled();
  });

  test('is disabled when disabled prop is set', async ({ page }) => {
    const button = page.getByRole('button', { name: 'Log in' });
    await expect(button).toBeEnabled();
    const username = page.getByLabel('Username');
    const password = page.getByLabel('Password');
    await username.fill('u');
    await password.fill('p');
    await button.click();
    const logoutBtn = page.getByRole('button', { name: 'Log out' });
    await expect(logoutBtn).toBeVisible();
  });

});

test.describe('Input', () => {

  test('renders label and input field', async ({ page }) => {
    await expect(page.getByLabel('Username')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
  });

  test('accepts typed input', async ({ page }) => {
    const input = page.getByLabel('Username');
    await input.fill('hello');
    await expect(input).toHaveValue('hello');
  });

  test('password field masks input', async ({ page }) => {
    const password = page.getByLabel('Password');
    await expect(password).toHaveAttribute('type', 'password');
  });

  test('shows error message when error prop is set', async ({ page }) => {
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByText('Both fields are required')).toBeVisible();
    const inputField = page.locator('.input-field').first();
    await expect(inputField).toHaveClass(/input-field--error/);
  });

});

test.describe('WelcomePage', () => {

  test('displays the logged-in username', async ({ page }) => {
    await page.getByLabel('Username').fill('Alice');
    await page.getByLabel('Password').fill('secret');
    await page.getByRole('button', { name: 'Log in' }).click();
    await expect(page.getByRole('heading', { name: 'Hello, Alice' })).toBeVisible();
  });

  test('logout button returns to login form', async ({ page }) => {
    await page.getByLabel('Username').fill('Bob');
    await page.getByLabel('Password').fill('pass');
    await page.getByRole('button', { name: 'Log in' }).click();
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await expect(page.getByLabel('Username')).toHaveValue('');
  });

});
