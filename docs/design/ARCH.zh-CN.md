# AirwayAdmin 系统架构

## 1. 架构目标

系统采用前后端分离、模块化单体架构，在保持部署简单的同时，为动态资源和插件预留稳定扩展点。架构优先保证：

- 认证、授权和审计不能被业务模块绕过；
- 动态能力受元数据白名单约束，不能直接拼接用户输入为 SQL；
- 核心模块内聚，未来有明确压力时再拆分服务；
- 插件依赖公开契约，而不是核心内部实现。

## 2. 当前状态

| 区域 | 当前代码 | 与目标的差距 |
| --- | --- | --- |
| 前端 | Vue 3、TypeScript、Vite、Pinia、Vue Router 初始模板 | 尚无布局、页面、API 客户端、鉴权和 Shadcn-vue 组件 |
| 后端 | Airway/Gin 应用骨架，含 repository、SQL builder、存储、WebSocket 和 CLI 能力 | 尚无管理后台领域模块、迁移、认证/RBAC、动态资源和插件 SDK |
| 数据库 | Airway 支持 PostgreSQL、SQLite、MySQL DSN | 尚无 AirwayAdmin 业务表结构 |
| 文档 | 项目简介 | 本文给出目标架构，实际完成度仍以代码和测试为准 |

当前后端目录的 Go module 名称仍为 `github.com/daqing/airway`，代码也包含框架自身实现。进入业务开发前，应决定是继续内嵌框架源码，还是让 Admin 应用依赖独立版本的 Airway；建议后者，以隔离框架与产品的发布周期。

## 3. 系统上下文

```mermaid
flowchart LR
    Admin[管理员浏览器] --> Proxy[反向代理 / TLS]
    Dev[插件开发者] --> Plugin[可信插件包]
    Proxy --> Web[Vue 单页应用]
    Proxy --> API[AirwayAdmin API]
    API --> DB[(PostgreSQL / SQLite)]
    API --> Redis[(Redis，可选但生产推荐)]
    API --> Store[(对象存储 / 本地存储)]
    Plugin --> API
```

推荐生产环境由同一站点提供前端和 `/api`，减少跨域及 Cookie 安全配置。Redis 用于共享会话、限流和缓存失效；单实例开发环境可以使用数据库会话和进程内缓存。

## 4. 总体分层

```mermaid
flowchart TB
    UI[Vue 页面与组件] --> Client[API Client]
    Client --> HTTP[路由 / 参数绑定 / 响应适配]
    HTTP --> Security[认证 / 授权 / CSRF / 限流]
    Security --> App[应用服务 / 用例编排]
    App --> Domain[领域规则]
    App --> Ports[Repository / Session / Audit / Plugin Ports]
    Ports --> Infra[Airway Repo / SQL / Redis / Storage]
    Infra --> Data[(数据库与外部存储)]
```

依赖方向从外层指向应用和领域契约。HTTP handler 只处理协议适配；事务边界、权限语义和业务不变量位于应用服务或领域层；repository 不承担授权决策。

## 5. 后端架构

### 5.1 建议目录

```text
backend/
  app/
    api/v1/                 # HTTP handler 与路由
    middleware/             # request-id、认证、授权、CSRF、审计
    modules/
      identity/             # 管理员、密码、会话
      rbac/                 # 角色、权限、授权计算
      resources/            # 资源元数据与动态 CRUD
      plugins/              # 插件注册、生命周期与兼容检查
      audit/                # 审计事件
    platform/               # 配置、事务、缓存、时钟等适配
  db/migrate/               # 核心数据库迁移
  plugins/                  # 内置或本地可信插件
  config/                   # 路由与应用组装
```

各模块内部可按 `domain`、`service`、`repository` 拆分，但不必在代码量很小时制造空目录。模块间通过应用接口或事件交互，不直接访问对方的数据表。

### 5.2 请求管线

请求按以下顺序处理：

1. Recovery、安全响应头、请求标识与结构化访问日志；
2. 明确来源的 CORS（仅跨域部署需要）；
3. 会话认证与管理员状态校验；
4. CSRF 校验（Cookie 认证的状态变更请求）；
5. 路由或资源动作对应的权限检查；
6. 输入校验、应用服务和数据库事务；
7. 审计结果与统一响应。

公共健康检查和登录接口显式标记为匿名访问，其余路由默认要求认证。现有 `AllowAllOrigins: true` 与 `AllowCredentials: true` 的组合不得用于生产配置；允许方法也需要覆盖实际 REST 动词并使用来源白名单。

### 5.3 API 规范

