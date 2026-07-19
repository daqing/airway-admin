# AirwayAdmin

一个开源的管理后台，基于 Vue 3 + Airway（Go API 框架）打造。

## 目标

提升管理后台类软件的开发效率。

## 功能模块

1. 管理员登录
2. 用户管理
3. 角色和权限管理(RBAC)
4. 可以动态定义资源和自动生成资源的CRUD API接口（同时进行权限检查）
5. 实现插件架构，允许开发者通过插件机制，自由扩展功能

## 技术栈

1. 前端基于 Vue 3：https://vuejs.org
2. UI 组件库，基于 Shadcn-vue: https://www.shadcn-vue.com/
3. 后端基于 Airway API 框架：https://github.com/daqing/airway

## 授权协议

MIT

## 重要提示

项目名称是: `AirwayAdmin` (而不是 `Airway Admin`)

## 设计文档

- [需求分析](./design/REQUIREMENTS.zh-CN.md)
- [系统架构](./design/ARCH.zh-CN.md)
- [插件开发、升级和卸载指南](./plugin-development.zh-CN.md)

> 当前仓库处于项目骨架阶段。上述文档描述的是目标方案与分阶段实施范围；已实现能力以代码和测试为准。
