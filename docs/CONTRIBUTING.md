# 贡献、开发与维护指南

本文档面向素材贡献者、代码贡献者与站点维护者。环境变量、对象存储与生产部署说明见 [部署与配置指南](DEPLOYMENT.md)，外部接口文档见 [REST API 文档](API.md)。

## 贡献范围

可以通过站内投稿、Issue 或 Pull Request 贡献以下内容：

- 新增表情包素材
- 修正表情名称、标签与分类归属
- 新增或调整角色与二级分类
- 修正文档、样式或代码问题
- 改进搜索、筛选、投稿、审核、查重或后台管理体验

> 表情图片不再通过 PR 直接提交到仓库。请使用站内投稿流程，或在 Issue 中提供素材下载链接及必要说明。

## 贡献表情素材

### 方式一：站内投稿

使用 GitHub 或 CatNook Account 登录后访问 `/submit`：

1. 选择目标角色与二级分类（若缺少二级分类，可直接在投稿页新建）。
2. 拖入或选择图片，支持 `png`、`jpg`、`jpeg`、`gif`、`webp`，单图不超过 **8 MB**。
3. 文件名将自动作为默认表情名称（如 `紧张 2.gif` 入库为 `紧张 2`）。
4. 填写逗号分隔的短标签，便于搜索。
5. 点击「开始上传」，投稿进入后台审核队列。

上传前会自动按内容哈希查重，已发布或已在审核队列中的图片不会重复提交。

### 方式二：通过 Issue 提供素材

如果不方便站内投稿，可新建 GitHub Issue：

1. 将图片打包为 `zip`、`7z` 等压缩包，建议按角色与合集分目录：

```text
喵田弥夜/
└─ 2025/
   ├─ 紧张 2.gif
   └─ 晚安.png
```

2. 将压缩包上传至网盘。
3. 在 Issue 中附上网盘链接，并注明角色、合集、推荐标签、素材来源与授权情况。

## 代码与文档 PR 规范

提交 PR 前请确认：

- 不提交 `.env.local`、API Key、对象存储凭证或数据库连接串等敏感信息。
- 不提交表情图片素材到仓库。
- 文档中提及的命令、文件路径与环境变量均与当前代码库一致。
- 修改数据库结构时，同步更新 [drizzle/schema.ts](../drizzle/schema.ts) 并通过 `pnpm db:generate` 生成 SQL 迁移。
- 涉及 UI 改动时，尽量在 PR 描述中附上桌面端与移动端截图。

提交前运行检查：

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

## 本地开发

按 [部署与配置指南](DEPLOYMENT.md) 准备好 `.env.local` 后执行：

```bash
pnpm install
pnpm db:migrate
pnpm dev
```

项目的 `dev` 与 `build` 均使用 `--webpack` 模式以兼容 Serwist（PWA Service Worker）。

### 目录结构

```text
app/                Next.js App Router 页面与布局
├─ submit/          登录用户投稿页
├─ admin/           后台管理页（审核、表情、查重、分类、上传、公告、用户、API 令牌）
└─ api/             投稿、后台上传、批量下载、鉴权与 /api/v1 REST API
components/         前台图库、上传表单与通用 UI 组件
drizzle/            数据库 schema 与 SQL migrations
lib/                数据库、对象存储、图片处理、查重、鉴权与查询逻辑
scripts/            一次性维护与数据补算脚本
tests/              单元测试（node:test + tsx）
docs/               项目文档与历史归档（docs/archive/stickers.json）
public/             静态资源与 PWA 图标
```

### 关键模块

- **数据与认证**：[drizzle/schema.ts](../drizzle/schema.ts)、[auth.ts](../auth.ts)、[lib/auth-helpers.ts](../lib/auth-helpers.ts)、[lib/shared-account-adapter.ts](../lib/shared-account-adapter.ts)
- **存储与上传**：[lib/storage-config.ts](../lib/storage-config.ts)、[lib/r2.ts](../lib/r2.ts)（S3 兼容对象存储客户端）、[lib/keys.ts](../lib/keys.ts)、[lib/upload.ts](../lib/upload.ts)、[lib/sticker-record.ts](../lib/sticker-record.ts)、[lib/character-background.ts](../lib/character-background.ts)
- **查重与查询**：[lib/visual-hash.ts](../lib/visual-hash.ts)、[lib/visual-hash-v3.ts](../lib/visual-hash-v3.ts)、[lib/similarity-groups.ts](../lib/similarity-groups.ts)、[lib/queries/stickers.ts](../lib/queries/stickers.ts)、[lib/queries/admin-stickers.ts](../lib/queries/admin-stickers.ts)
- **外部 API**：[lib/external-api.ts](../lib/external-api.ts)、[lib/external-tokens.ts](../lib/external-tokens.ts)、[lib/external-uploads.ts](../lib/external-uploads.ts)、[lib/external-stickers.ts](../lib/external-stickers.ts)
- **上传与审核入口**：[components/batch-upload-form.tsx](../components/batch-upload-form.tsx)、[app/api/submit/route.ts](../app/api/submit/route.ts)、[app/api/admin/upload-one/route.ts](../app/api/admin/upload-one/route.ts)、[app/admin/submissions/actions.ts](../app/admin/submissions/actions.ts)
- **站点与 PWA 图标**：[app/layout.tsx](../app/layout.tsx)、[app/manifest.ts](../app/manifest.ts)、[app/icon.png](../app/icon.png)、[app/apple-icon.png](../app/apple-icon.png)、[public/icons](../public/icons)