- 基础路径：`/api/v1`；
- 资源使用复数名词，动作优先通过 HTTP 语义表达；
- 成功使用对应的 2xx 状态码，参数错误 400、未认证 401、无权限 403、不存在 404、并发冲突 409、校验失败 422、限流 429；
- 响应体统一为 `{ "data": ..., "meta": ..., "error": null }`；
- 错误体包含稳定的 `code`、可读 `message`、可选 `details` 和 `request_id`；
- 列表元信息包含 `page`、`page_size`、`total`；
- OpenAPI 文档由已注册路由和 DTO 维护，并在 CI 校验破坏性变化。

建议的核心端点：

| 模块 | 端点示例 |
| --- | --- |
| 会话 | `POST /sessions`、`DELETE /session`、`GET /session` |
| 管理员 | `/admins`、`/admins/:id/roles`、`/admins/:id/sessions` |
| RBAC | `/roles`、`/permissions` |
| 资源定义 | `/resource-definitions`、`/resource-definitions/:id/publish` |
| 动态记录 | `/resources/:resource/records`、`/resources/:resource/records/:id` |
| 插件 | `/plugins`、`/plugins/:name/enable` |
| 审计 | `/audit-logs` |

### 5.4 认证与会话

密码使用 bcrypt（后续可迁移 Argon2id），会话标识使用密码学安全随机值。数据库或 Redis 只保存会话令牌的哈希，并包含管理员、过期时间、最近活动时间和撤销时间。

服务端 Cookie 建议：`HttpOnly`、生产环境 `Secure`、`SameSite=Lax`、受限的 `Path`。状态变更请求使用 CSRF token；登录接口按 IP 与账号双维度限流。重置密码、禁用账号和敏感角色变更会递增管理员 `auth_version` 或撤销会话。

### 5.5 授权设计

路由注册时绑定权限编码，动态资源将 HTTP 动作映射为 `resources.<code>:<action>`。授权服务根据管理员角色计算权限集合：

```text
admin -> admin_roles -> roles -> role_permissions -> permissions
```

权限查询可以短期缓存，但缓存键必须包含授权版本；角色分配或角色权限变更在同一事务中递增相关版本，并发布缓存失效消息。所有写接口在执行时再次检查当前授权，不能只依赖前端或登录时的权限快照。

### 5.6 动态资源引擎

动态资源引擎由五部分组成：

1. Registry：加载已发布的资源定义版本；
2. Validator：验证字段、类型、约束和查询参数；
3. Query planner：把白名单字段和过滤操作转换为 Airway SQL builder 表达式；
4. CRUD service：执行事务、乐观锁、软删除和审计；
5. Schema presenter：向前端提供表格、筛选器和表单 schema。

资源定义发布为不可变版本。运行时缓存使用 `(resource_code, version)` 作为键，发布后原子切换 active version。数据库标识符绝不从请求直接传入；字段类型到数据库类型、UI 控件及允许操作符的映射由核心注册表控制。

首期过滤操作符只开放 `eq`、`neq`、`in`、`contains`、`gt/gte/lt/lte` 等有限集合，并根据字段类型收窄。关联查询、聚合、任意 SQL 表达式和跨资源事务留给手写 API 或插件。

### 5.7 插件架构

插件清单建议包含：

```yaml
name: example-plugin
version: 1.0.0
core: ">=0.1.0 <0.2.0"
entry: exampleplugin.Register
permissions: []
dependencies: []
migrations: []
```

核心公开 `PluginContext`，只提供受控的路由注册、权限注册、资源注册、菜单贡献、迁移和生命周期钩子。插件路由必须挂载到 `/api/v1/plugins/:name` 并经过统一安全中间件。

Go 原生 `plugin` 机制存在平台、编译器和依赖版本耦合，首期建议采用“源码/模块依赖 + 启动时静态注册”。若未来需要不重启安装或不可信第三方插件，应单独评估进程外 RPC/WASM 隔离，不能直接在主进程执行上传代码。

## 6. 数据架构

### 6.1 核心表

| 表 | 关键字段 | 说明 |
| --- | --- | --- |
| `admins` | id, login, email, password_digest, status, auth_version, timestamps | 管理员身份 |
| `sessions` | id, admin_id, token_digest, expires_at, revoked_at, last_seen_at | 可撤销会话 |
| `roles` | id, code, name, system, version | 角色 |
| `permissions` | id, code, name, source | 稳定权限定义 |
| `admin_roles` | admin_id, role_id | 管理员与角色多对多 |
| `role_permissions` | role_id, permission_id | 角色与权限多对多 |
| `resource_definitions` | id, code, name, active_version, status | 资源身份和当前版本 |
| `resource_versions` | id, resource_id, version, schema_json, checksum, published_at | 不可变资源 schema |
| `plugins` | name, version, status, manifest_json, installed_at | 插件登记状态 |
| `audit_logs` | id, actor_id, action, target_type, target_id, diff_json, result, request_id, created_at | 只追加审计日志 |

