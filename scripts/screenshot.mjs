import puppeteer from 'puppeteer';

const browser = await puppeteer.launch();
const page = await browser.newPage();

await page.setViewport({ width: 402, height: 874 });
await page.goto('http://localhost:5173');

await page.screenshot({ path: 'LoginForm.png' });

await browser.close();
console.log('Screenshot saved as app-actual.png');