# REST API 文档

`/api/v1` 面向第三方应用、脚本与聊天机器人，提供公开分类查询、已发布表情搜索与投稿入队能力。

## 认证与令牌管理

1. 超级管理员（`admin`）在后台「管理后台 → API 令牌」（`/admin/api-tokens`）创建外部应用，并为其签发带有效期的令牌。
2. 令牌权限可独立勾选：
   - **搜索与分类**（`canRead`）：允许调用 `GET /api/v1/categories` 与 `GET /api/v1/stickers`
   - **投稿**（`canSubmit`）：允许调用投稿与直传接口
3. 令牌明文仅在签发时展示一次，可随时单独撤销。
4. 客户端在每个请求中通过请求头携带令牌：

```http
Authorization: Bearer <token>
```

> **注意**：`Bearer Token` 仅发送给表情站 `/api/v1/*` 接口，切勿发送给对象存储直传地址（`uploadUrl`）。

审核队列（`/admin/submissions`）会按外部应用标注并支持按来源筛选投稿。

## 接口清单

| 方法与路径 | 所需权限 | 说明 |
| --- | --- | --- |
| `GET /api/v1/categories` | `canRead` | 获取公开角色下的全部分类及其 ID |
| `GET /api/v1/stickers` | `canRead` | 搜索已发布的公开表情 |
| `POST /api/v1/stickers` | `canSubmit` | 通过 `multipart/form-data` 直接提交待审投稿 |
| `POST /api/v1/stickers/presign` | `canSubmit` | 申请对象存储预签名直传地址（适用于大图） |
| `POST /api/v1/stickers/complete` | `canSubmit` | 完成预签名直传并加入审核队列 |

---

### 1. 查询公开分类

```http
GET /api/v1/categories
```

返回所有 `visibility = 'public'` 角色下的分类列表：

```json
{
  "items": [
    {
      "id": "cat-id",
      "name": "合集名称",
      "characterId": "char-id",
      "characterName": "角色名称"
    }
  ]
}
```

### 2. 搜索已发布表情

```http
GET /api/v1/stickers?q=猫&page=1&category=<可选分类ID>
```

查询参数：

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| `q` | 是 | 搜索关键词（非空字符串） |
| `page` | 否 | 页码，正整数，默认 `1`（每页固定 20 条） |
| `category` | 否 | 按分类 ID 筛选 |

响应示例：

```json
{
  "items": [],
  "total": 42,
  "page": 1,
  "pageSize": 20
}
```

### 3. 直接投稿（Multipart）

```http
POST /api/v1/stickers
Content-Type: multipart/form-data
```

表单字段：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `category` | 是 | 目标分类 ID（需属于公开角色） |
| `name` | 是 | 表情名称 |
| `file` | 是 | 图片文件（PNG / JPG / GIF / WebP） |
| `tags` | 否 | 逗号分隔的标签字符串 |

成功返回 HTTP `201`：

```json
{
  "id": "<sticker-hash-id>",
  "status": "pending"
}
```

### 4. 预签名直传投稿（推荐大图使用）

部署到 Vercel 时，multipart 请求体受 [Vercel Functions 请求体上限](https://vercel.com/docs/errors/function_payload_too_large) 限制（默认 4.5 MB）。超过该体积或需要更稳定上传时，使用三步直传流程：

#### 第一步：申请直传凭证

```http
POST /api/v1/stickers/presign
Content-Type: application/json
```

请求体：

```json
{
  "category": "<分类ID>",
  "fileName": "example.gif",
  "contentType": "image/gif",
  "size": 5242880,
  "hash": "<文件 SHA-256 前 16 位小写十六进制>"
}
```

响应示例：

```json
{
  "uploadId": "<uuid-v4>",
  "uploadUrl": "https://...",
  "headers": {
    "Content-Type": "image/gif",
    "Cache-Control": "no-store"
  }
}
```

#### 第二步：直传文件到对象存储

在 **5 分钟**内向 `uploadUrl` 发送 `PUT` 请求，携带响应中 `headers` 指定的全部请求头及原始文件字节流（不要附带 `Authorization` 头）。

#### 第三步：确认入队

使用**申请直传时的同一令牌**调用：

```http
POST /api/v1/stickers/complete
Content-Type: application/json
```

请求体：

```json
{
  "uploadId": "<第一步返回的 uploadId>",
  "name": "表情名称",
  "tags": "标签1,标签2"
}
```

- 后端校验令牌归属、文件大小、MIME 类型与 SHA-256 指纹，生成预览图后以 `pending` 状态进入审核队列，并清理临时对象。
- 首次完成入队返回 HTTP `201`；重复调用同一 `uploadId` 具有幂等性，返回 HTTP `200` 及当前投稿状态。

## 格式与限制

- **支持格式**：`png`、`jpg`、`jpeg`、`gif`、`webp`（文件名后缀与 `Content-Type` 需匹配）。
- **单图大小上限**：应用层校验上限为 **8 MB**；直接 multipart 提交额外受部署平台请求体限制（Vercel 默认 4.5 MB）。
- **去重策略**：文件内容精确重复（已发布或已在审核队列中）返回 HTTP `409`。
- **审核流程**：通过 API 提交的投稿均为 `pending` 状态，需在后台审核通过后才会公开展示。

## 错误响应格式

所有失败响应均返回统一 JSON 结构（且带有 `Cache-Control: private, no-store`）：

```json
{
  "error": {
    "code": "duplicate_sticker",
    "message": "这张图已经存在或已在审核队列里。"
  }
}
```

常见状态码与错误码：

| HTTP 状态码 | 常见 `error.code` | 说明 |
| --- | --- | --- |
| `400` | `invalid_query` / `invalid_json` / `invalid_form` / `missing_field` / `missing_file` / `invalid_size` / `invalid_hash` / `invalid_upload_id` / `hash_mismatch` / `invalid_image` | 参数缺失、格式不合法或图片校验失败 |
| `401` | `unauthorized` | 缺少有效的 Bearer Token、令牌已过期或已撤销 |
| `403` | `insufficient_scope` | 令牌缺少当前操作所需权限 |
| `404` | `upload_not_found` | 找不到该令牌对应的直传记录 |
| `409` | `duplicate_sticker` | 相同内容的表情已存在或已在审核队列中 |
| `410` | `upload_expired` | 临时直传已过期或临时对象不存在 |
| `413` | `file_too_large` / `too_large` | 文件超过 8 MB 限制 |
| `415` | `unsupported_image` | 不支持的图片格式或扩展名与类型不匹配 |
| `500` | `internal_error` | 服务端内部错误 |
