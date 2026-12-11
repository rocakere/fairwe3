// 首页安全区块引用的数字，全部来自 /audit 页已公开的事实。
// 注意：/audit 页（components/pages/audit.tsx）里的数字是本文件的镜像，
// 任何一次重新回归 / 重新构建后，两边必须一起改，否则首页会与审计页不一致。
export const AUDIT = {
  /** Devnet 只读回归断言：20 条全通过（六号世界，2026-12-09） */
  assertions: 20,
  /** 程序指令数（grep -c "pub fn"） */
  instructions: 25,
  /** 部署字节码的 sha256（官方 4.4.1 镜像 --arch v3 可复现产物，2026-12-11 升级） */
  programHash: '5499315b5fd857700f9cb2d7839701a31af8d0dc1b4a90e4f21ded6252ff0d38',
  /** 与上面字节码对应的源码 commit（fairbackers 公开镜像的镜像 commit） */
  sourceCommit: 'fab6268',
  /** 部署字节数（链上 ProgramData 减去 45 字节头） */
  programBytes: 702976,
  /** 母币 metadata fair.json（Arweave L1；名称/符号/logo，updateAuthority=null） */
  manifest: 'https://arweave.net/8kKv5HDEn774EQQyUmsf1FY_O-AHE-RpSh9XwRfMT2o',
  /** 带外锚 world-6 manifest（Arweave L1，2026-12-11 落块 2060176，sha256 912172b3…） */
  anchor: 'https://arweave.net/buPe7sUQbMij94OIXYvNkuN_uxdG39SPLUJ_f6_r9eI',
} as const;
