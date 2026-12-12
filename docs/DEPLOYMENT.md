# 部署与配置指南

本文档涵盖环境变量配置、登录与权限体系、对象存储与 CDN 加速以及 Vercel 部署流程。

## 环境变量

复制 [.env.example](../.env.example) 为 `.env.local` 后按需填写：

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `DATABASE_URL` | 是 | Neon Postgres 运行时连接池地址（pooled） |
| `DATABASE_URL_UNPOOLED` | 是 | Neon Postgres 直连地址，用于 Drizzle 迁移 |
| `AUTH_SECRET` | 是 | Auth.js 会话签名密钥，可用 `openssl rand -base64 32` 生成 |
| `NEXTAUTH_URL` | 生产必填 | 站点完整公开 URL（本地开发可留空） |
| `AUTH_GITHUB_ID` | 是 | GitHub OAuth App Client ID |
| `AUTH_GITHUB_SECRET` | 是 | GitHub OAuth App Client Secret |
| `AUTH_CATNOOK_ISSUER` | 否 | CatNook Account OIDC Issuer（启用时三项同时设置） |
| `AUTH_CATNOOK_ID` | 否 | CatNook Account OIDC Client ID |
| `AUTH_CATNOOK_SECRET` | 否 | CatNook Account OIDC Client Secret |
| `ADMIN_EMAILS` | 建议 | 逗号分隔的超级管理员邮箱，仅匹配站内已验证邮箱 |
| `STORAGE_PROVIDER` | 是 | 对象存储类型，支持 `cos` 或 `bitiful` |
| `STORAGE_BUCKET` | 是 | 存储桶名称（COS 需包含数字 APPID 后缀） |
| `STORAGE_REGION` | COS 必填 | 地域标识（如 `ap-shanghai`）；缤纷云固定为 `cn-east-1`，可留空 |
| `STORAGE_ACCESS_KEY_ID` | 是 | 对象存储 Access Key / SecretId |
| `STORAGE_SECRET_ACCESS_KEY` | 是 | 对象存储 Secret Key / SecretKey |
| `STORAGE_KEY_PREFIX` | 否 | 共享桶中的单层项目子目录名（如 `nyancy-sticker`） |
| `STORAGE_COS_ORIGIN_PROTECTION` | 否 | COS 开启数据万象原图保护时设为 `true`，默认 `false` |
| `STORAGE_PROXY_URL` | 否 | 仅在本机访问对象存储需要 HTTP(S) 代理时填写，生产环境留空 |
| `NEXT_PUBLIC_STICKER_CDN_HOST` | 是 | 图片公网加速域名，填写纯主机名（不含 `https://` 与路径） |
| `NEXT_SERVER_ACTION_BODY_SIZE_LIMIT` | 否 | Server Action 请求体上限，默认 `100mb` |
| `AI_GATEWAY_API_KEY` | 否 | 仅运行 `pnpm rename:stickers` 脚本时需要（Vercel AI Gateway） |
| `VERCEL_IMAGE_RENAME_MODEL` | 否 | 图片改名脚本默认模型，默认 `google/gemini-3.5-flash`（示例配置为 `anthropic/claude-sonnet-4.6`） |

## 登录与权限

### OAuth / OIDC 入口

- **GitHub OAuth**：在 GitHub OAuth App 中登记回调地址 `<origin>/api/auth/callback/github`。
- **CatNook Account OIDC（可选）**：
  - 需使用按实际邮箱验证状态签发 `email_verified` 的账号服务版本，再注册机密客户端。
  - 配置授权码模式、`client_secret_basic`、PKCE `S256`、`openid profile email`，登记回调地址 `<origin>/api/auth/callback/catnook`。
  - 填齐 `AUTH_CATNOOK_ISSUER`、`AUTH_CATNOOK_ID`、`AUTH_CATNOOK_SECRET`。

### 账号合并规则

- 当 GitHub 已验证的主邮箱与 CatNook 已验证邮箱一致时，两个入口共用同一个站内账号、显示名、投稿记录和角色，两个渠道的用户名分别记录在 `githubLogin` 与 `catnookLogin`。
- 已有 GitHub 用户需先通过原入口登录一次确认邮箱，之后即可无缝使用 CatNook 入口。

