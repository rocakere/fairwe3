// 首页安全区块引用的数字，全部来自 /audit 页已公开的事实。
// 注意：/audit 页（components/pages/audit.tsx）里的数字是本文件的镜像，
// 任何一次重新回归 / 重新构建后，两边必须一起改，否则首页会与审计页不一致。
export const AUDIT = {
  /** Devnet 只读回归断言：22 条全通过 */
  assertions: 22,
  /** 程序指令数（grep -c "pub fn"） */
  instructions: 25,
  /** 可验证构建产物的 sha256（program .so 的 on-chain hash） */
  programHash: 'd548f4c8c26dce9b8064b57d0b20b3a67270eda711194674db86ad219755c729',
  /** 与上面哈希对应的源码 commit（site 页脚也展示这个值） */
  sourceCommit: '79b4ba6',
  /** Arweave L1 锚点清单（world-5 manifest，2026-12-07 直传落块） */
  manifest: 'https://arweave.net/2Cxb1M6tXhtkrORt06UuffZjZ6-_yC7OBkpOR7wf-9I',
} as const;
