import { NextResponse } from 'next/server';

/**
 * 服务端发行总闸：只读服务端环境变量，绝不使用 NEXT_PUBLIC_ 前缀。
 * 缺省、空白或拼写错误一律按 closed 处理（fail-closed）。
 */
export type IssuanceMode = 'closed' | 'mother-only' | 'open';

export function getIssuanceMode(): IssuanceMode {
  const raw = (process.env.FAIR_ISSUANCE_MODE || 'closed').trim().toLowerCase();
  if (raw === 'open') return 'open';
  if (raw === 'mother-only') return 'mother-only';
  return 'closed';
}

/** 公开发币（上传 metadata、领取 mint 私钥、建池发币）只在 open 时放行。 */
export function publicIssuanceBlocked(): NextResponse | null {
  const mode = getIssuanceMode();
  if (mode === 'open') return null;
  return NextResponse.json(
    { error: 'issuance is closed on this server', mode },
    { status: 403, headers: { 'cache-control': 'no-store' } },
  );
}