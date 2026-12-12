# 猫猫冲表情站

基于 Next.js 16、Tailwind v4、本地 Radix/shadcn 风格组件、S3 兼容对象存储与 Neon Postgres 的表情包图库。访客浏览，登录用户可投稿，管理员审核后发布。

## 功能

- 按角色一级分类、合集二级分类浏览表情
- 按名称、标签、分类搜索
- 支持标签筛选、预览、复制链接、下载
- **登录投稿**：通过 GitHub 或 CatNook Account 登录后可在 `/submit` 投稿，进入审核队列
- **后台审核 / 管理**：`/admin/submissions` 审核投稿，`/admin` 管理分类、标签、贴纸
- **批量上传优化**：支持预签名直传、服务器中转上传和已存在的对象复用
- **REST API**：第三方应用可查询公开分类、搜索已发布表情和提交待审核投稿
- **维护脚本**：可用 Vercel AI Gateway 识别本地表情图片并批量生成文件名
- PWA：manifest、图标、Service Worker

## 技术栈

- Next.js 16（App Router，`--webpack` 模式以兼容 Serwist）
- Tailwind v4 + 本地 `components/ui` 组件 + Radix primitives + React 19
- Neon Postgres + Drizzle ORM
- Auth.js v5（GitHub OAuth、CatNook Account OIDC、JWT 会话）
- Cloudflare R2、腾讯云 COS 或缤纷云 S4（S3 SDK 直连）
- Serwist（PWA service worker）

## 快速开始

1. 复制并填写环境变量：

```bash
cp .env.example .env.local
```

需要填写：
- `DATABASE_URL` / `DATABASE_URL_UNPOOLED`（Neon 控制台获取）
- `AUTH_SECRET`（`openssl rand -base64 32`）
- `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET`（GitHub OAuth App，callback URL `<origin>/api/auth/callback/github`）
- CatNook Account 登录可选。先部署会按实际邮箱验证状态签发 `email_verified` 的账号服务版本，再注册机密客户端。使用授权码模式、`client_secret_basic`、PKCE S256 和 `openid profile email`，登记回调地址 `<origin>/api/auth/callback/catnook`。将 issuer、客户端 ID 和密钥填入 `AUTH_CATNOOK_ISSUER`、`AUTH_CATNOOK_ID` 和 `AUTH_CATNOOK_SECRET`。
- `ADMIN_EMAILS`（逗号分隔的邮箱）。站内已验证的邮箱匹配名单时，通过任一入口登录都享有 `admin` 权限。从名单移除后，账号恢复数据库中分配的角色。原有 `ADMIN_GITHUB_LOGINS` 或 `ADMIN_GITHUB_IDS` 配置需换成邮箱。
- 按下方「对象存储与图片域名」选择一组存储凭证和访问域名
- `AI_GATEWAY_API_KEY`（可选，仅运行 `pnpm rename:stickers` 时需要）

GitHub 已验证的主邮箱与 CatNook 已验证邮箱一致时，两个入口共用一个站内账号、显示名、投稿记录和角色。两个渠道的用户名分别保存在站内账号上。已有 GitHub 用户需要通过原入口登录一次，确认旧账号的邮箱后再使用 CatNook 入口。

新站内账号的默认角色是 `user`。现有超管可在后台分配 `editor` 或 `admin`。`editor` 可上传、审核和管理表情，`admin` 还可管理用户角色、维护站点公告和新增表情角色。站内权限在变更后的下一次服务端请求中生效。

2. 安装依赖、跑迁移、（首次）灌入历史数据：

```bash
pnpm install
pnpm db:migrate
pnpm db:seed       # 仅首次：把 data/stickers.json 灌入数据库
pnpm db:backfill-previews # 首次 seed 后生成并上传预览图
pnpm dev
```

3. 站点入口：
- 首页（画廊）：`http://localhost:3000`
- 投稿：`http://localhost:3000/submit`（需登录）
- 后台管理：`http://localhost:3000/admin`（需 editor 或 admin）
- 投稿审核：`http://localhost:3000/admin/submissions`（需 editor 或 admin）

## 常用命令