### 角色与权限

| 角色 | 权限范围 |
| --- | --- |
| `user` | 默认角色，可在 `/submit` 投稿 |
| `editor` | 可进入后台审核投稿、管理表情包、查重、维护子分类与批量直接上传 |
| `admin` | 拥有 `editor` 全部权限，额外可新增/管理角色、维护站点公告、管理用户角色及签发/撤销外部 API 令牌 |

- 邮箱匹配 `ADMIN_EMAILS` 的已验证账号，通过任一入口登录都自动享有 `admin` 权限；从名单移除后恢复数据库中保存的角色。
- 站内权限变更在下一次服务端请求中生效。

## 对象存储与图片域名

### 存储提供方配置

| `STORAGE_PROVIDER` | 凭证与区域 | 图片域名 |
| --- | --- | --- |
| `cos` | `STORAGE_BUCKET`（含 APPID 后缀）、`STORAGE_REGION`（如 `ap-shanghai`）、`STORAGE_ACCESS_KEY_ID`（SecretId）、`STORAGE_SECRET_ACCESS_KEY`（SecretKey） | `NEXT_PUBLIC_STICKER_CDN_HOST`（如绑定 COS 源站的 EdgeOne 域名） |
| `bitiful` | `STORAGE_BUCKET`、`STORAGE_ACCESS_KEY_ID`、`STORAGE_SECRET_ACCESS_KEY`（固定使用华东 `cn-east-1`） | `NEXT_PUBLIC_STICKER_CDN_HOST`（已绑定 S4 桶的图片加速域名） |

### 对象路径规则

设置 `STORAGE_KEY_PREFIX`（例如 `nyancy-sticker`）后，所有对象路径均统一置于 `<prefix>/` 下：

- 原图：`stickers/<角色id>/<分类slug>/<hash>.<ext>`
- 静态图预览：`previews/<角色id>/<分类slug>/<hash>-240.webp`
- GIF 预览：`previews/<角色id>/<分类slug>/<hash>-160.gif`
- 角色背景图：`characters/<角色id>/background-<hash>.webp`
- 临时直传对象：`tmp/uploads/...`（仅用于预签名上传与后端校验，完成后自动删除）

### 缓存与 CORS 要求

- **存储桶 CORS**：需允许站点来源执行 `PUT`，并允许 `Content-Type` 与 `Cache-Control` 请求头。
- **图片域名 CORS**：需允许站点来源跨域 `GET`，以便前台执行复制图片等操作。
- **缓存策略**：临时对象写入 `Cache-Control: no-store`；最终原图、预览图与角色背景图使用长期 `immutable` 缓存。

### EdgeOne 图片加速（使用 COS 时）

1. 在 EdgeOne 中接入已备案的图片域名，配置 CNAME、HTTPS 证书与覆盖大陆的加速区域。
2. 选择同账号 COS 对象存储源站并授权只读回源。
3. 配置图片目录遵循源站缓存头；`tmp/uploads/` 仅供签名上传与后端读取，不对外分发。
4. 若 COS 存储桶开启了数据万象原图保护，将 `STORAGE_COS_ORIGIN_PROTECTION` 设为 `true`，并在图片域名规则中把 `ci-process=originImage` 转发至 COS。

参考文档：[EdgeOne 对象存储源站配置](https://cloud.tencent.com/document/product/1552/122800)、[EdgeOne 内容缓存规则](https://cloud.tencent.com/document/product/1552/87651)。

## 部署到 Vercel

1. 在 Vercel 项目设置中配置 [.env.example](../.env.example) 中的必要环境变量。
2. 生产环境直连对象存储，确保 `STORAGE_PROXY_URL` 留空。
3. 将 `NEXTAUTH_URL` 设置为生产域名（如 `https://your-domain.com`）。
4. 在 GitHub OAuth App（及可选的 CatNook OIDC 客户端）中追加生产回调地址：
   - `https://<domain>/api/auth/callback/github`
   - `https://<domain>/api/auth/callback/catnook`
5. 发布前使用指向生产直连库的 `DATABASE_URL_UNPOOLED` 执行数据库迁移：

```bash
pnpm db:migrate
```

6. 变更 PWA 图标或 Service Worker 行为后，需重新执行生产构建。
