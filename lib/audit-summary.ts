// 首页安全区块引用的数字，全部来自 /audit 页已公开的事实。
// 注意：/audit 页（components/pages/audit.tsx）里的数字是本文件的镜像，
// 任何一次重新回归 / 重新构建后，两边必须一起改，否则首页会与审计页不一致。
export const AUDIT = {
  /** Devnet 只读回归断言：22 条全通过 */
  assertions: 22,
  /** 程序指令数（grep -c "pub fn"） */
  instructions: 25,
  /** 可验证构建产物的 sha256（program .so 的 on-chain hash） */
  programHash: '849ab51e682abe5f264d125d79543fb7d6f85522e34b325a87f75983e2132d67',
  /** 与上面哈希对应的源码 commit（site 页脚也展示这个值） */
  sourceCommit: 'c960554',
  /** Irys 数据链锚点清单（arweave.net 原生 L1 留主网阶段） */
  manifest: 'https://gateway.irys.xyz/6N3JcLttxsoVND6Q6L5Fx9KCsXbNYnybnBPPezzu7ziy',
} as const;
