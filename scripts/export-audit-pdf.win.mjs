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
    '| L1Anchor:', text.includes('FOe1Wy4hbJwWHMc2AS7vBOAPbDOQ-aTSq_86nISggUA'),
    '| manifestHash:', text.includes('9eb5e16681fde405e3d748dc3774d07edb57fa5c55c36ee7983cb2f76ad652a7'),
    '| manifestBytesLF:', text.includes('7,303 B'),
    '| metadataURI:', text.includes('yKGPJ-XTcwTUyTAQLPDmr_y0PcIRK3Yir8PZ_o-6IfA'),
    '| metadataHashPrefix:', text.includes('76377f78…deadb3e'),
    '| githubContract:', text.includes('github.com/rocakere/fairbackers'));
  await page.close();
}

await printIt('http://127.0.0.1:3000/zh/audit', 'D:\\fair\\web\\public\\audit.pdf');
await printIt('http://127.0.0.1:3000/audit', 'D:\\fair\\web\\public\\audit-en.pdf');
await browser.close();