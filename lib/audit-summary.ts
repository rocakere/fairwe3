// 首页安全区块引用的数字，全部来自 /audit 页已公开的事实。
// 注意：/audit 页（components/pages/audit.tsx）里的数字是本文件的镜像，
// 任何一次重新回归 / 重新构建后，两边必须一起改，否则首页会与审计页不一致。
export const AUDIT = {
  /** Devnet 只读回归断言：20 条全通过（六号世界，2026-12-09） */
  assertions: 20,
  /** 程序指令数（grep -c "pub fn"） */
  instructions: 25,
  /** 部署字节码的 sha256（solana-verify 镜像构建产物 target/deploy/fair_core.so） */
  programHash: '6ae81dff55aa8e0b72beca30c737f6d3abc21d085065132892b90bccb9a4280b',
  /** 与上面字节码对应的源码 commit（fairbackers 公开镜像的镜像 commit） */
  sourceCommit: 'cf22e58',
  /** 母币清单 fair.json（Arweave L1，2026-12-09 落块 2059024） */
  manifest: 'https://arweave.net/8kKv5HDEn774EQQyUmsf1FY_O-AHE-RpSh9XwRfMT2o',
} as const;
