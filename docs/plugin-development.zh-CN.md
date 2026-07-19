# 插件开发、升级和卸载指南

本文适用于当前的 `airway.dev/v1` 插件 SDK。插件是受信任的 Go 代码，通过空白导入静态链接到后端；当前版本不支持在运行中的服务上传或动态加载二进制插件。因此，安装和升级插件都需要重新构建并发布后端。

## 1. 插件能扩展什么

插件可以通过受控的 `plugin.Context` 注册：

- 权限；
- 前端菜单元数据；
- 受权限保护的 HTTP API；
- 只执行一次的数据库迁移。

插件 API 统一挂载在 `/api/v1/plugins/<插件名>` 下。插件被停用后，菜单会被隐藏，其 API 返回 `503 plugin_disabled`，但插件数据和迁移记录会保留。

## 2. 创建插件

建议将内置或随项目交付的插件放在 `backend/plugins/<包名>`：

```text
backend/plugins/exampleplugin/
├── plugin.go
└── plugin_test.go
```

最小插件示例：

```go
package exampleplugin

import (
	"net/http"

	pluginsdk "github.com/daqing/airway/plugin"
	"github.com/gin-gonic/gin"
)

const PermissionRead = "example_plugin:read"

type Plugin struct{}

func (Plugin) Manifest() pluginsdk.Manifest {
	return pluginsdk.Manifest{
		APIVersion: pluginsdk.APIVersion,
		Name:       "example-plugin",
		Version:    "1.0.0",
		Core:       ">=0.1.0 <0.2.0",
		Entry:      "exampleplugin.Register",
		Permissions: []pluginsdk.Permission{
			{Code: PermissionRead, Name: "查看示例插件"},
		},
		Dependencies: []pluginsdk.Dependency{},
		Migrations:   []string{},
	}
}

func (Plugin) Register(ctx pluginsdk.Context) error {
	if err := ctx.AddPermission(pluginsdk.Permission{
		Code: PermissionRead,
		Name: "查看示例插件",
	}); err != nil {
		return err
	}
	if err := ctx.AddMenu(pluginsdk.Menu{
		Code:       "example-plugin",
		Label:      "示例插件",
		Path:       "/plugins/example-plugin",
		Permission: PermissionRead,
	}); err != nil {
		return err
	}
	return ctx.Handle(http.MethodGet, "/status", PermissionRead, func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{"data": gin.H{"status": "ok"}, "error": nil})
	})
}

func init() {
	if err := pluginsdk.Register(Plugin{}); err != nil {
		panic(err)
	}
}
```

在 `backend/config/routes.go` 中加入空白导入，使插件参与编译和注册：

```go
import _ "github.com/daqing/airway/plugins/exampleplugin"
```

重启服务后，示例接口地址为：

```text
GET /api/v1/plugins/example-plugin/status
```

菜单只提供路径和权限元数据。插件如果需要新的前端页面，还应在前端实现对应路由和组件。

仓库中的 [`system-info` 示例插件](../backend/plugins/systeminfo/plugin.go) 展示了完整的权限、菜单和 API 注册方式。

## 3. 清单约束

清单也可以使用 `plugin.ParseManifest` 从 YAML 或 JSON 解析。等价的 YAML 如下：

```yaml
api_version: airway.dev/v1
name: example-plugin
version: 1.0.0
core: ">=0.1.0 <0.2.0"
entry: exampleplugin.Register
permissions:
  - code: example_plugin:read
    name: 查看示例插件
dependencies: []
migrations: []
```

必须遵守以下规则：

- `api_version` 当前必须为 `airway.dev/v1`；
- 插件名使用小写字母、数字和连字符，并以字母开头；
- 插件版本使用语义化版本，例如 `1.2.3`；
- `core` 和依赖版本使用空格分隔的比较表达式，例如 `>=0.1.0 <0.2.0`；
- 权限编码使用 `<资源>:<动作>`，例如 `example_plugin:read`；
- API 和菜单使用的权限必须先在清单中声明；
- 清单声明的每个迁移都必须注册，注册的迁移也必须在清单中声明；
- 插件名、权限编码和迁移名一经发布应保持稳定。

## 4. 数据库迁移

新增迁移时，先把唯一迁移名加入清单，再在 `Register` 中注册实现：

```go
func (Plugin) Manifest() pluginsdk.Manifest {
	return pluginsdk.Manifest{
		// 省略其他字段
		Migrations: []string{"example-plugin/202607190001-create-items"},
	}
}

func (Plugin) Register(ctx pluginsdk.Context) error {
	// 先注册权限、菜单和 API
	return ctx.AddMigration(pluginsdk.Migration{
		Name: "example-plugin/202607190001-create-items",
		Up: func(runCtx context.Context, db pluginsdk.Executor) error {
			_, err := db.ExecContext(runCtx, `CREATE TABLE example_plugin_items (
				id INTEGER PRIMARY KEY,
				name VARCHAR(255) NOT NULL
			)`)
			return err
		},
	})
}
```

迁移在事务中执行，成功后写入 `plugin_migrations`，后续启动不会重复执行。失败时事务会回滚，插件状态变为 `migration_failed`，管理 API 会返回具体错误。

