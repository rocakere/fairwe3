import puppeteer from 'puppeteer-core';
import { guardPrintPage } from './pdf-print-guard.mjs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu'],
});

async function printIt(url, out) {
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 120000 });
  await page.evaluate((u) => {
    document.documentElement.lang = u.includes('/zh') ? 'zh-CN' : 'en';
  }, url);
  await new Promise((r) => setTimeout(r, 1500));
  await page.emulateMediaType('print');
  await guardPrintPage(page, out, { audit: true });
  await page.pdf({
    path: out,
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
  });
  const text = await page.evaluate(() => document.body.innerText);
  console.log(out, 'chars:', text.length,
    '| mainnet20261221:', text.includes('2026-12-21'),
    '| L1Anchor:', text.includes('UuGbNMgUhCDny9JKRnhcdA9gLEEBFCHR12oFQvmq3i4'),
    '| manifestHash:', text.includes('5aaf48c8ee1dd053e0297befbe04267682b1723f0a63359519005975394a5320'),
    '| manifestBytesLF:', text.includes('7,310 B'),
    '| metadataURI:', text.includes('0eV5z4TUiM9l48VbCngHpp5dlFkdEMyuFhafkaYMEnA'),
    '| metadataHashPrefix:', text.includes('e9fbce3a…2e479c'),
    '| githubContract:', text.includes('github.com/rocakere/fairbackers'));
  await page.close();
}

await printIt('http://127.0.0.1:3000/zh/audit', 'D:\\fair\\web\\public\\audit.pdf');
await printIt('http://127.0.0.1:3000/audit', 'D:\\fair\\web\\public\\audit-en.pdf');
await browser.close();