# Fairbackers (FAIR) — Web App

Official web application for the **FAIR** fair-launch protocol on Solana.

- Site: https://fairbackers.com
- On-chain program (same Program ID on devnet and mainnet-beta): `fairMPLfy3SzF2zXoM326YFg4K4dku3b79Nq44JJd7f`
- Contract source and reproducible build: https://github.com/rocakere/fairbackers

## What this repository contains

A Next.js application plus the API routes that back the launch flow:

- token launch: artwork and metadata upload, mint reservation, bonding-curve creation, first buy
- market view and trade panel, creator dividend claims, pool listing
- documentation pages: whitepaper, audit summary, help center (zh / en)

## Stack

- Next.js 16.4 (App Router), React 19, TypeScript, Tailwind CSS 4
- `@solana/web3.js`, SPL Token and Token-2022 metadata, wallet-adapter (Phantom, Solflare, mobile)
- Meteora Dynamic Bonding Curve and CP-AMM SDKs
- Storage and infrastructure: Vercel Blob (artwork and token metadata), Upstash Redis (mint pool, rate limits)

## Networks

Network presets live in `lib/networks.ts` (`mainnet`, `devnet`). Only mainnet is user-selectable in production:
`NETWORK_ORDER` lists the networks the site exposes, and it currently contains `mainnet` alone. Devnet stays fully
defined, so re-enabling it is one line — add `'devnet'` back to `NETWORK_ORDER`. Because `isNetworkId()` is derived
from that list, a stale `'devnet'` left in `localStorage` (`flp.network.v2`) is ignored, and any API request carrying
`?net=devnet` falls back to the default network. The default is mainnet, and mainnet stays non-launchable until its
DBC config is filled in, so the issuance gate cannot open mainnet by accident.

## Local development

Node.js 20 or newer.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
```

## Environment variables

Names only — values are configured in the hosting environment and are never committed.

| Name | Purpose |
| --- | --- |
| `SOLANA_RPC_URL` | RPC endpoint used by server-side API routes |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | mint key pool and rate limiting |
| `BLOB_READ_WRITE_TOKEN` | artwork and token metadata storage |
| `MINT_POOL_ENC_KEY` | encryption key for the pre-generated mint key pool |
| `FAIR_ISSUANCE_MODE` | issuance gate: `open`, `mother-only`, or `closed` (unset or blank means `closed`) |

## Deployment

`main` is protected: changes land through a pull request and are deployed to production on merge.

---

## 中文说明

**Fairbackers（FAIR）官网**，Solana 上公平发射协议的官方前端。

- 链上程序（devnet 与主网同一 Program ID）：`fairMPLfy3SzF2zXoM326YFg4K4dku3b79Nq44JJd7f`
- 合约源码与可复现构建：https://github.com/rocakere/fairbackers
- 本仓库包含：发币流程（图片与 metadata 上传、靓号 mint 领取、建曲线、首次买入）、交易与分红页面、白皮书与审计摘要、帮助中心（中英双语）。

**技术栈**：Next.js 16.4（App Router）· React 19 · TypeScript · Tailwind CSS 4 · @solana/web3.js · Token-2022 metadata · Meteora DBC 与 CP-AMM SDK · Vercel Blob · Upstash Redis。

**网络**：预设写在 `lib/networks.ts`，默认主网。生产只开放主网：`NETWORK_ORDER` 只列 `mainnet`，Devnet 预设完整保留，需要时把 `'devnet'` 加回该数组一行即可恢复；`isNetworkId()` 由该数组派生，所以浏览器里残留的 `'devnet'`（`localStorage` 的 `flp.network.v2`）会被忽略，任何带 `?net=devnet` 的 API 请求都会回落到默认网络。主网在 DBC 配置补齐前不可发币。

**本地运行**：

```bash
npm install
npm run dev
```

**环境变量**：只列名称，值在部署环境配置、不入库。各变量含义见上方英文表格。

**部署**：`main` 有分支保护，改动走 PR，合并后自动部署生产环境。