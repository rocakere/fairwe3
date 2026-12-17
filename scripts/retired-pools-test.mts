import test from 'node:test';
import assert from 'node:assert/strict';

const { isRetiredMint, isRetiredPool } = await import('../lib/retired-pools.ts');

const OLD_MINT = '6rJ2yXLVbuyhNQrJBdCYgQEXw7tcyojqiqYYfKMnPGAs';
const OLD_POOL = '4a6PFxN7e1xd9rSraKdPy7UxYHuXgLU7addcxCwLfcSK';
const LIVE_MINT = 'So11111111111111111111111111111111111111112';
const LIVE_POOL = '11111111111111111111111111111111';

test('web 黑名单：旧 mint / 旧池双键命中', () => {
  assert.equal(isRetiredMint(OLD_MINT), true);
  assert.equal(isRetiredPool(OLD_POOL), true);
  assert.equal(isRetiredPool(LIVE_POOL, OLD_MINT), true);
  assert.equal(isRetiredPool(OLD_POOL, LIVE_MINT), true);
});

test('web 黑名单：其他 mint / 池不误伤', () => {
  assert.equal(isRetiredMint(LIVE_MINT), false);
  assert.equal(isRetiredPool(LIVE_POOL), false);
  assert.equal(isRetiredPool(LIVE_POOL, LIVE_MINT), false);
  assert.equal(isRetiredPool(''), false);
});