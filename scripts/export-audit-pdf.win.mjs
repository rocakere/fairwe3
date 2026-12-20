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
    '| mainnet20261220:', text.includes('2026-12-20'),
    '| L1Anchor:', text.includes('hpIm66jvWThwUkOX6a01JryWVoVibNvVW4PDNMKe2o4'),
    '| manifestHash:', text.includes('42815b1dfcc37813d1b982bfe70af89c449994100b472753862a0850fa41f513'),
    '| metadataURI:', text.includes('yKGPJ-XTcwTUyTAQLPDmr_y0PcIRK3Yir8PZ_o-6IfA'),
    '| metadataHashPrefix:', text.includes('76377f78…deadb3e'),
    '| githubContract:', text.includes('github.com/rocakere/fairbackers'));
  await page.close();
}

await printIt('http://127.0.0.1:3000/zh/audit', 'D:\\fair\\web\\public\\audit.pdf');
await printIt('http://127.0.0.1:3000/audit', 'D:\\fair\\web\\public\\audit-en.pdf');
await browser.close();