### 数据模型概览

完整定义见 [drizzle/schema.ts](../drizzle/schema.ts)：

- `user` / `account` / `session` / `verificationToken`：Auth.js 认证表；`user` 扩展 `githubLogin`、`catnookLogin`、`role`（`user` / `editor` / `admin`）与 `createdAt`
- `character`：一级角色，含 `sortOrder`、`visibility`（`public` / `hidden` / `admin_only`）与 `backgroundImageUrl`
- `category`：角色下的二级分类，同一 `characterId` 下 `slug` 唯一
- `sticker`：表情主表，含 `status`（`approved` / `pending` / `rejected`）、`src` 原图、`previewSrc` 预览图、`hash`（非拒绝行部分唯一索引）、视觉指纹（`visualHash` / `visualHashV2` / `visualHashV3`）、`tags`（`text[]` + GIN 索引）以及站内投稿人或外部应用来源信息
- `sticker_similarity_decision`：后台查重的人工确认记录（如 `keep_both`）
- `site_notice`：站点顶部公告配置
- `external_app` / `external_token` / `external_upload`：REST API 外部应用、令牌摘要与预签名直传票据

## 上传与查重机制

### 批量上传链路

站内投稿（`/api/submit/*`）与后台直传（`/api/admin/upload-one/*`）共用同一套上传策略：

1. **复用已有对象**（`/import-existing`）：若相同内容哈希的图片已存在于当前存储桶的最终路径，服务端校验后直接复用并写库，跳过重复上传。
2. **预签名直传（默认）**：客户端先请求 `/presign` 获取临时 `PUT` 地址并直传至对象存储，再调用 `/complete` 由服务端校验文件、计算哈希与视觉指纹、生成预览图、写库并删除临时对象。
3. **服务器中转（手动切换）**：若网络无法直连对象存储，可在上传表单中手动切换为「服务器中转」，由应用服务器接收 multipart 请求后上传（不会自动静默降级）。

### 查重与视觉指纹

- **精确查重**：上传阶段通过文件内容 SHA-256 前 16 位哈希拦截完全相同的重复图。
- **相似图查重**：后台「查重」页（`/admin/duplicates`）先以视觉指纹召回候选，再结合采样图像的局部颜色与像素差异过滤（动图会比较多个关键帧），最终由管理员人工确认保留差分或删除重复项。

## 后台管理与维护

### 后台功能分布

| 路由 | 模块 | 权限要求 |
| --- | --- | --- |
| `/admin/submissions` | 投稿审核（支持按外部应用筛选、通过/拒绝） | `editor` / `admin` |
| `/admin/stickers` | 表情筛选、排序、编辑、批量改分类/标签/删除、全局标签重命名 | `editor` / `admin` |
| `/admin/duplicates` | 相似表情查重与差分确认 | `editor` / `admin` |
| `/admin/categories` | 角色（排序、可见性、背景图）与二级分类维护 | `editor`（分类）/ `admin`（新增角色） |
| `/admin/upload` | 管理员批量上传并直接发布 | `editor` / `admin` |
| `/admin/notice` | 站点公告维护 | `admin` |
| `/admin/users` | 用户角色管理（`user` / `editor` / `admin`） | `admin` |
| `/admin/api-tokens` | 外部应用与 `/api/v1` API 令牌签发与撤销 | `admin` |

> 图片文件在投稿时即写入对象存储，审核通过或拒绝仅更新数据库中的状态与审核字段。

### 维护脚本

1. **补算预览图**：

```bash
pnpm db:backfill-previews
```

为缺少 `previewSrc` 的历史贴纸生成并上传预览图（画廊查询要求所有已发布贴纸均具备 `previewSrc`）。

2. **补算视觉指纹**：

```bash
pnpm db:migrate
pnpm db:backfill-visual-hashes
```

读取原图逐张计算并写库，支持断点重跑；后台会显示待补算数量，未补算贴纸仍会按旧指纹参与比对。

3. **AI 批量重命名本地表情图**：

```bash
pnpm rename:stickers -- /path/to/images
pnpm rename:stickers -- /path/to/images --recursive
pnpm rename:stickers -- /path/to/images --apply
pnpm rename:stickers -- /path/to/images --model anthropic/claude-sonnet-4.6
```

默认仅输出 dry-run 改名计划，确认无误后附加 `--apply` 才会实际重命名。需要配置 `AI_GATEWAY_API_KEY`，默认模型可通过 `VERCEL_IMAGE_RENAME_MODEL` 或 `--model` 指定。
