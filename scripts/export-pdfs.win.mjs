// 本机 Windows 一键重导四份 PDF：白皮书 + 安全审查（中英）。
// 依赖：本机 Chrome（C:\Program Files\Google\Chrome\Application\chrome.exe）+ 本地 dev server（127.0.0.1:3000）。
import puppeteer from 'puppeteer-core';
import { guardPrintPage } from './pdf-print-guard.mjs';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT = 'D:\\fair\\web\\public\\';
const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu'],
});

async function printIt(url, out, audit = false) {
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 90000 });
  await page.evaluate((u) => {
    document.documentElement.lang = u.includes('/zh') ? 'zh-CN' : 'en';
  }, url);
  await new Promise((r) => setTimeout(r, 1500));
  await page.emulateMediaType('print');
  await guardPrintPage(page, out, { audit });
  await page.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true });
  const text = await page.evaluate(() => document.body.innerText.length);
  console.log(out, 'text chars:', text);
  await page.close();
}

await printIt('http://127.0.0.1:3000/zh/whitepaper?v=33', OUT + 'whitepaper.pdf');
await printIt('http://127.0.0.1:3000/whitepaper?v=33', OUT + 'whitepaper-en.pdf');
await printIt('http://127.0.0.1:3000/zh/audit?v=4', OUT + 'audit.pdf', true);
await printIt('http://127.0.0.1:3000/audit?v=4', OUT + 'audit-en.pdf', true);

await browser.close();
console.log('done');