```bash
pnpm dev               # 本地开发
pnpm build             # 构建
pnpm typecheck         # TypeScript 检查
pnpm db:generate       # 根据 drizzle/schema.ts 生成 SQL migration
pnpm db:migrate        # 应用 migration 到数据库
pnpm db:push           # 直接同步 schema（dev 快速迭代用）
pnpm db:studio         # Drizzle Studio
pnpm db:seed           # 一次性：从 data/stickers.json 灌入历史数据
pnpm db:backfill-previews # 为 approved/pending 历史贴纸生成预览图
pnpm rename:stickers -- <目录> # dry-run：用 Vercel AI Gateway 识别本地表情图并生成改名计划
```

## 数据模型

见 [drizzle/schema.ts](drizzle/schema.ts)。核心表：

- `user`：Auth.js 标配 + `githubLogin`、`catnookLogin`、`role`（`user`、`editor`、`admin`）和 `createdAt`
- `account` / `session` / `verificationToken`：Auth.js 标配
- `character`：角色一级归属
- `category`：角色下的子分类，`characterId + slug` 在同一角色内唯一
- `sticker`：单表 + `status`(`approved`|`pending`|`rejected`)，含 `src` 原图、`previewSrc` 预览图、`submittedById` / `approvedById` / `approvedAt` / `rejectionReason`；`tags` 为 `text[]`（GIN 索引）；`hash` 配合 partial unique index 保证未拒绝行的去重

## 对象存储与图片域名

| `STORAGE_PROVIDER` | 存储凭证与区域 | 图片域名 |
| --- | --- | --- |
| `cos` | `STORAGE_BUCKET` 含 APPID 后缀，`STORAGE_REGION` 如 `ap-shanghai`，`STORAGE_ACCESS_KEY_ID` 和 `STORAGE_SECRET_ACCESS_KEY` 分别对应 SecretId、SecretKey | `NEXT_PUBLIC_STICKER_CDN_HOST`，例如已绑定 COS 源站的 EdgeOne 域名 |
| `bitiful` | `STORAGE_BUCKET`、`STORAGE_ACCESS_KEY_ID`、`STORAGE_SECRET_ACCESS_KEY`，使用华东 `cn-east-1` | `NEXT_PUBLIC_STICKER_CDN_HOST`，使用已绑定 S4 桶的图片加速域名 |

图片域名填写纯主机名。COS 或缤纷云可用 `STORAGE_KEY_PREFIX` 在共享桶中划分项目目录。设置为 `nyancy-sticker` 时，下列路径统一放在 `nyancy-sticker/` 下。

- 原图：`stickers/<角色id>/<分类slug>/<hash>.<ext>`
- 静态图预览：`previews/<角色id>/<分类slug>/<hash>-240.webp`
- GIF 预览：`previews/<角色id>/<分类slug>/<hash>-160.gif`
- 角色背景图：`characters/<角色id>/background-<hash>.webp`

生产上传链路会同时写入原图和预览图；历史数据在首次 seed 后必须运行 `pnpm db:backfill-previews`，否则画廊查询会显式报错提示缺少 `previewSrc`。

浏览器默认向应用请求 `/presign`，再直接 `PUT` 到临时对象，最后由 `/complete` 读取临时对象、生成预览并写库。上传表单也提供“服务器中转”模式。

如果同一张图片已经在当前存储桶中存在，上传前会按内容哈希、分类和扩展名导入已有最终对象，复用成功后直接写库。

直传要求存储桶 CORS 允许站点来源执行 `PUT`，并允许 `Content-Type` 和 `Cache-Control` 请求头。图片域名还需允许站点跨域 `GET` 以便复制图片。临时对象使用 `Cache-Control: no-store`，最终原图和预览使用长期 immutable 缓存。

### EdgeOne 图片加速

