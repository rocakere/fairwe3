import puppeteer from 'puppeteer-core';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu'],
});

async function printIt(url, out) {
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 120000 });
  await new Promise((r) => setTimeout(r, 1500));
  await page.emulateMediaType('print');
  await page.pdf({
    path: out,
    format: 'A4',
    printBackground: true,
    preferCSSPageSize: true,
  });
  const text = await page.evaluate(() => document.body.innerText);
  console.log(out, 'chars:', text.length,
    '| mainnet20261220:', text.includes('2026-12-20'),
    '| L1Anchor:', text.includes('IEC-9hfFwP431M3I0Qb4_8uHJ_mqDLEIiNnD-oTjV54'),
    '| manifestHash:', text.includes('3e75454c'));
  await page.close();
}

await printIt('http://127.0.0.1:3000/zh/audit', 'D:\\fair\\web\\public\\audit.pdf');
await printIt('http://127.0.0.1:3000/audit', 'D:\\fair\\web\\public\\audit-en.pdf');
await browser.close();