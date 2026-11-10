# AI 草稿工作工具

<cite>
**本文引用的文件**   
- [scripts/draft-work.md](file://scripts/draft-work.md)
- [sql/002-works-meta.sql](file://sql/002-works-meta.sql)
- [sql/007-storage-cover.sql](file://sql/007-storage-cover.sql)
- [src/api/works.js](file://src/api/works.js)
- [src/stores/works.js](file://src/stores/works.js)
- [src/views/admin/WorksEditor.vue](file://src/views/admin/WorksEditor.vue)
- [src/views/admin/WorksAdmin.vue](file://src/views/admin/WorksAdmin.vue)
- [package.json](file://package.json)
</cite>

## 目录
1. [引言](#引言)
2. [项目结构](#项目结构)
3. [核心组件](#核心组件)
4. [架构总览](#架构总览)
5. [详细组件分析](#详细组件分析)
6. [依赖关系分析](#依赖关系分析)
7. [性能与一致性考虑](#性能与一致性考虑)
8. [故障排查指南](#故障排查指南)
9. [结论](#结论)

## 引言
本仓库是一个基于 Vue 3、Supabase 的作品展示与管理站点，同时提供一份面向 AI 的「作品草稿写入规范」文档。该规范把封面上传、数据库草稿写入、权限校验、查重、排序权重分配等流程写成可直接执行的说明，目标是让 AI 在不读源码的情况下也能正确创建 `is_published=false` 的草稿，并输出可预览链接。

脚本定位是本地长期保存的操作手册：零 npm 依赖、只使用 Node 内置能力；通过邮箱密码换取 admin JWT，再调用 Supabase REST 与 Storage API；最终在末尾输出结构化结果，便于 AI 判断成功与否并拿到 id 与预览链接。

## 项目结构
从仓库根目录看，与「AI 草稿工作工具」直接相关的代码分布在三个层次：

- 操作规范层：`scripts/draft-work.md` 定义字段、接口、权限、步骤、失败处理与验收标准。
- 数据与权限层：`sql/002-works-meta.sql` 定义 `works_meta` 表、RLS 策略与索引；`sql/007-storage-cover.sql` 定义 `works-covers` bucket 与存储策略。
- 前端实现层：`src/api/works.js`、`src/stores/works.js`、`src/views/admin/WorksEditor.vue`、`src/views/admin/WorksAdmin.vue` 体现实际读写行为、排序规则、封面上传与发布开关。

```mermaid
graph TB
subgraph "操作规范"
DRAFT["scripts/draft-work.md<br/>AI 执行手册"]
end
subgraph "后端数据与权限"
META_SQL["sql/002-works-meta.sql<br/>works_meta 表 + RLS"]
COVER_SQL["sql/007-storage-cover.sql<br/>works-covers bucket + 策略"]
end
subgraph "前端实现"
WORKS_API["src/api/works.js<br/>CRUD / 排序 / 统计"]
WORKS_STORE["src/stores/works.js<br/>公开列表状态"]
EDITOR["src/views/admin/WorksEditor.vue<br/>编辑器 / 封面上传 / 发布开关"]
ADMIN["src/views/admin/WorksAdmin.vue<br/>后台入口 / 列表 / 统计"]
end
DRAFT --> META_SQL
DRAFT --> COVER_SQL
EDITOR --> WORKS_API
ADMIN --> EDITOR
ADMIN --> WORKS_API
WORKS_STORE --> WORKS_API
```

**图表来源**
- [scripts/draft-work.md:1-48](file://scripts/draft-work.md#L1-L48)
- [sql/002-works-meta.sql:1-76](file://sql/002-works-meta.sql#L1-L76)
- [sql/007-storage-cover.sql:1-87](file://sql/007-storage-cover.sql#L1-L87)
- [src/api/works.js:1-267](file://src/api/works.js#L1-L267)
- [src/stores/works.js:1-29](file://src/stores/works.js#L1-L29)
- [src/views/admin/WorksEditor.vue:1-585](file://src/views/admin/WorksEditor.vue#L1-L585)
- [src/views/admin/WorksAdmin.vue:1-263](file://src/views/admin/WorksAdmin.vue#L1-L263)

**章节来源**
- [scripts/draft-work.md:1-48](file://scripts/draft-work.md#L1-L48)
- [package.json:1-41](file://package.json#L1-L41)

## 核心组件
围绕「AI 草稿工作工具」，核心组件可以归纳为五类：

| 组件 | 职责 | 关键约束 |
|---|---|---|
| AI 草稿规范 | 规定凭据、字段、接口、步骤、失败处理、验收标准 | 不提交敏感信息；必须显式传 `is_published=false` |
| 数据库表 `works_meta` | 存储作品元数据、标签、排序权重、发布状态 | RLS 限制匿名只能读已发布；admin 才能写 |
| 存储 bucket `works-covers` | 存放封面图片，公开读取、admin 写入 | MIME 类型与大小受策略限制 |
| 前端 API 封装 | 查询、新增、更新、删除、排序、统计 | 默认排序含 `id ASC` 兜底；新建自动分配 `sort_weight` |
| 后台编辑器 | 封面上传、Markdown 正文、外链、标签、发布开关 | 保存后清理被替换的旧封面；复制详情链接 |

**章节来源**
- [scripts/draft-work.md:102-173](file://scripts/draft-work.md#L102-L173)
- [sql/002-works-meta.sql:7-70](file://sql/002-works-meta.sql#L7-L70)
- [sql/007-storage-cover.sql:34-75](file://sql/007-storage-cover.sql#L34-L75)
- [src/api/works.js:19-30](file://src/api/works.js#L19-L30)
- [src/views/admin/WorksEditor.vue:318-331](file://src/views/admin/WorksEditor.vue#L318-L331)

## 架构总览
从请求视角看，AI 草稿写入涉及认证、存储、数据库和前端渲染四条线：

```mermaid
sequenceDiagram
participant AI as "AI 或本地脚本"
participant Auth as "Supabase 认证接口"
participant Storage as "Supabase Storage<br/>works-covers"
participant DB as "Supabase REST<br/>works_meta"
participant Frontend as "前端详情页"
AI->>Auth : "用管理员邮箱密码换 access_token"
Auth-->>AI : "返回 token 与有效期"
AI->>Storage : "上传封面图带 Bearer token"
Storage-->>AI : "返回对象路径与公开地址"
AI->>DB : "插入 works_metais_published=false"
DB-->>AI : "返回 id 与完整记录"
AI->>Frontend : "构造 #/work/<id> 预览链接"
Frontend-->>DB : "按 id 查询单条作品"
DB-->>Frontend : "返回草稿记录"
```

**图表来源**
- [scripts/draft-work.md:208-236](file://scripts/draft-work.md#L208-L236)
- [scripts/draft-work.md:318-375](file://scripts/draft-work.md#L318-L375)
- [scripts/draft-work.md:377-402](file://scripts/draft-work.md#L377-L402)
- [src/api/works.js:169-195](file://src/api/works.js#L169-L195)

## 详细组件分析

### AI 草稿规范：字段、接口与执行步骤
`scripts/draft-work.md` 是整个工具的权威说明。它不是普通 README，而是给 AI 的「可执行手册」：所有表结构、接口地址、请求头、字段类型都作为最终结论给出，AI 不需要再去读 SQL 或源码。

重点包括：

- **凭据与缓存**：从 `.env.local` 读取 `SUPABASE_URL`、`ANON_KEY`、`ADMIN_EMAIL`、`ADMIN_PASSWORD`；token 缓存在同目录 `.draft-token.json`，有效期内复用。
- **权限模型**：匿名只能读已发布；admin 可读写 `works_meta` 与 `works-covers`。
- **字段规范**：`name`、`cover_url`、`info_md`、四个外链、`date`、`tags`、`sort_weight`、`is_published` 等列的必填性、默认值、JSON 传输格式。
- **接口约定**：登录、验权、三级查重、查词表、取最大权重、上传封面、新建草稿、更新已有记录、删除 Storage 对象、token 缓存读写。
- **执行步骤**：配置 → 收集内容 → 本地校验 → 取 token → 验权 → 查重/定权重/查词表 → 上传封面 → 写入数据库 → 回报结果。
- **内容提取规则**：日期优先级、标签优先读 md 中的标签小节、四个外链语义区分、标题提炼、正文原样保留。
- **禁止事项与失败对照表**：明确不能跳过 admin 校验、不能漏过滤条件、不能用空字符串代替 null、不能误写废弃字段等。
- **验收标准**：id 非空、能查到草稿、封面可打开、详情页可见、公开列表不可见。

```mermaid
flowchart TD
Start(["开始"]) --> Config["检查 .env.local 四项配置"]
Config --> Collect["收集标题、封面文件、Markdown 正文"]
Collect --> Validate["本地校验字段与格式"]
Validate --> Token["读取或登录获取 access_token"]
Token --> Verify["调用 is_admin 确认 admin 身份"]
Verify --> CheckDup["三级查重：精确名 / 模糊名 / 外链"]
CheckDup --> Weight["查询最大 sort_weight 并加一"]
Weight --> Upload["上传封面到 works-covers"]
Upload --> Insert["插入 works_metais_published=false"]
Insert --> Result["输出 id、封面、日期、标签、链接、预览链接"]
Result --> End(["结束"])
```

**图表来源**
- [scripts/draft-work.md:478-567](file://scripts/draft-work.md#L478-L567)

**章节来源**
- [scripts/draft-work.md:12-31](file://scripts/draft-work.md#L12-L31)
- [scripts/draft-work.md:51-99](file://scripts/draft-work.md#L51-L99)
- [scripts/draft-work.md:102-173](file://scripts/draft-work.md#L102-L173)
- [scripts/draft-work.md:175-475](file://scripts/draft-work.md#L175-L475)
- [scripts/draft-work.md:478-685](file://scripts/draft-work.md#L478-L685)

### 数据库表 `works_meta` 与行级安全
`sql/002-works-meta.sql` 定义了作品的运营态数据模型，并把安全边界交给 Postgres 的 RLS：

- 主键 `id` 使用 `gen_random_uuid()`。
- `slug` 最初设计为唯一路由标识，但后续迁移中已被删除；当前写入必须避免传 `slug`。
- `is_published` 默认 `true`，因此 AI 创建草稿时必须显式传 `false`。
- `tags` 是 Postgres 数组，但 JSON 传输时仍使用 JSON 数组。
- RLS 策略：
  - 匿名用户只能 `select` 已发布记录。
  - 已登录用户可读取全部记录。
  - 增删改需要 `public.is_admin()` 为真。
- 索引优化：按 `sort_weight DESC, date DESC NULLS LAST, created_at DESC` 排序查询。

```mermaid
erDiagram
WORKS_META {
uuid id PK
text name
text cover_url
text info_md
text code_url
text link_url
text codepen_url
text open_url
date date
int sort_weight
boolean is_published
text[] tags
timestamptz created_at
timestamptz updated_at
}
```

**图表来源**
- [sql/002-works-meta.sql:7-23](file://sql/002-works-meta.sql#L7-L23)

**章节来源**
- [sql/002-works-meta.sql:1-76](file://sql/002-works-meta.sql#L1-L76)

### 存储 bucket `works-covers` 与封面策略
`sql/007-storage-cover.sql` 建立 `works-covers` bucket，使封面以 Supabase Storage 对象形式管理，而不是纯外链：

- bucket 设为公开，前台 `<img>` 可免签名加载。
- 允许 MIME 类型为 `image/jpeg`、`image/png`、`image/webp`、`image/gif`。
- 统一文件大小上限为 10MB；JPG/PNG/WebP 的 2MB 限制在前端做额外控制。
- 读取策略对匿名和已登录开放。
- 写入、更新、删除策略仅对 authenticated 且 `public.is_admin()` 开放。

```mermaid
flowchart TD
File["本地封面文件"] --> Upload["POST /storage/v1/object/works-covers/<path>"]
Upload --> Policy{"authenticated 且 is_admin() ?"}
Policy --> |否| Deny["拒绝写入"]
Policy --> |是| Store["存入 bucket"]
Store --> Public["公开直链可访问"]
```

**图表来源**
- [sql/007-storage-cover.sql:34-75](file://sql/007-storage-cover.sql#L34-L75)

**章节来源**
- [sql/007-storage-cover.sql:1-87](file://sql/007-storage-cover.sql#L1-L87)

### 前端 API 封装：排序、分页、新增与删除
`src/api/works.js` 是前端与 Supabase 之间的桥梁，也体现了 AI 规范中「排序权重」和「字段语义」的实际实现：

- 默认排序：`sort_weight DESC → date DESC → created_at DESC → id ASC`。最后一列 `id ASC` 用于解决种子数据中并列行的不确定顺序。
- 公开列表：`fetchPublishedWorks` 强制 `is_published=true`。
- 后台列表：`fetchAllWorks` 和 `fetchWorksPage` 支持搜索、标签、字段存在性筛选、发布状态筛选。
- 新增逻辑：无 `id` 时自动取 `max(sort_weight)+1`，避免首次拖拽触发全量重排。
- 删除逻辑：先删数据库记录，再尝试删除对应封面文件；文件清理失败只告警，不影响删除结果。

```mermaid
classDiagram
class WorksAPI {
+fetchPublishedWorks()
+fetchAllWorks()
+fetchWorksPage(params)
+fetchWorkById(id)
+fetchWorkDetail(key)
+upsertWork(record)
+bulkUpdateSortWeights(records)
+deleteWork(id)
}
class SortRule {
+sort_weight DESC
+date DESC NULLS LAST
+created_at DESC
+id ASC
}
WorksAPI --> SortRule : "应用默认排序"
```

**图表来源**
- [src/api/works.js:19-30](file://src/api/works.js#L19-L30)
- [src/api/works.js:45-67](file://src/api/works.js#L45-L67)
- [src/api/works.js:115-140](file://src/api/works.js#L115-L140)
- [src/api/works.js:203-232](file://src/api/works.js#L203-L232)
- [src/api/works.js:256-266](file://src/api/works.js#L256-L266)

**章节来源**
- [src/api/works.js:1-267](file://src/api/works.js#L1-L267)

### 前端状态与公开列表
`src/stores/works.js` 负责公开作品列表的状态管理：

- 根据 `settings.useLocalWorks` 切换本地静态数据或 Supabase。
- 初始化时加载已发布作品，失败时记录错误并清空列表。
- 暴露 `works`、`loading`、`error`、`init`，供页面组件使用。

```mermaid
stateDiagram-v2
[*] --> Idle
Idle --> Loading : "init()"
Loading --> Loaded : "成功"
Loading --> Error : "异常"
Loaded --> Idle : "重新加载"
Error --> Idle : "重试或刷新"
```

**图表来源**
- [src/stores/works.js:7-28](file://src/stores/works.js#L7-L28)

**章节来源**
- [src/stores/works.js:1-29](file://src/stores/works.js#L1-L29)

### 后台编辑器：封面上传、正文、标签与发布开关
`src/views/admin/WorksEditor.vue` 是人工编辑作品的界面，也是理解「AI 草稿工具」如何落库的重要对照：

- 表单包含 `name`、`cover_url`、`info_md`、四个外链、`date`、`sort_weight`、`is_published`、`tags`。
- 封面支持点击选择、拖拽上传，上传成功后回填 URL，并提供复制链接。
- Markdown 正文支持实时预览。
- 元信息弹窗集中编辑日期、外链、标签和发布开关。
- 保存成功后清理本次被替换掉的旧封面文件，避免孤儿图。
- 新建成功后复制 `/#/work/<id>` 详情链接，方便分享。

```mermaid
sequenceDiagram
participant User as "管理员"
participant Editor as "WorksEditor.vue"
participant Storage as "uploadCover"
participant API as "upsertWork"
User->>Editor : "选择封面文件"
Editor->>Storage : "上传封面"
Storage-->>Editor : "返回公开封面 URL"
User->>Editor : "填写标题、正文、外链、标签"
User->>Editor : "点击发布或存草稿"
Editor->>API : "提交 works_meta 记录"
API-->>Editor : "返回保存后的记录"
Editor->>Editor : "清理旧封面、复制详情链接"
```

**图表来源**
- [src/views/admin/WorksEditor.vue:365-421](file://src/views/admin/WorksEditor.vue#L365-L421)
- [src/views/admin/WorksEditor.vue:516-566](file://src/views/admin/WorksEditor.vue#L516-L566)

**章节来源**
- [src/views/admin/WorksEditor.vue:1-585](file://src/views/admin/WorksEditor.vue#L1-L585)

### 后台入口：编辑、列表、统计与退出
`src/views/admin/WorksAdmin.vue` 是后台入口，聚合编辑器与列表：

- 顶部导航切换「编辑」和「列表」。
- 侧边抽屉显示头像、用户名、统计卡片、退出登录。
- 统计来自 `fetchWorksStats`，包括总数、已发布、有封面、已配置链接数。
- 列表页支持编辑、新建、切换发布状态、删除。
- 切换 tab 时保存滚动位置，提升体验。

```mermaid
graph LR
Admin["WorksAdmin.vue"] --> Editor["WorksEditor.vue"]
Admin --> List["WorksList.vue"]
Admin --> Stats["fetchWorksStats"]
Admin --> Auth["authStore.signOut()"]
```

**图表来源**
- [src/views/admin/WorksAdmin.vue:1-113](file://src/views/admin/WorksAdmin.vue#L1-L113)
- [src/views/admin/WorksAdmin.vue:179-247](file://src/views/admin/WorksAdmin.vue#L179-L247)

**章节来源**
- [src/views/admin/WorksAdmin.vue:1-263](file://src/views/admin/WorksAdmin.vue#L1-L263)

## 依赖关系分析
从依赖角度看，AI 草稿工具并不依赖前端构建产物，但它与前端实现高度一致，因为两者共同遵守同一套数据契约：

```mermaid
graph TB
Draft["scripts/draft-work.md"] --> Meta["sql/002-works-meta.sql"]
Draft --> Cover["sql/007-storage-cover.sql"]
Editor["src/views/admin/WorksEditor.vue"] --> API["src/api/works.js"]
Store["src/stores/works.js"] --> API
Admin["src/views/admin/WorksAdmin.vue"] --> Editor
Admin --> API
```

**图表来源**
- [scripts/draft-work.md:1-48](file://scripts/draft-work.md#L1-L48)
- [sql/002-works-meta.sql:1-76](file://sql/002-works-meta.sql#L1-L76)
- [sql/007-storage-cover.sql:1-87](file://sql/007-storage-cover.sql#L1-L87)
- [src/views/admin/WorksEditor.vue:1-585](file://src/views/admin/WorksEditor.vue#L1-L585)
- [src/api/works.js:1-267](file://src/api/works.js#L1-L267)
- [src/stores/works.js:1-29](file://src/stores/works.js#L1-L29)
- [src/views/admin/WorksAdmin.vue:1-263](file://src/views/admin/WorksAdmin.vue#L1-L263)

**章节来源**
- [package.json:12-23](file://package.json#L12-L23)
- [package.json:37-39](file://package.json#L37-L39)

## 性能与一致性考虑
结合仓库实现，AI 草稿工具需要注意以下性能和一致性要点：

1. **排序稳定性**  
   前端默认排序最后追加 `id ASC`，避免相同 `sort_weight`、`date`、`created_at` 时出现不稳定顺序。AI 新建时应计算 `max(sort_weight)+1`，不要留 0。

2. **默认发布风险**  
   `is_published` 默认 `true`，AI 若忘记显式传 `false`，草稿会直接进入公开列表。这是最危险的一致性错误。

3. **空值语义**  
   空外链、空封面、空日期应传 `null`，不能传空字符串。后台筛选器用 `IS NULL` 判断字段是否已配置。

4. **标签数组传输**  
   `tags` 是 Postgres 数组，但 JSON 传输必须是 JSON 数组，不能传 PG 数组字面量或逗号分隔字符串。

5. **封面孤儿文件**  
   如果封面上传成功但数据库写入失败，应按规范清理已上传的封面，避免留下无法关联的记录。

6. **公开列表过滤**  
   公开列表强制 `is_published=true`，因此草稿不应出现在 `/#/works`。验收时必须验证这一点。

7. **Node 版本要求**  
   `package.json` 声明 Node 引擎 `>=16.0.0`；AI 规范中提到 Node 22 内置 fetch，实际运行环境需满足最低版本要求。

**章节来源**
- [src/api/works.js:19-30](file://src/api/works.js#L19-L30)
- [src/api/works.js:215-224](file://src/api/works.js#L215-L224)
- [sql/002-works-meta.sql:19-20](file://sql/002-works-meta.sql#L19-L20)
- [scripts/draft-work.md:125-173](file://scripts/draft-work.md#L125-L173)
- [scripts/draft-work.md:674-685](file://scripts/draft-work.md#L674-L685)
- [package.json:37-39](file://package.json#L37-L39)

## 故障排查指南
根据规范与实现，常见故障可按位置分类：

| 现象 | 可能原因 | 建议处理 |
|---|---|---|
| 登录返回 `invalid_grant` | 邮箱或密码错误 | 核对 `.env.local`，不要连续重试 |
| 登录返回 `email_not_confirmed` | 账号未验证邮箱 | 让用户去 Supabase Auth 确认邮箱 |
| `is_admin` 返回 false | 当前账号不是 admin | 停止后续步骤，告知需要提权 |
| 任意写操作返回 `401 JWT expired` | token 过期 | 删除缓存后重新登录一次并重试 |
| 写库返回 `new row violates row-level security policy` | 不是 admin 或 RLS 策略缺失 | 回到 admin 校验步骤 |
| 上传返回 `The resource already exists` | 对象路径冲突 | 更换随机后缀后重传 |
| 上传返回 `invalid mime type` | `Content-Type` 与真实格式不符 | 按图片格式修正 MIME |
| 公开列表能看到草稿 | `is_published` 未显式传 `false` | 检查写入 payload |
| 详情页 404 | 使用了 `/work/<id>` 而非 hash 路由 | 改为 `/#/work/<id>` |
| 删除失败但提示成功 | 封面删除失败但数据库删除成功 | 检查 Storage 权限与 bucket 策略 |

**章节来源**
- [scripts/draft-work.md:653-671](file://scripts/draft-work.md#L653-L671)
- [sql/002-works-meta.sql:31-64](file://sql/002-works-meta.sql#L31-L64)
- [sql/007-storage-cover.sql:48-75](file://sql/007-storage-cover.sql#L48-L75)
- [src/views/admin/WorksEditor.vue:547-558](file://src/views/admin/WorksEditor.vue#L547-L558)

## 结论
「AI 草稿工作工具」的核心不是某个独立脚本，而是一套围绕 `works_meta` 与 `works-covers` 的数据契约：AI 通过管理员凭证换取 token，上传封面，写入未发布的草稿，并输出结构化结果与预览链接；前端则通过相同的字段、排序规则和 RLS 策略，保证公开列表只显示已发布作品。

对于维护者来说，最重要的三条原则是：

1. **草稿必须显式 `is_published=false`**，否则会变成线上内容。
2. **封面与正文分离**：封面走 Storage，正文走 `info_md`，废弃字段不再写入。
3. **排序权重必须递增**，避免批量拖拽排序时触发全量重排。

只要遵循 `scripts/draft-work.md` 的字段规范、接口约定和执行步骤，并结合 `sql/002-works-meta.sql`、`sql/007-storage-cover.sql` 与前端实现保持一致，AI 就能稳定产出可预览、可管理、可发布的作品草稿。