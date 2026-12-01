# Upstash mint 私钥池部署说明

本轮只提供代码和配置项名称，不修改任何 `.env`。

## 必需环境变量

在 Vercel 与运行补池脚本的环境中分别配置：

- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`
- `BLOB_READ_WRITE_TOKEN`：本轮继续仅作为 AES-256-GCM 密钥来源；更换它会导致旧加密库存无法解密，迁移前不要轮换。

## 一次性迁移旧库存

先确认 Redis 新池为空，再执行：

```bash
node scripts/migrate-mint-pool-to-redis.mjs
```

脚本会验证 `fair:mint-pool:v1:migration-done`，防止重复导入；成功后**不会删除旧 Blob**，由人工核对数量后再决定是否清理。

## 补池

```bash
node scripts/grind-mint-pool.mjs --target 12
node scripts/grind-mint-pool.mjs --target 12 --watch
```

- Redis 分布式锁确保同一时刻只有一个补池实例。
- 每个私钥独立 AES-GCM 加密后写入 Redis；本地备份也只保存密文。
- API 使用 Lua 原子 LPOP 和带过期时间的租约，防止并发重复发同一 mint。
- 客户端必须先取得 challenge，由钱包 `signMessage` 签名；匿名 GET 不再返回私钥。
- 正常成功或发送结果不确定时都应 commit，防止私钥重新入池造成重复 mint；未开始发送的明确失败才 release。

## 上线前检查

1. 用测试钱包完成 challenge → signMessage → lease → commit / release 全流程。
2. 两个浏览器并发申请，确认返回不同 mint。
3. 已下发的私钥即使租约到期也**绝不重新入池**；到期直接作废，避免两个用户取得同一 mint。
4. 暂停补池脚本，确认库存为空时网站明确报错且不返回私钥。
5. 检查 Redis、日志和前端错误信息均不记录 secret、lease token 或签名。
