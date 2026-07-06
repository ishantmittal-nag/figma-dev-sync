# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: app.spec.js >> Input >> shows error message when error prop is set
- Location: e2e\app.spec.js:86:3

# Error details

```
Error: expect(locator).toHaveClass(expected) failed

Locator: locator('.input-field').first()
Expected pattern: /input-field--error/
Received string:  "input-field"
Timeout: 5000ms

Call log:
  - Expect "toHaveClass" with timeout 5000ms
  - waiting for locator('.input-field').first()
    14 × locator resolved to <input value="" type="text" id="username" class="input-field"/>
       - unexpected value "input-field"

```

```yaml
- textbox "Username"
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | 
  3   | test.beforeEach(async ({ page }) => {
  4   |   await page.goto('/');
  5   | });
  6   | 
  7   | test.describe('App - full flow', () => {
  8   | 
  9   |   test('starts on the login page', async ({ page }) => {
  10  |     await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  11  |     await expect(page.getByLabel('Username')).toBeVisible();
  12  |     await expect(page.getByLabel('Password')).toBeVisible();
  13  |     await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible();
  14  |   });
  15  | 
  16  |   test('shows validation error when submitting empty form', async ({ page }) => {
  17  |     await page.getByRole('button', { name: 'Log in' }).click();
  18  |     await expect(page.getByText('Both fields are required')).toBeVisible();
  19  |   });
  20  | 
  21  |   test('shows validation error when only one field is filled', async ({ page }) => {
  22  |     await page.getByLabel('Username').fill('testuser');
  23  |     await page.getByRole('button', { name: 'Log in' }).click();
  24  |     await expect(page.getByText('Both fields are required')).toBeVisible();
  25  |   });
  26  | 
  27  |   test('navigates to welcome page on successful login', async ({ page }) => {
  28  |     await page.getByLabel('Username').fill('testuser');
  29  |     await page.getByLabel('Password').fill('password123');
  30  |     await page.getByRole('button', { name: 'Log in' }).click();
  31  |     await expect(page.getByRole('heading', { name: 'Hello, testuser' })).toBeVisible();
  32  |     await expect(page.getByText('You are now signed in.')).toBeVisible();
  33  |   });
  34  | 
  35  |   test('can log out and return to login page', async ({ page }) => {
  36  |     await page.getByLabel('Username').fill('testuser');
  37  |     await page.getByLabel('Password').fill('password123');
  38  |     await page.getByRole('button', { name: 'Log in' }).click();
  39  |     await expect(page.getByRole('heading', { name: 'Hello, testuser' })).toBeVisible();
  40  |     await page.getByRole('button', { name: 'Log out' }).click();
  41  |     await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  42  |   });
  43  | 
  44  | });
  45  | 
  46  | test.describe('Button', () => {
  47  | 
  48  |   test('renders with children text', async ({ page }) => {
  49  |     const button = page.getByRole('button', { name: 'Log in' });
  50  |     await expect(button).toBeVisible();
  51  |     await expect(button).not.toBeDisabled();
  52  |   });
  53  | 
  54  |   test('is disabled when disabled prop is set', async ({ page }) => {
  55  |     const button = page.getByRole('button', { name: 'Log in' });
  56  |     await expect(button).toBeEnabled();
  57  |     const username = page.getByLabel('Username');
  58  |     const password = page.getByLabel('Password');
  59  |     await username.fill('u');
  60  |     await password.fill('p');
  61  |     await button.click();
  62  |     const logoutBtn = page.getByRole('button', { name: 'Log out' });
  63  |     await expect(logoutBtn).toBeVisible();
  64  |   });
  65  | 
  66  | });
  67  | 
  68  | test.describe('Input', () => {
  69  | 
  70  |   test('renders label and input field', async ({ page }) => {
  71  |     await expect(page.getByLabel('Username')).toBeVisible();
  72  |     await expect(page.getByLabel('Password')).toBeVisible();
  73  |   });
  74  | 
  75  |   test('accepts typed input', async ({ page }) => {
  76  |     const input = page.getByLabel('Username');
  77  |     await input.fill('hello');
  78  |     await expect(input).toHaveValue('hello');
  79  |   });
  80  | 
  81  |   test('password field masks input', async ({ page }) => {
  82  |     const password = page.getByLabel('Password');
  83  |     await expect(password).toHaveAttribute('type', 'password');
  84  |   });
  85  | 
  86  |   test('shows error message when error prop is set', async ({ page }) => {
  87  |     await page.getByRole('button', { name: 'Log in' }).click();
  88  |     await expect(page.getByText('Both fields are required')).toBeVisible();
  89  |     const inputField = page.locator('.input-field').first();
> 90  |     await expect(inputField).toHaveClass(/input-field--error/);
      |                              ^ Error: expect(locator).toHaveClass(expected) failed
  91  |   });
  92  | 
  93  | });
  94  | 
  95  | test.describe('WelcomePage', () => {
  96  | 
  97  |   test('displays the logged-in username', async ({ page }) => {
  98  |     await page.getByLabel('Username').fill('Alice');
  99  |     await page.getByLabel('Password').fill('secret');
  100 |     await page.getByRole('button', { name: 'Log in' }).click();
  101 |     await expect(page.getByRole('heading', { name: 'Hello, Alice' })).toBeVisible();
  102 |   });
  103 | 
  104 |   test('logout button returns to login form', async ({ page }) => {
  105 |     await page.getByLabel('Username').fill('Bob');
  106 |     await page.getByLabel('Password').fill('pass');
  107 |     await page.getByRole('button', { name: 'Log in' }).click();
  108 |     await page.getByRole('button', { name: 'Log out' }).click();
  109 |     await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  110 |     await expect(page.getByLabel('Username')).toHaveValue('');
  111 |   });
  112 | 
  113 | });
  114 | 
```