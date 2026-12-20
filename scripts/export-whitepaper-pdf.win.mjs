import puppeteer from 'puppeteer-core';
import { guardPrintPage } from './pdf-print-guard.mjs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu'],
});

async function printIt(url, out, cookies = []) {
  const page = await browser.newPage();
  if (cookies.length) await page.setCookie(...cookies);
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 90000 });
  await page.evaluate((u) => {
    document.documentElement.lang = u.includes('/zh') ? 'zh-CN' : 'en';
  }, url);
  await new Promise((r) => setTimeout(r, 1500));
  await page.emulateMediaType('print');
  await guardPrintPage(page, out, { audit: false });
  await page.pdf({
    path: out,
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
  });
  const text = await page.evaluate(() => document.body.innerText.length);
  const lang = await page.evaluate(() => document.documentElement.lang || 'unknown');
  console.log(out, 'text chars:', text, 'html lang:', lang);
  await page.close();
}

await printIt('http://localhost:3000/zh/whitepaper', 'D:\\fair\\web\\public\\whitepaper.pdf');
await printIt('http://localhost:3000/whitepaper', 'D:\\fair\\web\\public\\whitepaper-en.pdf');

await browser.close();