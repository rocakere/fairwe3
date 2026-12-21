// 公开 PDF 导出前检查：错误横幅、内部地址与旧锚不得进入打印稿。
export const NEW_ANCHOR = 'FOe1Wy4hbJwWHMc2AS7vBOAPbDOQ-aTSq_86nISggUA';
export const NEW_SHA = '9eb5e16681fde405e3d748dc3774d07edb57fa5c55c36ee7983cb2f76ad652a7';
export const BANNED_TEXT = [
  '127.0.0.1',
  'localhost',
  'RPC unreachable',
  'RPC 暂不可达',
  'RPC 500',
  'RPC 403',
  'RPC 错误',
  'missing env',
  'hpIm66jvWThwUkOX6a01JryWVoVibNvVW4PDNMKe2o4',
  '42815b1dfcc37813d1b982bfe70af89c449994100b472753862a0850fa41f513',
  '主网实际写入 slot 482,686,853',
  'latest mainnet executable write was at slot 482,686,853',
  'upgrade_tx fKHaT7',
  'cUamVQt74qrCFee7dkTKYsl-LN5PKdCSUmQcUnkFqg8',
  '5491d31ad787a5b72f4b1afeec3c42cd9a749a8ce80620bff6ade751169f88e8',
];

export async function guardPrintPage(page, out, { audit = false } = {}) {
  const { text, visibleLinks } = await page.evaluate(() => ({
    text: document.body.innerText || '',
    visibleLinks: [...document.querySelectorAll('a[href]')]
      .filter((a) => a.getClientRects().length > 0)
      .map((a) => ({ raw: a.getAttribute('href') || '', abs: a.href || '' })),
  }));
  const hits = BANNED_TEXT.filter((s) => text.includes(s));
  if (hits.length) throw new Error(`${out} page text contains banned strings: ${JSON.stringify(hits)}`);
  const badLinks = visibleLinks.filter((l) => /127\.0\.0\.1|localhost/i.test(l.abs));
  if (badLinks.length) throw new Error(`${out} has visible links resolving to localhost: ${JSON.stringify(badLinks.slice(0, 5))}`);

  if (audit) {
    const required = [NEW_ANCHOR, NEW_SHA, '482,633,638', '482,677,425', 'Fs9heSEr49F2LBB3AenptQc2aZguucsxzrteVmAzhyLi', 'QZbJJkCKxK3esfVmkuSfctMNimkBvhSJ7tDUcLjqewUTwxn4q8s4afvwLwVJDnNNyc1fcMuX5pE6BzqR6jkPke2', 'yKGPJ-XTcwTUyTAQLPDmr_y0PcIRK3Yir8PZ_o-6IfA', '76377f78…deadb3e'];
    const missing = required.filter((s) => !text.includes(s));
    if (missing.length) throw new Error(`${out} audit page missing required evidence strings: ${JSON.stringify(missing)}`);
    const manifestLinks = visibleLinks.filter((l) => l.abs === 'https://fairbackers.com/anchor-manifest.json');
    if (!manifestLinks.length) throw new Error(`${out} audit page missing absolute https manifest link`);
  }
  console.log(out, 'pre-print guard ok | chars:', text.length, '| visibleLinks:', visibleLinks.length);
}