// Public source repositories shown on the site for verifiability.
// Contract repo is a secret-free mirror (no keypairs / .env / keys tracked).
export const REPO_CONTRACT = 'https://github.com/rocakere/fairbackers';
export const REPO_SITE = 'https://github.com/rocakere/fairwe3';
// Permanent Arweave L1 anchors (direct L1, mined 2026-12-05; Irys bundle route abandoned).
// logo image sha256 2580ea67…cac0; metadata json sha256 f9643649…77e3.
// FAIR_METADATA_URI is the Token-2022 metadata uri at createPool; immutable afterwards.
export const FAIR_LOGO_URI = 'https://arweave.net/LJNyhU963qib46UmeoPJ_qNZPZWB5RiPC6FJGbvwjeE';
export const FAIR_METADATA_URI = 'https://arweave.net/rAni8BF3OLT6Eej3OrcIEmwgIUYV-WeF6b7yNVf_8Tc';
// Official FAIR socials (same values pinned in fair.json); fallback for mother when its
// on-chain uri predates the metadata json (devnet mother uri is immutable old logo).
export const FAIR_SOCIALS = {
  website: 'https://fairbackers.com',
  twitter: 'https://x.com/fairbackers',
  telegram: 'https://t.me/FAIRProtocolOfficial',
  whitepaper: 'https://fairbackers.com/whitepaper.pdf',
  audit: 'https://fairbackers.com/audit.pdf',
  github: 'https://github.com/rocakere/fairwe3',
};