在 EdgeOne 中接入已备案的图片域名，设置 CNAME、HTTPS 证书和覆盖大陆的加速区域。COS 可选择同账号的对象存储源站并授权只读回源。配置图片目录遵循源站缓存头，临时上传目录 `tmp/uploads/` 仅供签名上传和后端处理。参见 [EdgeOne 对象存储源站配置](https://cloud.tencent.com/document/product/1552/122800) 和 [内容缓存规则](https://cloud.tencent.com/document/product/1552/87651)。

从旧桶迁移时，在项目子目录下保留三个图片目录的相对路径，校验对象内容、`Content-Type` 和缓存头。切换前暂停写入，等未完成的直传结束后同步增量。本项目通过 `0014_cos_media_urls` 一次性更新原图、预览和角色背景的数据库地址。应用直接使用库中的图片地址。COS 开启数据万象原图保护时，将 `STORAGE_COS_ORIGIN_PROTECTION` 设为 `true`，图片域名需把 `ci-process=originImage` 转发给 COS。

## 表情站 REST API

`/api/v1` 面向第三方应用、脚本和聊天机器人。服务端通过 `EXTERNAL_API_TOKEN` 配置访问令牌，客户端在每个 API 请求中发送 `Authorization: Bearer <token>`。启用投稿时，通过 `EXTERNAL_API_SUBMITTER_EMAIL` 指定已验证邮箱的站内账号。通过 API 提交的投稿记在该站内账号下。

| 请求 | 参数与结果 |
| --- | --- |
| `GET /api/v1/categories` | 返回公开角色的分类及其 ID |
| `GET /api/v1/stickers?q=猫&page=1` | 搜索已发布的公开表情，可用 `category` 筛选。每页 20 张，返回 `items`、`total`、`page` 和 `pageSize` |
| `POST /api/v1/stickers` | 使用 `multipart/form-data` 提交 `category`、`name`、`file` 和可选的逗号分隔 `tags`。成功返回 HTTP 201 和 `{ "id": "...", "status": "pending" }` |
| `POST /api/v1/stickers/presign` | 发送 JSON，包含 `category`、`fileName`、`contentType`、字节数 `size` 和文件 SHA-256 的前 16 位小写十六进制 `hash` |
| `POST /api/v1/stickers/complete` | 发送 JSON，包含签发的 `key`、与申请时一致的 `category`、`fileName`、`hash`，以及 `name`、可选的 `tags`。成功返回 HTTP 201 和待审贴纸 ID |

大图先调用 `presign`。在 5 分钟内向返回的 `uploadUrl` 发送 `PUT`，带上响应中 `headers` 指定的请求头和原始文件字节。Bearer Token 只发给表情站 API。上传成功后调用 `complete`，后端会核验签名、投稿账号和文件内容，生成预览并加入审核队列。

投稿支持 PNG、JPG、GIF、WebP，应用校验上限为 8 MB。部署到 Vercel 时，整个 multipart 请求还受 [Functions 请求体限制](https://vercel.com/docs/errors/function_payload_too_large)约束，默认 4.5 MB。精确重复会返回 HTTP 409，投稿仍在后台审核后发布。应用返回的失败响应包含 `error.code` 和 `error.message`。

## 查重与历史指纹

上传时用文件内容哈希识别精确重复。后台查重先比较原有视觉指纹，再用采样图像的局部颜色与像素差异过滤候选。动画会比较多帧，后台继续由人工确认差分和重复项。

先执行 `pnpm db:migrate`，再执行 `pnpm db:backfill-visual-hashes` 给历史图补算。补算会读取原图，完成一张后写入一张，可重新运行。后台会显示待补算数量，这些贴纸仍能按旧指纹比对。

## 维护脚本

```bash
pnpm rename:stickers -- /path/to/images
pnpm rename:stickers -- /path/to/images --recursive
pnpm rename:stickers -- /path/to/images --apply
```

`rename:stickers` 默认只输出 dry-run 计划；加 `--apply` 才会重命名。脚本会把图片缩小后通过 Vercel AI Gateway 多模态模型识别，并生成中文短文件名。默认模型由 `VERCEL_IMAGE_RENAME_MODEL` 控制。

## 部署

部署到 Vercel：

1. 在 Vercel 项目设置中配置所有 [.env.example](.env.example) 列出的环境变量
2. 生产环境直连对象存储时，将 `STORAGE_PROXY_URL` 留空。
3. `NEXTAUTH_URL` 设置为生产域名
4. 在 GitHub OAuth App 中追加生产 callback URL：`https://<domain>/api/auth/callback/github`
5. 发布前执行本次新增数据库迁移。`DATABASE_URL_UNPOOLED` 应指向目标环境的直连数据库。

## License

[MIT](LICENSE) © yokinanya
