#!/usr/bin/env node
// Submit every URL in the live sitemap to IndexNow (Bing, Yandex, Seznam, Naver…).
// No account needed: the key is proven by hosting <key>.txt at the site root.
//
// Usage:  node scripts/submit-indexnow.mjs [--dry-run]
// Exit 0 on 200/202, 1 otherwise.

const HOST = 'fairbackers.com';
const SITE = `https://${HOST}`;
const KEY = '06797a4b78188c3e73b8a8851d37fb0e';
const KEY_LOCATION = `${SITE}/${KEY}.txt`;
const ENDPOINT = 'https://api.indexnow.org/indexnow';

const dryRun = process.argv.includes('--dry-run');

async function fetchSitemapUrls() {
  const res = await fetch(`${SITE}/sitemap.xml`, { headers: { 'user-agent': 'fair-indexnow/1.0' } });
  if (!res.ok) throw new Error(`sitemap fetch failed: ${res.status} ${res.statusText}`);
  const xml = await res.text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) =>
    m[1].trim().replace(/&amp;/g, '&'),
  );
  if (!urls.length) throw new Error('sitemap had no <loc> entries');
  return urls;
}

async function main() {
  const urlList = await fetchSitemapUrls();
  console.log(`host      : ${HOST}`);
  console.log(`key file  : ${KEY_LOCATION}`);
  console.log(`urls      : ${urlList.length}`);
  urlList.forEach((u) => console.log(`  - ${u}`));

  if (dryRun) {
    console.log('\n--dry-run: nothing submitted');
    return;
  }

  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList }),
  });

  const body = await res.text();
  console.log(`\nPOST ${ENDPOINT} -> ${res.status} ${res.statusText}`);
  if (body) console.log(body.slice(0, 2000));

  // 200 = accepted, 202 = accepted but key validation pending
  if (res.status !== 200 && res.status !== 202) process.exit(1);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
