# Mermaid 图表渲染

<cite>
**本文引用的文件**   
- [scripts/draft-work.md](file://scripts/draft-work.md)
- [README.md](file://README.md)
- [package.json](file://package.json)
- [.gitignore](file://.gitignore)
- [sql/002-works-meta.sql](file://sql/002-works-meta.sql)
- [sql/006-anon-read-all.sql](file://sql/006-anon-read-all.sql)
- [sql/007-storage-cover.sql](file://sql/007-storage-cover.sql)
- [src/api/storage.js](file://src/api/storage.js)
- [src/router/index.js](file://src/router/index.js)
</cite>

## 目录
1. [引言](#引言)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能与可靠性考虑](#性能与可靠性考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)
10. [附录：Mermaid 渲染说明](#附录mermaid-渲染说明)

## 引言
本仓库是一个基于 Vue 3、TailwindCSS 与 Supabase 的个人作品展示站点。其内容来源由「本地静态数据」和「Supabase 数据库」合并而成，并通过行级安全策略控制匿名用户、已登录用户与管理员的数据访问范围。

本次文档聚焦于「Mermaid 图表渲染」这一主题：一方面梳理项目中与 Mermaid 相关的技术栈与使用位置；另一方面把脚本 `scripts/draft-work.md` 中定义的草稿写入流程、字段契约、认证与存储权限模型，用 Mermaid 可视化呈现，帮助读者理解从封面上传到数据库落库的完整链路。

## 项目结构
仓库采用前端工程化结构：Vue 单页应用通过 Vite 构建，状态管理使用 Pinia，路由使用 Vue Router，后端能力来自 Supabase（Auth、Database、Storage）。脚本侧提供一份自包含的 AI 执行手册，用于在本地生成 Supabase 草稿并输出结构化结果。

```mermaid
graph TB
A["README.md<br/>项目概览与技术栈"] --> B["package.json<br/>依赖与脚本入口"]
A --> C[".gitignore<br/>忽略规则"]
A --> D["sql/*.sql<br/>数据库表、RLS、Storage 策略"]
A --> E["src/*<br/>Vue 前端代码"]
A --> F["scripts/draft-work.md<br/>AI 操作说明书"]
```

**图示来源**
- [README.md:12-25](file://README.md#L12-L25)
- [package.json:12-24](file://package.json#L12-L24)
- [.gitignore:1-31](file://.gitignore#L1-L31)
- [scripts/draft-work.md:1-48](file://scripts/draft-work.md#L1-L48)

**章节来源**
- [README.md:12-25](file://README.md#L12-L25)
- [package.json:12-24](file://package.json#L12-L24)
- [.gitignore:1-31](file://.gitignore#L1-L31)

## 核心组件
围绕 Mermaid 图表渲染与草稿写入，本项目涉及以下关键部分：

| 组件 | 职责 | 关联文件 |
|---|---|---|
| Mermaid 依赖 | 提供图表渲染能力 | [package.json](file://package.json) |
| 前端路由 | 定义 hash 路由与详情页路径 | [src/router/index.js](file://src/router/index.js) |
| Storage 封面封装 | 统一 bucket、MIME、体积限制、公开 URL 拼接 | [src/api/storage.js](file://src/api/storage.js) |
| 数据库表与 RLS | 定义 `works_meta` 列、默认值、RLS 策略 | [sql/002-works-meta.sql](file://sql/002-works-meta.sql) |
| 匿名读取策略 | 放开草稿详情链接可见性 | [sql/006-anon-read-all.sql](file://sql/006-anon-read-all.sql) |
| Storage 策略 | 建立 `works-covers` bucket 与 admin 写权限 | [sql/007-storage-cover.sql](file://sql/007-storage-cover.sql) |
| 草稿写入规范 | 定义 CLI 行为、字段映射、接口调用顺序、失败处理 | [scripts/draft-work.md](file://scripts/draft-work.md) |

**章节来源**
- [package.json:12-24](file://package.json#L12-L24)
- [src/router/index.js:1-48](file://src/router/index.js#L1-L48)
- [src/api/storage.js:1-100](file://src/api/storage.js#L1-L100)
- [sql/002-works-meta.sql:1-76](file://sql/002-works-meta.sql#L1-L76)
- [sql/006-anon-read-all.sql:1-33](file://sql/006-anon-read-all.sql#L1-L33)
- [sql/007-storage-cover.sql:1-87](file://sql/007-storage-cover.sql#L1-L87)
- [scripts/draft-work.md:1-48](file://scripts/draft-work.md#L1-L48)

## 架构总览
从 Mermaid 图表渲染视角看，项目可抽象为三层：

- **前端层**：Vue 页面通过路由进入作品列表与详情页，Markdown 与 Mermaid 图表在详情页渲染。
- **数据层**：Supabase 提供数据库与 Storage，`works_meta` 表承载作品元数据，`works-covers` bucket 承载封面图。
- **工具层**：`scripts/draft-work.md` 作为 AI 操作手册，描述如何凭本地素材生成草稿、上传封面、落库并输出结构化结果。

```mermaid
graph TB
subgraph "前端"
R["Vue Router<br/>hash 路由"]
W["Works.vue / WorkDetail.vue"]
M["Mermaid 渲染"]
end
subgraph "Supabase"
DB[("works_meta")]
ST["storage.objects<br/>bucket: works-covers"]
RL["RLS 策略"]
end
subgraph "工具"
S["scripts/draft-work.md<br/>草稿写入规范"]
end
W --> R
W --> M
W --> DB
W --> ST
S --> DB
S --> ST
RL --> DB
RL --> ST
```

**图示来源**
- [src/router/index.js:1-48](file://src/router/index.js#L1-L48)
- [sql/002-works-meta.sql:31-70](file://sql/002-works-meta.sql#L31-L70)
- [sql/007-storage-cover.sql:34-75](file://sql/007-storage-cover.sql#L34-L75)
- [scripts/draft-work.md:175-475](file://scripts/draft-work.md#L175-L475)

## 详细组件分析

### Mermaid 依赖与渲染定位
Mermaid 以 npm 依赖形式引入，版本位于 `dependencies` 中。它不是业务主流程的核心，而是 Markdown 渲染管线中的图表扩展：当正文包含 Mermaid 语法时，前端负责解析并渲染出图表。

```mermaid
flowchart TD
Start["开始"] --> CheckDep["检查 package.json 是否包含 mermaid"]
CheckDep --> Found{"找到 mermaid?"}
Found --> |是| Render["前端渲染 Mermaid 图表"]
Found --> |否| Warn["提示缺少依赖或构建未安装"]
Render --> End["结束"]
Warn --> End
```

**图示来源**
- [package.json:12-24](file://package.json#L12-L24)

**章节来源**
- [package.json:12-24](file://package.json#L12-L24)

### 草稿写入流程（AI 操作手册）
`scripts/draft-work.md` 定义了完整的草稿写入流程：配置 → 收集内容 → 本地校验 → 登录换 token → 验权 → 查重 → 上传封面 → 写库 → 回报结果。该流程强调零硬编码、严格字段类型、失败可诊断、成功信号唯一。

```mermaid
sequenceDiagram
participant AI as "AI 或开发者"
participant Script as "draft-work.md 流程"
participant Auth as "Supabase Auth"
participant RPC as "is_admin 校验"
participant Query as "works_meta 查询"
participant Store as "Storage 封面上传"
participant DB as "works_meta 写库"
AI->>Script : 提供标题、封面、正文、可选字段
Script->>Script : 参数与环境校验
Script->>Auth : 邮箱密码换 token
Auth-->>Script : access_token
Script->>RPC : 验证 is_admin()
RPC-->>Script : true/false
Script->>Query : 按 name/外链查重
Query-->>Script : 命中或未命中
Script->>Store : 上传封面到 works-covers
Store-->>Script : 公开 cover_url
Script->>DB : POST/PATCH works_meta
DB-->>Script : 返回 id 与完整行
Script-->>AI : 结构化 JSON 结果
```

**图示来源**
- [scripts/draft-work.md:478-567](file://scripts/draft-work.md#L478-L567)
- [scripts/draft-work.md:208-250](file://scripts/draft-work.md#L208-L250)
- [scripts/draft-work.md:252-317](file://scripts/draft-work.md#L252-L317)
- [scripts/draft-work.md:318-418](file://scripts/draft-work.md#L318-L418)

**章节来源**
- [scripts/draft-work.md:478-567](file://scripts/draft-work.md#L478-L567)

### 字段映射与校验逻辑
草稿写入对字段有严格约束：必填项、类型、空值语义、URL 格式、标签数组、排序权重、发布标记等。这些规则确保后台筛选、排序、统计与预览渲染一致。

```mermaid
flowchart TD
Input["输入字段"] --> Name["name<br/>非空、长度限制"]
Input --> Cover["cover_url<br/>本地文件存在、MIME 白名单、分档体积"]
Input --> MD["info_md<br/>UTF-8、非空、不写 info_html"]
Input --> Date["date<br/>YYYY-MM-DD、真实日期"]
Input --> Tags["tags<br/>逗号切分、去重、JSON 数组"]
Input --> Links["code/link/codepen/open<br/>http(s) 开头"]
Input --> Weight["sort_weight<br/>整数或 max+1"]
Input --> Publish["is_published<br/>草稿必须 false"]
Name --> Valid{"全部校验通过?"}
Cover --> Valid
MD --> Valid
Date --> Valid
Tags --> Valid
Links --> Valid
Weight --> Valid
Publish --> Valid
Valid --> |是| Submit["提交到接口"]
Valid --> |否| Error["返回 ok:false 与 step"]
```

**图示来源**
- [scripts/draft-work.md:102-172](file://scripts/draft-work.md#L102-L172)
- [scripts/draft-work.md:496-507](file://scripts/draft-work.md#L496-L507)

**章节来源**
- [scripts/draft-work.md:102-172](file://scripts/draft-work.md#L102-L172)
- [scripts/draft-work.md:496-507](file://scripts/draft-work.md#L496-L507)

### 认证与权限模型
草稿写入必须走管理员身份：先用邮箱密码换 token，再调用 `is_admin` 校验；数据库与 Storage 均通过 RLS 限制 admin 写权限。匿名 key 只能读，不能写。

```mermaid
flowchart TD
Anon["anon key"] --> ReadOnly["仅读 is_published=true<br/>或 anon read all"]
Authed["authenticated"] --> ReadAll["可读所有记录"]
Admin["admin"] --> Write["增删改查"]
Authed --> IsAdmin{"public.is_admin()"}
IsAdmin --> |true| Admin
IsAdmin --> |false| Deny["拒绝写操作"]
ReadOnly --> WorksList["/works 列表过滤 is_published=true"]
ReadAll --> Detail["/work/:id 详情"]
Write --> DBWrite["works_meta 写库"]
Write --> StoreWrite["works-covers 上传/删除"]
```

**图示来源**
- [sql/002-works-meta.sql:31-70](file://sql/002-works-meta.sql#L31-L70)
- [sql/006-anon-read-all.sql:25-33](file://sql/006-anon-read-all.sql#L25-L33)
- [sql/007-storage-cover.sql:48-75](file://sql/007-storage-cover.sql#L48-L75)

**章节来源**
- [sql/002-works-meta.sql:31-70](file://sql/002-works-meta.sql#L31-L70)
- [sql/006-anon-read-all.sql:25-33](file://sql/006-anon-read-all.sql#L25-L33)
- [sql/007-storage-cover.sql:48-75](file://sql/007-storage-cover.sql#L48-L75)

### Storage 封面上传与清理
封面上传遵循固定路径规则：`covers/{yyyyMM}/{时间戳}-{随机串}.{ext}`，公开 URL 通过 `/object/public/works-covers/<path>` 拼接。换封面时需清理旧文件，避免孤儿对象。

```mermaid
flowchart TD
File["本地封面文件"] --> Validate["MIME 白名单 + 体积分档"]
Validate --> BuildPath["buildPath: covers/年月/时间戳-随机.扩展名"]
BuildPath --> Upload["POST storage/v1/object/works-covers"]
Upload --> PublicURL["拼接公开 URL"]
PublicURL --> DBUpdate["回填 cover_url"]
DBUpdate --> Done["完成"]
OldCover["旧封面 URL"] --> ExtractPath["提取对象路径"]
ExtractPath --> Delete["DELETE storage/v1/object"]
Delete --> Cleanup["清理旧图"]
```

**图示来源**
- [src/api/storage.js:34-54](file://src/api/storage.js#L34-L54)
- [src/api/storage.js:62-83](file://src/api/storage.js#L62-L83)
- [src/api/storage.js:90-99](file://src/api/storage.js#L90-L99)
- [scripts/draft-work.md:318-375](file://scripts/draft-work.md#L318-L375)

**章节来源**
- [src/api/storage.js:34-54](file://src/api/storage.js#L34-L54)
- [src/api/storage.js:62-83](file://src/api/storage.js#L62-L83)
- [src/api/storage.js:90-99](file://src/api/storage.js#L90-L99)
- [scripts/draft-work.md:318-375](file://scripts/draft-work.md#L318-L375)

### 路由与详情链接
站点使用 hash 路由，详情页路径为 `/work/:id`。草稿成功后输出的详情链接应带 `#/work/<uuid>`，否则可能 404。

```mermaid
flowchart TD
Result["脚本返回 id"] --> Link["拼接 https://sunwenxu1997.github.io/#/work/<id>"]
Link --> Router["Vue Router 匹配 /work/:id"]
Router --> Detail["WorkDetail.vue 渲染详情"]
```

**图示来源**
- [src/router/index.js:36-41](file://src/router/index.js#L36-L41)
- [scripts/draft-work.md:550-567](file://scripts/draft-work.md#L550-L567)

**章节来源**
- [src/router/index.js:36-41](file://src/router/index.js#L36-L41)
- [scripts/draft-work.md:550-567](file://scripts/draft-work.md#L550-L567)

## 依赖关系分析
Mermaid 渲染本身只依赖前端包管理器安装的 `mermaid` 包；但草稿写入流程依赖 Supabase 的 Auth、Database、Storage 三个服务，以及 SQL 脚本定义的表结构与 RLS 策略。

```mermaid
graph LR
P["package.json<br/>mermaid 依赖"] --> FE["前端渲染"]
S["scripts/draft-work.md<br/>草稿流程"] --> A["Supabase Auth"]
S --> D["Supabase Database<br/>works_meta"]
S --> T["Supabase Storage<br/>works-covers"]
D --> R["RLS 策略"]
T --> R
```

**图示来源**
- [package.json:12-24](file://package.json#L12-L24)
- [scripts/draft-work.md:175-475](file://scripts/draft-work.md#L175-L475)
- [sql/002-works-meta.sql:31-70](file://sql/002-works-meta.sql#L31-L70)
- [sql/007-storage-cover.sql:48-75](file://sql/007-storage-cover.sql#L48-L75)

**章节来源**
- [package.json:12-24](file://package.json#L12-L24)
- [scripts/draft-work.md:175-475](file://scripts/draft-work.md#L175-L475)
- [sql/002-works-meta.sql:31-70](file://sql/002-works-meta.sql#L31-L70)
- [sql/007-storage-cover.sql:48-75](file://sql/007-storage-cover.sql#L48-L75)

## 性能与可靠性考虑
- **Mermaid 渲染**：属于前端渲染开销，通常较小；若正文含大量复杂图表，应考虑懒加载或分页渲染。
- **封面上传**：前端先做 MIME 与体积校验，减少无效请求；Storage 端仍有统一上限与 MIME 白名单作为最终防线。
- **Token 缓存**：草稿流程建议缓存 access_token，避免频繁登录；过期后自动刷新。
- **幂等性**：重复运行草稿脚本时应按名称查重，更新已有记录而非创建重复行。
- **回滚机制**：写库失败需删除已上传的封面，避免孤儿文件。

[本节为通用指导，不直接分析具体文件]

## 故障排查指南
常见错误与处理建议如下：

| 现象 | 可能原因 | 处理建议 |
|---|---|---|
| 登录失败 | 邮箱或密码错误 | 检查 `.env.local` 或 CONFIG 区凭据 |
| 验权失败 | 账号不是 admin | 使用 service_role 提权或更换 admin 账号 |
| 上传失败 | MIME 不匹配或体积超限 | 修正文件类型或压缩图片 |
| 写库失败 | 字段类型错误或遗漏必填 | 对照字段映射表逐项检查 |
| 详情链接 404 | 使用了普通路由而非 hash 路由 | 改为 `/#/work/<id>` |
| 草稿不可见 | 列表过滤 `is_published=true` | 确认草稿未误设为已发布 |
| 封面无法打开 | Storage 策略或路径错误 | 检查 bucket 策略与公开 URL 拼接 |

**章节来源**
- [scripts/draft-work.md:653-671](file://scripts/draft-work.md#L653-L671)
- [src/api/storage.js:62-83](file://src/api/storage.js#L62-L83)
- [src/router/index.js:36-41](file://src/router/index.js#L36-L41)

## 结论
本项目以 Mermaid 作为图表渲染能力之一，配合 Vue 前端与 Supabase 后端，形成「本地素材 → 草稿写入 → 封面上传 → 数据库落库 → 详情渲染」的完整闭环。`scripts/draft-work.md` 提供了严格的字段契约与流程规范，确保 AI 或开发者能可靠地生成草稿，同时保持前端渲染与后端权限模型的一致性。

[本节为总结性内容，不直接分析具体文件]

## 附录：Mermaid 渲染说明
Mermaid 在本项目中的角色是 Markdown 内容的可视化扩展。它不负责业务逻辑，也不参与 Supabase 交互；其价值在于让作者能在作品详情中以图表表达思路、流程、架构图或状态机。

```mermaid
stateDiagram-v2
[*] --> 未渲染
未渲染 --> 已渲染 : "检测到 Mermaid 语法"
已渲染 --> 未渲染 : "内容切换或卸载"
```

[此图为概念示意，不对应具体源码文件]