import puppeteer from 'puppeteer-core';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });

async function printIt(url, out) {
  const page = await browser.newPage();
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 120000 });
  await new Promise((r) => setTimeout(r, 2000));
  await page.emulateMediaType('print');
  await page.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: false });
  const info = await page.evaluate(() => ({ text: document.body.innerText.length, h2: [...document.querySelectorAll('h2')].map((h) => h.innerText).slice(0, 4) }));
  console.log(out, JSON.stringify(info));
  await page.close();
}

await printIt('https://fairbackers.com/zh/audit', 'D:\\flpwe3\\flp-backers\\public\\audit.pdf');
await printIt('https://fairbackers.com/audit', 'D:\\flpwe3\\flp-backers\\public\\audit-en.pdf');
await browser.close();
