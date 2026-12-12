import test from 'node:test';
import assert from 'node:assert/strict';

process.env.BLOB_READ_WRITE_TOKEN = 'self-test-only-not-a-production-secret';
const { encryptMintSecret, decryptMintSecret } = await import('../lib/mint-pool.ts');
const { fetchMetadata } = await import('../lib/safe-metadata-fetch.ts');

test('mint 私钥 AES-GCM 往返且密文不含原私钥', () => {
  const secret = Uint8Array.from({ length: 64 }, (_, i) => i + 1);
  const encrypted = encryptMintSecret(secret);
  assert.deepEqual(decryptMintSecret(encrypted), secret);
  assert.equal(encrypted.includes(JSON.stringify(Array.from(secret)).slice(1, -1)), false);
  const tampered = JSON.parse(encrypted);
  const raw = Buffer.from(tampered.ciphertext, 'base64');
  raw[0] ^= 1;
  tampered.ciphertext = raw.toString('base64');
  assert.throws(() => decryptMintSecret(JSON.stringify(tampered)));
});

test('metadata 抓取拒绝 HTTP 与非白名单主机', async () => {
  await assert.rejects(fetchMetadata('http://arweave.net/metadata.json'), /HTTPS allowlist/);
  await assert.rejects(fetchMetadata('https://example.com/metadata.json'), /HTTPS allowlist/);
  await assert.rejects(fetchMetadata('https://127.0.0.1/metadata.json'), /HTTPS allowlist/);
});