所有表使用统一 ID 策略和 UTC 时间存储；唯一编码使用数据库唯一索引。外键和删除策略必须显式定义。`audit_logs.actor_id` 在账号停用后仍保留引用或主体快照。

### 6.2 事务与并发

- 管理员角色分配、角色权限更新、资源发布均在事务内完成；
- 可编辑实体包含 `version` 或 `updated_at`，更新时进行 compare-and-swap，冲突返回 409；
- 审计日志与关键业务写入优先同事务保存；若未来异步化，使用 transactional outbox；
- 动态资源 DDL 与元数据发布分两阶段：迁移成功后才切换 active version。

## 7. 前端架构

### 7.1 建议目录

```text
frontend/src/
  app/                    # 启动、路由、全局 provider
  layouts/                # 登录与后台布局
  modules/
    auth/
    admins/
    rbac/
    resources/
    plugins/
    audit/
  components/ui/          # Shadcn-vue 基础组件
  components/shared/      # 业务无关组合组件
  lib/api/                # fetch client、错误和 DTO
  stores/                 # 会话和少量跨页面状态
  types/
```

按业务模块组织页面、路由、API 和测试。服务端数据不重复长期保存在 Pinia；Pinia 只保存会话、界面偏好等真正的客户端全局状态。若引入查询缓存库，应统一处理失效和请求竞态。

### 7.2 路由与权限

- 应用启动时调用 `GET /api/v1/session` 恢复会话；
- 路由 `meta.permission` 控制导航和无权限页；
- 菜单来自核心配置、已发布资源和插件贡献的合并结果；
- 前端权限控制不是安全边界，API 仍逐请求授权；
- 401 清理本地会话并跳转登录，403 展示无权限，409 提示刷新，422 映射到表单字段。

### 7.3 动态页面渲染

前端获取资源 schema 后，将受支持的字段类型映射到受控组件注册表，不执行服务端下发的 JavaScript、模板字符串或任意组件路径。动态表单统一负责校验、错误展示、脏数据提醒和无障碍标签。

## 8. 配置与部署

配置按环境变量注入并在启动时校验，至少包括数据库 DSN、会话密钥、允许来源、Redis、存储和日志级别。`.env` 仅用于本地开发，不能提交真实凭据。

生产建议：

- 前端构建为静态资源，由反向代理或 Go 服务提供；
- API 进程无状态，可水平扩展；
- PostgreSQL 持久化业务数据，Redis 保存共享短期状态；
- 数据库迁移作为发布前独立步骤，应用启动不隐式执行破坏性迁移；
- 提供 `/health/live` 和 `/health/ready`，后者检查关键依赖但设置短超时。

## 9. 测试策略

| 层级 | 重点 |
| --- | --- |
| 单元测试 | 密码、权限计算、资源 schema 校验、过滤器转换、插件兼容性 |
| Repository 集成测试 | 约束、事务、并发更新和支持的数据库方言 |
| API 集成测试 | 401/403、输入校验、状态码、审计、越权和会话撤销 |
| 前端组件测试 | 动态字段映射、表单错误、权限呈现 |
| 端到端测试 | 初始化、登录、RBAC 分配、动态资源发布及 CRUD |
| 安全测试 | SQL 注入、CSRF、暴力登录、IDOR、插件越权、敏感日志 |

CI 至少执行 Go 测试、前端类型检查/构建、lint、迁移往返验证和 OpenAPI 兼容检查。动态资源必须使用属性/模糊测试覆盖标识符、过滤器和类型转换边界。

## 10. 分阶段实施

1. 基础治理：确认 Airway 依赖方式、模块名、配置模型、API/错误规范和迁移基线；
2. 身份与 RBAC：实现会话、管理员、角色、权限、审计及后台壳；
3. 动态资源：先做 metadata + API，再做动态页面，最后评估 DDL 自动化；
4. 插件 SDK：冻结最小公开契约，以示例插件验证后再承诺兼容性；
5. 生产加固：共享会话/缓存、指标、备份恢复、限流和安全测试。

每一阶段都应包含迁移、API、前端、自动化测试和文档，避免先铺设大量抽象后再验证使用场景。

## 11. 架构决策记录建议

在 `docs/adr/` 中为以下决策建立 ADR：

- ADR-001：Airway 使用独立依赖还是内嵌源码；
- ADR-002：Cookie 会话及 CSRF 方案；
- ADR-003：动态资源数据库迁移策略；
- ADR-004：插件加载与隔离模型；
- ADR-005：生产数据库支持矩阵；
- ADR-006：统一响应格式从现有 HTTP 200 错误体迁移到标准状态码。
