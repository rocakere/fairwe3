/* eslint-disable @next/next/no-img-element */
import { ImageResponse } from 'next/og';
import { getTokenMeta, safeImageUrl } from '@/lib/token-meta';

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = 'image/png';

// 默认字体只有拉丁字形，中文名会变方块：非 ASCII 名称一律退回符号 / 通用标题
const asciiOnly = (s: string) => (/^[\x20-\x7E]+$/.test(s) ? s : '');

/** 按 mint 现画分享图：币 logo + 名称 + 符号；拿不到链上数据时退回品牌卡样式。 */
export async function renderTokenOg(mint: string): Promise<ImageResponse> {
  const meta = await getTokenMeta(mint).catch(() => null);

  const name = asciiOnly((meta?.name ?? '').trim().slice(0, 36));
  const symbol = asciiOnly((meta?.symbol ?? '').trim().slice(0, 12));
  const logo = safeImageUrl(meta?.image ?? '');
  const title = name || (symbol ? `$${symbol}` : 'FAIR token');

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          padding: '64px 72px',
          background: '#08080d',
          color: '#f5f5fa',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            width: 340,
            height: 340,
            borderRadius: 36,
            overflow: 'hidden',
            background: '#101018',
            alignItems: 'center',
            justifyContent: 'center',
            marginRight: 56,
          }}
        >
          {logo ? (
            <img src={logo} width={340} height={340} style={{ objectFit: 'cover' }} alt="" />
          ) : (
            <div style={{ display: 'flex', fontSize: 200, fontWeight: 700, color: '#6ee7b7' }}>F</div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              fontSize: title.length > 16 ? 60 : 76,
              fontWeight: 700,
              lineHeight: 1.1,
            }}
          >
            {title}
          </div>
          {symbol ? (
            <div style={{ display: 'flex', fontSize: 40, color: '#a9a9c0', marginTop: 18 }}>${symbol}</div>
          ) : null}
          <div
            style={{
              display: 'flex',
              height: 4,
              width: 280,
              margin: '34px 0',
              backgroundImage: 'linear-gradient(90deg, #7c3aed, #22d3a6)',
            }}
          />
          <div style={{ display: 'flex', fontSize: 30, color: '#8a8a9c' }}>
            Fair launch on Solana · supply &amp; burns read live
          </div>
          <div style={{ display: 'flex', fontSize: 30, color: '#6ee7b7', marginTop: 22 }}>fairbackers.com</div>
        </div>
      </div>
    ),
    { ...OG_SIZE },
  );
}