迁移发布后不要修改名称或改写已经执行过的逻辑。升级时追加新迁移。当前 SDK 没有自动 `Down` 迁移，涉及删除表或字段的操作应先备份并单独审核；插件停用和卸载也不会自动删除业务数据。

编写 SQL 时还应考虑项目支持的 PostgreSQL、SQLite 3 和 MySQL 8 差异，并在目标数据库上验证。

## 5. 插件依赖

依赖必须在清单中显式声明：

```go
Dependencies: []pluginsdk.Dependency{
	{Name: "base-plugin", Version: ">=1.2.0 <2.0.0"},
},
```

依赖不存在或版本不兼容时，插件进入 `dependency_error`。启用插件时，其依赖也必须处于启用状态。系统会拒绝停用一个仍被其他已启用插件依赖的插件，并返回 `409 dependency_conflict`。

避免循环依赖；基础插件应先发布和启用，再发布依赖它的插件。

## 6. 测试和发布

发布前至少验证：

1. `Manifest.Validate(plugin.CoreVersion)` 通过；
2. 权限、菜单、API 和迁移均能成功注册；
3. 未认证、无权限和有权限请求分别符合 `401`、`403` 和成功响应；
4. 插件停用后 API 返回 `503 plugin_disabled`，重新启用后恢复；
5. 依赖缺失、版本冲突和迁移失败能给出明确状态；
6. 新增迁移可在全新数据库和已有旧版本数据的数据库上执行。

运行后端测试：

```bash
cd backend
go test ./...
```

版本发布建议遵循语义化版本：

- 修复且不改变兼容接口：增加补丁版本；
- 向后兼容地增加功能、权限或迁移：增加次版本；
- 删除或改变既有能力、权限语义或数据契约：增加主版本。

发布包或代码仓库应包含源代码、版本化清单、变更记录、升级说明和测试。部署流程如下：

1. 引入插件源码或 Go 模块；
2. 添加插件包的空白导入；
3. 执行应用自身的数据库迁移：`go run . cli db:migrate`；
4. 运行测试并重新构建后端；
5. 发布并重启服务；
6. 使用超级管理员查看 `GET /api/v1/plugins`，确认插件状态；
7. 按需调用启用接口，并给角色分配插件权限。

## 7. 升级插件

推荐升级流程：

1. 备份数据库，并阅读目标版本的变更和迁移说明；
2. 检查插件的 `core` 范围及所有依赖版本；
3. 更新插件代码和空白导入，保留既有迁移，追加新迁移；
4. 在旧版本数据副本上执行完整测试；
5. 重新构建、发布并重启后端；
6. 检查插件列表中的版本、状态和 `error`；
7. 验证 API、菜单、权限以及关键业务数据。

插件迁移失败时不会记录为已执行。修复代码或数据库问题后重新发布并重启，运行时会再次尝试该迁移。不要通过手工伪造 `plugin_migrations` 记录来跳过失败迁移。

## 8. 停用和重新启用

以下管理 API 仅超级管理员可调用：

```text
GET  /api/v1/plugins
POST /api/v1/plugins/:name/enable
POST /api/v1/plugins/:name/disable
```

停用不会卸载代码，也不会删除权限、迁移记录或业务数据。它适合临时下线、故障隔离和卸载前检查。若存在已启用的依赖方，应先按依赖关系从上层插件开始停用。

处于 `incompatible`、`dependency_error`、`migration_failed` 或 `registration_failed` 的插件不能直接启用；应先解决列表中 `error` 指出的根因，重新构建并重启服务。

## 9. 卸载插件

当前版本采用静态链接，安全卸载流程为：

1. 备份数据库；
2. 停用插件，并确认没有已启用插件依赖它；
3. 验证停用后核心功能不再引用其 API、菜单或权限；
4. 删除 `backend/config/routes.go` 中对应的空白导入；
5. 删除插件源码或移除 Go 模块依赖；
6. 运行测试，重新构建、发布并重启后端；
7. 确认插件路由和菜单已消失。

默认保留 `plugins`、`plugin_migrations` 中的历史记录以及插件业务表，方便审计和重新安装。确需清理数据时，应提供独立、可审查的清理迁移或运维脚本，先备份再执行。不要仅删除迁移记录，否则重新安装时可能重复执行迁移并损坏数据。

## 10. 状态与故障处理

| 状态 | 含义 | 处理方式 |
| --- | --- | --- |
| `enabled` | 插件正常启用 | 无需处理 |
| `disabled` | 被管理员停用 | 解决依赖后由超级管理员启用 |
| `incompatible` | SDK 或核心版本不兼容 | 升级插件或核心，调整 `core` 范围后重新构建 |
| `dependency_error` | 依赖缺失或版本不匹配 | 安装兼容依赖并重新构建 |
| `migration_failed` | 数据库迁移失败并已回滚 | 修复 SQL、权限或数据问题后重新发布 |
| `registration_failed` | 权限、菜单、API 或迁移注册失败 | 根据 `error` 修正重复项或清单不一致 |

不要只修改数据库中的插件状态来绕过错误。运行时会在启动阶段重新校验清单、依赖和注册结果，根因未修复时状态仍会回到失败状态。

