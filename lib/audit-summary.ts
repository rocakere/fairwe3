// 首页安全区块引用的数字，全部来自 /audit 页已公开的事实。
// 注意：/audit 页（components/pages/audit.tsx）里的数字是本文件的镜像，
// 任何一次重新回归 / 重新构建后，两边必须一起改，否则首页会与审计页不一致。
export const AUDIT = {
  /** Devnet 只读回归断言：20 条全通过（六号世界，2026-12-09） */
  assertions: 20,
  /** 程序指令数（grep -c "pub fn"） */
  instructions: 25,
  /** 部署字节码的 sha256（本机 cargo build-sbf -- --locked 产物，2026-12-10 升级） */
  programHash: 'a3204aad50501c0468c23401afc3252ea5e08e3d1cd68681c686c8d6ce1692e8',
  /** 与上面字节码对应的源码 commit（fairbackers 公开镜像的镜像 commit） */
  sourceCommit: 'd4a3bec',
  /** 部署字节数（链上 ProgramData 减去 45 字节头） */
  programBytes: 697512,
  /** 母币清单 fair.json（Arweave L1） */
  manifest: 'https://arweave.net/8kKv5HDEn774EQQyUmsf1FY_O-AHE-RpSh9XwRfMT2o',
} as const;
