// 首页安全区块引用的数字，全部来自 /audit 页已公开的事实。
// 注意：/audit 页（components/pages/audit.tsx）里的数字是本文件的镜像，
// 任何一次重新回归 / 重新构建后，两边必须一起改，否则首页会与审计页不一致。
export const AUDIT = {
  /** Devnet 只读回归断言：22 条全通过 */
  assertions: 22,
  /** 程序指令数（grep -c "pub fn"） */
  instructions: 25,
  /** 可验证构建产物的 sha256（program .so 的 on-chain hash） */
  programHash: '417cc63cf130cc1ce3d79063497642bda5cbdc9f394277ee8b1adaeff24b9afc',
  /** 与上面哈希对应的源码 commit（site 页脚也展示这个值） */
  sourceCommit: '66eff0d',
  /** Arweave L1 锚点清单（world-5 rent-live manifest，2026-12-08 直传落块） */
  manifest: 'https://arweave.net/d6BwyEznwP_XQrY4_n7Nca5K7-nlDDn_S5jpkqEWXTI',
} as const;
