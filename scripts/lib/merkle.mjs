// 分红 Merkle 树公共实现：叶子/节点哈希 + 平衡二叉树构建 + 折根校验。
// 与链上 fair-core dividend.rs 的 leaf_hash/node_hash/verify_proof 完全同口径：
//   leaf = keccak(0x00 || claimant || amount_le)
//   node = keccak(0x01 || min || max)   排序后拼接，防第二原像
//   verify = 叶子依次与 proof 里的兄弟做 node 折叠，结果等于根即通过
import { keccak_256 } from '@noble/hashes/sha3.js';

export const leafHash = (claimantBuf, amount) => {
  const buf = Buffer.alloc(41);
  buf[0] = 0;
  claimantBuf.copy(buf, 1);
  buf.writeBigUInt64LE(BigInt(amount.toString()), 33);
  return Buffer.from(keccak_256(buf));
};

export const nodeHash = (a, b) => {
  const [x, y] = Buffer.compare(a, b) <= 0 ? [a, b] : [b, a];
  return Buffer.from(keccak_256(Buffer.concat([Buffer.from([1]), x, y])));
};

export const foldProof = (leaf, proof) => proof.reduce((acc, sib) => nodeHash(acc, sib), leaf);

// 按层两两配对、落单节点原样上升；每个叶子拿到自己路径上的兄弟哈希（自底向上）。
export function buildTree(leaves) {
  if (leaves.length === 0) throw new Error('没有叶子');
  const proofs = leaves.map(() => []);
  let level = leaves.map((h, i) => ({ h, ls: [i] }));
  while (level.length > 1) {
    const next = [];
    for (let i = 0; i < level.length; i += 2) {
      const a = level[i];
      const b = level[i + 1];
      if (!b) { next.push(a); continue; }
      for (const k of a.ls) proofs[k].push(b.h);
      for (const k of b.ls) proofs[k].push(a.h);
      next.push({ h: nodeHash(a.h, b.h), ls: a.ls.concat(b.ls) });
    }
    level = next;
  }
  return { root: level[0].h, proofs };
}
