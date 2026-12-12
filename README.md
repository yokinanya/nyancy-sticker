# 猫猫冲表情站

基于 Next.js 16、Tailwind CSS v4、S3 兼容对象存储与 Neon Postgres 的表情包图库。访客可浏览、搜索和批量下载，登录用户可投稿，管理员审核后发布。

## 核心功能

- **多级浏览与检索**：按角色（一级）和合集（二级）浏览表情，支持按名称、标签、分类搜索及标签筛选
- **交互与下载**：支持原图预览、复制图片/链接、单张下载与批量打包下载
- **登录投稿**：通过 GitHub OAuth 或 CatNook Account OIDC 登录后在 `/submit` 投稿，进入审核队列
- **后台管理**：支持投稿审核、表情管理、相似图查重、分类与角色管理、批量直传发布、站点公告、用户角色与 API 令牌管理
- **上传优化**：支持预签名直传、服务器中转上传以及已有对象按哈希复用
- **REST API**：提供 `/api/v1` 接口供第三方应用、脚本和聊天机器人查询公开分类、搜索表情与提交投稿
- **维护脚本**：支持预览图补算、视觉指纹补算，以及基于 Vercel AI Gateway 的本地图片批量智能重命名
- **PWA 支持**：提供 Web App Manifest、多尺寸图标与 Service Worker

## 技术栈

- **框架**：Next.js 16（App Router，`--webpack` 模式以兼容 Serwist）、React 19、TypeScript
- **样式与组件**：Tailwind CSS v4、Radix Primitives、本地 `components/ui` 组件
- **数据库**：Neon Postgres + Drizzle ORM
- **认证**：Auth.js v5（GitHub OAuth、CatNook Account OIDC、JWT 会话）
- **存储与分发**：腾讯云 COS 或缤纷云 S4（AWS S3 SDK 直连）+ CDN 图片域名
- **PWA**：Serwist

## 快速开始

### 1. 配置环境变量

```bash
cp .env.example .env.local
```

最少需要配置数据库（`DATABASE_URL`、`DATABASE_URL_UNPOOLED`）、会话与登录（`AUTH_SECRET`、`AUTH_GITHUB_ID`、`AUTH_GITHUB_SECRET`、`ADMIN_EMAILS`）以及对象存储与图片域名（`STORAGE_PROVIDER`、`STORAGE_BUCKET`、`STORAGE_REGION`、`STORAGE_ACCESS_KEY_ID`、`STORAGE_SECRET_ACCESS_KEY`、`NEXT_PUBLIC_STICKER_CDN_HOST`）。

完整的环境变量、CatNook OIDC、对象存储与 EdgeOne 配置说明见 [部署与配置指南](docs/DEPLOYMENT.md)。

### 2. 安装依赖并启动

```bash
pnpm install
pnpm db:migrate
pnpm dev
```

### 3. 站点入口

| 路径 | 说明 | 权限要求 |
| --- | --- | --- |
| `/` | 前台画廊 | 公开 |
| `/submit` | 表情投稿 | 登录用户（`user` / `editor` / `admin`） |
| `/admin/submissions` | 投稿审核队列 | `editor` / `admin` |
| `/admin` | 后台管理（默认跳转至审核队列） | `editor` / `admin` |

## 常用命令

```bash
pnpm dev                        # 本地开发（webpack）
pnpm build                      # 生产构建（webpack）
pnpm start                      # 启动构建产物
pnpm lint                       # ESLint 检查
pnpm typecheck                  # TypeScript 类型检查
pnpm test                       # 运行单元测试
pnpm db:generate                # 根据 drizzle/schema.ts 生成 SQL 迁移
pnpm db:migrate                 # 执行数据库迁移
pnpm db:push                    # 直接同步 schema（本地快速迭代）
pnpm db:studio                  # 打开 Drizzle Studio
pnpm db:backfill-previews       # 为历史贴纸补算并上传预览图
pnpm db:backfill-visual-hashes  # 为历史贴纸补算视觉指纹
pnpm rename:stickers -- <目录>  # dry-run：用 Vercel AI Gateway 识别并生成改名计划
```

## 文档导航

- [部署与配置指南](docs/DEPLOYMENT.md)：环境变量、GitHub / CatNook 登录与角色权限、COS / 缤纷云存储与 EdgeOne 加速、Vercel 部署流程
- [REST API 文档](docs/API.md)：`/api/v1` 令牌管理、接口参数、预签名直传流程与错误码说明
- [贡献与开发指南](docs/CONTRIBUTING.md)：表情投稿与 Issue 贡献流程、代码规范、目录结构、数据模型、查重与后台维护指南

## License

[MIT](LICENSE) © yokinanya
