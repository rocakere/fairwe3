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
    '| L1Anchor:', text.includes('cUamVQt74qrCFee7dkTKYsl-LN5PKdCSUmQcUnkFqg8'),
    '| manifestHash:', text.includes('5491d31ad787a5b72f4b1afeec3c42cd9a749a8ce80620bff6ade751169f88e8'),
    '| metadataURI:', text.includes('yKGPJ-XTcwTUyTAQLPDmr_y0PcIRK3Yir8PZ_o-6IfA'),
    '| metadataHashPrefix:', text.includes('76377f78…deadb3e'),
    '| githubContract:', text.includes('github.com/rocakere/fairbackers'));
  if (!text.includes('cUamVQt74qrCFee7dkTKYsl-LN5PKdCSUmQcUnkFqg8')
    || !text.includes('5491d31ad787a5b72f4b1afeec3c42cd9a749a8ce80620bff6ade751169f88e8')
    || !text.includes('yKGPJ-XTcwTUyTAQLPDmr_y0PcIRK3Yir8PZ_o-6IfA')
    || !text.includes('76377f78…deadb3e')
    || text.includes('diFz5oxyL6oqoM5fAPyX_GPjmOCUdrhk76OHDOieC-g')
    || text.includes('IEC-9hfFwP431M3I0Qb4_8uHJ_mqDLEIiNnD-oTjV54')
    || text.includes('_F0yn4aGbmrudqyNq-CTbQ0hq_1exBGBJvguQgU-yrk')) {
    throw new Error(`audit PDF stale/mismatched anchor: ${out}`);
  }
  await page.close();
}

await printIt('http://127.0.0.1:3000/zh/audit', 'D:\\fair\\web\\public\\audit.pdf');
await printIt('http://127.0.0.1:3000/audit', 'D:\\fair\\web\\public\\audit-en.pdf');
await browser.close();